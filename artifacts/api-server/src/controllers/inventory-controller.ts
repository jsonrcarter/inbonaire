import { Request, Response } from 'express';
import { storage } from '../storage';
import type { IStorage } from '../storage';
import { InsertInventoryItem, InsertInventoryTransaction, InventoryTransaction } from '@workspace/db';
import { z } from 'zod/v4';
import { logger } from '../logger';

// Validate inventory item input
const inventoryItemSchema = z.object({
  businessId: z.number(),
  name: z.string().min(1, "Name is required"),
  category: z.enum(['COFFEE', 'BEVERAGES', 'FOOD', 'MERCHANDISE', 'CLEANING', 'OFFICE', 'INGREDIENTS', 'EQUIPMENT', 'PACKAGING', 'OTHER']).optional().default('OTHER'),
  currentStock: z.number().int().optional().default(0),
  minStockThreshold: z.number().int().optional().default(5),
  unit: z.string().optional().nullable(),
  supplier: z.string().optional().nullable(),
  supplierId: z.number().int().optional().nullable(),
  sku: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  sellable: z.boolean().optional().default(false),
  ageRestricted: z.boolean().optional().default(false),
  minimumAge: z.number().int().optional().default(18),
  costPrice: z.string().optional().nullable(),
  sellPrice: z.string().optional().nullable(),
  price: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  lastRestockDate: z.coerce.date().optional().nullable()
});

// Validate inventory transaction input
const inventoryTransactionSchema = z.object({
  itemId: z.number(),
  businessId: z.number(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  transactionType: z.enum(['RESTOCK', 'CONSUMPTION', 'ADJUSTMENT', 'WASTE']),
  notes: z.string().optional(),
  reference: z.string().optional()
});

/**
 * Get all inventory items for a business
 */
export const getInventoryItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const items = await storage.getInventoryItems(businessId);
    res.status(200).json(items);
  } catch (error) {
    logger.error('Error fetching inventory items:', error);
    res.status(500).json({ error: 'Failed to fetch inventory items' });
  }
};

/**
 * Get a specific inventory item
 */
export const getInventoryItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    const itemId = Number(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const item = await storage.getInventoryItem(businessId, itemId);
    
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }
    
    res.status(200).json(item);
  } catch (error) {
    logger.error('Error fetching inventory item:', error);
    res.status(500).json({ error: 'Failed to fetch inventory item' });
  }
};

/**
 * Create a new inventory item
 */
export const createInventoryItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const validationResult = inventoryItemSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    const itemData: InsertInventoryItem = validationResult.data;
    
    // Make sure the business exists
    const business = await storage.getBusiness(itemData.businessId);
    if (!business) {
      res.status(404).json({ error: 'Business not found' });
      return;
    }
    
    const newItem = await storage.createInventoryItem(itemData);

    // Log the event
    logger.info(`New inventory item created: ${newItem.name} for business ID ${newItem.businessId}`);

    // Broadcast real-time sync update
    const { syncManager } = await import('../sync-manager');
    syncManager.syncInventoryUpdated(newItem.businessId, { action: 'created', item: newItem });

    res.status(201).json(newItem);
  } catch (error) {
    logger.error('Error creating inventory item:', error);
    res.status(500).json({ error: 'Failed to create inventory item' });
  }
};

/**
 * Update an inventory item
 */
