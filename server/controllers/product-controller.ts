import { Request, Response } from 'express';
import { storage } from '../storage';
import { logger } from '../logger';
import { z } from 'zod';
import { insertProductSchema } from '@shared/schema';
import { syncManager } from '../sync-manager';

// Product validation schema
const productSchema = z.object({
  businessId: z.number(),
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  price: z.string().refine((val) => !isNaN(Number(val)) && Number(val) >= 0, "Price must be a valid non-negative number"),
  imageUrl: z.string().optional().nullable(),
  category: z.string().optional(),
  sku: z.string().optional().nullable(),
  stockQuantity: z.number().int().optional().default(0),
  lowStockThreshold: z.number().int().optional().default(5),
  inStock: z.boolean().default(true),
  tags: z.array(z.string()).optional(),
  variants: z.array(z.any()).optional(),
  enableSizeOptions: z.boolean().default(false),
  availableSizes: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().optional().default(999),
  createInventoryItem: z.boolean().optional().default(false) // Signal to auto-create inventory item
});

// Product update schema (partial)
const updateProductSchema = productSchema.partial().omit({ businessId: true });

/**
 * Get all products for a business
 */
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const products = await storage.getProducts(businessId);
    res.status(200).json(products);
  } catch (error) {
    logger.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
};

/**
 * Get a specific product by ID
 */
export const getProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    const productId = Number(req.params.productId);
    
    if (isNaN(businessId) || isNaN(productId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const product = await storage.getProduct(businessId, productId);
    
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    res.status(200).json(product);
  } catch (error) {
    logger.error('Error fetching product:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
};

/**
 * Create a new product
 */
export const createProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const validationResult = productSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    const productData = validationResult.data;
    const { createInventoryItem: shouldCreateInventory, ...productFields } = productData;
    
    // Verify business exists and user has permission
    const business = await storage.getBusiness(productFields.businessId);
    if (!business) {
      res.status(404).json({ error: 'Business not found' });
      return;
    }
    
    // Only allow SHOP/RETAIL businesses to create products
    if (business.businessType !== 'SHOP') {
      res.status(400).json({ error: 'Products can only be created for retail businesses' });
      return;
    }
    
    let inventoryItemId: number | undefined;
    
    // Auto-create linked inventory item if requested
    if (shouldCreateInventory) {
      try {
        const inventoryItem = await storage.createInventoryItem({
          businessId: productFields.businessId,
          name: productFields.name,
          category: 'OTHER',
          currentStock: productFields.stockQuantity || 0,
          minStockThreshold: productFields.lowStockThreshold || 5,
          sku: productFields.sku || null,
          price: productFields.price,
          imageUrl: productFields.imageUrl || null,
        });
        inventoryItemId = inventoryItem.id;
        logger.info(`Auto-created inventory item ID ${inventoryItemId} for product: ${productFields.name}`);
      } catch (invError) {
        logger.warn(`Failed to auto-create inventory item: ${invError}`);
        // Continue without inventory item - product can still be created
      }
    }
    
    // Create product with linked inventory item ID if created
    const newProduct = await storage.createProduct({
      ...productFields,
      inventoryItemId,
    });
    
    logger.info(`New product created: ${newProduct.name} for business ID ${newProduct.businessId}`);
    
    // Sync product creation via WebSocket
    syncManager.syncProductCreated(newProduct.businessId, newProduct);
    
    res.status(201).json(newProduct);
  } catch (error) {
    logger.error('Error creating product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
};

/**
 * Update an existing product
 */
export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const productId = Number(req.params.productId);
    const businessId = Number(req.params.businessId);
    
    if (isNaN(productId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    // Verify product exists
    const existingProduct = await storage.getProduct(businessId, productId);
    if (!existingProduct) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    // Validate update data
    const validationResult = updateProductSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    const updateData = validationResult.data;
    
    // Update the product
    const updatedProduct = await storage.updateProduct(productId, updateData);
    
    logger.info(`Product updated: ${updatedProduct.name} (ID: ${productId})`);
    
    // Sync product update via WebSocket
    syncManager.syncProductUpdated(businessId, updatedProduct);
    
    res.status(200).json(updatedProduct);
  } catch (error) {
    logger.error('Error updating product:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
};

/**
 * Delete a product
 */
export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const productId = Number(req.params.productId);
    const businessId = Number(req.params.businessId);
    
    if (isNaN(productId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const success = await storage.deleteProduct(businessId, productId);
    
    if (!success) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    logger.info(`Product deleted: ID ${productId} from business ${businessId}`);
    
    res.status(204).send();
  } catch (error) {
    logger.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
};

/**
 * Get products by category for a business
 */
export const getProductsByCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId);
    const category = req.params.category;
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const products = await storage.getProductsByCategory(businessId, category);
    res.status(200).json(products);
  } catch (error) {
    logger.error('Error fetching products by category:', error);
    res.status(500).json({ error: 'Failed to fetch products by category' });
  }
};

/**
 * Update product stock quantity
 */
export const updateProductStock = async (req: Request, res: Response): Promise<void> => {
  try {
    const productId = Number(req.params.productId);
    const businessId = Number(req.params.businessId);
    const { stockQuantity, inStock } = req.body;
    
    if (isNaN(productId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    if (typeof stockQuantity !== 'number' || stockQuantity < 0) {
      res.status(400).json({ error: 'Invalid stock quantity' });
      return;
    }
    
    // Verify product exists
    const existingProduct = await storage.getProduct(businessId, productId);
    if (!existingProduct) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    const updatedProduct = await storage.updateProduct(productId, {
      stockQuantity,
      inStock: inStock !== undefined ? inStock : stockQuantity > 0
    });
    
    logger.info(`Product stock updated: ${updatedProduct.name} - Stock: ${stockQuantity}`);
    
    res.status(200).json(updatedProduct);
  } catch (error) {
    logger.error('Error updating product stock:', error);
    res.status(500).json({ error: 'Failed to update product stock' });
  }
};