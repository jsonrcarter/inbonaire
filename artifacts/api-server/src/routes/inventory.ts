import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import * as inventoryController from "../controllers/inventory-controller";
import {
  inventoryItems, inventoryTransactions, posReturns, posShifts,
  businesses, businessEmployees, newOrders, platformFeeTransactions,
  storeCredits, walletTransactions, users,
} from "@workspace/db";
import { eq, and, or, desc, count, sql, inArray, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { syncManager } from "../sync-manager";
import { broadcastToUser } from "./realtime";
import { requireSubscriptionTier, getPricingValue } from "./shared";
import { getPlatformFeePercent } from "../shared/pricing";
import { uploadLimiter } from "../rate-limit";
import {
  uploadToFirebaseStorage, isFirebaseStorageAvailable,
} from "../firebase";

export function registerInventoryRoutes(app: Express): void {
// ===== Inventory Management API Routes =====
// Get all inventory items for a business
app.get('/api/business/:businessId/inventory', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'SUPPORT']), 
  inventoryController.getInventoryItems
);

// Get sellable inventory items for a business (for Quick Sell grid)
app.get('/api/business/:businessId/inventory/sellable',
  authMiddleware,
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER']),
  async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId as string);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      const userId = req.user!.id;
      const userRole = req.user?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        const biz = await storage.getBusinessByOwnerId(userId);
        const isOwner = biz && biz.id === businessId;
        const isEmployee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!isOwner && !isEmployee) {
          return res.status(403).json({ error: 'Not authorized to access this business inventory' });
        }
      }
      const items = await storage.getInventoryItems(businessId);
      const sellableItems = (items || []).filter((item: any) => item.sellable === true && (item.currentStock || 0) > 0);
      return res.json(sellableItems);
    } catch (error) {
      logRouteError('Error fetching sellable items', error, req);
      return res.status(500).json({ error: 'Failed to fetch sellable items' });
    }
  }
);

// Get low stock items
app.get('/api/business/:businessId/inventory/low-stock', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  requireSubscriptionTier('INBONAIRE_TEAMS'),
  inventoryController.getLowStockItems
);

// Get inventory statistics
app.get('/api/business/:businessId/inventory/stats', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  requireSubscriptionTier('INBONAIRE_TEAMS'),
  inventoryController.getInventoryStats
);

// Get inventory consumption analytics (rates & trends)
app.get('/api/business/:businessId/inventory/analytics',
  authMiddleware,
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']),
  requireSubscriptionTier('INBONAIRE_TEAMS'),
  inventoryController.getInventoryAnalytics
);

// Create inventory transaction (restock, consumption, etc)
app.post('/api/business/:businessId/inventory/transactions', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  requireSubscriptionTier('INBONAIRE_TEAMS'),
  inventoryController.createInventoryTransaction
);

// Get inventory item details (must be after /analytics, /low-stock, /stats, /sellable)
app.get('/api/business/:businessId/inventory/:itemId', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  inventoryController.getInventoryItem
);

// Create new inventory item
app.post('/api/business/:businessId/inventory', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  inventoryController.createInventoryItem
);

// Update inventory item
app.put('/api/business/:businessId/inventory/:itemId', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  inventoryController.updateInventoryItem
);

// Delete inventory item
app.delete('/api/business/:businessId/inventory/:itemId', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  inventoryController.deleteInventoryItem
);

// Get inventory transactions for an item
app.get('/api/business/:businessId/inventory/:itemId/transactions', 
  authMiddleware, 
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
  requireSubscriptionTier('INBONAIRE_TEAMS'),
  inventoryController.getInventoryTransactions
);

// Stock history for a single inventory item — available to all business roles,
// no subscription tier gate, ordered newest-first with a configurable limit.
app.get('/api/business/:businessId/inventory/:itemId/stock-history',
  authMiddleware,
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']),
  async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId as string);
      const itemId = Number(req.params.itemId as string);
      const limit = Math.min(Number(req.query.limit) || 50, 200);
      if (isNaN(businessId) || isNaN(itemId)) {
        return res.status(400).json({ error: 'Invalid parameters' });
      }
      // Ownership check: admins/superadmins see all; others must own or work for the business
      const userRole = req.user?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        const userId = req.user!.id;
        const ownedBiz = await storage.getBusinessByOwnerId(userId);
        const isOwner = ownedBiz?.id === businessId;
        const isEmployee = isOwner ? null : await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!isOwner && !isEmployee) {
          return res.status(403).json({ error: 'Not authorized to view this business inventory history' });
        }
      }
      const rows = await db
        .select()
        .from(inventoryTransactions)
        .where(and(
          eq(inventoryTransactions.businessId, businessId),
          eq(inventoryTransactions.itemId, itemId),
        ))
        .orderBy(desc(inventoryTransactions.transactionDate))
        .limit(limit);
      return res.json(rows);
    } catch (error) {
      logRouteError('Error fetching stock history', error, req);
      return res.status(500).json({ error: 'Failed to fetch stock history' });
    }
  }
);

