import { Request, Response } from "express";
import { db } from "../db";
import { 
  inventoryItems, 
  inventoryTransactions, 
  insertInventoryItemSchema,
  insertInventoryTransactionSchema
} from "../../shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { ZodError } from "zod";
import { logger } from "../logger";

/**
 * Get all inventory items for a business
 */
export const getInventoryItems = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    
    if (isNaN(businessId)) {
      return res.status(400).json({ error: "Invalid business ID" });
    }
    
    const items = await db.select().from(inventoryItems)
      .where(eq(inventoryItems.businessId, businessId))
      .orderBy(desc(inventoryItems.updatedAt));
    
    return res.status(200).json(items);
  } catch (error) {
    logger.error("Error fetching inventory items:", error);
    return res.status(500).json({ error: "Failed to fetch inventory items" });
  }
};

/**
 * Get a specific inventory item by ID
 */
export const getInventoryItem = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    const itemId = parseInt(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid ID parameter" });
    }
    
    const [item] = await db.select().from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      );
    
    if (!item) {
      return res.status(404).json({ error: "Inventory item not found" });
    }
    
    return res.status(200).json(item);
  } catch (error) {
    logger.error("Error fetching inventory item:", error);
    return res.status(500).json({ error: "Failed to fetch inventory item" });
  }
};

/**
 * Create a new inventory item
 */
export const createInventoryItem = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    
    if (isNaN(businessId)) {
      return res.status(400).json({ error: "Invalid business ID" });
    }
    
    // Validate request body
    const validatedData = insertInventoryItemSchema.parse({
      ...req.body,
      businessId
    });
    
    // Insert into database
    const [newItem] = await db.insert(inventoryItems)
      .values(validatedData)
      .returning();
    
    logger.info(`Inventory item created: ${newItem.id}`);
    return res.status(201).json(newItem);
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ 
        error: "Validation failed", 
        details: error.errors 
      });
    }
    
    logger.error("Error creating inventory item:", error);
    return res.status(500).json({ error: "Failed to create inventory item" });
  }
};

/**
 * Update an existing inventory item
 */
export const updateInventoryItem = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    const itemId = parseInt(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid ID parameter" });
    }
    
    // Verify item exists and belongs to this business
    const [existingItem] = await db.select().from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      );
    
    if (!existingItem) {
      return res.status(404).json({ error: "Inventory item not found" });
    }
    
    // Check if stock is being updated, to potentially create a transaction
    const oldStock = existingItem.currentStock;
    const newStock = req.body.currentStock !== undefined 
      ? parseInt(req.body.currentStock) 
      : oldStock;
    
    // Validate update data
    const validatedData = insertInventoryItemSchema.partial().parse({
      ...req.body,
      businessId
    });
    
    // Update the item
    const [updatedItem] = await db.update(inventoryItems)
      .set({
        ...validatedData,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      )
      .returning();
    
    // If stock changed, create a transaction record
    if (newStock !== oldStock && req.user?.id) {
      const stockChange = newStock - oldStock;
      const transactionType = stockChange > 0 ? 'RESTOCK' : 'CONSUMPTION';
      
      await db.insert(inventoryTransactions).values({
        itemId,
        businessId,
        quantity: Math.abs(stockChange),
        transactionType,
        performedBy: req.user.id,
        notes: req.body.transactionNotes || `Stock ${stockChange > 0 ? 'increased' : 'decreased'} from ${oldStock} to ${newStock}`
      });
      
      logger.info(`Inventory transaction recorded for item ${itemId}: ${stockChange}`);
    }
    
    logger.info(`Inventory item updated: ${itemId}`);
    return res.status(200).json(updatedItem);
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ 
        error: "Validation failed", 
        details: error.errors 
      });
    }
    
    logger.error("Error updating inventory item:", error);
    return res.status(500).json({ error: "Failed to update inventory item" });
  }
};

/**
 * Delete an inventory item
 */
export const deleteInventoryItem = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    const itemId = parseInt(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid ID parameter" });
    }
    
    // Verify item exists and belongs to this business
    const [existingItem] = await db.select().from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      );
    
    if (!existingItem) {
      return res.status(404).json({ error: "Inventory item not found" });
    }
    
    // Delete the item
    await db.delete(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      );
    
    logger.info(`Inventory item deleted: ${itemId}`);
    return res.status(200).json({ success: true, message: "Inventory item deleted successfully" });
  } catch (error) {
    logger.error("Error deleting inventory item:", error);
    return res.status(500).json({ error: "Failed to delete inventory item" });
  }
};

/**
 * Get inventory transactions for an item
 */
export const getInventoryTransactions = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    const itemId = parseInt(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid ID parameter" });
    }
    
    const transactions = await db.select().from(inventoryTransactions)
      .where(
        and(
          eq(inventoryTransactions.itemId, itemId),
          eq(inventoryTransactions.businessId, businessId)
        )
      )
      .orderBy(desc(inventoryTransactions.transactionDate));
    
    return res.status(200).json(transactions);
  } catch (error) {
    logger.error("Error fetching inventory transactions:", error);
    return res.status(500).json({ error: "Failed to fetch inventory transactions" });
  }
};

/**
 * Create an inventory transaction (manual adjustment, restock, consumption)
 */
export const createInventoryTransaction = async (req: Request, res: Response) => {
  try {
    const businessId = parseInt(req.params.businessId);
    const itemId = parseInt(req.params.itemId);
    
    if (isNaN(businessId) || isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid ID parameter" });
    }
    
    // Verify item exists
    const [item] = await db.select().from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, itemId),
          eq(inventoryItems.businessId, businessId)
        )
      );
    
    if (!item) {
      return res.status(404).json({ error: "Inventory item not found" });
    }
    
    // Validate transaction data
    const validatedData = insertInventoryTransactionSchema.parse({
      ...req.body,
      itemId,
      businessId,
      performedBy: req.user?.id
    });
    
    // Update item stock based on transaction type
    let stockChange = validatedData.quantity;
    if (validatedData.transactionType === "CONSUMPTION" || 
        validatedData.transactionType === "WASTE") {
      stockChange = -stockChange;
    }
    
    const newStock = Math.max(0, item.currentStock + stockChange);
    
    // Begin transaction
    const [transaction, updatedItem] = await db.transaction(async (tx) => {
      // Insert transaction record
      const [newTransaction] = await tx.insert(inventoryTransactions)
        .values(validatedData)
        .returning();
      
      // Update item stock
      const [updated] = await tx.update(inventoryItems)
        .set({ 
          currentStock: newStock,
          lastRestockDate: validatedData.transactionType === "RESTOCK" 
            ? new Date() 
            : item.lastRestockDate,
          updatedAt: new Date()
        })
        .where(eq(inventoryItems.id, itemId))
        .returning();
      
      return [newTransaction, updated];
    });
    
    logger.info(`Inventory transaction created: ${transaction.id}`);
    return res.status(201).json({
      transaction,
      item: updatedItem
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ 
        error: "Validation failed", 
        details: error.errors 
      });
    }
    
    logger.error("Error creating inventory transaction:", error);
    return res.status(500).json({ error: "Failed to create inventory transaction" });
  }
};