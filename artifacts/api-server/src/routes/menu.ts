import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, menuItems, menuCategories, menuItemDietaryTags,
  userNotifications, platformConfig,
} from "@workspace/db";
import type { InsertBusinessCategory } from "@workspace/db";
import { eq, and, asc, desc, inArray, or, sql, ne, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { syncManager } from "../sync-manager";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { safeErrorMessage } from "../utils/errors";
import { z } from "zod";

// The dietary_tag Postgres enum is UPPER_SNAKE_CASE. Clients may send friendlier
// values like 'vegan' or 'gluten-free'; normalize them (uppercase, hyphens/spaces
// → underscores) and drop anything that isn't a valid enum value so a bad tag can
// never abort menu-item creation with an enum-violation 500.
const VALID_DIETARY_TAGS = new Set([
  'VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE', 'NUT_FREE', 'HALAL',
  'KOSHER', 'SPICY', 'ORGANIC', 'LOCAL', 'PESCATARIAN', 'HEALTHY',
]);

function normalizeDietaryTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const normalized = tags
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.trim().toUpperCase().replace(/[-\s]+/g, '_'))
    .filter((t) => VALID_DIETARY_TAGS.has(t));
  return Array.from(new Set(normalized));
}

export function registerMenuRoutes(app: Express): void {
  // Menu item management endpoints
  
  // Get all menu items for business owner
  app.get("/api/business/menu-items", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const userRole = req.user!.role;
      let businessId: number | null = null;

      if (req.query.businessId) {
        if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
          return res.status(403).json({ message: "Only admins can query other businesses" });
        }
        businessId = parseInt(req.query.businessId as string);
        if (isNaN(businessId) || businessId <= 0) {
          return res.status(400).json({ message: "Invalid business ID" });
        }
      } else {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (businessAccount) {
          businessId = businessAccount.businessId;
        } else if (userRole === 'ADMIN' || userRole === 'SUPERADMIN') {
          return res.json([]);
        } else {
          return res.status(404).json({ message: "Business account not found" });
        }
      }

      const menuItems = await storage.getMenuItemsByBusiness(businessId!);
      
      // Get dietary tags and category for each menu item
      const menuItemsWithDetails = await Promise.all(
        menuItems.map(async (item) => {
          const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
          const category = await storage.getMenuCategory(item.categoryId);
          return {
            ...item,
            categoryName: category?.name || 'Uncategorized',
            dietaryTags: dietaryTags.map(t => t.tag)
          };
        })
      );
      
      return res.json(menuItemsWithDetails);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      return res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  // Create menu item with dietary tags
  app.post("/api/business/menu-items", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {

    try {
      const userId = req.user!.id;
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const menuItemBodySchema = z.object({
        name: z.string().min(1, "Name is required").max(200, "Name too long"),
        price: z.union([z.string(), z.number()]).refine(val => {
          const num = typeof val === 'string' ? parseFloat(val) : val;
          return !isNaN(num) && num >= 0;
        }, "Price must be a non-negative number"),
        description: z.string().max(2000).optional().nullable(),
        category: z.string().min(1, "Category is required"),
        dietaryTags: z.array(z.string()).optional(),
        allergens: z.any().optional(),
        spiceLevel: z.any().optional(),
        calories: z.any().optional(),
        preparationTime: z.any().optional(),
        hasVideo: z.boolean().optional(),
        videoUrl: z.union([z.string().url(), z.literal('')]).optional().nullable(),
        imageUrl: z.string().optional().nullable(),
        imageId: z.any().optional().nullable(),
        isAvailable: z.boolean().optional(),
        isPopular: z.boolean().optional(),
        isSeasonal: z.boolean().optional(),
        isSpecial: z.boolean().optional(),
        priceKids: z.union([z.string(), z.number()]).optional().nullable(),
        priceSmall: z.union([z.string(), z.number()]).optional().nullable(),
        priceLarge: z.union([z.string(), z.number()]).optional().nullable(),
        sizeKidsAvailable: z.boolean().optional(),
        sizeSmallAvailable: z.boolean().optional(),
        sizeLargeAvailable: z.boolean().optional(),
        ingredients: z.any().optional().nullable(),
        availableQuantity: z.number().int().min(0).optional().nullable(),
        quantityMode: z.string().optional().nullable(),
        inventoryItemId: z.number().int().optional().nullable(),
        teamsSyncOverride: z.any().optional().nullable(),
        displayOrder: z.number().int().optional().nullable(),
        itemType: z.string().optional().nullable(),
        budgetEligible: z.boolean().optional().nullable(),
        prepStation: z.string().optional().nullable(),
        prepTimeMinutes: z.number().int().min(0).optional().nullable(),
        taxCategory: z.enum(['TAXABLE', 'EXEMPT']).optional().default('TAXABLE'),
        thumbnailUrl: z.string().optional().nullable(),
      });

      const parseResult = menuItemBodySchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: "Validation failed", errors: parseResult.error.flatten().fieldErrors });
      }

      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const { dietaryTags, category, allergens, spiceLevel, calories, preparationTime, hasVideo, videoUrl, ...rawData } = parseResult.data;

      if (!category || category.trim() === "") {
        return res.status(400).json({ message: "Category is required" });
      }

      let categoryId: number;
      const categories = await storage.getMenuCategoriesByBusiness(businessAccount.businessId);
      const existingCategory = categories.find((c: any) => c.name.toLowerCase() === category.toLowerCase());
      if (existingCategory) {
        categoryId = existingCategory.id;
      } else {
        const newCategory = await storage.createMenuCategory({
          businessId: businessAccount.businessId,
          name: category,
          displayOrder: STANDARD_CATEGORIES.indexOf(category) >= 0 ? STANDARD_CATEGORIES.indexOf(category) : 999
        });
        categoryId = newCategory.id;
      }

      const menuItemData = {
        name: rawData.name,
        description: rawData.description,
        price: rawData.price,
        priceKids: rawData.priceKids,
        priceSmall: rawData.priceSmall,
        priceLarge: rawData.priceLarge,
        imageId: rawData.imageId,
        imageUrl: rawData.imageUrl,
        isAvailable: rawData.isAvailable,
        isPopular: rawData.isPopular,
        isSeasonal: rawData.isSeasonal,
        isSpecial: rawData.isSpecial,
        sizeKidsAvailable: rawData.sizeKidsAvailable,
        sizeSmallAvailable: rawData.sizeSmallAvailable,
        sizeLargeAvailable: rawData.sizeLargeAvailable,
        ingredients: rawData.ingredients,
        availableQuantity: rawData.availableQuantity,
        quantityMode: rawData.quantityMode,
        inventoryItemId: rawData.inventoryItemId,
        teamsSyncOverride: rawData.teamsSyncOverride,
        displayOrder: rawData.displayOrder,
        itemType: rawData.itemType,
        budgetEligible: rawData.budgetEligible,
        prepStation: rawData.prepStation,
        prepTimeMinutes: rawData.prepTimeMinutes,
        taxCategory: rawData.taxCategory ?? 'TAXABLE',
        thumbnailUrl: rawData.thumbnailUrl,
        categoryId,
        businessId: businessAccount.businessId
      };

      const menuItem = await storage.createMenuItem(menuItemData as any);

      // Add dietary tags if provided (normalized to the dietary_tag enum)
      for (const tag of normalizeDietaryTags(dietaryTags)) {
        await storage.createMenuItemDietaryTag({
          menuItemId: menuItem.id,
          tag: tag as any
        });
      }

      // Get the tags for response
      const tags = await storage.getMenuItemDietaryTags(menuItem.id);

      // Sync menu item creation via WebSocket
      syncManager.syncMenuUpdated(businessAccount.businessId, menuItem);

      return res.status(201).json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      logRouteError('Error creating menu item', error, req);
      return res.status(500).json({ message: "Failed to create menu item" });
    }
  });

  // Update menu item with dietary tags
  app.put("/api/business/menu-items/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {

    try {
      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const menuItemId = parseInt(req.params.id as string);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid menu item ID" });

      // Verify the user owns the business that this menu item belongs to
      const userRole = req.user?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const itemToCheck = await storage.getMenuItem(menuItemId);
        if (!itemToCheck) return res.status(404).json({ message: "Menu item not found" });
        const businessForItem = await storage.getBusiness(itemToCheck.businessId);
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const isOwner = businessForItem?.ownerId === req.user!.id;
        const hasAccess = businessAccount && businessAccount.businessId === itemToCheck.businessId;
        if (!isOwner && !hasAccess) {
          return res.status(403).json({ message: "Not authorized to edit this menu item" });
        }
      }

      const { dietaryTags, category, allergens, spiceLevel, calories, preparationTime, hasVideo, videoUrl, ...rawData } = req.body;

      const updateData: any = {};
      const allowedFields = [
        'name', 'description', 'price', 'priceKids', 'priceSmall', 'priceLarge',
        'imageId', 'imageUrl', 'isAvailable', 'isPopular', 'isSeasonal', 'isSpecial',
        'sizeKidsAvailable', 'sizeSmallAvailable', 'sizeLargeAvailable', 'ingredients',
        'availableQuantity', 'quantityMode', 'inventoryItemId', 'teamsSyncOverride',
        'displayOrder', 'itemType', 'budgetEligible', 'prepStation', 'prepTimeMinutes',
        'taxCategory', 'thumbnailUrl'
      ];
      for (const field of allowedFields) {
        if (rawData[field] !== undefined) {
          updateData[field] = rawData[field];
        }
      }

      if (category && category.trim() !== "") {
        const existingMenuItem = await storage.getMenuItem(menuItemId);
        if (existingMenuItem) {
          const categories = await storage.getMenuCategoriesByBusiness(existingMenuItem.businessId);
          const existingCategory = categories.find((c: any) => c.name.toLowerCase() === category.toLowerCase());
          if (existingCategory) {
            updateData.categoryId = existingCategory.id;
          } else {
            const newCategory = await storage.createMenuCategory({
              businessId: existingMenuItem.businessId,
              name: category,
              displayOrder: STANDARD_CATEGORIES.indexOf(category) >= 0 ? STANDARD_CATEGORIES.indexOf(category) : 999
            });
            updateData.categoryId = newCategory.id;
          }
        }
      }

      const menuItem = await storage.updateMenuItem(menuItemId, updateData);

      if (userRole === 'SUPERADMIN') {
        const bizForAudit = await storage.getBusiness(menuItem.businessId);
        if (bizForAudit && bizForAudit.ownerId !== req.user!.id) {
          logSuperadminBusinessEdit(req, menuItem.businessId, bizForAudit.name, 'SUPERADMIN_MENU_ITEM_EDIT', {
            menuItemId,
            menuItemName: menuItem.name,
            changedFields: Object.keys(updateData),
          }).catch(() => {});
        }
      }

      // Update dietary tags if provided (normalized to the dietary_tag enum)
      if (dietaryTags && Array.isArray(dietaryTags)) {
        // Remove existing tags
        const existingTags = await storage.getMenuItemDietaryTags(menuItemId);
        for (const tag of existingTags) {
          await storage.deleteMenuItemDietaryTag(menuItemId, tag.tag);
        }

        // Add new tags
        for (const tag of normalizeDietaryTags(dietaryTags)) {
          await storage.createMenuItemDietaryTag({
            menuItemId: menuItemId,
            tag: tag as any
          });
        }
      }

      // Get the tags for response
      const tags = await storage.getMenuItemDietaryTags(menuItemId);

      // Get business ID for sync
      const menuItemForSync = await storage.getMenuItem(menuItemId);
      if (menuItemForSync) {
        syncManager.syncMenuUpdated(menuItemForSync.businessId, { action: 'updated', menuItem: menuItemForSync });
      }

      return res.json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      logRouteError('Error updating menu item', error, req);
      return res.status(500).json({ message: "Failed to update menu item" });
    }
  });

  // Delete menu item
  app.delete("/api/business/menu-items/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {

    try {
      const menuItemId = parseInt(req.params.id as string);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid menu item ID" });
      
      // Get menu item before deletion for ownership check + sync
      const menuItemForSync = await storage.getMenuItem(menuItemId);
      if (!menuItemForSync) return res.status(404).json({ message: "Menu item not found" });
      const businessId = menuItemForSync?.businessId;

      // Verify the user owns the business that this menu item belongs to
      const userRole = req.user?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const businessForItem = await storage.getBusiness(menuItemForSync.businessId);
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const isOwner = businessForItem?.ownerId === req.user!.id;
        const hasAccess = businessAccount && businessAccount.businessId === menuItemForSync.businessId;
        if (!isOwner && !hasAccess) {
          return res.status(403).json({ message: "Not authorized to delete this menu item" });
        }
      }
      
      // Delete dietary tags first
      const existingTags = await storage.getMenuItemDietaryTags(menuItemId);
      for (const tag of existingTags) {
        await storage.deleteMenuItemDietaryTag(menuItemId, tag.tag);
      }
      
      // Delete menu item
      await storage.deleteMenuItem(menuItemId);

      if (userRole === 'SUPERADMIN') {
        const bizForAudit = await storage.getBusiness(businessId);
        if (bizForAudit && bizForAudit.ownerId !== req.user!.id) {
          logSuperadminBusinessEdit(req, businessId, bizForAudit.name, 'SUPERADMIN_MENU_ITEM_DELETE', {
            menuItemId,
            menuItemName: menuItemForSync.name,
          }).catch(() => {});
        }
      }

      // Sync deletion via WebSocket
      if (businessId) {
        syncManager.syncMenuUpdated(businessId, { action: 'deleted', menuItemId });
      }
      
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting menu item', error, req);
      return res.status(500).json({ message: "Failed to delete menu item" });
    }
  });

  // Get menu categories for business
  app.get("/api/business/menu-categories", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const userRole = req.user!.role;
      let businessId: number | null = null;

      if (req.query.businessId) {
        if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
          return res.status(403).json({ message: "Only admins can query other businesses" });
        }
        businessId = parseInt(req.query.businessId as string);
        if (isNaN(businessId) || businessId <= 0) {
          return res.status(400).json({ message: "Invalid business ID" });
        }
      } else {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (businessAccount) {
          businessId = businessAccount.businessId;
        } else if (userRole === 'ADMIN' || userRole === 'SUPERADMIN') {
          return res.json([]);
        } else {
          return res.status(404).json({ message: "Business account not found" });
        }
      }

      const categories = await storage.getMenuCategoriesByBusiness(businessId!);
      return res.json(categories);
    } catch (error) {
      logRouteError('Error fetching menu categories', error, req);
      return res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  app.get("/api/business/:businessId/menu-categories", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const categories = await db.select().from(menuCategories).where(eq(menuCategories.businessId, businessId));
      return res.json(categories);
    } catch (error) {
      logRouteError('Error fetching menu categories by business', error, req);
      return res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  app.get("/api/business/:businessId/addons", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      return res.json([]);
    } catch (error) {
      logRouteError('Error fetching business addons', error, req);
      return res.status(500).json({ message: "Failed to fetch addons" });
    }
  });

  // Create menu category
  app.post("/api/business/menu-categories", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = req.user!;

      // Admins/superadmins can pass businessId directly; owners resolve from their account
      let businessId: number;
      if ((user.role === 'ADMIN' || user.role === 'SUPERADMIN') && req.body.businessId) {
        businessId = parseInt(req.body.businessId);
        if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      } else {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount) {
          return res.status(404).json({ message: "Business account not found" });
        }
        businessId = businessAccount.businessId;
      }

      const { businessId: _omit, ...categoryData } = req.body;
      const category = await storage.createMenuCategory({
        ...categoryData,
        businessId
      });

      return res.status(201).json(category);
    } catch (error) {
      logRouteError('Error creating menu category', error, req);
      return res.status(500).json({ message: "Failed to create menu category" });
    }
  });

  // Update menu category
  app.put("/api/business/menu-categories/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = req.user!;
      const categoryId = parseInt(req.params.id as string);
      if (isNaN(categoryId)) return res.status(400).json({ message: "Invalid category ID" });

      const category = await storage.getMenuCategory(categoryId);
      if (!category) return res.status(404).json({ message: "Category not found" });

      // Admins/superadmins bypass ownership check
      if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || category.businessId !== businessAccount.businessId) {
          return res.status(403).json({ message: "You do not own this business" });
        }
      }

      const updatedCategory = await storage.updateMenuCategory(categoryId, req.body);
      return res.json(updatedCategory);
    } catch (error) {
      logRouteError('Error updating menu category', error, req);
      return res.status(500).json({ message: "Failed to update menu category" });
    }
  });

  // Delete menu category
  app.delete("/api/business/menu-categories/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = req.user!;
      const categoryId = parseInt(req.params.id as string);
      if (isNaN(categoryId)) return res.status(400).json({ message: "Invalid category ID" });

      const category = await storage.getMenuCategory(categoryId);
      if (!category) return res.status(404).json({ message: "Category not found" });

      // Admins/superadmins bypass ownership check
      if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || category.businessId !== businessAccount.businessId) {
          return res.status(403).json({ message: "You do not own this business" });
        }
      }

      await storage.deleteMenuCategory(categoryId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting menu category', error, req);
      return res.status(500).json({ message: "Failed to delete menu category" });
    }
  });