// Upload inventory item photo
app.post('/api/business/:businessId/inventory/:itemId/decrement-stock',
  authMiddleware,
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER']),
  async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId as string);
      const itemId = Number(req.params.itemId as string);
      const { quantity } = req.body;
      if (isNaN(businessId) || isNaN(itemId) || !quantity || quantity < 1) {
        return res.status(400).json({ error: 'Invalid parameters' });
      }
      const userId = req.user!.id;
      const userRole = req.user?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        const biz = await storage.getBusinessByOwnerId(userId);
        const isOwner = biz && biz.id === businessId;
        const isEmployee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!isOwner && !isEmployee) {
          return res.status(403).json({ error: 'Not authorized to modify this business inventory' });
        }
      }
      const item = await storage.getInventoryItem(businessId, itemId);
      if (!item) {
        return res.status(404).json({ error: 'Inventory item not found' });
      }
      const currentStock = item.currentStock || 0;
      const newStock = Math.max(0, currentStock - quantity);
      const updatedItem = await storage.updateInventoryItem(itemId, { currentStock: newStock });
      // Record in stock history
      try {
        await db.insert(inventoryTransactions).values({
          itemId,
          businessId,
          quantity: -(currentStock - newStock),
          transactionType: 'ADJUSTMENT',
          performedBy: req.user!.id ?? null,
          notes: 'Manual decrement',
          reference: null,
          transactionDate: new Date(),
        });
      } catch (txErr) {
        logger.warn(`Failed to record decrement transaction for item ${itemId}:`, txErr);
      }
      // Sync linked menu item stock
      try {
        await storage.syncMenuItemsFromInventory(itemId, newStock);
      } catch (syncError) {
        logger.warn(`Menu item stock sync failed during decrement for item ${itemId}:`, syncError);
      }
      // Broadcast real-time sync update
      syncManager.syncInventoryUpdated(businessId, { action: 'updated', item: updatedItem });
      return res.json({ id: itemId, previousStock: currentStock, newStock, decremented: currentStock - newStock });
    } catch (error) {
      logRouteError('Error decrementing stock', error, req);
      return res.status(500).json({ error: 'Failed to decrement stock' });
    }
  }
);

app.post('/api/business/:businessId/inventory/:itemId/photo',
  authMiddleware,
  uploadLimiter,
  rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']),
  async (req, res) => {
    try {
      const businessId = Number(req.params.businessId as string);
      const itemId = Number(req.params.itemId as string);
      if (isNaN(businessId) || isNaN(itemId)) {
        return res.status(400).json({ error: 'Invalid ID parameters' });
      }
      const item = await storage.getInventoryItem(businessId, itemId);
      if (!item) {
        return res.status(404).json({ error: 'Inventory item not found' });
      }
      if (!isFirebaseStorageAvailable()) {
        return res.status(503).json({
          error: 'Image storage is temporarily unavailable. Please try again later or contact support.',
          code: 'STORAGE_UNAVAILABLE'
        });
      }
      if (!req.files || !(req.files as any).photo) {
        return res.status(400).json({ error: 'No photo file provided' });
      }
      const photoFile = (req.files as any).photo;
      if (Array.isArray(photoFile)) {
        return res.status(400).json({ error: 'Only single file uploads are supported' });
      }
      if (!photoFile.mimetype.startsWith('image/')) {
        return res.status(400).json({ error: 'Only image files are allowed' });
      }
      if (photoFile.size > 10 * 1024 * 1024) {
        return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
      }
      const filePath = `inventory/${businessId}/${itemId}-${Date.now()}-${photoFile.name}`;
      const fileUrl = await uploadToFirebaseStorage(filePath, photoFile.data, photoFile.mimetype);
      const updatedItem = await storage.updateInventoryItem(itemId, { imageUrl: fileUrl });
      // Broadcast real-time sync update
      syncManager.syncInventoryUpdated(businessId, { action: 'updated', item: updatedItem });
      return res.json({ imageUrl: fileUrl });
    } catch (error) {
      logRouteError('Error uploading inventory photo', error, req);
      return res.status(500).json({ error: 'Failed to upload photo' });
    }
  }
);

// ===== POS Permission Helper =====
async function checkPosPermission(userId: number, userRole: string, businessId: number, requiredPermission: 'canReturn' | 'canVoid' | 'canDiscount' | 'canViewReports' | 'canOverridePrice' | 'canViewShiftSummary' | 'canManageInventory' | 'canManageStaff', managerOverridePin?: string): Promise<{ allowed: boolean; reason?: string }> {
  if (['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
    return { allowed: true };
  }
  const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
  if (businessAccount && businessAccount.userId === userId) {
    return { allowed: true };
  }
  const [emp] = await db.select().from(businessEmployees)
    .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId)));
  const posRole = emp?.posRole || 'CASHIER';
  const permMap: Record<string, Record<string, boolean>> = {
    CASHIER: { canReturn: false, canVoid: false, canDiscount: false, canViewReports: false, canOverridePrice: false, canViewShiftSummary: false, canManageInventory: false, canManageStaff: false },
    SUPERVISOR: { canReturn: true, canVoid: true, canDiscount: true, canViewReports: false, canOverridePrice: false, canViewShiftSummary: true, canManageInventory: false, canManageStaff: false },
    MANAGER: { canReturn: true, canVoid: true, canDiscount: true, canViewReports: true, canOverridePrice: true, canViewShiftSummary: true, canManageInventory: true, canManageStaff: true },
    OWNER: { canReturn: true, canVoid: true, canDiscount: true, canViewReports: true, canOverridePrice: true, canViewShiftSummary: true, canManageInventory: true, canManageStaff: true },
  };
  if (permMap[posRole]?.[requiredPermission]) {
    return { allowed: true };
  }
  if (managerOverridePin) {
    const business = await storage.getBusiness(businessId);
    const businessPin = business?.managerOverridePin;
    if (!businessPin) {
      return { allowed: false, reason: 'No manager override PIN configured for this business. Please set one in business settings.' };
    }
    if (managerOverridePin === businessPin) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Invalid manager override PIN' };
  }
  return { allowed: false, reason: `Insufficient POS permissions. This action requires ${requiredPermission} privilege. Manager override PIN can be used.` };
}

// ===== POS Returns API Routes =====

