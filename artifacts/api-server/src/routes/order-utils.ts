import { inventoryTransactions, inventoryItems, menuItems } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function recordStockChange(
  tx: any,
  params: {
    itemId: number;
    businessId: number;
    quantity: number;
    transactionType: string;
    performedBy?: number | null;
    notes?: string;
    reference?: string;
  },
): Promise<void> {
  await tx.insert(inventoryTransactions).values({
    itemId: params.itemId,
    businessId: params.businessId,
    quantity: params.quantity,
    transactionType: params.transactionType,
    performedBy: params.performedBy ?? null,
    notes: params.notes ?? null,
    reference: params.reference ?? null,
    transactionDate: new Date(),
  });
}

export async function restoreMenuStockForOrder(tx: any, order: any): Promise<void> {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  for (const item of items) {
    const menuItemId: number | undefined = item.id ?? item.itemId ?? item.menuItemId;
    if (!menuItemId) continue;
    const [menuRow] = await tx
      .select({ availableQuantity: menuItems.availableQuantity })
      .from(menuItems)
      .where(eq(menuItems.id, menuItemId));
    if (menuRow && menuRow.availableQuantity !== null && menuRow.availableQuantity !== undefined) {
      const qty = item.quantity || 1;
      const restored = (menuRow.availableQuantity || 0) + qty;
      await tx
        .update(menuItems)
        .set({ availableQuantity: restored, inStock: restored > 0 })
        .where(eq(menuItems.id, menuItemId));
    }
  }
}

export async function restoreCompletedOrderStock(tx: any, order: any, performedBy?: number | null): Promise<void> {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const businessId: number = order.businessId;
  const orderRef = `Order #${order.orderNumber || order.id}`;
  for (const item of items) {
    if (item.inventoryItemId) {
      const [invRow] = await tx
        .select({ currentStock: inventoryItems.currentStock })
        .from(inventoryItems)
        .where(eq(inventoryItems.id, item.inventoryItemId));
      if (invRow && invRow.currentStock !== null && invRow.currentStock !== undefined) {
        const qty = item.quantity || 1;
        const restored = (invRow.currentStock || 0) + qty;
        await tx
          .update(inventoryItems)
          .set({ currentStock: restored })
          .where(eq(inventoryItems.id, item.inventoryItemId));
        await tx
          .update(menuItems)
          .set({ availableQuantity: restored, inStock: restored > 0, updatedAt: new Date() })
          .where(eq(menuItems.inventoryItemId, item.inventoryItemId));
        if (businessId) {
          await recordStockChange(tx, {
            itemId: item.inventoryItemId,
            businessId,
            quantity: qty,
            transactionType: 'CANCEL',
            performedBy: performedBy ?? null,
            notes: 'Cancellation restore',
            reference: orderRef,
          });
        }
      }
    }
    const menuItemId: number | undefined = item.id ?? item.itemId ?? item.menuItemId;
    if (menuItemId && !item.inventoryItemId) {
      const [menuRow] = await tx
        .select({ availableQuantity: menuItems.availableQuantity, businessId: menuItems.businessId })
        .from(menuItems)
        .where(eq(menuItems.id, menuItemId));
      if (menuRow && menuRow.availableQuantity !== null && menuRow.availableQuantity !== undefined) {
        const qty = item.quantity || 1;
        const restored = (menuRow.availableQuantity || 0) + qty;
        await tx
          .update(menuItems)
          .set({ availableQuantity: restored, inStock: restored > 0 })
          .where(eq(menuItems.id, menuItemId));
      }
    }
  }
}

export async function deductMenuStockInTx(tx: any, items: any[]): Promise<void> {
  for (const item of items) {
    if (item.inventoryItemId) continue;
    if (item.itemId && !item.id) continue;
    const menuItemId: number | undefined = item.id ?? item.itemId;
    if (!menuItemId) continue;
    const [menuRow] = await tx
      .select({ availableQuantity: menuItems.availableQuantity, inStock: menuItems.inStock, name: menuItems.name, quantityMode: menuItems.quantityMode })
      .from(menuItems)
      .where(eq(menuItems.id, menuItemId))
      .for('update');
    if (!menuRow) continue;
    if (menuRow.inStock === false) {
      throw Object.assign(
        new Error(`"${menuRow.name}" is currently out of stock.`),
        { stockError: true, code: 'OUT_OF_STOCK', itemId: menuItemId }
      );
    }
    const isManualQty = menuRow.quantityMode === 'MANUAL';
    if (isManualQty && (menuRow.availableQuantity === null || menuRow.availableQuantity === undefined || menuRow.availableQuantity <= 0)) {
      throw Object.assign(
        new Error(`"${menuRow.name}" is currently out of stock.`),
        { stockError: true, code: 'OUT_OF_STOCK', itemId: menuItemId }
      );
    }
    if (menuRow.availableQuantity === null || menuRow.availableQuantity === undefined) continue;
    if (menuRow.availableQuantity < item.quantity) {
      throw Object.assign(
        new Error(`Insufficient stock for "${menuRow.name}". Only ${menuRow.availableQuantity} available.`),
        { stockError: true, code: 'INSUFFICIENT_STOCK', itemId: menuItemId, available: menuRow.availableQuantity, requested: item.quantity }
      );
    }
    const newStockQuantity = Math.max(0, menuRow.availableQuantity - item.quantity);
    await tx
      .update(menuItems)
      .set({ availableQuantity: newStockQuantity, inStock: newStockQuantity > 0 })
      .where(eq(menuItems.id, menuItemId));
  }
}
