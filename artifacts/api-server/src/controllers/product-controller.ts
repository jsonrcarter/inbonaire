import { Request, Response } from 'express';
import { storage } from '../storage';
import { logger } from '../logger';
import { z } from 'zod/v4';
import { insertProductSchema, insertProductCategorySchema } from '@workspace/db';
import { syncManager } from '../sync-manager';
import { deleteFirebaseStorageFile } from '../firebase';
import { deleteObjectStorageFile } from '../cloud-storage';

// Product Category validation schema
const productCategorySchema = z.object({
  businessId: z.number(),
  name: z.string().min(1, "Category name is required").max(50, "Category name must be 50 characters or less"),
  displayOrder: z.number().int().optional().default(0),
  isAgeRestricted: z.boolean().optional().default(false),
  minimumAge: z.number().int().min(1).max(99).optional().default(18),
});

// Max categories per business
const MAX_CATEGORIES_PER_BUSINESS = 4;

// Size variant schema for products with size options
const sizeVariantSchema = z.object({
  name: z.string(),
  price: z.number().min(0),
  quantity: z.number().int().min(0).default(0),
});

// Product validation schema
const productSchema = z.object({
  businessId: z.number(),
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  price: z.string().refine((val) => !isNaN(Number(val)) && Number(val) >= 0, "Price must be a valid non-negative number"),
  imageUrl: z.string().optional().nullable(),
  imageUrls: z.array(z.string()).max(4).optional(),
  category: z.string().optional(),
  productCategoryId: z.number().int().optional().nullable(),
  sku: z.string().optional().nullable(),
  stockQuantity: z.number().int().optional().default(0),
  lowStockThreshold: z.number().int().optional().default(5),
  inStock: z.boolean().default(true),
  tags: z.array(z.string()).optional(),
  variants: z.any().optional(),
  enableSizeOptions: z.boolean().default(false),
  availableSizes: z.union([
    z.array(z.string()),
    z.array(sizeVariantSchema),
  ]).optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().optional().default(999),
  isAgeRestricted: z.boolean().default(false),
  minimumAge: z.number().int().min(1).max(99).optional().default(18),
  createInventoryItem: z.boolean().optional().default(false),
  taxCategory: z.enum(['TAXABLE', 'EXEMPT']).optional().default('TAXABLE'),
  thumbnailUrl: z.string().optional().nullable()
});

// Product update schema (partial)
const updateProductSchema = productSchema.partial().omit({ businessId: true });

