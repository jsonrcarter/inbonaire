import type { Express } from "express";
import { storage } from "../storage";
import { logger, logSecurityEvent } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, businessCredits, businessCreditTransactions,
  businessVacationMode, deals, businessCategories,
} from "@workspace/db";
import type { InsertBusinessCategory } from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { getPremiumStatus, activateAdCampaign, deactivateAdCampaign, getBusinessesWithPremiumStatus } from "../ad-campaign-service";
import { isBusinessActive, isBusinessOpen } from "./shared";
import { SubscriptionService } from "../subscription-service";
import { z } from "zod";

export function registerBusinessCreditsRoutes(app: Express): void {
  // Business Credits API endpoints
  app.get("/api/business/credits/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      // Verify user has access to this business (owner or superadmin)
      if (req.user!.role !== 'SUPERADMIN' && req.user!.role !== 'ADMIN') {
        const business = await storage.getBusiness(businessId);
        if (!business || business.ownerId !== req.user!.id) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const credit = await storage.getBusinessCredit(businessId);
      if (!credit) {
        return res.json({ 
          balance: '0.00',
          creditType: null,
          expiresAt: null,
          hasCredit: false
        });
      }

      // Check if credit has expired
      const isExpired = credit.expiresAt && new Date(credit.expiresAt) < new Date();
      
      return res.json({
        balance: isExpired ? '0.00' : credit.balance,
        creditType: credit.creditType,
        expiresAt: credit.expiresAt,
        hasCredit: !isExpired && parseFloat(credit.balance || '0') > 0,
        isExpired
      });
    } catch (error: any) {
      logRouteError('Error getting business credits', error, req);
      return res.status(500).json({ message: error.message || "Failed to get business credits" });
    }
  });

  app.get("/api/business/credits/:businessId/transactions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      
      // Verify user has access to this business (owner or superadmin)
      if (req.user!.role !== 'SUPERADMIN' && req.user!.role !== 'ADMIN') {
        const business = await storage.getBusiness(businessId);
        if (!business || business.ownerId !== req.user!.id) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const transactions = await storage.getBusinessCreditTransactions(businessId, limit);
      return res.json(transactions);
    } catch (error: any) {
      logRouteError('Error getting credit transactions', error, req);
      return res.status(500).json({ message: error.message || "Failed to get credit transactions" });
    }
  });

  // Subscription Management Routes
  const subscriptionService = new SubscriptionService(storage);

  // Create subscription for a business
  app.post("/api/subscriptions/create/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const { subscriptionType, paymentToken, billingAddress, payerAuth, binCountry } = req.body;

      if (!subscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'].includes(subscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.createSubscription(businessId, subscriptionType, paymentToken, { billingAddress, payerAuth, binCountry });
      return res.json(subscription);
    } catch (error: any) {
      logRouteError('Error creating subscription', error, req);
      return res.status(500).json({ message: error.message || "Failed to create subscription" });
    }
  });

  // Get subscription details for a business
  app.get("/api/subscriptions/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const subscription = await subscriptionService.getSubscriptionDetails(businessId);
      return res.json(subscription);
    } catch (error: any) {
      logRouteError('Error getting subscription', error, req);
      return res.status(500).json({ message: error.message || "Failed to get subscription" });
    }
  });

  // Cancel subscription for a business
  app.post("/api/subscriptions/cancel/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      await subscriptionService.cancelSubscription(businessId);
      return res.json({ success: true, message: "Subscription canceled successfully" });
    } catch (error: any) {
      logRouteError('Error canceling subscription', error, req);
      return res.status(500).json({ message: error.message || "Failed to cancel subscription" });
    }
  });

  // Upgrade subscription for a business
  app.post("/api/subscriptions/upgrade/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { newSubscriptionType } = req.body;

      if (!newSubscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'].includes(newSubscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.upgradeSubscription(businessId, newSubscriptionType);
      return res.json(subscription);
    } catch (error: any) {
      logRouteError('Error upgrading subscription', error, req);
      return res.status(500).json({ message: error.message || "Failed to upgrade subscription" });
    }
  });

  app.post("/api/subscriptions/:businessId/happy-hour-club/join", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await subscriptionService.joinHappyHourClub(businessId);
      return res.json({ success: true, message: "Successfully joined Happy Hour Club" });
    } catch (error: any) {
      logRouteError('Error joining Happy Hour Club', error, req);
      return res.status(400).json({ message: error.message || "Failed to join Happy Hour Club" });
    }
  });

  app.post("/api/subscriptions/:businessId/happy-hour-club/cancel", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await subscriptionService.cancelHappyHourClub(businessId);
      return res.json({ success: true, message: "Successfully canceled Happy Hour Club" });
    } catch (error: any) {
      logRouteError('Error canceling Happy Hour Club', error, req);
      return res.status(400).json({ message: error.message || "Failed to cancel Happy Hour Club" });
    }
  });

  // Check if business is in free trial
  app.get("/api/subscriptions/:businessId/trial-status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const isInTrial = await subscriptionService.checkFreeTrial(businessId);
      return res.json({ isInFreeTrial: isInTrial });
    } catch (error: any) {
      logRouteError('Error checking trial status', error, req);
      return res.status(500).json({ message: error.message || "Failed to check trial status" });
    }
  });

  // Get pricing information
  app.get("/api/pricing", async (req, res) => {
    try {
      const { PRICING } = await import('../shared/pricing');
      return res.json(PRICING);
    } catch (error: any) {
      logRouteError('Error getting pricing', error, req);
      return res.status(500).json({ message: "Failed to get pricing information" });
    }
  });

  // Translation cache to avoid redundant API calls
  const translationCache = new Map<string, { text: string; timestamp: number }>();
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  // Initialize Google Cloud Translate client once
  let translateClient: any = null;

  async function getTranslateClient() {
    if (translateClient) return translateClient;
    
    const { Translate } = await import('@google-cloud/translate').then(m => m.v2);
    
    let credentials;
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
      credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    }

    translateClient = new Translate({
      credentials,
      projectId: credentials?.project_id || process.env.GOOGLE_CLOUD_PROJECT_ID
    });
    
    return translateClient;
  }

  // Google Cloud Translate API endpoint
  app.post("/api/translate", async (req, res) => {
    try {
      const { texts, targetLanguage, sourceLanguage = 'en' } = req.body;

      if (!texts || !Array.isArray(texts) || texts.length === 0) {
        return res.status(400).json({ message: "texts array is required" });
      }

      if (!targetLanguage) {
        return res.status(400).json({ message: "targetLanguage is required" });
      }

      // If target is same as source, return texts as-is
      if (targetLanguage === sourceLanguage) {
        return res.json({ translations: texts });
      }

      const translate = await getTranslateClient();
      const translations: string[] = [];
      const textsToTranslate: string[] = [];
      const textsIndices: number[] = [];

      // Check cache and collect texts that need translation
      for (let i = 0; i < texts.length; i++) {
        const text = texts[i];
        const cacheKey = `${text}:${sourceLanguage}:${targetLanguage}`;
        const cached = translationCache.get(cacheKey);

        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
          translations[i] = cached.text;
        } else {
          textsToTranslate.push(text);
          textsIndices.push(i);
        }
      }

      // Batch translate all uncached texts in a single API call
      if (textsToTranslate.length > 0) {
        const [translatedTexts] = await translate.translate(textsToTranslate, targetLanguage);
        const translatedArray = Array.isArray(translatedTexts) ? translatedTexts : [translatedTexts];

        translatedArray.forEach((translation: string, idx: number) => {
          const originalIndex = textsIndices[idx];
          const originalText = texts[originalIndex];
          
          // Cache the result
          const cacheKey = `${originalText}:${sourceLanguage}:${targetLanguage}`;
          translationCache.set(cacheKey, { text: translation, timestamp: Date.now() });
          translations[originalIndex] = translation;
        });
      }

      return res.json({ translations });
    } catch (error: any) {
      logRouteError('Translation error', error, req);
      return res.status(500).json({ message: "Translation failed", error: error.message });
    }
  });

  // Ad Campaign management routes
  app.post("/api/ad-campaigns/activate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      activateAdCampaign(businessId);
      return res.json({ success: true, message: "Ad campaign activated" });
    } catch (error) {
      logRouteError('Error activating ad campaign', error, req);
      return res.status(500).json({ message: "Failed to activate ad campaign" });
    }
  });

  app.post("/api/ad-campaigns/deactivate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      deactivateAdCampaign(businessId);
      return res.json({ success: true, message: "Ad campaign deactivated" });
    } catch (error) {
      logRouteError('Error deactivating ad campaign', error, req);
      return res.status(500).json({ message: "Failed to deactivate ad campaign" });
    }
  });

  app.get("/api/ad-campaigns/premium-businesses", async (req, res) => {
    try {
      const premiumBusinesses = await getBusinessesWithPremiumStatus();
      return res.json(premiumBusinesses);
    } catch (error) {
      logRouteError('Error fetching premium businesses', error, req);
      return res.status(500).json({ message: "Failed to fetch premium businesses" });
    }
  });

  // Map locations — public endpoint returning businesses visible on the map
  app.get("/api/businesses/map-locations", async (req, res) => {
    try {
      const type = req.query.type as string | undefined;
      const allBusinesses = type
        ? await storage.getBusinessesByType(type)
        : await storage.getBusinesses();

      const mapLocations = allBusinesses
        .filter((b: any) =>
          isBusinessActive(b) &&
          b.showOnMap !== false &&
          b.latitude != null &&
          b.latitude !== "" &&
          b.longitude != null &&
          b.longitude !== ""
        )
        .map((b: any) => ({
          id: b.id,
          name: b.name,
          latitude: b.latitude,
          longitude: b.longitude,
          address: b.address,
          businessType: b.businessType,
          imageUrl: b.imageUrl,
          logoUrl: b.logoUrl,
          description: b.description,
          slug: b.slug ?? null,
        }));

      return res.json(mapLocations);
    } catch (error) {
      logRouteError('Error fetching map locations', error, req);
      return res.status(500).json({ message: "Failed to fetch map locations" });
    }
  });

  // Business routes
  app.get("/api/businesses", async (req, res) => {
    try {
      const type = req.query.type as string;
      const validTypes = ['RESTAURANT', 'SHOP', 'SERVICE'];
      
      let businesses = type 
        ? (validTypes.includes(type) ? await storage.getBusinessesByType(type) : [])
        : await storage.getBusinesses();

      // Consumer visibility filter: only show businesses with an active subscription (trial or paid)
      // and that have not been suspended by an admin (isActive !== false).
      businesses = businesses.filter((b: any) => isBusinessActive(b));

      // Onboarding filter: exclude businesses that have not completed onboarding (step < 5).
      businesses = businesses.filter((b: any) => (b.onboardingStep ?? 5) >= 5);

      // Enhance businesses with categories and average rating
      const enhancedBusinesses = await Promise.all(businesses.map(async (business) => {
        const categories = await storage.getBusinessCategories(business.id);
        const avgRating = await storage.getBusinessAvgRating(business.id);
        const reviewCount = (await storage.getReviewsByBusiness(business.id)).length;
        const hours = await storage.getBusinessHours(business.id);

          // Add favorite status if user is logged in
          let isFavorite = false;
          if (req.isAuthenticated()) {
            isFavorite = await storage.checkFavorite(req.user!.id, business.id);
          }

          // Get premium status from ad campaign service
          const premiumStatus = getPremiumStatus(business.id);

          // Get price range from menu items for ALL business types
          let priceRangeMin = null;
          let priceRangeMax = null;
          const priceRange = await storage.getBusinessPriceRange(business.id);
          if (priceRange) {
            priceRangeMin = priceRange.min;
            priceRangeMax = priceRange.max;
          }

          // Calculate if business is currently open based on hours
          const isOpen = isBusinessOpen(hours);

          return {
            ...business,
            rating: business.averageRating || 0,
            reviewCount: 0,
            categories: categories.map(c => c.category),
            avgRating,
            isFavorite,
            isPremium: premiumStatus.isPremium,
            premiumStatus: premiumStatus.status,
            priceRangeMin,
            priceRangeMax,
            isOpen
          };
        }));

      return res.json(enhancedBusinesses);
    } catch (error) {
      logRouteError('Error fetching businesses', error, req);
      return res.status(500).json({ message: "Failed to fetch businesses" });
    }
  });

  // Search inBonaire businesses for supplier linking (authenticated users only)
  app.get("/api/businesses/search/suppliers", authMiddleware, async (req, res) => {
    try {
      const query = (req.query.q as string || '').toLowerCase().trim();
      
      if (query.length < 2) {
        return res.json([]);
      }
      
      // Query businesses from database filtered by type=SUPPLIER
      const results = await db
        .select({
          id: businesses.id,
          name: businesses.name,
          accountNumber: businesses.accountNumber,
          type: businesses.businessType,
          logoUrl: businesses.logoUrl,
        })
        .from(businesses)
        .where(
          and(
            eq(businesses.businessType, 'SHOP'),
            or(
              ilike(businesses.name, `%${query}%`),
              ilike(businesses.accountNumber, `%${query}%`)
            )
          )
        )
        .limit(10);
      
      return res.json(results);
    } catch (error: any) {
      logRouteError('Error searching businesses for suppliers', error, req);
      return res.status(500).json({ message: "Failed to search businesses" });
    }
  });

  app.get("/api/businesses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      
      // Validate that id is a valid number
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }
      
      const business = await storage.getBusiness(id);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Subscription / suspension visibility enforcement for non-admin users (shared helper — includes isActive check)
      const isAdminUser = req.isAuthenticated() && ['ADMIN', 'SUPERADMIN'].includes(req.user?.role || '');
      if (!isAdminUser && !isBusinessActive(business)) {
        return res.json({
          id: business.id,
          name: business.name,
          businessType: business.businessType,
          logoUrl: business.logoUrl || null,
          imageUrl: business.imageUrl || null,
          inactive: true,
        });
      }

      const categories = await storage.getBusinessCategories(id);
      const hours = await storage.getBusinessHours(id);
      const reviews = await storage.getReviewsByBusiness(id);
      const avgRating = await storage.getBusinessAvgRating(id);
      const deals = await storage.getDealsByBusiness(id);

      // Add favorite status if user is logged in
      let isFavorite = false;
      if (req.isAuthenticated()) {
        isFavorite = await storage.checkFavorite(req.user!.id, id);
      }

      // Get premium status from ad campaign service
      const premiumStatus = getPremiumStatus(id);

      let vacationInfo: { isOnVacation: boolean; returnDate?: Date | null; vacationMessage?: string | null } = { isOnVacation: false };
      if (business.isActive === false) {
        const [vacRow] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, id)).limit(1);
        vacationInfo = {
          isOnVacation: true,
          returnDate: vacRow?.endDate || null,
          vacationMessage: vacRow?.message || null,
        };
      }

      const businessDetails = {
        ...business,
        categories: categories.map(c => c.category),
        hours,
        reviews: await Promise.all(reviews.map(async (review) => {
          const user = await storage.getUser(review.userId);
          return {
            ...review,
            author: user ? {
              id: user.id,
              username: user.username,
              fullName: user.fullName,
              initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
            } : null
          };
        })),
        avgRating,
        reviewCount: reviews.length,
        deals,
        isFavorite,
        isPremium: premiumStatus.isPremium,
        premiumStatus: premiumStatus.status,
        vacationInfo,
      };

      return res.json(businessDetails);
    } catch (error) {
      logRouteError('Error fetching business details', error, req);
      return res.status(500).json({ message: "Failed to fetch business details" });
    }
  });

  // PATCH endpoint for updating business details (owner only)
  app.patch("/api/businesses/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }

      const business = await storage.getBusiness(id);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Verify ownership: check ownerId, businessAccount association, or admin role
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isAdmin && business.ownerId !== req.user!.id && (!businessAccount || businessAccount.businessId !== id)) {
        return res.status(403).json({ message: "Not authorized to update this business" });
      }

      const businessPatchSchema = z.object({
        description: z.string().optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().optional(),
        website: z.string().optional(),
        imageUrl: z.string().optional(),
        logoUrl: z.string().optional(),
        galleryImages: z.array(z.string()).optional(),
        cuisineCategories: z.array(z.string()).optional(),
        priceRange: z.string().optional(),
        operatingHours: z.record(z.any()).optional(),
        businessHours: z.record(z.any()).optional(),
        deliveryAvailable: z.boolean().optional(),
        deliveryRadius: z.number().optional(),
        deliveryFee: z.union([z.number(), z.string()]).optional(),
        estimatedDeliveryTime: z.union([z.number(), z.string()]).optional(),
        estimatedPickupTime: z.union([z.number(), z.string()]).optional(),
        pickupEnabled: z.boolean().optional(),
        hasTableReservation: z.boolean().optional(),
        acceptsOrders: z.boolean().optional(),
        mobileServiceAvailable: z.boolean().optional(),
        mobileServiceFee: z.union([z.number(), z.string()]).optional(),
        hasBookingCalendar: z.boolean().optional(),
        giftsEnabled: z.boolean().optional(),
        bookingsEnabled: z.boolean().optional(),
        tabsEnabled: z.boolean().optional(),
        takeoutAvailable: z.boolean().optional(),
        onlineOrdersEnabled: z.boolean().optional(),
        chefName: z.string().optional(),
        chefBio: z.string().optional(),
        chefPhotoUrl: z.string().optional(),
        managerName: z.string().optional(),
        managerBio: z.string().optional(),
        managerPhotoUrl: z.string().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        socialMedia: z.record(z.any()).optional(),
        showOnMap: z.boolean().optional(),
        minimumOrderAmount: z.number().optional(),
        maxOrdersPerHour: z.number().optional(),
        autoAcceptOrders: z.boolean().optional(),
        layoutStyle: z.string().optional(),
        displayMode: z.string().optional(),
        taxRate: z.number().min(0).max(1).nullable().optional(),
        taxRateEnabled: z.boolean().optional(),
        taxLabel: z.string().max(64).nullable().optional(),
        taxInclusive: z.boolean().optional(),
        videoEnabled: z.boolean().optional(),
        videoUrl: z.string().optional(),
        mainCategory: z.string().optional(),
        subCategory: z.string().optional(),
        responseTime: z.string().optional(),
        hasMenuManagement: z.boolean().optional(),
        hasInventoryManagement: z.boolean().optional(),
        hasStaffAssignment: z.boolean().optional(),
        keyFeatures: z.array(z.string()).optional(),
        categoryValue: z.string().optional(),
        onboardingStep: z.number().int().min(-1).max(5).optional(),
        isActive: z.boolean().optional(),
      }).strict();

      const parsed = businessPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid update fields", errors: parsed.error.flatten().fieldErrors });
      }

      const { businessHours, categoryValue, ...rest } = parsed.data;

      // Reject removed categories so they cannot be persisted
      const REMOVED_CATEGORIES = new Set(['VEGAN']);
      if ((categoryValue && REMOVED_CATEGORIES.has(categoryValue)) ||
          (rest.mainCategory && REMOVED_CATEGORIES.has(rest.mainCategory))) {
        return res.status(400).json({ message: "This category is no longer available." });
      }

      const updateData: any = { ...rest };
      if (businessHours !== undefined && updateData.operatingHours === undefined) {
        updateData.operatingHours = businessHours;
      }
      // Map categoryValue to subCategory so a subcategory-only PATCH persists correctly
      if (categoryValue !== undefined) {
        updateData.subCategory = categoryValue;
      }

      if (Object.keys(updateData).length === 0) {
        return res.json(business);
      }

      const updatedBusiness = await storage.updateBusiness(id, updateData);

      // Audit log when tax settings are changed
      const taxFields = ['taxRate', 'taxRateEnabled', 'taxLabel', 'taxInclusive'] as const;
      const taxFieldsChanged = taxFields.filter(f => f in updateData);
      if (taxFieldsChanged.length > 0) {
        logSecurityEvent('business.tax_settings_changed', {
          event: 'BUSINESS_TAX_SETTINGS_CHANGED',
          businessId: id,
          businessName: business.name,
          changedBy: req.user!.id,
          changedByRole: req.user!.role,
          before: Object.fromEntries(taxFieldsChanged.map(f => [f, (business as Record<string, unknown>)[f]])),
          after: Object.fromEntries(taxFieldsChanged.map(f => [f, updateData[f]])),
          ip: req.ip,
        });
      }

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, id, business.name, 'SUPERADMIN_BUSINESS_EDIT', {
          changedFields: Object.keys(updateData),
          before: Object.fromEntries(Object.keys(updateData).map(k => [k, (business as Record<string, unknown>)[k]])),
          after: updateData,
        }).catch(() => {});
      }

      // Sync business_categories when category is updated via the category editor
      // categoryValue is the specific enum-valid category (e.g. SPA_WELLNESS, CLOTHING)
      // mainCategory may be a meta-category for services (e.g. WELLNESS, SPECIALISTS)
      const VALID_BUSINESS_CATEGORIES = new Set([
        'LOCAL_CUISINE','DINING','FAST_FOOD','INTERNATIONAL','FOOD_TRUCK','HOME_KITCHEN','BAKERY',
        'CLOTHING','SOUVENIRS','GROCERIES','ART','JEWELRY','PRODUCTS','SERVICES','OTHER',
        'SPA_WELLNESS','MASSAGE','YOGA','BEAUTY','FITNESS','DIVE_SHOPS','TOUR_GUIDES',
        'RENTAL','EQUIPMENT_RENTAL','EVENT_SPACE','COMMERCIAL_GEAR','CAR_RENTAL',
        'REPAIR','MECHANICS','CONTRACTORS','ELECTRICIANS','PLUMBING','ELECTRONICS',
        'OTHER_SERVICES','TAILORING','CHILDCARE','PETCARE','PHOTOGRAPHY','HOME_DECOR','CLEANING','DIGITAL'
      ]);
      const categoryToSync = categoryValue || parsed.data.mainCategory;
      if (categoryToSync && typeof categoryToSync === 'string' && VALID_BUSINESS_CATEGORIES.has(categoryToSync)) {
        try {
          await storage.deleteBusinessCategoriesByBusiness(id);
          await storage.createBusinessCategory({ businessId: id, category: categoryToSync as InsertBusinessCategory['category'] });
        } catch (catErr) {
          logger.warn(`Failed to sync business_categories for business ${id}:`, catErr);
        }
      }

      return res.json(updatedBusiness);
    } catch (error) {
      logRouteError('Error updating business', error, req);
      return res.status(500).json({ message: "Failed to update business" });
    }
  });

  // PUT /api/businesses/:id/categories — replace all business categories (SHOP max 2)
  app.put("/api/businesses/:id/categories", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(id);
      if (!business) return res.status(404).json({ message: "Business not found" });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isAdmin && business.ownerId !== req.user!.id && (!businessAccount || businessAccount.businessId !== id)) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const { categories } = req.body;
      if (!Array.isArray(categories)) return res.status(400).json({ message: "categories must be an array" });

      if (business.businessType === 'SHOP' && categories.length > 2) {
        return res.status(400).json({ message: "SHOP businesses may have at most 2 categories" });
      }

      const VALID_SHOP_CATEGORIES = new Set(['CLOTHING','SOUVENIRS','GROCERIES','ART','JEWELRY','PRODUCTS','OTHER','ELECTRONICS']);
      for (const cat of categories) {
        if (typeof cat !== 'string' || !VALID_SHOP_CATEGORIES.has(cat)) {
          return res.status(400).json({ message: `Invalid category: ${cat}` });
        }
      }

      await storage.deleteBusinessCategoriesByBusiness(id);
      for (const cat of categories) {
        await storage.createBusinessCategory({ businessId: id, category: cat as InsertBusinessCategory['category'] });
      }

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, id, business.name, 'SUPERADMIN_BUSINESS_CATEGORIES_EDIT', {
          categories,
        }).catch(() => {});
      }

      return res.json({ categories });
    } catch (error) {
      logRouteError('Error updating business categories', error, req);
      return res.status(500).json({ message: "Failed to update categories" });
    }
  });

  // Dedicated logo update endpoint — minimal DB touch, only updates logoUrl
  app.patch("/api/businesses/:id/logo", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid business ID" });

      const { logoUrl } = req.body;
      if (typeof logoUrl !== 'string') return res.status(400).json({ message: "logoUrl is required and must be a string" });

      // Authorization: must be business owner or admin
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isAdmin && (!businessAccount || businessAccount.businessId !== id)) {
        return res.status(403).json({ message: "Not authorized to update this business logo" });
      }

      const updatedBusiness = await storage.updateBusiness(id, { logoUrl });

      if (req.user!.role === 'SUPERADMIN') {
        const business = await storage.getBusiness(id);
        if (business && business.ownerId !== req.user!.id) {
          logSuperadminBusinessEdit(req, id, business.name, 'SUPERADMIN_BUSINESS_LOGO_UPDATE', {
            logoUrl,
          }).catch(() => {});
        }
      }

      return res.json({ id: updatedBusiness.id, logoUrl: updatedBusiness.logoUrl });
    } catch (error) {
      logRouteError('Error updating business logo', error, req);
      return res.status(500).json({ message: "Failed to update business logo" });
    }
  });

}