export const updateInventoryItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const itemId = Number(req.params.itemId);
    const businessId = Number(req.params.businessId);
    
    if (isNaN(itemId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    // Get the existing item
    const existingItem = await storage.getInventoryItem(businessId, itemId);
    if (!existingItem) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }
    
    // Validate the updated data
    const validationResult = inventoryItemSchema.partial().safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    const updateData = validationResult.data;
    
    // Track stock changes for potential transaction creation
    const oldStock = existingItem.currentStock;
    const newStock = updateData.currentStock;
    
    // Update the item
    const updatedItem = await storage.updateInventoryItem(itemId, updateData);

    // Sync linked product's inStock status based on inventory quantity
    // (Run BEFORE restock transaction so retry won't duplicate transactions)
    if (newStock !== undefined) {
      try {
        await storage.syncProductStockFromInventory(itemId, newStock);
      } catch (syncError) {
        logger.error(`Failed to sync product stock from inventory item ${itemId}: ${syncError}`);
        res.status(500).json({
          error: 'Inventory updated but product stock sync failed. Please retry the update.',
          item: updatedItem,
          syncError: syncError instanceof Error ? syncError.message : String(syncError)
        });
        return;
      }
    }

    // If stock increased, create a restock transaction
    if (newStock && oldStock && newStock > oldStock) {
      const stockDifference = newStock - oldStock;
      await (storage as unknown as IStorage).createInventoryTransaction({
        itemId: itemId,
        businessId: businessId,
        quantity: stockDifference,
        transactionType: 'RESTOCK',
        notes: 'Automatic restock transaction from inventory update',
        performedBy: (req as any).user?.id
      });
    }

    // Broadcast real-time sync update
    const { syncManager } = await import('../sync-manager');
    syncManager.syncInventoryUpdated(businessId, { action: 'updated', item: updatedItem });

    res.status(200).json(updatedItem);
  } catch (error) {
    logger.error('Error updating inventory item:', error);
    res.status(500).json({ error: 'Failed to update inventory item' });
  }
};

/**
 * Delete an inventory item
 */
export const deleteInventoryItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const itemId = Number(req.params.itemId);
    const businessId = Number(req.params.businessId);
    
    if (isNaN(itemId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const success = await storage.deleteInventoryItem(businessId, itemId);

    if (!success) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }

    // Broadcast real-time sync update
    const { syncManager } = await import('../sync-manager');
    syncManager.syncInventoryUpdated(businessId, { action: 'deleted', itemId });

    res.status(204).send();
  } catch (error) {
    logger.error('Error deleting inventory item:', error);
    res.status(500).json({ error: 'Failed to delete inventory item' });
  }
};

/**
 * Get inventory transactions for an item
 */
export const getInventoryTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const itemId = Number(req.params.itemId);
    const businessId = Number(req.params.businessId);
    
    if (isNaN(itemId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const transactions = await (storage as unknown as IStorage).getInventoryTransactions(businessId, itemId);
    res.status(200).json(transactions);
  } catch (error) {
    logger.error('Error fetching inventory transactions:', error);
    res.status(500).json({ error: 'Failed to fetch inventory transactions' });
  }
};

/**
 * Create a new inventory transaction
 */
export const createInventoryTransaction = async (req: Request, res: Response): Promise<void> => {
  try {
    const validationResult = inventoryTransactionSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    const transactionData: InsertInventoryTransaction = validationResult.data;
    
    // Check if the item exists
    const item = await storage.getInventoryItem(transactionData.businessId, transactionData.itemId);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }
    
    // For consumption or waste, ensure there's enough stock
    if (
      (transactionData.transactionType === 'CONSUMPTION' || 
       transactionData.transactionType === 'WASTE') && 
      (item.currentStock ?? 0) < transactionData.quantity
    ) {
      res.status(400).json({ 
        error: 'Insufficient stock',
        currentStock: item.currentStock,
        requestedQuantity: transactionData.quantity
      });
      return;
    }
    
    // Add user info if authenticated
    if ((req as any).user?.id) {
      transactionData.performedBy = (req as any).user.id;
    }
    
    const newTransaction = await (storage as unknown as IStorage).createInventoryTransaction(transactionData);
    
    res.status(201).json(newTransaction);
  } catch (error) {
    logger.error('Error creating inventory transaction:', error);
    res.status(500).json({ error: 'Failed to create inventory transaction' });
  }
};

/**
 * Get low stock items
 */
export const getLowStockItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const allItems = await storage.getInventoryItems(businessId);
    
    // Filter items below their threshold
    const lowStockItems = allItems.filter(item => 
      (item.currentStock ?? 0) <= (item.minStockThreshold ?? 5)
    );
    
    res.status(200).json(lowStockItems);
  } catch (error) {
    logger.error('Error fetching low stock items:', error);
    res.status(500).json({ error: 'Failed to fetch low stock items' });
  }
};

/**
 * Get inventory stats for a business
 */