app.post('/api/business/:businessId/pos-returns', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER', 'SUPPORT']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user!.role;

    if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
      const business = await storage.getBusinessByOwnerId(userId);
      if (!business || business.id !== businessId) {
        const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!employee) {
          return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
    }

    const permCheck = await checkPosPermission(userId, userRole, businessId, 'canReturn', req.body.managerOverridePin);
    if (!permCheck.allowed) {
      return res.status(403).json({ error: permCheck.reason || 'Insufficient permissions to process returns' });
    }

    const {
      originalOrderId, items, reason, reasonCode,
      refundAmount: clientRefundAmount, refundMethod,
      resolutionType, exchangeItemId, restockItems, isDamaged
    } = req.body;
    const resolution: 'WALLET' | 'STORE_CREDIT' | 'EXCHANGE' =
      resolutionType === 'STORE_CREDIT' ? 'STORE_CREDIT' :
      resolutionType === 'EXCHANGE' ? 'EXCHANGE' : 'WALLET';
    if (!originalOrderId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Original order ID and items are required' });
    }

    if (refundMethod === 'cash') {
      return res.status(400).json({ error: 'Cash refunds are not supported. Use wallet refund instead.' });
    }

    interface OrderLineItem {
      menuItemId?: number;
      productId?: number;
      id?: number;
      name?: string;
      quantity?: number;
      price?: string;
      unitPrice?: string;
      inventoryItemId?: number;
    }

    interface ReturnLineItem {
      menuItemId?: number;
      productId?: number;
      id?: number;
      name?: string;
      quantity: number;
      inventoryItemId?: number;
      isDamaged?: boolean;
    }

    interface ValidatedReturnItem extends ReturnLineItem {
      price: string;
      refundAmount: string;
      isDamaged: boolean;
    }

    const getItemKey = (item: OrderLineItem | ReturnLineItem): string => {
      if (item.menuItemId) return `menu_${item.menuItemId}`;
      if (item.productId) return `product_${item.productId}`;
      if (item.id) return `id_${item.id}`;
      if (item.inventoryItemId) return `inv_${item.inventoryItemId}`;
      return `name_${item.name || 'unknown'}`;
    };

    for (const returnItem of items as ReturnLineItem[]) {
      const qty = returnItem.quantity;
      if (qty === undefined || qty === null || typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ error: `Invalid return quantity for item "${returnItem.name || 'unknown'}". Quantity must be a positive integer.` });
      }
      const key = getItemKey(returnItem);
      if (key === 'name_unknown') {
        return res.status(400).json({ error: 'Each return item must have a menuItemId, productId, id, or inventoryItemId' });
      }
      if (key.startsWith('name_')) {
        return res.status(400).json({ error: `Item "${returnItem.name}" must include a stable identifier (menuItemId, productId, or id). Name-only matching is not allowed.` });
      }
    }

    const typedItems = items as ReturnLineItem[];
    const aggregatedRequestQty: Record<string, number> = {};
    for (const returnItem of typedItems) {
      const key = getItemKey(returnItem);
      aggregatedRequestQty[key] = (aggregatedRequestQty[key] || 0) + returnItem.quantity;
    }

    const returnNumber = `RET-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    const result = await db.transaction(async (tx) => {
      const lockedResult = await tx.execute(
        sql`SELECT id, items, user_id, business_id FROM new_orders WHERE id = ${originalOrderId} FOR UPDATE`
      );
      const lockedOrder = (lockedResult.rows?.[0] || null) as { id: number; items: OrderLineItem[]; user_id: number | null; business_id: number } | null;

      if (!lockedOrder) {
        return { error: true as const, status: 404, body: { error: 'Original order not found' } };
      }
      if (lockedOrder.business_id !== businessId) {
        return { error: true as const, status: 403, body: { error: 'Order does not belong to this business' } };
      }

      const rawItems = typeof lockedOrder.items === 'string' ? JSON.parse(lockedOrder.items) : lockedOrder.items;
      const orderItems: OrderLineItem[] = Array.isArray(rawItems) ? rawItems : [];
      if (orderItems.length === 0) {
        return { error: true as const, status: 400, body: { error: 'Original order has no items' } };
      }

      const previousReturns = await tx.select().from(posReturns)
        .where(and(
          eq(posReturns.originalOrderId, originalOrderId),
          eq(posReturns.status, 'COMPLETED')
        ));

      const previouslyReturnedQty: Record<string, number> = {};
      for (const prevReturn of previousReturns) {
        const prevItems: OrderLineItem[] = Array.isArray(prevReturn.items) ? prevReturn.items as OrderLineItem[] : [];
        for (const pi of prevItems) {
          const key = getItemKey(pi);
          previouslyReturnedQty[key] = (previouslyReturnedQty[key] || 0) + (pi.quantity || 1);
        }
      }

      const validatedItems: ValidatedReturnItem[] = [];
      let serverRefundAmount = 0;
      const errors: string[] = [];
      const processedKeys = new Set<string>();

      for (const returnItem of typedItems) {
        const itemKey = getItemKey(returnItem);
        if (processedKeys.has(itemKey)) continue;
        processedKeys.add(itemKey);

        const totalRequestedQty = aggregatedRequestQty[itemKey];

        const originalItem = orderItems.find((oi) => getItemKey(oi) === itemKey);

        if (!originalItem) {
          errors.push(`Item "${returnItem.name || itemKey}" was not part of the original order`);
          continue;
        }

        const originalQty = originalItem.quantity || 1;
        const alreadyReturned = previouslyReturnedQty[itemKey] || 0;
        const remainingReturnable = originalQty - alreadyReturned;

        if (remainingReturnable <= 0) {
          errors.push(`Item "${returnItem.name || itemKey}" has already been fully returned (${originalQty} of ${originalQty} returned)`);
          continue;
        }

        if (totalRequestedQty > remainingReturnable) {
          errors.push(`Cannot return ${totalRequestedQty} of "${returnItem.name || itemKey}" — only ${remainingReturnable} remaining (${alreadyReturned} already returned of ${originalQty} purchased)`);
          continue;
        }

        const unitPrice = parseFloat(originalItem.price || originalItem.unitPrice || '0');
        const itemRefund = unitPrice * totalRequestedQty;

        validatedItems.push({
          ...returnItem,
          quantity: totalRequestedQty,
          price: unitPrice.toFixed(2),
          refundAmount: itemRefund.toFixed(2),
          inventoryItemId: originalItem.inventoryItemId || returnItem.inventoryItemId,
          isDamaged: returnItem.isDamaged === true,
        });

        serverRefundAmount += itemRefund;
      }

      if (errors.length > 0) {
        return { error: true as const, status: 400, body: { error: 'Return validation failed', details: errors } };
      }

      if (validatedItems.length === 0) {
        return { error: true as const, status: 400, body: { error: 'No valid items to return' } };
      }

      const computedRefund = parseFloat(serverRefundAmount.toFixed(2));

      if (clientRefundAmount !== undefined && clientRefundAmount !== null) {
        const clientAmount = parseFloat(String(clientRefundAmount));
        if (isNaN(clientAmount)) {
          return {
            error: true as const,
            status: 400,
            body: { error: 'Invalid refund amount provided. Must be a valid number.' }
          };
        }
        if (Math.abs(clientAmount - computedRefund) > 0.01) {
          return {
            error: true as const,
            status: 400,
            body: {
              error: `Refund amount mismatch. Client submitted $${clientAmount.toFixed(2)} but server computed $${computedRefund.toFixed(2)} based on original order prices.`,
              serverComputedRefund: computedRefund.toFixed(2),
            }
          };
        }
      }

      let exchangeItem: typeof inventoryItems.$inferSelect | null = null;
      let priceDifference = 0;
      if (resolution === 'EXCHANGE') {
        if (!exchangeItemId) {
          return { error: true as const, status: 400, body: { error: 'exchangeItemId is required for EXCHANGE resolution' } };
        }
        const [ei] = await tx.select().from(inventoryItems)
          .where(and(eq(inventoryItems.id, exchangeItemId), eq(inventoryItems.businessId, businessId)));
        if (!ei) return { error: true as const, status: 404, body: { error: 'Exchange item not found in this business inventory' } };
        const currentStock = ei.currentStock ?? 0;
        if (currentStock <= 0) {
          return { error: true as const, status: 400, body: { error: `Exchange item "${ei.name}" is out of stock` } };
        }
        exchangeItem = ei;
        const exchangePrice = parseFloat(ei.price || '0');
        priceDifference = parseFloat((exchangePrice - computedRefund).toFixed(2));
        await tx.update(inventoryItems).set({ currentStock: currentStock - 1 }).where(eq(inventoryItems.id, exchangeItemId));
      }

      const [createdReturn] = await tx.insert(posReturns).values({
        businessId,
        originalOrderId,
        returnNumber,
        items: validatedItems,
        reason: reason || '',
        reasonCode: (['DEFECTIVE','WRONG_ITEM','CHANGED_MIND','OTHER'].includes(reasonCode) ? reasonCode : 'OTHER') as 'DEFECTIVE' | 'WRONG_ITEM' | 'CHANGED_MIND' | 'OTHER',
        refundAmount: computedRefund.toFixed(2),
        refundMethod: resolution === 'WALLET' ? 'wallet' : resolution === 'STORE_CREDIT' ? 'store_credit' : 'exchange',
        resolutionType: resolution,
        exchangeItemId: resolution === 'EXCHANGE' ? (exchangeItemId || null) : null,
        priceDifference: priceDifference.toFixed(2),
        status: 'COMPLETED',
        processedBy: req.user!.id,
        restockItems: isDamaged ? false : restockItems !== false,
      }).returning();

      if (resolution === 'WALLET' && lockedOrder.user_id) {
        const [customer] = await tx.select().from(users).where(eq(users.id, lockedOrder.user_id));
        if (customer) {
          const currentBalance = parseFloat(customer.walletBalance || '0');
          const newBalance = currentBalance + computedRefund;
          await tx.update(users).set({ walletBalance: newBalance.toFixed(2) }).where(eq(users.id, lockedOrder.user_id));
        }
      }

      if (resolution === 'STORE_CREDIT' && lockedOrder.user_id) {
        await tx.insert(storeCredits).values({
          businessId,
          userId: lockedOrder.user_id,
          amount: computedRefund.toFixed(2),
          usedAmount: '0',
          note: `Return #${returnNumber}${reason ? ': ' + reason : ''}`,
          sourceReturnId: createdReturn.id,
          issuedBy: req.user!.id,
        });
      }

      // Create mini-order for EXCHANGE resolution
      // The mini-order represents the exchange transaction:
      //   - priceDifference > 0: customer owes the delta (mini-order captures the upcharge)
      //   - priceDifference < 0: store owes customer the delta (credit back to wallet)
      //   - priceDifference == 0: even swap, still create a record for audit trail
      if (resolution === 'EXCHANGE' && exchangeItem && lockedOrder.user_id) {
        const exchangeOrderNumber = `EXC-${Date.now()}-${Math.random().toString(36).substr(2,6).toUpperCase()}`;
        const exchangeItemPrice = parseFloat(exchangeItem.price || '0');
        const absDiff = Math.abs(priceDifference);

        // Only create an order if there's an actual price delta or it's an even exchange
        const settlementAmount = absDiff > 0 ? absDiff : 0;
        const [exchangeOrder] = await tx.insert(newOrders).values({
          userId: lockedOrder.user_id,
          businessId,
          orderNumber: exchangeOrderNumber,
          status: 'COMPLETED' as 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED' | 'DELIVERED' | 'PICKED_UP',
          serviceType: 'PICKUP' as 'PICKUP' | 'DELIVERY' | 'DINE_IN' | 'GIFT' | 'SERVICE',
          totalAmount: settlementAmount.toFixed(2),
          subtotal: settlementAmount.toFixed(2),
          taxAmount: '0',
          deliveryFee: '0',
          transactionFee: '0',
          tipAmount: '0',
          paymentStatus: (priceDifference > 0 ? 'PENDING' : 'PAID') as 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'PARTIAL',
          paymentMethod: 'exchange',
          specialInstructions: `Exchange for return #${returnNumber}. New item: ${exchangeItem.name} ($${exchangeItemPrice.toFixed(2)}). ${priceDifference > 0 ? `Customer owes +$${settlementAmount.toFixed(2)}` : priceDifference < 0 ? `$${settlementAmount.toFixed(2)} refunded to wallet` : 'Even exchange'}`,
          items: [{ name: exchangeItem.name, quantity: 1, price: exchangeItemPrice.toFixed(2), inventoryItemId: exchangeItem.id }],
        }).returning();

        // If priceDifference < 0, credit the difference back to the customer's wallet
        if (priceDifference < 0 && absDiff > 0) {
          const [customer] = await tx.select().from(users).where(eq(users.id, lockedOrder.user_id));
          if (customer) {
            const currentBalance = parseFloat(customer.walletBalance || '0');
            const newBalance = currentBalance + absDiff;
            await tx.update(users).set({ walletBalance: newBalance.toFixed(2) }).where(eq(users.id, lockedOrder.user_id));
            // Mark the mini-order as paid after crediting
            if (exchangeOrder) {
              await tx.update(newOrders).set({ paymentStatus: 'PAID' as 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'PARTIAL' }).where(eq(newOrders.id, exchangeOrder.id));
            }
          }
        }

        // Update the created return with the exchangeOrderId
        if (exchangeOrder) {
          await tx.update(posReturns)
            .set({ exchangeOrderId: exchangeOrder.id })
            .where(eq(posReturns.id, createdReturn.id));
          Object.assign(createdReturn, { exchangeOrderId: exchangeOrder.id });
        }
      }

      // Restock items per-item, skipping damaged items
      if (restockItems !== false) {
        for (const item of validatedItems) {
          if (item.inventoryItemId && !item.isDamaged) {
            const [invItem] = await tx.select().from(inventoryItems)
              .where(and(
                eq(inventoryItems.businessId, businessId),
                eq(inventoryItems.id, item.inventoryItemId)
              ));
            if (invItem) {
              const newStock = (invItem.currentStock || 0) + item.quantity;
              await tx.update(inventoryItems).set({ currentStock: newStock }).where(eq(inventoryItems.id, item.inventoryItemId));
            }
          }
        }
      }

      return {
        error: false as const,
        data: { ...createdReturn, exchangeItem, priceDifference }
      };
    });

    if (result.error) {
      return res.status(result.status).json(result.body);
    }

    return res.json(result.data);
  } catch (error) {
    logRouteError('Error processing POS return', error, req);
    return res.status(500).json({ error: 'Failed to process return' });
  }
});