/**
 * Get all products for a business
 */
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    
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
    const businessId = Number(req.params.businessId as string);
    const productId = Number(req.params.productId as string);
    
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
    const { createInventoryItem: shouldCreateInventory, imageUrls, isAgeRestricted, minimumAge, ...productFields } = productData;
    
    let resolvedAgeRestricted = isAgeRestricted || false;
    let resolvedMinimumAge = minimumAge || 18;
    
    // Apply category-level age restriction defaults only when isAgeRestricted
    // was not explicitly provided in the request body
    if (req.body.isAgeRestricted === undefined && productFields.productCategoryId) {
      try {
        const categories = await storage.getProductCategories(productFields.businessId);
        const category = categories.find(c => c.id === productFields.productCategoryId);
        if (category?.isAgeRestricted) {
          resolvedAgeRestricted = true;
          resolvedMinimumAge = category.minimumAge || 18;
        }
      } catch {
        // Continue without category defaults
      }
    }
    
    const ageRestrictionFields = {
      isAgeRestricted: resolvedAgeRestricted,
      minimumAge: resolvedAgeRestricted ? resolvedMinimumAge : 18,
    };
    
    // Handle imageUrls: store in variants object, use first as primary imageUrl
    if (imageUrls && imageUrls.length > 0) {
      productFields.imageUrl = productFields.imageUrl || imageUrls[0];
      const existingVariants = (productFields.variants && typeof productFields.variants === 'object' && !Array.isArray(productFields.variants)) 
        ? productFields.variants 
        : {};
      productFields.variants = { ...existingVariants, imageUrls: imageUrls.slice(0, 4) } as any;
    }
    
    // Verify business exists and user has permission
    const business = await storage.getBusiness(productFields.businessId);
    if (!business) {
      res.status(404).json({ error: 'Business not found' });
      return;
    }
    
    // Allow all business types to create products (beta)
    
    let inventoryItemId: number | undefined;
    let inventoryWarning: string | undefined;
    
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
        inventoryWarning = 'Product saved, but inventory tracking could not be linked. You can add it manually from the Inventory section.';
      }
    }
    
    const newProduct = await storage.createProduct({
      ...productFields,
      ...ageRestrictionFields,
      inventoryItemId,
    });
    
    logger.info(`New product created: ${newProduct.name} for business ID ${newProduct.businessId}`);
    
    // Sync product creation via WebSocket
    syncManager.syncProductCreated(newProduct.businessId, newProduct);
    
    res.status(201).json({ ...newProduct, ...(inventoryWarning ? { inventoryWarning } : {}) });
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
    const productId = Number(req.params.productId as string);
    const businessId = Number(req.params.businessId as string);
    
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
    
    const { imageUrls: updateImageUrls, ...rawUpdateFields } = validationResult.data;
    
    const updatePayload: Record<string, unknown> = { ...rawUpdateFields };
    
    if (rawUpdateFields.isAgeRestricted !== undefined) {
      updatePayload.isAgeRestricted = rawUpdateFields.isAgeRestricted;
      updatePayload.minimumAge = rawUpdateFields.isAgeRestricted ? (rawUpdateFields.minimumAge || 18) : 18;
    }
    
    // Handle imageUrls for update
    if (updateImageUrls && updateImageUrls.length > 0) {
      updatePayload.imageUrl = updatePayload.imageUrl || updateImageUrls[0];
      const existingVariants = (updatePayload.variants && typeof updatePayload.variants === 'object' && !Array.isArray(updatePayload.variants)) 
        ? updatePayload.variants 
        : ((existingProduct as any).variants && typeof (existingProduct as any).variants === 'object' && !Array.isArray((existingProduct as any).variants))
          ? (existingProduct as any).variants
          : {};
      updatePayload.variants = { ...(existingVariants as object), imageUrls: updateImageUrls.slice(0, 4) };
    }
    
    // Update the product
    const updatedProduct = await storage.updateProduct(productId, updatePayload);
    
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
    const productId = Number(req.params.productId as string);
    const businessId = Number(req.params.businessId as string);
    
    if (isNaN(productId) || isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    // Fetch before deleting so we can clean up storage files
    const existing = await storage.getProduct(businessId, productId);
    
    const success = await storage.deleteProduct(businessId, productId);
    
    if (!success) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    logger.info(`Product deleted: ID ${productId} from business ${businessId}`);
    
    res.status(204).send();

    // Clean up associated images from cloud storage (best-effort, after response)
    if (existing) {
      const imageUrls: string[] = [];
      if (existing.imageUrl) imageUrls.push(existing.imageUrl);
      const variants = existing.variants as any;
      if (variants?.imageUrls && Array.isArray(variants.imageUrls)) {
        imageUrls.push(...variants.imageUrls);
      }
      for (const url of imageUrls) {
        deleteFirebaseStorageFile(url).catch(() => {});
        deleteObjectStorageFile(url).catch(() => {});
      }
    }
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
    const businessId = Number(req.params.businessId as string);
    const category = req.params.category as string;
    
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
    const productId = Number(req.params.productId as string);
    const businessId = Number(req.params.businessId as string);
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

// ===== Product Category CRUD Operations =====

/**
 * Get all product categories for a business
 */
export const getProductCategories = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const categories = await storage.getProductCategories(businessId);
    res.status(200).json(categories);
  } catch (error) {
    logger.error('Error fetching product categories:', error);
    res.status(500).json({ error: 'Failed to fetch product categories' });
  }
};

/**
 * Create a new product category (max 4 per business)
 */