export const getInventoryStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const items = await storage.getInventoryItems(businessId);
    
    const totalItems = items.length;
    const totalValue = items.reduce((sum, item) => {
      const price = item.price ? parseFloat(item.price) : 0;
      const stock = item.currentStock ?? 0;
      return sum + (price * stock);
    }, 0);
    const lowStockItems = items.filter(item => 
      (item.currentStock ?? 0) <= (item.minStockThreshold ?? 5)).length;
    const outOfStockItems = items.filter(item => 
      (item.currentStock ?? 0) === 0).length;
    const itemsByCategory = items.reduce((acc, item) => {
      const categoryStr = typeof item.category === 'string' ? item.category : 'OTHER';
      acc[categoryStr] = (acc[categoryStr] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    res.status(200).json({
      totalItems,
      totalValue,
      lowStockItems,
      outOfStockItems,
      itemsByCategory
    });
  } catch (error) {
    logger.error('Error calculating inventory statistics:', error);
    res.status(500).json({ error: 'Failed to calculate inventory statistics' });
  }
};

function computeConsumptionAnalytics(
  transactions: InventoryTransaction[],
  windowDays: number = 30
): Map<number, { consumptionRate: number; trend: 'rising' | 'stable' | 'declining' }> {
  const now = new Date();
  const halfWindow = Math.floor(windowDays / 2);
  const midPoint = new Date(now.getTime() - halfWindow * 24 * 60 * 60 * 1000);
  const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

  const itemMap = new Map<number, { recentTotal: number; recentDays: number; priorTotal: number; priorDays: number }>();

  for (const tx of transactions) {
    const isConsumptionType = tx.transactionType === 'CONSUMPTION' || tx.transactionType === 'WASTE';
    const isNegativeAdjustment = tx.transactionType === 'ADJUSTMENT' && tx.quantity < 0;
    if (!isConsumptionType && !isNegativeAdjustment) continue;
    const txDate = tx.transactionDate ? new Date(tx.transactionDate) : (tx.createdAt ? new Date(tx.createdAt) : null);
    if (!txDate || txDate < windowStart) continue;

    if (!itemMap.has(tx.itemId)) {
      itemMap.set(tx.itemId, { recentTotal: 0, recentDays: halfWindow, priorTotal: 0, priorDays: windowDays - halfWindow });
    }
    const entry = itemMap.get(tx.itemId)!;
    const qty = Math.abs(tx.quantity);

    if (txDate >= midPoint) {
      entry.recentTotal += qty;
    } else {
      entry.priorTotal += qty;
    }
  }

  const result = new Map<number, { consumptionRate: number; trend: 'rising' | 'stable' | 'declining' }>();

  for (const [itemId, data] of itemMap.entries()) {
    const recentRate = data.recentDays > 0 ? data.recentTotal / data.recentDays : 0;
    const priorRate = data.priorDays > 0 ? data.priorTotal / data.priorDays : 0;
    const overallRate = windowDays > 0 ? (data.recentTotal + data.priorTotal) / windowDays : 0;

    let trend: 'rising' | 'stable' | 'declining' = 'stable';
    if (priorRate > 0) {
      const changeRatio = (recentRate - priorRate) / priorRate;
      if (changeRatio > 0.15) trend = 'rising';
      else if (changeRatio < -0.15) trend = 'declining';
    } else if (recentRate > 0) {
      trend = 'rising';
    }

    result.set(itemId, {
      consumptionRate: Math.round(overallRate * 100) / 100,
      trend
    });
  }

  return result;
}

export const getInventoryAnalytics = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);

    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }

    const windowDays = 30;
    const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
    const transactions = await (storage as unknown as IStorage).getInventoryTransactionsByBusiness(businessId, since);
    const analytics = computeConsumptionAnalytics(transactions, windowDays);

    const result: Record<number, { consumptionRate: number; trend: string }> = {};
    for (const [itemId, data] of analytics.entries()) {
      result[itemId] = data;
    }

    res.status(200).json(result);
  } catch (error) {
    logger.error('Error computing inventory analytics:', error);
    res.status(500).json({ error: 'Failed to compute inventory analytics' });
  }
};