app.get('/api/business/:businessId/pos-returns', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER', 'SUPPORT']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user!.role;

    if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
      const business = await storage.getBusinessByOwnerId(userId);
      if (!business || business.id !== businessId) {
        const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!employee) {
          return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
    }

    const returns = await storage.getPosReturnsByBusiness(businessId);
    return res.json(returns);
  } catch (error) {
    logRouteError('Error fetching POS returns', error, req);
    return res.status(500).json({ error: 'Failed to fetch returns' });
  }
});

// Order lookup for return initiation — search by order number, customer name, or order ID
app.get('/api/business/:businessId/pos-returns/lookup', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user!.role;

    if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
      const business = await storage.getBusinessByOwnerId(userId);
      if (!business || business.id !== businessId) {
        const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!employee) return res.status(403).json({ error: 'Not authorized for this business' });
      }
    }

    const { q } = req.query;
    if (!q || typeof q !== 'string') return res.status(400).json({ error: 'Query parameter q is required' });

    const query = q.trim().toLowerCase();
    const recentOrders = await storage.getOrdersByBusinessId(businessId);

    // Find user IDs matching customer name search
    let customerMatchIds = new Set<number>();
    if (query.length >= 2) {
      const matchingUsers = await db.select({ id: users.id }).from(users)
        .where(or(
          ilike(users.username, `%${query}%`),
          ilike(users.email, `%${query}%`)
        )).limit(50);
      matchingUsers.forEach(u => customerMatchIds.add(u.id));
    }

    const matches = recentOrders.filter((o: any) => {
      const orderNum = String(o.orderNumber || '').toLowerCase();
      const userId2 = o.userId ? String(o.userId) : '';
      return orderNum.includes(query) || userId2 === query || String(o.id) === query ||
        (o.userId && customerMatchIds.has(o.userId));
    }).slice(0, 20);

    // Enrich with previous return info
    const enriched = await Promise.all(matches.map(async (o: any) => {
      const previousReturns = await storage.getPosReturnsByOrderId(o.id);
      const previouslyReturnedItems: Record<string, number> = {};
      for (const pr of previousReturns) {
        const prItems: any[] = Array.isArray(pr.items) ? pr.items : [];
        for (const pi of prItems) {
          const key = pi.menuItemId ? `menu_${pi.menuItemId}` : pi.productId ? `product_${pi.productId}` : `name_${pi.name}`;
          previouslyReturnedItems[key] = (previouslyReturnedItems[key] || 0) + (pi.quantity || 1);
        }
      }
      return { ...o, previousReturns: previousReturns.length, previouslyReturnedItems };
    }));

    return res.json(enriched);
  } catch (error) {
    logRouteError('Error looking up orders for return', error, req);
    return res.status(500).json({ error: 'Failed to look up orders' });
  }
});

