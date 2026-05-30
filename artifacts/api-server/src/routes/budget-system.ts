import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { getGlobalWss } from "./realtime";
import { db } from "../db";
import {
  businesses, menuItems, products as productsTable, payments,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { safeErrorMessage } from "../utils/errors";
import { z } from "zod";

export function registerBudgetSystemRoutes(app: Express): void {
  // ===============================
  // COMPREHENSIVE PAYMENT & ORDERING SYSTEM ENDPOINTS
  // ===============================

  // Budget Menu Items API - Get all menu items under a price limit for budget filter
  app.get('/api/budget-menu-items', async (req, res) => {
    try {
      const priceLimit = parseFloat(req.query.maxPrice as string) || 14.00;
      const priceFloor = parseFloat(req.query.minPrice as string) || 0;
      
      // Fetch menu items filtered at DB level by price and budgetEligible flag
      const dbMenuItems = await storage.getMenuItemsByMaxPrice(priceLimit);
      
      const budgetItems = await Promise.all(
        dbMenuItems
          .map(async (item) => {
            const business = await storage.getBusinessById(item.businessId);
            const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
            const menuCategory = await storage.getMenuCategory(item.categoryId);
            const categoryName = menuCategory?.name?.toLowerCase() || '';
            
            // Use itemType field if available, otherwise fallback to category name check
            // Only MEAL and APPETIZER types are budget eligible (exclude DRINK, DESSERT, SIDE)
            let isMeal = true;
            const itemType = item.itemType;
            if (itemType) {
              isMeal = itemType === 'MEAL' || itemType === 'APPETIZER';
            } else {
              // Fallback: filter by category name (exclude drinks, desserts)
              isMeal = !['drink', 'drinks', 'beverage', 'beverages', 'dessert', 'desserts'].includes(categoryName);
            }
            
            return {
              ...item,
              business: business ? { id: business.id, name: business.name, businessType: business.businessType } : null,
              category: menuCategory?.name || 'Uncategorized',
              dietaryTags: dietaryTags.map(t => t.tag),
              isMeal
            };
          })
      );
      
      // Only return meal items from restaurants with a valid business record, above the price floor
      const mealItems = budgetItems.filter(item => {
        if (!item.isMeal || !item.business || item.business.businessType !== 'RESTAURANT') return false;
        if (priceFloor > 0) {
          const itemPrice = parseFloat(String(item.price)) || 0;
          if (itemPrice < priceFloor) return false;
        }
        return true;
      });
      
      return res.json(mealItems);
    } catch (error) {
      logRouteError('Error fetching budget menu items', error, req);
      return res.status(500).json({ error: 'Failed to fetch budget menu items' });
    }
  });

  // Budget Products API - Get shop products under a price limit for budget filter
  app.get('/api/budget-products', async (req, res) => {
    try {
      const priceLimit = parseFloat(req.query.maxPrice as string) || 25.00;
      const priceFloor = parseFloat(req.query.minPrice as string) || 0;

      // Fetch products filtered at DB level by price, inStock, and isActive
      const dbProducts = await storage.getProductsByMaxPrice(priceLimit);

      const budgetProducts = await Promise.all(
        dbProducts
          .map(async (product) => {
            const business = await storage.getBusinessById(product.businessId);
            if (!business || business.businessType !== 'SHOP') return null;
            return {
              ...product,
              business: { id: business.id, name: business.name, businessType: business.businessType, imageUrl: business.imageUrl }
            };
          })
      );

      const filtered = budgetProducts.filter((p): p is NonNullable<typeof p> => {
        if (!p) return false;
        if (priceFloor > 0) {
          const price = parseFloat(String(p.price)) || 0;
          if (price < priceFloor) return false;
        }
        return true;
      });
      return res.json(filtered);
    } catch (error) {
      logRouteError('Error fetching budget products', error, req);
      return res.status(500).json({ error: 'Failed to fetch budget products' });
    }
  });

  // Budget Services API - Get active service businesses under a price limit for budget filter
  app.get('/api/budget-services', async (req, res) => {
    try {
      const priceLimit = parseFloat(req.query.maxPrice as string) || 25.00;
      const priceFloor = parseFloat(req.query.minPrice as string) || 0;
      // Optional tab/sub-tab scope passed by the frontend
      const serviceType = (req.query.serviceType as string || '').toUpperCase();
      const subType = (req.query.subType as string || '').toUpperCase();

      const allServices = await storage.getBusinessesByType('SERVICE');

      // Map price_range enum to approximate numeric bounds for filtering
      const enumToRange = (pr: string | null | undefined): { min: number; max: number } | null => {
        if (pr === 'LOW') return { min: 5, max: 15 };
        if (pr === 'MEDIUM') return { min: 15, max: 35 };
        if (pr === 'HIGH') return { min: 35, max: 75 };
        return null;
      };

      // Accepted mainCategory values per tab — must match client filtering in services-page.tsx
      const mainCategoriesForType: Record<string, string[]> = {
        WELLNESS: ['WELLNESS'],
        // Client treats both SPECIALISTS and TECHNICIANS as the Specialists tab
        SPECIALISTS: ['SPECIALISTS', 'TECHNICIANS'],
        RENTAL: ['RENTAL'],
      };

      // Category IDs that belong to each tab — used to match services whose mainCategory is null
      const categoryIdsForType: Record<string, string[]> = {
        WELLNESS: ['SPA_WELLNESS', 'BEAUTY', 'MASSAGE', 'TAILORING', 'FITNESS', 'YOGA', 'DIVE_SHOPS', 'CHILDCARE', 'PETCARE', 'OTHER_SERVICES'],
        SPECIALISTS: ['TECHNICIAN', 'TECHNICIANS', 'BUILDERS', 'EDUCATION', 'LAW_FINANCE', 'MEDIA', 'OTHER'],
        RENTAL: ['CAR_RENTAL', 'MOTORBIKE_RENTAL', 'OTHER_VEHICLE', 'LONG_TERM', 'SHORT_TERM', 'COMMERCIAL', 'HEAVY_EQUIPMENT', 'PARTY_RENTAL', 'OTHER_EQUIPMENT'],
      };

      // Wellness sub-tab subType maps to specific subcategories
      const BEAUTY_IDS = ['SPA_WELLNESS', 'BEAUTY', 'MASSAGE', 'TAILORING'];
      const FITNESS_IDS = ['FITNESS', 'YOGA', 'DIVE_SHOPS'];
      const CARE_IDS = ['OTHER_SERVICES', 'CHILDCARE', 'PETCARE'];
      const subTypeToSubCategories: Record<string, string[]> = {
        BEAUTY: BEAUTY_IDS,
        FITNESS: FITNESS_IDS,
        CARE: CARE_IDS,
      };

      const budgetServices = allServices
        .filter((service) => {
          // Skip businesses in vacation/inactive mode
          if (service.isActive === false) return false;

          // Filter by main category (tab scope) if provided
          if (serviceType && mainCategoriesForType[serviceType]) {
            const validMains = mainCategoriesForType[serviceType];
            const svcMain = (service.mainCategory || '').toUpperCase();
            const matchesMain = validMains.includes(svcMain);
            // When mainCategory is null/unrecognised, fall back to checking the categories array
            if (!matchesMain) {
              const validCategoryIds = categoryIdsForType[serviceType] || [];
              const svcCategories: string[] = ((service as any).categories || []).map((c: string) => c.toUpperCase());
              const matchesCategory = svcCategories.some((c) => validCategoryIds.includes(c));
              if (!matchesCategory) return false;
            }
          }

          // Filter by sub-tab (sub-category group) if provided
          if (subType && subTypeToSubCategories[subType]) {
            const validSubs = subTypeToSubCategories[subType];
            const svc = service;
            const sub = ((svc as any).subCategory || (svc as any).categoryValue || '').toUpperCase();
            if (!validSubs.includes(sub)) return false;
          }

          // Prefer explicit numeric fields; fall back to the price_range enum
          let min = (service as any).priceRangeMin != null ? Number((service as any).priceRangeMin) : null;
          let max = (service as any).priceRangeMax != null ? Number((service as any).priceRangeMax) : null;

          if ((min === null || isNaN(min)) && (max === null || isNaN(max))) {
            const enumRange = enumToRange((service as any).priceRange);
            if (enumRange) { min = enumRange.min; max = enumRange.max; }
          }

          // Filter by price limit if price data is available; include services with no pricing info.
          if (min !== null && !isNaN(min) && max !== null && !isNaN(max)) {
            return max <= priceLimit;
          }
          if (min !== null && !isNaN(min)) {
            return min <= priceLimit;
          }
          if (max !== null && !isNaN(max)) {
            return max <= priceLimit;
          }
          return true; // No price data — include rather than exclude
        })
        .map((service) => {
          // Resolve numeric range for response (so the frontend card display works)
          const svcAny = service as any;
          let resolvedMin = svcAny.priceRangeMin != null ? Number(svcAny.priceRangeMin) : null;
          let resolvedMax = svcAny.priceRangeMax != null ? Number(svcAny.priceRangeMax) : null;
          if ((resolvedMin === null || isNaN(resolvedMin)) && (resolvedMax === null || isNaN(resolvedMax))) {
            const enumRange = enumToRange((service as any).priceRange);
            if (enumRange) { resolvedMin = enumRange.min; resolvedMax = enumRange.max; }
          }
          return ({
          id: service.id,
          name: service.name,
          description: service.description,
          imageUrl: service.imageUrl,
          address: service.address,
          businessType: service.businessType,
          categories: (service as any).categories,
          priceRangeMin: resolvedMin,
          priceRangeMax: resolvedMax,
          priceRange: (service as any).priceRange,
          avgRating: (service as any).avgRating,
          reviewCount: (service as any).reviewCount,
          isOpen: (service as any).isOpen,
          isPremium: service.isPremium,
          verificationStatus: service.verificationStatus,
          safetyCertified: service.safetyCertified,
          giftsEnabled: service.giftsEnabled,
          mobileServiceAvailable: service.mobileServiceAvailable,
          hasBookingCalendar: service.hasBookingCalendar,
          mainCategory: service.mainCategory,
          subCategory: service.subCategory,
          isActive: service.isActive,
        });
        });

      return res.json(budgetServices);
    } catch (error) {
      logRouteError('Error fetching budget services', error, req);
      return res.status(500).json({ error: 'Failed to fetch budget services' });
    }
  });

  app.get('/api/menu-items', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      if (businessId && !isNaN(businessId)) {
        const items = await db.select().from(menuItems).where(eq(menuItems.businessId, businessId));
        return res.json(items);
      }
      return res.json([]);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      return res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      if (businessId && !isNaN(businessId)) {
        const items = await db.select().from(productsTable).where(eq(productsTable.businessId, businessId));
        return res.json(items);
      }
      return res.json([]);
    } catch (error) {
      logRouteError('Error fetching products', error, req);
      return res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.get('/api/menu-items/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (q.length < 2) return res.json([]);
      const pattern = `%${q}%`;
      const results = await db
        .select({
          id: menuItems.id,
          name: menuItems.name,
          description: menuItems.description,
          price: menuItems.price,
          imageUrl: menuItems.imageUrl,
          businessId: menuItems.businessId,
          businessName: businesses.name,
          businessType: businesses.businessType,
        })
        .from(menuItems)
        .innerJoin(businesses, eq(menuItems.businessId, businesses.id))
        .where(ilike(menuItems.name, pattern))
        .limit(40);
      return res.json(results ?? []);
    } catch (error: any) {
      logger.error('Error searching menu items:', error?.message || error);
      return res.status(500).json({ error: 'Failed to search menu items' });
    }
  });

  app.get('/api/menu-items', async (req, res) => {
    const { businessId } = req.query;
    if (businessId) {
      try {
        const id = parseInt(businessId as string);
        if (isNaN(id)) return res.status(400).json({ error: 'Invalid businessId' });
        const items = await storage.getMenuItemsByBusiness(id);
        return res.json(items);
      } catch (error) {
        logRouteError('Error fetching menu items', error, req);
        return res.status(500).json({ error: 'Failed to fetch menu items' });
      }
    }
    return res.json([]);
  });

  // Menu Items API - Get all menu items for a business with dietary tags
  app.get('/api/menu-items/:businessId', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      
      // Get menu items from database
      const menuItems = await storage.getMenuItemsByBusiness(businessId);
      
      // Get dietary tags and image for each menu item
      const menuItemsWithTags = await Promise.all(
        menuItems.map(async (item) => {
          const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
          const category = await storage.getMenuCategory(item.categoryId);
          
          // Get image URL from businessMedia if imageId exists, otherwise use item's imageUrl
          let imageUrl = item.imageUrl || null;
          if (item.imageId) {
            const media = await storage.getBusinessMedia(item.imageId);
            if (media) {
              imageUrl = media.processedPath || media.originalPath;
            }
          }
          
          return {
            ...item,
            imageUrl,
            category: category?.name || 'Uncategorized',
            dietaryTags: dietaryTags.map(t => t.tag),
            dietaryInfo: dietaryTags.map(t => {
              const tagMap: Record<string, string> = {
                'VEGAN': 'Vegan',
                'VEGETARIAN': 'Vegetarian',
                'GLUTEN_FREE': 'Gluten-Free',
                'DAIRY_FREE': 'Dairy-Free',
                'NUT_FREE': 'Nut-Free',
                'HALAL': 'Halal',
                'KOSHER': 'Kosher',
                'SPICY': 'Spicy',
                'ORGANIC': 'Organic',
                'LOCAL': 'Local',
                'PESCATARIAN': 'Pescatarian',
                'HEALTHY': 'Healthy Choice'
              };
              return tagMap[t.tag] || t.tag;
            })
          };
        })
      );
      
      return res.json(menuItemsWithTags);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      return res.status(500).json({ error: 'Failed to fetch menu items' });
    }
  });

  app.post('/api/payments/pool/join', authMiddleware, async (req, res) => {
    try {
      const { poolCode, contribution, paymentMethod } = req.body;

      if (!poolCode || !contribution || contribution <= 0) {
        return res.status(400).json({ error: 'Invalid pool join data' });
      }

      const pool = await storage.getPoolShareByCode(poolCode);
      if (!pool) return res.status(404).json({ error: 'Payment pool not found' });
      if (pool.status !== 'OPEN') return res.status(400).json({ error: 'This pool is no longer open' });

      const existing = await storage.getPoolParticipant(pool.id, req.user!.id);
      if (existing) return res.status(409).json({ error: 'You have already joined this pool' });

      const participant = await storage.addPoolParticipant({
        poolId: pool.id,
        userId: req.user!.id,
        amountContributed: contribution.toString(),
        isPaid: false,
      });

      const newCollected = parseFloat(pool.collectedAmount ?? '0') + parseFloat(contribution);
      await storage.updatePoolShare(pool.id, { collectedAmount: newCollected.toString() });

      const responsePayload = {
        poolCode,
        participantId: req.user!.id,
        name: req.user!.fullName || req.user!.username || 'Guest',
        contribution,
        paymentMethod,
        status: 'JOINED',
        timestamp: participant.joinedAt,
      };

      getGlobalWss()?.clients.forEach((client: import('ws').WebSocket) => {
        if (client.readyState === 1 /* WebSocket.OPEN */ ) {
          client.send(JSON.stringify({
            type: 'PAYMENT_POOL_UPDATE',
            data: responsePayload
          }));
        }
      });

      return res.json(responsePayload);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to join payment pool' });
    }
  });

}