app.post("/api/business/settings/delivery", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {

  try {
    const userId = req.user!.id;
    const { acceptsOrders, deliveryAvailable } = req.body;

    const businessAccount = await storage.getBusinessAccountByUserId(userId);
    if (!businessAccount) {
      return res.status(404).json({ message: "Business account not found" });
    }

    // Update delivery settings
    const updatedAccount = await storage.updateBusinessAccount(businessAccount.id, {
      acceptsOrders,
      deliveryAvailable
    });

    return res.json(updatedAccount);
  } catch (error) {
    logRouteError('Error updating delivery settings', error, req);
    return res.status(500).json({ message: "Failed to update delivery settings" });
  }
});

app.post("/api/business/setup", authMiddleware, rbacMiddleware(['CUSTOMER', 'BUSINESS', 'ADMIN', 'SUPERADMIN']), async (req, res) => {

    try {
      const userId = req.user!.id;

      // Allow both CUSTOMER and BUSINESS roles to create/update business accounts
      if (req.user!.role !== 'BUSINESS' && req.user!.role !== 'CUSTOMER') {
        return res.status(403).json({ message: "Only customer and business accounts can access this endpoint" });
      }

      const { business: businessData, businessAccount: businessAccountData } = req.body;

      // Validate required business data with Zod
      const businessSetupSchema = z.object({
        name: z.string().min(1, "Business name is required").max(100),
        businessType: z.string().min(1, "Business type is required"),
        businessCategory: z.string().optional(),
        email: z.string().email("Valid email is required"),
        phone: z.string().optional(),
        address: z.string().optional(),
        description: z.string().optional(),
      });

      const validation = businessSetupSchema.safeParse(businessData);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.issues[0]?.message || "Invalid business data" });
      }

      // Check if user already has a business account
      const existingBusinessAccount = await storage.getBusinessAccountByUserId(userId);

      let business;
      let businessAccount;
      let userUpdated = false;

      // Use validated data; extract businessCategory separately
      const { businessCategory, ...validatedBusinessFields } = validation.data;

      // Derive mainCategory from the service category for SERVICE businesses
      const SERVICE_WELLNESS = new Set(['SPA_WELLNESS', 'BEAUTY', 'MASSAGE', 'FITNESS', 'YOGA', 'DIVE_SHOPS', 'TOUR_GUIDES']);
      const SERVICE_RENTAL = new Set(['RENTAL', 'CAR_RENTAL', 'EQUIPMENT_RENTAL', 'EVENT_SPACE', 'COMMERCIAL_GEAR']);
      const resolveMainCategory = (bType: string, bCategory?: string): string | undefined => {
        if (!bCategory) return undefined;
        if (bType === 'SERVICE') {
          if (SERVICE_WELLNESS.has(bCategory)) return 'WELLNESS';
          if (SERVICE_RENTAL.has(bCategory)) return 'RENTAL';
          return 'SPECIALISTS';
        }
        return bCategory;
      };

      // Reject removed categories
      const REMOVED_CATEGORIES_SETUP = new Set(['VEGAN']);
      if (businessCategory && REMOVED_CATEGORIES_SETUP.has(businessCategory)) {
        return res.status(400).json({ message: "This category is no longer available." });
      }

      const mainCategory = resolveMainCategory(validatedBusinessFields.businessType, businessCategory);
      const businessDataToSave = {
        ...validatedBusinessFields,
        ...(mainCategory ? { mainCategory } : {}),
      };

      if (existingBusinessAccount) {
        // Update existing business
        business = await storage.updateBusiness(existingBusinessAccount.businessId, businessDataToSave as any);

        // Upsert business_categories record
        if (businessCategory) {
          await storage.deleteBusinessCategoriesByBusiness(existingBusinessAccount.businessId);
          await storage.createBusinessCategory({ businessId: existingBusinessAccount.businessId, category: businessCategory as InsertBusinessCategory['category'] });
        }

        // Update existing business account
        businessAccount = await storage.updateBusinessAccount(existingBusinessAccount.id, businessAccountData);
      } else {
        // Auto-start 30-day free trial for new businesses
        const trialEndsAt = new Date();
        trialEndsAt.setDate(trialEndsAt.getDate() + 30);

        // Create new business
        business = await storage.createBusiness({
          ...businessDataToSave,
          ownerId: userId,
          isInFreeTrial: true,
          trialEndsAt,
          subscriptionStatus: 'active',
          subscriptionStartDate: new Date(),
          subscriptionType: 'BUSINESS_ACCOUNT',
        } as any);

        // Seed platform ABB tax defaults for new business
        try {
          const [rateRow, labelRow, enabledRow, inclusiveRow] = await Promise.all([
            db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_rate')).limit(1),
            db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_label')).limit(1),
            db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_enabled')).limit(1),
            db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_inclusive')).limit(1),
          ]);
          await storage.updateBusiness(business.id, {
            taxRate: rateRow[0] ? rateRow[0].value : '0.06',
            taxLabel: labelRow[0]?.value || 'ABB',
            taxRateEnabled: enabledRow[0] ? enabledRow[0].value === 'true' : true,
            taxInclusive: inclusiveRow[0] ? inclusiveRow[0].value === 'true' : false,
          });
        } catch (taxErr) {
          logger.warn(`Failed to seed tax defaults for business ${business.id}:`, taxErr);
        }

        // Grant 30 free advertisement credits on signup (idempotent — skip if already granted)
        try {
          const existingTransactions = await storage.getBusinessCreditTransactions(business.id);
          const hasSignupBonus = existingTransactions.some(t => t.origin === 'SIGNUP_BONUS');
          if (!hasSignupBonus) {
            await storage.addBusinessCredit(business.id, 30, 'Welcome gift — 30 free advertisement credits', 'SIGNUP_BONUS');
          }
        } catch (creditError) {
          logger.error(`Failed to grant signup advertisement credits for business ${business.id}:`, creditError);
        }

        // Upsert business_categories record for new business
        if (businessCategory) {
          await storage.createBusinessCategory({ businessId: business.id, category: businessCategory as InsertBusinessCategory['category'] });
        }

        // Create new business account
        businessAccount = await storage.createBusinessAccount({
          userId,
          businessId: business.id,
          acceptsOrders: businessAccountData.acceptsOrders || false,
          deliveryAvailable: businessAccountData.deliveryAvailable || false,
          deliveryRadius: businessAccountData.deliveryRadius || null,
          minOrderAmount: businessAccountData.minOrderAmount || null,
          bankName: businessAccountData.bankName || null,
          accountNumber: businessAccountData.accountNumber || null,
          routingNumber: businessAccountData.routingNumber || null
        } as any);

        // Send welcome notification prompting payout account setup to receive $40 advertisement credits
        try {
          await db.insert(userNotifications).values({
            userId,
            senderName: 'inBonaire',
            type: 'info',
            icon: 'bell',
            details: 'Complete your payout account setup to receive $40 in free advertisement credits. Head to Settings → Payout Account to get started.',
            deepLink: '/business-dashboard?tab=settings',
            isRead: false
          } as any);
        } catch (notifError) {
          logger.error('Failed to send payout setup notification:', notifError);
        }

        // Upgrade user role to BUSINESS if they were a CUSTOMER
        if (req.user!.role === 'CUSTOMER') {
          await storage.updateUser(userId, { role: 'BUSINESS' });
          
          // Update the user object in the session to reflect the new role
          req.user!.role = 'BUSINESS';
          userUpdated = true;
        }
      }

      // Return success response with updated data
      return res.status(200).json({
        success: true,
        business,
        businessAccount,
        userRoleUpdated: userUpdated,
        message: existingBusinessAccount ? "Business updated successfully" : "Business created successfully"
      });
    } catch (error) {
      logRouteError('Error setting up business', error, req);
      return res.status(500).json({ 
        message: "Error setting up business",
        error: process.env.NODE_ENV === 'development' ? safeErrorMessage(error) : undefined
      });
    }
  });

}