// Get store credits for a user at a specific business
app.get('/api/business/:businessId/store-credits/:userId', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const targetUserId = Number(req.params.userId as string);
    if (isNaN(businessId) || isNaN(targetUserId)) return res.status(400).json({ error: 'Invalid IDs' });

    const userRole = req.user!.role;
    const requesterId = req.user!.id;

    if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole) && requesterId !== targetUserId) {
      const business = await storage.getBusinessByOwnerId(requesterId);
      if (!business || business.id !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }

    const credits = await storage.getStoreCreditsByUser(businessId, targetUserId);
    const balance = await storage.getStoreCreditBalance(businessId, targetUserId);
    return res.json({ credits, balance });
  } catch (error) {
    logRouteError('Error fetching store credits', error, req);
    return res.status(500).json({ error: 'Failed to fetch store credits' });
  }
});

// Admin/Support: global order lookup for return processing
app.get('/api/admin/orders/lookup', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req: any, res: any) => {
  try {
    const { q } = req.query;
    if (!q || typeof q !== 'string' || q.trim().length < 2) {
      return res.status(400).json({ error: 'Query must be at least 2 characters' });
    }
    const query = q.trim().toLowerCase();

    // Find user IDs matching name or email
    const matchingUsers = await db.select({ id: users.id }).from(users)
      .where(or(
        ilike(users.username, `%${query}%`),
        ilike(users.email, `%${query}%`)
      )).limit(30);
    const customerIds = matchingUsers.map(u => u.id);

    // Collect conditions: order number match, order ID match, or customer match
    const isNumericQuery = /^\d+$/.test(query);
    let orders: any[] = [];

    if (isNumericQuery) {
      const numVal = parseInt(query);
      orders = await db.select().from(newOrders)
        .where(or(
          eq(newOrders.id, numVal),
          sql`lower(${newOrders.orderNumber}) like ${'%' + query + '%'}`,
          customerIds.length > 0 ? inArray(newOrders.userId, customerIds) : sql`false`
        ))
        .orderBy(desc(newOrders.createdAt)).limit(20);
    } else {
      orders = await db.select().from(newOrders)
        .where(or(
          sql`lower(${newOrders.orderNumber}) like ${'%' + query + '%'}`,
          customerIds.length > 0 ? inArray(newOrders.userId, customerIds) : sql`false`
        ))
        .orderBy(desc(newOrders.createdAt)).limit(20);
    }

    // Enrich with business name and previous returns
    const enriched = await Promise.all(orders.map(async (o) => {
      const [biz] = await db.select({ name: businesses.name }).from(businesses).where(eq(businesses.id, o.businessId));
      const [customer] = await db.select({ username: users.username, email: users.email }).from(users).where(eq(users.id, o.userId));
      const prevReturns = await storage.getPosReturnsByOrderId(o.id);
      const previouslyReturnedItems: Record<string, number> = {};
      for (const pr of prevReturns) {
        const prItems: any[] = Array.isArray(pr.items) ? pr.items : [];
        for (const pi of prItems) {
          const key = pi.menuItemId ? `menu_${pi.menuItemId}` : pi.productId ? `product_${pi.productId}` : `name_${pi.name}`;
          previouslyReturnedItems[key] = (previouslyReturnedItems[key] || 0) + (pi.quantity || 1);
        }
      }
      return { ...o, businessName: biz?.name || null, customerName: customer?.username || null, customerEmail: customer?.email || null, previousReturns: prevReturns.length, previouslyReturnedItems };
    }));

    return res.json(enriched);
  } catch (error) {
    logRouteError('Error looking up orders for admin return', error, req);
    return res.status(500).json({ error: 'Failed to look up orders' });
  }
});