export const createProductCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    
    if (isNaN(businessId)) {
      res.status(400).json({ error: 'Invalid business ID' });
      return;
    }
    
    const validationResult = productCategorySchema.safeParse({
      ...req.body,
      businessId
    });
    
    if (!validationResult.success) {
      res.status(400).json({ errors: validationResult.error.format() });
      return;
    }
    
    // Check existing category count (max 4)
    const existingCategories = await storage.getProductCategories(businessId);
    if (existingCategories.length >= MAX_CATEGORIES_PER_BUSINESS) {
      res.status(400).json({ error: `Maximum ${MAX_CATEGORIES_PER_BUSINESS} categories allowed per business` });
      return;
    }
    
    // Check for duplicate name
    const duplicateName = existingCategories.find(
      c => c.name.toLowerCase() === validationResult.data.name.toLowerCase()
    );
    if (duplicateName) {
      res.status(400).json({ error: 'A category with this name already exists' });
      return;
    }
    
    const categoryData = validationResult.data;
    const newCategory = await storage.createProductCategory(categoryData);
    
    logger.info(`Product category created: ${newCategory.name} for business ${businessId}`);
    res.status(201).json(newCategory);
  } catch (error) {
    logger.error('Error creating product category:', error);
    res.status(500).json({ error: 'Failed to create product category' });
  }
};

/**
 * Update a product category
 */
export const updateProductCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    const categoryId = Number(req.params.categoryId as string);
    
    if (isNaN(businessId) || isNaN(categoryId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    const { name, displayOrder, isAgeRestricted, minimumAge } = req.body;
    
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      res.status(400).json({ error: 'Category name cannot be empty' });
      return;
    }
    
    // Check for duplicate name if updating name
    if (name) {
      const existingCategories = await storage.getProductCategories(businessId);
      const duplicateName = existingCategories.find(
        c => c.id !== categoryId && c.name.toLowerCase() === name.toLowerCase()
      );
      if (duplicateName) {
        res.status(400).json({ error: 'A category with this name already exists' });
        return;
      }
    }
    
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name.trim();
    if (displayOrder !== undefined) updateData.displayOrder = displayOrder;
    if (isAgeRestricted !== undefined) {
      updateData.isAgeRestricted = isAgeRestricted;
      updateData.minimumAge = isAgeRestricted ? (minimumAge || 18) : 18;
    }
    
    const updatedCategory = await storage.updateProductCategory(categoryId, businessId, updateData);
    
    if (!updatedCategory) {
      res.status(404).json({ error: 'Product category not found' });
      return;
    }
    
    logger.info(`Product category updated: ${updatedCategory.name}`);
    res.status(200).json(updatedCategory);
  } catch (error) {
    logger.error('Error updating product category:', error);
    res.status(500).json({ error: 'Failed to update product category' });
  }
};

/**
 * Delete a product category
 */
export const deleteProductCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    const categoryId = Number(req.params.categoryId as string);
    
    if (isNaN(businessId) || isNaN(categoryId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    // Remove category assignment from products in this category
    await storage.clearProductCategoryAssignments(categoryId, businessId);
    
    const deleted = await storage.deleteProductCategory(categoryId, businessId);
    
    if (!deleted) {
      res.status(404).json({ error: 'Product category not found' });
      return;
    }
    
    logger.info(`Product category deleted: ID ${categoryId}`);
    res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Error deleting product category:', error);
    res.status(500).json({ error: 'Failed to delete product category' });
  }
};

/**
 * Assign a product to a category
 */
export const assignProductToCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const businessId = Number(req.params.businessId as string);
    const productId = Number(req.params.productId as string);
    const { categoryId } = req.body;
    
    if (isNaN(businessId) || isNaN(productId)) {
      res.status(400).json({ error: 'Invalid ID parameters' });
      return;
    }
    
    // Allow null/undefined to unassign from category
    const parsedCategoryId = categoryId ? Number(categoryId) : null;
    
    if (parsedCategoryId !== null && isNaN(parsedCategoryId)) {
      res.status(400).json({ error: 'Invalid category ID' });
      return;
    }
    
    // Verify category belongs to business if assigning
    if (parsedCategoryId !== null) {
      const categories = await storage.getProductCategories(businessId);
      const categoryExists = categories.find(c => c.id === parsedCategoryId);
      if (!categoryExists) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }
    }
    
    const updatedProduct = await storage.updateProductCategoryAssignment(productId, parsedCategoryId);
    
    if (!updatedProduct) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    logger.info(`Product ${productId} assigned to category ${parsedCategoryId}`);
    res.status(200).json(updatedProduct);
  } catch (error) {
    logger.error('Error assigning product to category:', error);
    res.status(500).json({ error: 'Failed to assign product to category' });
  }
};