// Admin/Support: list all returns across businesses
app.get('/api/admin/returns', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req: any, res: any) => {
  try {
    const { businessId, limit: limitParam, offset: offsetParam } = req.query;
    const limitVal = Math.min(Number(limitParam) || 50, 100);
    const offsetVal = Number(offsetParam) || 0;

    const condition = businessId ? eq(posReturns.businessId, Number(businessId)) : undefined;
    const returns = await db.select().from(posReturns)
      .where(condition)
      .orderBy(desc(posReturns.createdAt))
      .limit(limitVal)
      .offset(offsetVal);

    const [{ count: totalCount }] = await db.select({ count: count() }).from(posReturns)
      .where(condition);

    return res.json({ returns, total: Number(totalCount), limit: limitVal, offset: offsetVal });
  } catch (error) {
    logRouteError('Error fetching admin returns', error, req);
    return res.status(500).json({ error: 'Failed to fetch returns' });
  }
});

app.get('/api/business/:businessId/analytics', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user!.role;

    if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
      const business = await storage.getBusinessByOwnerId(userId);
      if (!business || business.id !== businessId) {
        const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!employee) {
          return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
    }

    const startDate = req.query.startDate ? new Date(req.query.startDate as string) : null;
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : null;
    if (startDate && isNaN(startDate.getTime())) return res.status(400).json({ error: 'Invalid startDate' });
    if (endDate && isNaN(endDate.getTime())) return res.status(400).json({ error: 'Invalid endDate' });

    // Comparison period: explicit params or auto-computed prior equivalent period
    let compareStart: Date | null = req.query.compareStart ? new Date(req.query.compareStart as string) : null;
    let compareEnd: Date | null = req.query.compareEnd ? new Date(req.query.compareEnd as string) : null;
    if (compareStart && isNaN(compareStart.getTime())) compareStart = null;
    if (compareEnd && isNaN(compareEnd.getTime())) compareEnd = null;
    if (!compareStart && !compareEnd) {
      const now = new Date();
      if (startDate && endDate) {
        // Shift by the same duration
        const durMs = endDate.getTime() - startDate.getTime() + 86400000;
        compareEnd = new Date(startDate.getTime() - 1);
        compareStart = new Date(compareEnd.getTime() - durMs + 1);
      } else {
        // Default: last calendar month
        compareStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        compareEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      }
    }

    let allOrders = await storage.getOrdersByBusinessId(businessId);
    if (startDate) {
      allOrders = allOrders.filter((o: any) => new Date(o.createdAt) >= startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      allOrders = allOrders.filter((o: any) => new Date(o.createdAt) <= end);
    }

    const itemSales: Record<string, { name: string; quantity: number; revenue: number }> = {};
    allOrders.forEach((order: any) => {
      if (order.items && Array.isArray(order.items)) {
        order.items.forEach((item: any) => {
          const itemName = item.name || 'Unknown Item';
          if (!itemSales[itemName]) {
            itemSales[itemName] = { name: itemName, quantity: 0, revenue: 0 };
          }
          itemSales[itemName].quantity += item.quantity || 1;
          itemSales[itemName].revenue += parseFloat(item.price || 0) * (item.quantity || 1);
        });
      }
    });
    const topItemsByRevenue = Object.values(itemSales).sort((a, b) => b.revenue - a.revenue).slice(0, 15);
    const topItemsByQuantity = Object.values(itemSales).sort((a, b) => b.quantity - a.quantity).slice(0, 15);

    const hourCounts: number[] = new Array(24).fill(0);
    const dayCounts: number[] = new Array(7).fill(0);
    allOrders.forEach((order: any) => {
      const d = new Date(order.createdAt);
      hourCounts[d.getUTCHours()]++;
      dayCounts[d.getUTCDay()]++;
    });
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const peakHours = hourCounts.map((count, hour) => ({
      hour: hour.toString().padStart(2, '0') + ':00',
      orders: count,
    }));
    const peakDays = dayCounts.map((count, day) => ({
      day: dayNames[day],
      orders: count,
    }));

    const customerOrderCounts: Record<number, number> = {};
    allOrders.forEach((order: any) => {
      if (order.userId) {
        customerOrderCounts[order.userId] = (customerOrderCounts[order.userId] || 0) + 1;
      }
    });
    let newCustomers = 0, returningCustomers = 0;
    Object.values(customerOrderCounts).forEach(cnt => {
      if (cnt === 1) newCustomers++;
      else returningCustomers++;
    });
    const totalRevenue = allOrders.reduce((sum: number, o: any) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0);
    const totalTaxCollected = allOrders.reduce((sum: number, o: any) => sum + parseFloat(o.taxAmount || 0), 0);
    // Use item-level taxable/exempt subtotals from taxSnapshot for accuracy on mixed orders.
    // Fall back to order-level heuristic for legacy orders without a snapshot.
    let taxableSales = 0;
    let exemptSales = 0;
    for (const o of allOrders) {
      const snap = o.taxSnapshot as { taxableSubtotal?: number; exemptSubtotal?: number } | null | undefined;
      if (snap && snap.taxableSubtotal !== undefined && snap.exemptSubtotal !== undefined) {
        taxableSales += snap.taxableSubtotal;
        exemptSales += snap.exemptSubtotal;
      } else {
        // Legacy order: classify whole order by whether any tax was charged
        const orderTotal = parseFloat(o.subtotal || o.totalAmount || 0);
        if (parseFloat(o.taxAmount || 0) > 0) {
          taxableSales += orderTotal;
        } else {
          exemptSales += orderTotal;
        }
      }
    }
    const totalPlatformFees = allOrders.reduce((sum: number, o: any) => {
      const gross = parseFloat(o.subtotal || o.totalAmount || 0);
      return sum + parseFloat((gross * getPlatformFeePercent(gross) / 100).toFixed(2));
    }, 0);
    const netEarnings = Math.round((totalRevenue - totalPlatformFees) * 100) / 100;
    const avgOrderValue = allOrders.length > 0 ? totalRevenue / allOrders.length : 0;
    const customerMetrics = {
      newCustomers,
      returningCustomers,
      totalCustomers: newCustomers + returningCustomers,
      avgOrderValue: Math.round(avgOrderValue * 100) / 100,
    };

    const allReturns = await storage.getPosReturnsByBusiness(businessId);
    let filteredReturns = allReturns;
    if (startDate) {
      filteredReturns = filteredReturns.filter((r: any) => new Date(r.createdAt) >= startDate!);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filteredReturns = filteredReturns.filter((r: any) => new Date(r.createdAt) <= end);
    }
    const totalRefundAmount = filteredReturns.reduce((sum: number, r: any) => sum + parseFloat(r.refundAmount || 0), 0);
    const returnRate = allOrders.length > 0 ? (filteredReturns.length / allOrders.length) * 100 : 0;

    const reasonCodeCounts: Record<string, number> = { DEFECTIVE: 0, WRONG_ITEM: 0, CHANGED_MIND: 0, OTHER: 0 };
    const resolutionCounts: Record<string, number> = { WALLET: 0, STORE_CREDIT: 0, EXCHANGE: 0 };
    const returnedItemCounts: Record<string, { name: string; count: number; totalRefund: number }> = {};
    filteredReturns.forEach((ret: any) => {
      const code = ret.reasonCode || 'OTHER';
      reasonCodeCounts[code] = (reasonCodeCounts[code] || 0) + 1;
      const resType = ret.resolutionType || (ret.refundMethod === 'store_credit' ? 'STORE_CREDIT' : ret.refundMethod === 'exchange' ? 'EXCHANGE' : 'WALLET');
      resolutionCounts[resType] = (resolutionCounts[resType] || 0) + 1;
      if (ret.items && Array.isArray(ret.items)) {
        ret.items.forEach((item: any) => {
          const itemName = item.name || 'Unknown Item';
          if (!returnedItemCounts[itemName]) {
            returnedItemCounts[itemName] = { name: itemName, count: 0, totalRefund: 0 };
          }
          returnedItemCounts[itemName].count += item.quantity || 1;
          returnedItemCounts[itemName].totalRefund += parseFloat(item.price || 0) * (item.quantity || 1);
        });
      }
    });
    const reasonBreakdown = Object.entries(reasonCodeCounts).map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
    const resolutionBreakdown = Object.entries(resolutionCounts).map(([resolution, count]) => ({ resolution, count }));
    const topReturnedItems = Object.values(returnedItemCounts).sort((a, b) => b.count - a.count).slice(0, 10);

    const returnMetrics = {
      totalReturns: filteredReturns.length,
      totalRefundAmount: Math.round(totalRefundAmount * 100) / 100,
      returnRate: Math.round(returnRate * 100) / 100,
      reasonBreakdown,
      resolutionBreakdown,
      topReturnedItems,
    };

    const revenueByDate: Record<string, { date: string; revenue: number; orders: number }> = {};
    allOrders.forEach((order: any) => {
      const d = new Date(order.createdAt);
      const dateStr = d.toISOString().split('T')[0];
      if (!revenueByDate[dateStr]) {
        revenueByDate[dateStr] = { date: dateStr, revenue: 0, orders: 0 };
      }
      revenueByDate[dateStr].revenue += parseFloat(order.subtotal || order.totalAmount || 0);
      revenueByDate[dateStr].orders++;
    });
    const dailyRevenue = Object.values(revenueByDate).sort((a, b) => a.date.localeCompare(b.date));

    const revenueByWeek: Record<string, { week: string; revenue: number; orders: number }> = {};
    allOrders.forEach((order: any) => {
      const d = new Date(order.createdAt);
      const startOfWeek = new Date(d);
      startOfWeek.setDate(d.getDate() - d.getDay());
      const weekStr = startOfWeek.toISOString().split('T')[0];
      if (!revenueByWeek[weekStr]) {
        revenueByWeek[weekStr] = { week: weekStr, revenue: 0, orders: 0 };
      }
      revenueByWeek[weekStr].revenue += parseFloat(order.subtotal || order.totalAmount || 0);
      revenueByWeek[weekStr].orders++;
    });
    const weeklyRevenue = Object.values(revenueByWeek).sort((a, b) => a.week.localeCompare(b.week));

    const revenueByMonth: Record<string, { month: string; revenue: number; orders: number }> = {};
    allOrders.forEach((order: any) => {
      const d = new Date(order.createdAt);
      const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!revenueByMonth[monthStr]) {
        revenueByMonth[monthStr] = { month: monthStr, revenue: 0, orders: 0 };
      }
      revenueByMonth[monthStr].revenue += parseFloat(order.subtotal || order.totalAmount || 0);
      revenueByMonth[monthStr].orders++;
    });
    const monthlyRevenue = Object.values(revenueByMonth).sort((a, b) => a.month.localeCompare(b.month));

    let allFeeTransactions = await db
      .select({
        eventId: platformFeeTransactions.eventId,
        quantity: platformFeeTransactions.quantity,
        feeTotal: platformFeeTransactions.feeTotal,
        createdAt: platformFeeTransactions.createdAt,
      })
      .from(platformFeeTransactions)
      .where(eq(platformFeeTransactions.businessId, businessId));

    if (startDate) {
      allFeeTransactions = allFeeTransactions.filter(ft => new Date(ft.createdAt) >= startDate!);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      allFeeTransactions = allFeeTransactions.filter(ft => new Date(ft.createdAt) <= end);
    }

    const businessEvents = await storage.getEventsByBusiness(businessId);
    const eventMap = new Map(businessEvents.map((e: any) => [e.id, e]));

    const perEventMap: Record<number, { eventId: number; eventTitle: string; eventDate: string; ticketsSold: number; totalFees: number }> = {};
    allFeeTransactions.forEach(ft => {
      if (!perEventMap[ft.eventId]) {
        const ev = eventMap.get(ft.eventId) as Record<string, unknown> | undefined;
        perEventMap[ft.eventId] = {
          eventId: ft.eventId,
          eventTitle: (ev?.title as string) || `Event #${ft.eventId}`,
          eventDate: ev?.startDate ? new Date(ev.startDate as string).toISOString().split('T')[0] : '',
          ticketsSold: 0,
          totalFees: 0,
        };
      }
      perEventMap[ft.eventId].ticketsSold += Number(ft.quantity);
      perEventMap[ft.eventId].totalFees += parseFloat(String(ft.feeTotal));
    });

    const eventFeeBreakdown = Object.values(perEventMap).sort((a, b) => b.totalFees - a.totalFees);
    const totalEventFees = eventFeeBreakdown.reduce((s, e) => s + e.totalFees, 0);
    const totalEventTicketsSold = eventFeeBreakdown.reduce((s, e) => s + e.ticketsSold, 0);

    const eventFeeMetrics = {
      perEvent: eventFeeBreakdown.map(e => ({ ...e, totalFees: Math.round(e.totalFees * 100) / 100 })),
      totalFees: Math.round(totalEventFees * 100) / 100,
      totalTicketsSold: totalEventTicketsSold,
    };

    // Comparison period aggregation
    const allOrdersUnfiltered = await storage.getOrdersByBusinessId(businessId);
    const csEnd = compareEnd ? new Date(compareEnd) : null;
    if (csEnd) csEnd.setHours(23, 59, 59, 999);
    const compareOrders = allOrdersUnfiltered.filter((o: any) => {
      const d = new Date(o.createdAt);
      if (compareStart && d < compareStart) return false;
      if (csEnd && d > csEnd) return false;
      return true;
    });
    const cRevenue = compareOrders.reduce((sum: number, o: any) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0);
    const cFees = compareOrders.reduce((sum: number, o: any) => {
      const g = parseFloat(o.subtotal || o.totalAmount || 0);
      return sum + parseFloat((g * getPlatformFeePercent(g) / 100).toFixed(2));
    }, 0);
    const cNetEarnings = Math.round((cRevenue - cFees) * 100) / 100;
    const cAvgOrderValue = compareOrders.length > 0 ? Math.round((cRevenue / compareOrders.length) * 100) / 100 : 0;
    const cCustomers = new Set(compareOrders.map((o: any) => o.userId).filter(Boolean)).size;

    const comparison = {
      totalOrders: compareOrders.length,
      totalRevenue: Math.round(cRevenue * 100) / 100,
      netEarnings: cNetEarnings,
      totalCustomers: cCustomers,
      avgOrderValue: cAvgOrderValue,
      periodStart: compareStart ? compareStart.toISOString().split('T')[0] : null,
      periodEnd: compareEnd ? compareEnd.toISOString().split('T')[0] : null,
    };

    return res.json({
      topItemsByRevenue,
      topItemsByQuantity,
      peakHours,
      peakDays,
      customerMetrics,
      returnMetrics,
      revenueTrend: { daily: dailyRevenue, weekly: weeklyRevenue, monthly: monthlyRevenue },
      totalOrders: allOrders.length,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalTaxCollected: Math.round(totalTaxCollected * 100) / 100,
      taxableSales: Math.round(taxableSales * 100) / 100,
      exemptSales: Math.round(exemptSales * 100) / 100,
      totalPlatformFees: Math.round(totalPlatformFees * 100) / 100,
      netEarnings,
      eventFeeMetrics,
      comparison,
    });
  } catch (error) {
    logRouteError('Error fetching business analytics', error, req);
    return res.status(500).json({ error: 'Failed to fetch business analytics' });
  }
});

}
