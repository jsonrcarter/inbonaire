import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, advertisements, deals, businessLocations,
  promoCodes, businessCredits, businessCreditTransactions,
  walletTransactions, payments, userNotifications, posterGenerationUsage,
  photoFlags, eventPhotos, insertDealSchema, insertBusinessLocationSchema,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { syncManager } from "../sync-manager";
import { PRICING, getPlatformFeePercent, calculateOnlineOrderFees } from "../shared/pricing";
import { acquirePaymentLock, releasePaymentLock, getAdPricing } from "./shared";
import { sendNewDealNotification } from "../push-notifications";
import { getPremiumStatus } from "../ad-campaign-service";
import { uploadToFirebaseStorage, deleteFirebaseStorageFile } from "../firebase";
import { uploadLimiter } from "../rate-limit";
import { createCharge } from "../cxpayClient";
import { addDays } from "date-fns";
import { z } from "zod";
import { randomUUID } from "crypto";

export function registerAdsDealsRoutes(app: Express): void {
  // Deals routes
  app.get("/api/deals", async (req, res) => {
    try {
      const businessType = req.query.businessType as string | undefined;
      let deals = await storage.getDeals();

      const now = new Date();

      // Pre-compute SUPERADMIN business IDs so their deals bypass payment check
      const uniqueBizIds = [...new Set(deals.map((d) => d.businessId))];
      const superadminBizIds = new Set<number>();
      for (const bizId of uniqueBizIds) {
        const biz = await storage.getBusiness(bizId);
        if (biz?.ownerId) {
          const owner = await storage.getUser(biz.ownerId);
          if (owner?.role === 'SUPERADMIN') superadminBizIds.add(bizId);
        }
      }

      deals = deals.filter((deal) => {
        if (deal.isActive === false) return false;
        if (deal.validUntil && new Date(deal.validUntil) < now) return false;
        if (deal.paymentStatus !== 'PAID' && !superadminBizIds.has(deal.businessId)) return false;
        return true;
      });

      if (businessType) {
        const filteredDealsPromises = deals.map(async (deal) => {
          const business = await storage.getBusiness(deal.businessId);
          if (!business) return null;
          if (business.businessType === businessType) return deal;
          const owner = await storage.getUser(business.ownerId!);
          if (owner && owner.role === 'SUPERADMIN') return deal;
          return null;
        });
        const filteredResults = await Promise.all(filteredDealsPromises);
        deals = filteredResults.filter((deal): deal is typeof deals[0] => deal !== null);
      }

      // Enhance deals with business info and premium status
      const enhancedDeals = await Promise.all(deals.map(async (deal) => {
        const business = await storage.getBusiness(deal.businessId);
        const premiumStatus = getPremiumStatus(deal.businessId);
        
        return {
          ...deal,
          business: business ? {
            id: business.id,
            name: business.name,
            isPremium: premiumStatus.isPremium,
            logo: business.logoUrl || business.imageUrl,
            dietary: deal.dietaryTags || [],
            dealPrice: deal.dealPrice ?? null,
            originalPrice: deal.originalPrice ?? null,
            showDealPrice: !!(deal.dealPrice && deal.originalPrice)
          } : null
        };
      }));

      return res.json(enhancedDeals);
    } catch (error) {
      logRouteError('Error fetching deals', error, req);
      return res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  // Get deals by business ID
  app.get("/api/businesses/:businessId/deals", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const deals = await storage.getDealsByBusiness(businessId);
      return res.json(deals);
    } catch (error) {
      logRouteError('Error fetching business deals', error, req);
      return res.status(500).json({ message: "Failed to fetch business deals" });
    }
  });

  // =====================
  // BUSINESS LOCATION ROUTES (Multi-location support)
  // =====================

  app.get("/api/business-locations", async (req, res) => {
    try {
      const allLocations = await db.select({
        id: businessLocations.id,
        businessId: businessLocations.businessId,
        name: businessLocations.name,
        address: businessLocations.address,
        phone: businessLocations.phone,
        latitude: businessLocations.latitude,
        longitude: businessLocations.longitude,
        operatingHours: businessLocations.operatingHours,
        isActive: businessLocations.isActive,
        isPrimary: businessLocations.isPrimary,
        businessName: businesses.name,
      }).from(businessLocations)
        .innerJoin(businesses, eq(businessLocations.businessId, businesses.id))
        .where(eq(businessLocations.isActive, true));
      return res.json(allLocations);
    } catch (error) {
      logRouteError('Error fetching all business locations', error, req);
      return res.status(500).json({ message: "Failed to fetch business locations" });
    }
  });

  app.get("/api/businesses/:businessId/locations", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const locations = await storage.getBusinessLocations(businessId);
      return res.json(locations);
    } catch (error) {
      logRouteError('Error fetching business locations', error, req);
      return res.status(500).json({ message: "Failed to fetch business locations" });
    }
  });

  app.post("/api/businesses/:businessId/locations", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const locationData = { ...req.body, businessId };
      const parsed = insertBusinessLocationSchema.safeParse(locationData);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid location data", errors: parsed.error.flatten() });
      }

      const location = await storage.createBusinessLocation(parsed.data);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BUSINESS_LOCATION_CREATE', {
          locationId: location.id,
          locationName: location.name,
        }).catch(() => {});
      }

      return res.status(201).json(location);
    } catch (error) {
      logRouteError('Error creating business location', error, req);
      return res.status(500).json({ message: "Failed to create business location" });
    }
  });

  app.put("/api/businesses/:businessId/locations/:locationId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      const locationId = parseInt(req.params.locationId as string);
      if (isNaN(businessId) || isNaN(locationId)) return res.status(400).json({ message: "Invalid ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const existing = await storage.getBusinessLocation(locationId);
      if (!existing || existing.businessId !== businessId) {
        return res.status(404).json({ message: "Location not found" });
      }

      const { id: _id, businessId: _bid, createdAt: _ca, updatedAt: _ua, ...safeData } = req.body;
      const updated = await storage.updateBusinessLocation(locationId, safeData);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BUSINESS_LOCATION_EDIT', {
          locationId,
          changedFields: Object.keys(safeData),
        }).catch(() => {});
      }

      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating business location', error, req);
      return res.status(500).json({ message: "Failed to update business location" });
    }
  });

  app.delete("/api/businesses/:businessId/locations/:locationId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      const locationId = parseInt(req.params.locationId as string);
      if (isNaN(businessId) || isNaN(locationId)) return res.status(400).json({ message: "Invalid ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const existing = await storage.getBusinessLocation(locationId);
      if (!existing || existing.businessId !== businessId) {
        return res.status(404).json({ message: "Location not found" });
      }

      await storage.deleteBusinessLocation(locationId);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BUSINESS_LOCATION_DELETE', {
          locationId,
          locationName: existing.name,
        }).catch(() => {});
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting business location', error, req);
      return res.status(500).json({ message: "Failed to delete business location" });
    }
  });

  // =====================
  // ADVERTISEMENT ROUTES
  // =====================

  // Get advertisements by category (for banner display)
  app.get("/api/advertisements", async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      let ads;
      
      if (category) {
        ads = await storage.getActiveAdvertisementsByCategory(category.toUpperCase());
      } else {
        ads = await storage.getAdvertisements();
      }

      // Enhance with business info
      const enhancedAds = await Promise.all(ads.map(async (ad) => {
        const business = await storage.getBusiness(ad.businessId);
        return {
          ...ad,
          businessName: business?.name || 'Unknown Business',
          businessLogo: business?.logoUrl || business?.imageUrl
        };
      }));

      return res.json(enhancedAds);
    } catch (error) {
      logRouteError('Error fetching advertisements', error, req);
      return res.status(500).json({ message: "Failed to fetch advertisements" });
    }
  });

  // Get advertisements by business (for business owner)
  app.get("/api/businesses/:businessId/advertisements", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const ads = await storage.getAdvertisementsByBusiness(businessId);
      return res.json(ads);
    } catch (error) {
      logRouteError('Error fetching business advertisements', error, req);
      return res.status(500).json({ message: "Failed to fetch business advertisements" });
    }
  });

  // Create advertisement (requires business owner or admin)
  // Poster usage: get current user's usage for this month
  app.get("/api/poster-usage", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const usage = await storage.getPosterUsage(req.user!.id, monthYear);
      const settings = await storage.getPosterSettings();
      return res.json({
        monthYear,
        generationsUsed: usage?.generationsUsed ?? 0,
        paidGenerations: usage?.paidGenerations ?? 0,
        totalGenerationCost: usage?.totalGenerationCost ?? '0.00',
        freeLimit: settings.freeMonthlyLimit,
        pricePerGeneration: settings.pricePerGeneration,
        maxSafetyLimit: settings.maxSafetyLimit,
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  // Poster usage: pre-generation check
  app.post("/api/poster-usage/check", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const usage = await storage.getPosterUsage(req.user!.id, monthYear);
      const settings = await storage.getPosterSettings();
      const used = usage?.generationsUsed ?? 0;
      const isFree = isSuperAdmin || used < settings.freeMonthlyLimit;
      const atSafetyLimit = !isSuperAdmin && used >= settings.maxSafetyLimit;
      let canGenerate = true;
      let reason = '';

      if (atSafetyLimit) {
        canGenerate = false;
        reason = `Monthly safety limit of ${settings.maxSafetyLimit} generations reached.`;
      } else if (!isFree) {
        const price = parseFloat(settings.pricePerGeneration || '0.20');
        const balance = await storage.getUserAvailableBalance(req.user!.id);
        if (balance < price) {
          canGenerate = false;
          reason = `Insufficient inWallet balance. You need $${price.toFixed(2)} but have $${balance.toFixed(2)}. Please top up your wallet.`;
        }
      }

      return res.json({
        canGenerate,
        isFree: isSuperAdmin || isFree,
        used,
        freeLimit: settings.freeMonthlyLimit,
        pricePerGeneration: settings.pricePerGeneration,
        reason,
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: get platform-wide poster usage stats (SUPERADMIN only)
  app.get("/api/admin/poster-usage/stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user!.role !== 'SUPERADMIN') return res.sendStatus(403);
    try {
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const stats = await storage.getPlatformPosterStats(monthYear);
      const settings = await storage.getPosterSettings();
      return res.json({ monthYear, ...stats, settings });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: update poster generation settings
  app.patch("/api/admin/poster-usage/settings", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user!.role !== 'SUPERADMIN') return res.sendStatus(403);
    try {
      const settingsSchema = z.object({
        freeMonthlyLimit: z.number().int().min(0).max(1000).optional(),
        pricePerGeneration: z.union([z.string(), z.number()]).optional().transform(v => v !== undefined ? String(v) : undefined),
        maxSafetyLimit: z.number().int().min(1).max(10000).optional(),
      });
      const parsed = settingsSchema.parse(req.body);

      if (parsed.freeMonthlyLimit !== undefined && parsed.maxSafetyLimit !== undefined && parsed.freeMonthlyLimit > parsed.maxSafetyLimit) {
        return res.status(400).json({ message: "Free limit cannot exceed safety cap" });
      }

      const updates: any = {};
      if (parsed.freeMonthlyLimit !== undefined) updates.freeMonthlyLimit = parsed.freeMonthlyLimit;
      if (parsed.pricePerGeneration !== undefined) {
        const priceNum = parseFloat(parsed.pricePerGeneration);
        if (isNaN(priceNum) || priceNum < 0) return res.status(400).json({ message: "Invalid price" });
        updates.pricePerGeneration = priceNum.toFixed(2);
      }
      if (parsed.maxSafetyLimit !== undefined) updates.maxSafetyLimit = parsed.maxSafetyLimit;

      const updated = await storage.updatePosterSettings(updates);
      return res.json(updated);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid settings values", errors: error.issues });
      }
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: reset a user's poster generation usage for the current month
  app.post("/api/admin/poster-usage/reset", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user!.role !== 'SUPERADMIN') return res.sendStatus(403);
    try {
      const { userId } = req.body;
      if (!userId || isNaN(parseInt(userId))) {
        return res.status(400).json({ message: "userId is required" });
      }
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      await db.insert(posterGenerationUsage).values({
        userId: parseInt(userId),
        monthYear,
        generationsUsed: 0,
        paidGenerations: 0,
        totalGenerationCost: '0.00',
      }).onConflictDoUpdate({
        target: [posterGenerationUsage.userId, posterGenerationUsage.monthYear],
        set: { generationsUsed: 0, paidGenerations: 0, totalGenerationCost: '0.00' },
      });
      logger.info(`SUPERADMIN (${req.user?.username}) reset poster usage for user ${userId}`);
      return res.json({ success: true, message: `Poster usage reset for user ${userId}` });
    } catch (error: any) {
      logRouteError('Error resetting poster usage', error, req);
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: grant extra poster credits (reduce used count) for a user
  app.post("/api/admin/poster-usage/grant", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user!.role !== 'SUPERADMIN') return res.sendStatus(403);
    try {
      const { userId, credits } = req.body;
      if (!userId || isNaN(parseInt(userId))) {
        return res.status(400).json({ message: "userId is required" });
      }
      const creditCount = parseInt(credits) || 0;
      if (creditCount <= 0) return res.status(400).json({ message: "credits must be a positive number" });
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      await db.insert(posterGenerationUsage).values({
        userId: parseInt(userId),
        monthYear,
        generationsUsed: 0,
        paidGenerations: 0,
        totalGenerationCost: '0.00',
      }).onConflictDoUpdate({
        target: [posterGenerationUsage.userId, posterGenerationUsage.monthYear],
        set: {
          generationsUsed: sql`GREATEST(0, ${posterGenerationUsage.generationsUsed} - ${creditCount})`,
        },
      });
      logger.info(`SUPERADMIN (${req.user?.username}) granted ${creditCount} poster credits to user ${userId}`);
      return res.json({ success: true, message: `Granted ${creditCount} poster credit(s) to user ${userId}` });
    } catch (error: any) {
      logRouteError('Error granting poster credits', error, req);
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: get flagged vibes photos awaiting review
  app.get("/api/admin/flagged-photos", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const flags = await db
        .select({
          id: photoFlags.id,
          photoId: photoFlags.photoId,
          reporterId: photoFlags.userId,
          reason: photoFlags.reason,
          status: photoFlags.status,
          createdAt: photoFlags.createdAt,
          storageKey: eventPhotos.storageKey,
          thumbnailKey: eventPhotos.thumbnailKey,
          caption: eventPhotos.caption,
          isHidden: eventPhotos.isHidden,
        })
        .from(photoFlags)
        .leftJoin(eventPhotos, eq(eventPhotos.id, photoFlags.photoId))
        .where(eq(photoFlags.status, 'PENDING'))
        .orderBy(desc(photoFlags.createdAt))
        .limit(100);
      return res.json(flags);
    } catch (error: any) {
      logRouteError('Error fetching flagged photos', error, req);
      return res.status(500).json({ message: error.message });
    }
  });

  // Admin: approve or remove a flagged photo
  app.post("/api/admin/flagged-photos/:id/action", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const flagId = parseInt(req.params.id as string);
      const { action } = req.body; // 'approve' | 'remove'
      if (isNaN(flagId) || !['approve', 'remove'].includes(action)) {
        return res.status(400).json({ message: "Invalid request" });
      }
      const [flag] = await db.select().from(photoFlags).where(eq(photoFlags.id, flagId));
      if (!flag) return res.status(404).json({ message: "Flag not found" });
      if (action === 'remove') {
        // Delete the photo itself (it exists in eventPhotos/vibes table)
        await db.delete(eventPhotos).where(eq(eventPhotos.id, flag.photoId));
      }
      await db.update(photoFlags)
        .set({ status: action === 'remove' ? 'ESCALATED' : 'REVIEWED' })
        .where(eq(photoFlags.id, flagId));
      return res.json({ success: true, action });
    } catch (error: any) {
      logRouteError('Error actioning flagged photo', error, req);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/ads/generate-poster", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const { 
        adType, title, promoText, concept, visualStyle, 
        brandColors, businessName, referenceNote, size, useCase 
      } = req.body;

      // Validate required fields
      if (!adType || !title || !promoText || !businessName) {
        return res.status(400).json({ message: "Missing required fields: adType, title, promoText, businessName" });
      }

      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      // Check usage limits before proceeding (skip for SUPERADMIN)
      const now = new Date();
      const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const usage = await storage.getPosterUsage(req.user!.id, monthYear);
      const settings = await storage.getPosterSettings();
      const used = usage?.generationsUsed ?? 0;
      const isFree = isSuperAdmin || used < settings.freeMonthlyLimit;
      const price = parseFloat(settings.pricePerGeneration || '0.20');

      if (!isSuperAdmin && used >= settings.maxSafetyLimit) {
        return res.status(429).json({ message: `Monthly safety limit of ${settings.maxSafetyLimit} generations reached.` });
      }

      if (!isSuperAdmin && !isFree) {
        const balance = await storage.getUserAvailableBalance(req.user!.id);
        if (balance < price) {
          return res.status(402).json({
            message: `Insufficient inWallet balance. You need $${price.toFixed(2)} but have $${balance.toFixed(2)}. Please top up your wallet.`
          });
        }
      }

      const { generateImageBuffer } = await import('../replit_integrations/image/client');

      const validSizes = ["1024x1024", "512x512", "256x256", "1792x1024", "1024x1792"] as const;
      type ValidSize = typeof validSizes[number];
      const imageSize: ValidSize = validSizes.includes(size) ? size : "1024x1024";

      const orientationHint = imageSize === "1792x1024" 
        ? "The image is LANDSCAPE (wide). Compose content horizontally — place key elements side by side across the width. Do NOT center everything vertically." 
        : imageSize === "1024x1792" 
        ? "The image is PORTRAIT (tall). Compose content vertically — stack elements from top to bottom. Use the full height." 
        : "The image is SQUARE. Balance content evenly across the canvas.";

      const useCaseHint = useCase ? `This image will be used as: ${useCase}. Design it appropriately for that context.` : "";

      const prompt = `Create a high-quality professional ${adType} image for ${businessName}.
Headline: "${title}". Promotional text: "${promoText}".
${useCaseHint}
${orientationHint}
${concept ? "Concept and theme: " + concept : ""}
${brandColors?.length ? "Brand colors to use: " + (Array.isArray(brandColors) ? brandColors.join(", ") : brandColors) : ""}
${visualStyle ? "Visual style: " + visualStyle : ""}
${referenceNote ? "Visual reference description: " + referenceNote : ""}
The image must be print-ready and commercially polished. Do not include any spelling errors. Text should be clearly readable.`;

      const imageBuffer = await generateImageBuffer(prompt, imageSize);
      const posterFileName = `poster-ads/${req.user!.id}-${Date.now()}.png`;
      let imageUrl: string;
      try {
        imageUrl = await uploadToFirebaseStorage(posterFileName, imageBuffer, 'image/png');
      } catch (_uploadErr) {
        // Fallback to base64 if Firebase storage unavailable
        const base64 = imageBuffer.toString('base64');
        imageUrl = `data:image/png;base64,${base64}`;
      }
      const revisedPrompt = undefined;

      if (!isSuperAdmin) {
        // Increment count and charge if needed (skip entirely for SUPERADMIN)
        const newUsed = used + 1;
        const wasPaid = !isFree;
        const newPaid = (usage?.paidGenerations ?? 0) + (wasPaid ? 1 : 0);
        const newCost = parseFloat(usage?.totalGenerationCost ?? '0') + (wasPaid ? price : 0);

        await storage.upsertPosterUsage(req.user!.id, monthYear, {
          generationsUsed: newUsed,
          paidGenerations: newPaid,
          totalGenerationCost: newCost.toFixed(2),
        });

        // Deduct from wallet if this was a paid generation
        if (wasPaid) {
          const user = await storage.getUser(req.user!.id);
          if (user) {
            const currentBalance = parseFloat(user.walletBalance || '0');
            const newBalance = currentBalance - price;
            await storage.updateUser(req.user!.id, { walletBalance: newBalance.toFixed(2) });
            await storage.createWalletTransaction({
              userId: req.user!.id,
              type: 'DEBIT',
              amount: price.toFixed(2),
              balanceBefore: currentBalance.toFixed(2),
              balanceAfter: newBalance.toFixed(2),
              description: `AI Poster generation (${monthYear}, #${newUsed})`,
            });
          }
        }

        return res.json({ imageUrl, revisedPrompt, generationsUsed: newUsed, wasPaid });
      } else {
        return res.json({ imageUrl, revisedPrompt, generationsUsed: 0, wasPaid: false });
      }
    } catch (error: any) {
      logRouteError('Error generating poster', error, req);
      const errorMsg = error.message || "Failed to generate poster";
      if (errorMsg.includes('API key') || errorMsg.includes('authentication') || errorMsg.includes('Incorrect API key')) {
        return res.json({ configured: false, message: "AI image generation is not properly configured. Please contact support." });
      }
      return res.status(500).json({ 
        message: errorMsg
      });
    }
  });

  // ===== PDF MENU ROUTES =====
  app.post("/api/business/:businessId/pdf-menu", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      if (!req.files || !(req.files as any)?.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = (req.files as any).file;
      if (file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: "Only PDF files are allowed" });
      }

      const maxSize = 20 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 20MB." });
      }

      const fileName = `pdf-menus/${businessId}-${Date.now()}.pdf`;
      const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

      const existingMenu = await storage.getActivePdfMenu(businessId);
      if (existingMenu) {
        try { await deleteFirebaseStorageFile(existingMenu.filePath); } catch (e) {
          logger.warn(`Failed to delete old PDF file for business ${businessId}:`, e);
        }
        await storage.deletePdfMenu(existingMenu.id);
      }

      const pdfMenu = await storage.createPdfMenu({
        businessId,
        fileName: file.name,
        filePath: url,
        sizeInBytes: file.size,
        isActive: true,
        title: (req.body as { title?: string })?.title || file.name,
      });

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PDF_MENU_UPLOAD', {
          fileName: file.name,
          fileSizeBytes: file.size,
        }).catch(() => {});
      }

      return res.json(pdfMenu);
    } catch (error: any) {
      logRouteError('Error uploading PDF menu', error, req);
      return res.status(500).json({ message: error.message || "Failed to upload PDF menu" });
    }
  });

  app.get("/api/business/:businessId/pdf-menu", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const pdfMenu = await storage.getActivePdfMenu(businessId);
      if (!pdfMenu) return res.json(null);

      return res.json(pdfMenu);
    } catch (error: any) {
      logRouteError('Error fetching PDF menu', error, req);
      return res.status(500).json({ message: "Failed to fetch PDF menu" });
    }
  });

  app.delete("/api/business/:businessId/pdf-menu", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const pdfMenu = await storage.getActivePdfMenu(businessId);
      if (!pdfMenu) return res.status(404).json({ message: "No PDF menu found" });

      try { await deleteFirebaseStorageFile(pdfMenu.filePath); } catch (e) {
        logger.warn(`Failed to delete PDF file for business ${businessId}:`, e);
      }
      await storage.deletePdfMenu(pdfMenu.id);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PDF_MENU_DELETE', {
          fileName: pdfMenu.fileName,
        }).catch(() => {});
      }

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting PDF menu', error, req);
      return res.status(500).json({ message: "Failed to delete PDF menu" });
    }
  });

  app.post("/api/advertisements", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { businessId, title, description, imageUrl, link, category, startDate, endDate, durationDays } = req.body;
      
      // Validate required fields
      if (!businessId || !title || !imageUrl || !category || !startDate || !endDate) {
        return res.status(400).json({ message: "Missing required fields: businessId, title, imageUrl, category, startDate, endDate" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user!.id);
      const isOwner = userBusinesses.some(b => b.id === businessId);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to create ads for this business" });
      }
      
      // Create with PENDING payment status (only admin can set to PAID)
      const ad = await storage.createAdvertisement({
        businessId,
        title,
        description,
        imageUrl,
        link,
        category,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        durationDays: durationDays || 1,
        paymentStatus: 'PENDING', // Always start as PENDING
        isActive: false, // Not active until payment confirmed
      });
      
      return res.status(201).json(ad);
    } catch (error) {
      logRouteError('Error creating advertisement', error, req);
      return res.status(500).json({ message: "Failed to create advertisement" });
    }
  });

  // Update advertisement (owner or admin only, cannot change paymentStatus)
  app.patch("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const existingAd = await storage.getAdvertisement(id);
      
      if (!existingAd) {
        return res.status(404).json({ message: "Advertisement not found" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user!.id);
      const isOwner = userBusinesses.some(b => b.id === existingAd.businessId);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to update this advertisement" });
      }
      
      const { paymentStatus, paidAt, stripePaymentIntentId, ...allowedUpdates } = req.body;
      
      // Only admin can modify payment-related fields
      const updateData = isAdmin 
        ? { ...req.body }
        : { ...allowedUpdates };
      
      if (updateData.startDate && typeof updateData.startDate === 'string') {
        updateData.startDate = new Date(updateData.startDate);
      }
      if (updateData.endDate && typeof updateData.endDate === 'string') {
        updateData.endDate = new Date(updateData.endDate);
      }
      if (updateData.paidAt && typeof updateData.paidAt === 'string') {
        updateData.paidAt = new Date(updateData.paidAt);
      }
      
      const ad = await storage.updateAdvertisement(id, updateData);
      return res.json(ad);
    } catch (error) {
      logRouteError('Error updating advertisement', error, req);
      return res.status(500).json({ message: "Failed to update advertisement" });
    }
  });

  // Delete advertisement (owner or admin only)
  app.delete("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const existingAd = await storage.getAdvertisement(id);
      
      if (!existingAd) {
        return res.status(404).json({ message: "Advertisement not found" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user!.id);
      const isOwner = userBusinesses.some(b => b.id === existingAd.businessId);
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to delete this advertisement" });
      }
      
      await storage.deleteAdvertisement(id);
      return res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting advertisement', error, req);
      return res.status(500).json({ message: "Failed to delete advertisement" });
    }
  });

  // =====================
  // PREMIUM STATUS ROUTES
  // =====================

  // Check premium status for a business (dynamic based on active paid content or free Pro subscription)
  app.get("/api/businesses/:businessId/premium-status", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      // Check paid-content premium (ads/deals)
      let isPremium = await storage.checkBusinessPremiumStatus(businessId);

      if (!isPremium) {
        // Also grant premium for active subscription (paid or free Pro tier)
        const biz = await storage.getBusiness(businessId);
        if (biz) {
          const isFreeGrant = Boolean(biz.isFreeSubscription);
          const proTier = biz.subscriptionType === 'INBONAIRE_TEAMS';
          const anyQualifyingTier = proTier ||
            biz.subscriptionType === 'BUSINESS_ACCOUNT' ||
            biz.subscriptionType === 'HAPPY_HOUR_CLUB';
          // Paid active: qualifying tier, truly active (not a free-grant override)
          const paidActive = !isFreeGrant && biz.subscriptionStatus === 'active' && anyQualifyingTier;
          // Free grant: only Pro tier qualifies — free Business does not
          const freeUntil = biz.freeSubscriptionUntil;
          const freeActive = isFreeGrant && proTier &&
            (!freeUntil || new Date() < new Date(freeUntil));
          isPremium = paidActive || freeActive;
        }
      }

      return res.json({ businessId, isPremium });
    } catch (error) {
      logRouteError('Error checking premium status', error, req);
      return res.status(500).json({ message: "Failed to check premium status" });
    }
  });

  // Get all businesses with active premium status
  app.get("/api/premium-businesses", async (req, res) => {
    try {
      const businessIds = await storage.getBusinessesWithActivePaidContent();
      return res.json({ premiumBusinessIds: businessIds });
    } catch (error) {
      logRouteError('Error fetching premium businesses', error, req);
      return res.status(500).json({ message: "Failed to fetch premium businesses" });
    }
  });

  // Get business order settings
  app.get("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      return res.json({
        pickupEnabled: business.pickupEnabled ?? true,
        deliveryAvailable: business.deliveryAvailable ?? false,
        dineInEnabled: business.hasTableReservation ?? true,
        giftOrderingEnabled: business.giftsEnabled ?? false,
        bookingsEnabled: business.bookingsEnabled ?? false,
        tabsEnabled: business.tabsEnabled ?? false,
        deliveryRadius: business.deliveryRadius || 5,
        deliveryFee: business.deliveryFee ?? null,
        mobileServiceFee: business.mobileServiceFee ?? null,
        mobileServiceAvailable: business.mobileServiceAvailable ?? false,
        estimatedPickupTime: business.estimatedPickupTime || 15,
        estimatedDeliveryTime: business.estimatedDeliveryTime || 30,
        minimumOrderAmount: business.minimumOrderAmount || '0.00',
        maxOrdersPerHour: business.maxOrdersPerHour || 20,
        autoAcceptOrders: business.autoAcceptOrders ?? false,
        acceptsCash: business.acceptsCash ?? true,
        acceptsCard: business.acceptsCard ?? true,
        acceptsQr: business.acceptsQr ?? true,
        acceptsWallet: business.acceptsWallet ?? true,
      });
    } catch (error) {
      logRouteError('Error fetching business order settings', error, req);
      return res.status(500).json({ message: "Failed to fetch business order settings" });
    }
  });

  // Update business order settings
  app.put("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Check if user owns the business or is superadmin
      if (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to update this business" });
      }

      const {
        pickupEnabled,
        deliveryAvailable,
        deliveryEnabled,
        dineInEnabled,
        giftOrderingEnabled,
        bookingsEnabled,
        tabsEnabled,
        deliveryRadius,
        deliveryFee,
        mobileServiceFee,
        estimatedDeliveryTime,
        acceptsCash,
        acceptsCard,
        acceptsQr,
        acceptsWallet,
      } = req.body;

      const updateData: any = {
        pickupEnabled: pickupEnabled ?? business.pickupEnabled,
        deliveryAvailable: (deliveryAvailable ?? deliveryEnabled) ?? business.deliveryAvailable,
        hasTableReservation: dineInEnabled ?? business.hasTableReservation,
        giftsEnabled: giftOrderingEnabled ?? business.giftsEnabled,
        bookingsEnabled: bookingsEnabled ?? business.bookingsEnabled,
        tabsEnabled: tabsEnabled ?? business.tabsEnabled,
        acceptsCash: acceptsCash ?? business.acceptsCash,
        acceptsCard: acceptsCard ?? business.acceptsCard,
        acceptsQr: acceptsQr ?? business.acceptsQr,
        acceptsWallet: acceptsWallet ?? business.acceptsWallet,
      };
      if (deliveryRadius !== undefined) updateData.deliveryRadius = parseInt(deliveryRadius);
      if (deliveryFee !== undefined) updateData.deliveryFee = deliveryFee === '' || deliveryFee === null ? null : String(deliveryFee);
      if (mobileServiceFee !== undefined) updateData.mobileServiceFee = mobileServiceFee === '' || mobileServiceFee === null ? null : String(mobileServiceFee);
      if (estimatedDeliveryTime !== undefined) updateData.estimatedDeliveryTime = parseInt(estimatedDeliveryTime);

      const updatedBusiness = await storage.updateBusiness(businessId, updateData);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BUSINESS_ORDER_SETTINGS_EDIT', {
          changedFields: Object.keys(updateData),
          after: updateData,
        }).catch(() => {});
      }

      return res.json({
        pickupEnabled: updatedBusiness.pickupEnabled ?? true,
        deliveryAvailable: updatedBusiness.deliveryAvailable ?? false,
        dineInEnabled: updatedBusiness.hasTableReservation ?? true,
        giftOrderingEnabled: updatedBusiness.giftsEnabled ?? false,
        bookingsEnabled: updatedBusiness.bookingsEnabled ?? false,
        tabsEnabled: updatedBusiness.tabsEnabled ?? false,
        deliveryRadius: updatedBusiness.deliveryRadius || 5,
        deliveryFee: updatedBusiness.deliveryFee ?? null,
        mobileServiceFee: updatedBusiness.mobileServiceFee ?? null,
        acceptsCash: updatedBusiness.acceptsCash ?? true,
        acceptsCard: updatedBusiness.acceptsCard ?? true,
        acceptsQr: updatedBusiness.acceptsQr ?? true,
        acceptsWallet: updatedBusiness.acceptsWallet ?? true,
        mobileServiceAvailable: updatedBusiness.mobileServiceAvailable ?? false,
        estimatedDeliveryTime: updatedBusiness.estimatedDeliveryTime || 30
      });
    } catch (error) {
      logRouteError('Error updating business order settings', error, req);
      return res.status(500).json({ message: "Failed to update business order settings" });
    }
  });

  // Create a new deal
  app.post("/api/deals", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      // Validate input data
      const validationResult = insertDealSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.issues 
        });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(validationResult.data.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && !['ADMIN', 'SUPERADMIN'].includes(req.user!.role || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const hasBusinessAccount = businessAccount && businessAccount.businessId === validationResult.data.businessId;
        if (!hasBusinessAccount) {
          return res.status(403).json({ message: "You do not have permission to create deals for this business" });
        }
      }

      // Enforce 4 active special offers limit per business
      const existingDeals = await storage.getDealsByBusiness(validationResult.data.businessId);
      const activeDealsCount = existingDeals.filter(d => d.isActive !== false).length;
      if (activeDealsCount >= 4) {
        return res.status(400).json({ 
          message: "You can only have 4 active special offers at a time. Edit or delete an existing offer first." 
        });
      }

      const dealData = { ...validationResult.data };
      if (req.user!.role === 'SUPERADMIN') {
        dealData.paymentStatus = 'PAID';
        dealData.isActive = true;
        dealData.paidAt = new Date();
      }

      const deal = await storage.createDeal(dealData);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_DEAL_CREATE', {
          dealId: deal.id,
          dealTitle: deal.title,
        }).catch(() => {});
      }

      sendNewDealNotification(deal.id).catch((err: unknown) =>
        logger.error('Failed to send new deal push notifications:', err)
      );

      return res.json(deal);
    } catch (error) {
      logRouteError('Error creating deal', error, req);
      return res.status(500).json({ message: "Failed to create deal" });
    }
  });

  // Update a deal (PUT and PATCH)
  app.put("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      // Get the existing deal to verify ownership
      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && !['ADMIN', 'SUPERADMIN'].includes(req.user!.role || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const hasBusinessAccount = businessAccount && businessAccount.businessId === existingDeal.businessId;
        if (!hasBusinessAccount) {
          return res.status(403).json({ message: "You do not have permission to update this deal" });
        }
      }

      // Validate partial update data
      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.issues 
        });
      }

      // If setting isActive to true, enforce 4 active special offers limit
      if (validationResult.data.isActive === true && existingDeal.isActive !== true) {
        const allDeals = await storage.getDealsByBusiness(existingDeal.businessId);
        const activeDealsCount = allDeals.filter(d => d.isActive !== false && d.id !== id).length;
        if (activeDealsCount >= 4) {
          return res.status(400).json({ 
            message: "You can only have 4 active special offers at a time. Deactivate an existing offer first." 
          });
        }
      }

      const deal = await storage.updateDeal(id, validationResult.data);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_DEAL_EDIT', {
          dealId: id,
          dealTitle: existingDeal.title,
          changedFields: Object.keys(validationResult.data),
        }).catch(() => {});
      }

      return res.json(deal);
    } catch (error) {
      logRouteError('Error updating deal', error, req);
      return res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Update a deal (PATCH - alias for PUT)
  app.patch("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && !['ADMIN', 'SUPERADMIN'].includes(req.user!.role || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const hasBusinessAccount = businessAccount && businessAccount.businessId === existingDeal.businessId;
        if (!hasBusinessAccount) {
          return res.status(403).json({ message: "You do not have permission to update this deal" });
        }
      }

      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.issues 
        });
      }

      // If setting isActive to true, enforce 4 active special offers limit
      if (validationResult.data.isActive === true && existingDeal.isActive !== true) {
        const allDeals = await storage.getDealsByBusiness(existingDeal.businessId);
        const activeDealsCount = allDeals.filter(d => d.isActive !== false && d.id !== id).length;
        if (activeDealsCount >= 4) {
          return res.status(400).json({ 
            message: "You can only have 4 active special offers at a time. Deactivate an existing offer first." 
          });
        }
      }

      const deal = await storage.updateDeal(id, validationResult.data);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_DEAL_EDIT', {
          dealId: id,
          dealTitle: existingDeal.title,
          changedFields: Object.keys(validationResult.data),
        }).catch(() => {});
      }

      return res.json(deal);
    } catch (error) {
      logRouteError('Error updating deal', error, req);
      return res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Delete a deal
  app.delete("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      // Get the existing deal to verify ownership
      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to delete this deal" });
      }

      await storage.deleteDeal(id);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_DEAL_DELETE', {
          dealId: id,
          dealTitle: existingDeal.title,
        }).catch(() => {});
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting deal', error, req);
      return res.status(500).json({ message: "Failed to delete deal" });
    }
  });

  // ============================================
  // SPECIAL OFFER PAYMENT ROUTES ($3/day)
  // Payment is deducted from the business owner's inWallet balance
  // ============================================
  let SPECIAL_OFFER_PRICE_PER_DAY = 3.50;
  let SPECIAL_OFFER_FLAT_30_DAYS = 75.00;

  // Get cost breakdown for a special offer (no charge yet)
  app.post("/api/special-offers/create-payment-intent", authMiddleware, async (req, res) => {
    try {
      const { dealId } = req.body;

      if (!dealId) {
        return res.status(400).json({ error: "Deal ID is required" });
      }

      const deal = await storage.getDeal(dealId);
      if (!deal) {
        return res.status(404).json({ error: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(deal.businessId);
      if (!business) {
        return res.status(404).json({ error: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN") {
        return res.status(403).json({ error: "You do not have permission to pay for this offer" });
      }

      const pricing = await getAdPricing();
      const durationDays = deal.durationDays || 1;
      const totalCost = durationDays === 30 ? pricing.specialOfferFlat30 : durationDays * pricing.specialOfferDaily;

      const availableBalance = await storage.getUserAvailableBalance(req.user!.id);

      const adCredit = await storage.getBusinessCredit(deal.businessId);
      const adCreditBalance = parseFloat(adCredit?.balance || '0');

      await storage.updateDeal(deal.id, {
        totalCost: totalCost.toString(),
        paymentStatus: 'PENDING'
      });

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_SPECIAL_OFFER_PAYMENT_INTENT', {
          dealId: deal.id,
          dealTitle: deal.title,
          totalCost,
          durationDays,
        }).catch(() => {});
      }

      return res.json({
        paymentIntentId: `wallet_preview_${deal.id}`,
        amount: totalCost,
        durationDays,
        walletBalance: availableBalance,
        adCreditBalance,
        sufficient: availableBalance >= totalCost,
        adCreditSufficient: adCreditBalance >= totalCost
      });
    } catch (error) {
      logRouteError('Error creating special offer payment preview', error, req);
      return res.status(500).json({ error: "Failed to prepare payment" });
    }
  });

  // Confirm payment for special offer — deducts from ad credits or business owner's inWallet
  app.post("/api/special-offers/confirm-payment", authMiddleware, async (req, res) => {
    const { dealId, paymentIntentId, paymentMethod } = req.body;

    if (!dealId) {
      return res.status(400).json({ error: "Deal ID is required" });
    }

    const lockKey = `special_offer_payment_${dealId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(409).json({ error: "Payment is already being processed. Please wait." });
    }

    try {
      const deal = await storage.getDeal(dealId);
      if (!deal) {
        return res.status(404).json({ error: "Deal not found" });
      }

      // Verify ownership
      const business = await storage.getBusiness(deal.businessId);
      if (!business || (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN")) {
        return res.status(403).json({ error: "Access denied" });
      }

      if (deal.paymentStatus === 'PAID') {
        return res.status(400).json({ error: "This deal has already been paid for." });
      }

      const pricing = await getAdPricing();
      const durationDays = deal.durationDays || 1;
      const totalCost = durationDays === 30 ? pricing.specialOfferFlat30 : durationDays * pricing.specialOfferDaily;

      if (paymentMethod === 'credits') {
        const adCredit = await storage.getBusinessCredit(deal.businessId);
        const creditBalance = parseFloat(adCredit?.balance || '0');
        if (creditBalance < totalCost) {
          return res.status(400).json({
            error: `Insufficient ad credits. You need $${totalCost.toFixed(2)} but have $${creditBalance.toFixed(2)}.`
          });
        }
        await storage.deductBusinessCredit(
          deal.businessId,
          totalCost,
          `Special offer boost: ${deal.title} (${durationDays} day${durationDays > 1 ? 's' : ''})`,
          deal.id,
          'DEAL'
        );
      } else {
        const user = await storage.getUser(req.user!.id);
        const walletBalance = parseFloat(user?.walletBalance || '0');
        const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
        if (availableBalance < totalCost) {
          return res.status(400).json({ 
            error: `Insufficient wallet balance. You need $${totalCost.toFixed(2)} but have $${availableBalance.toFixed(2)} available.`
          });
        }

        const newBalance = walletBalance - totalCost;
        await storage.updateUser(req.user!.id, { walletBalance: newBalance.toFixed(2) });
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: totalCost.toFixed(2),
          description: `Special offer boost: ${deal.title} (${durationDays} day${durationDays > 1 ? 's' : ''})`,
          status: 'COMPLETED',
          referenceId: `deal_${deal.id}`
        });
      }

      // Calculate valid until date and activate the deal
      const validUntil = new Date();
      validUntil.setDate(validUntil.getDate() + durationDays);

      await storage.updateDeal(deal.id, {
        paymentStatus: 'PAID',
        paidAt: new Date(),
        isActive: true,
        validUntil
      });

      const updatedDeal = await storage.getDeal(deal.id);
      logger.info(`Special offer ${deal.id} activated via wallet deduction by user ${req.user!.id}`);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, business.id, business.name, 'SUPERADMIN_SPECIAL_OFFER_CONFIRM_PAYMENT', {
          dealId: deal.id,
          dealTitle: deal.title,
          paymentMethod,
          totalCost,
          durationDays,
        }).catch(() => {});
      }

      return res.json({
        success: true,
        deal: updatedDeal,
        message: `Special offer activated for ${durationDays} day${durationDays > 1 ? 's' : ''}`
      });
    } catch (error) {
      logRouteError('Error confirming special offer payment', error, req);
      return res.status(500).json({ error: "Failed to process payment" });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Get pricing info for special offers
  app.get("/api/special-offers/pricing", async (req, res) => {
    const pricing = await getAdPricing();
    return res.json({
      pricePerDay: pricing.specialOfferDaily,
      flatRate30Days: pricing.specialOfferFlat30,
      currency: 'USD',
      minDays: 1,
      maxDays: 30,
      description: 'Special offers are displayed on your business profile and the shopping page'
    });
  });

  // Poster Maker: unified post-ad endpoint with wallet deduction
  app.post("/api/poster-maker/post-ad", authMiddleware, async (req, res) => {
    try {
      const postAdSchema = z.object({
        businessId: z.number().int().positive(),
        adType: z.enum(["Special Offer", "Banner Ad"]),
        title: z.string().min(1).max(200),
        description: z.string().max(2000).default(''),
        imageUrl: z.string().url(),
        durationDays: z.number().int().min(1).max(90),
        originalPrice: z.number().min(0).max(99999).nullable().optional(),
        dealPrice: z.number().min(0).max(99999).nullable().optional(),
        discount: z.string().max(50).default(''),
        colorTheme: z.enum(["pink", "blue", "green", "orange", "purple"]).default("pink"),
      });

      const parsed = postAdSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.flatten().fieldErrors });
      }
      const { businessId, adType, title, description, imageUrl, durationDays, originalPrice, dealPrice, discount, colorTheme } = parsed.data;

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const pricing = await getAdPricing();
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      const pricePerDay = adType === "Special Offer" ? pricing.specialOfferDaily : pricing.promotionalBannerDaily;
      const totalCost = durationDays * pricePerDay;

      if (!isSuperAdmin) {
        const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
        if (availableBalance < totalCost) {
          return res.status(400).json({
            error: `Insufficient wallet balance. You need $${totalCost.toFixed(2)} but have $${availableBalance.toFixed(2)} available.`
          });
        }
      }

      let result: any;
      if (adType === "Special Offer") {
        const validUntil = new Date();
        validUntil.setDate(validUntil.getDate() + durationDays);

        result = await storage.createDeal({
          businessId,
          title,
          description: description || '',
          imageUrl,
          discount: discount || '',
          originalPrice: originalPrice != null ? originalPrice.toFixed(2) : null,
          dealPrice: dealPrice != null ? dealPrice.toFixed(2) : null,
          validUntil,
          durationDays,
          colorTheme,
          isActive: true,
          paymentStatus: 'PAID',
          paidAt: new Date(),
          totalCost: totalCost.toFixed(2),
        } as any);
      } else {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(startDate.getDate() + durationDays);

        const category = business.businessType === "RESTAURANT" ? "FOOD" : business.businessType === "SHOP" ? "SHOPPING" : "SERVICES";

        result = await storage.createAdvertisement({
          businessId,
          title,
          description: description || '',
          imageUrl,
          link: `/business/${businessId}`,
          category,
          startDate,
          endDate,
          durationDays,
          isActive: true,
          paymentStatus: 'PAID',
          paidAt: new Date(),
          totalCost: totalCost.toFixed(2),
          costPerDay: pricePerDay.toFixed(2),
        } as any);
      }

      if (!isSuperAdmin) {
        const user = await storage.getUser(req.user!.id);
        const walletBalance = parseFloat(user?.walletBalance || '0');
        const newBalance = walletBalance - totalCost;
        await storage.updateUser(req.user!.id, { walletBalance: newBalance.toFixed(2) });
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: totalCost.toFixed(2),
          description: `${adType}: ${title} (${durationDays} day${durationDays > 1 ? 's' : ''})`,
          status: 'COMPLETED',
          referenceId: `poster_ad_${Date.now()}`
        });
      }

      const type = adType === "Special Offer" ? 'deal' : 'advertisement';

      if (type === 'deal') {
        sendNewDealNotification(result.id).catch((err: unknown) =>
          logger.error('Failed to send new deal push notifications:', err)
        );
      }

      if (isSuperAdmin && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_POSTER_AD_CREATE', {
          adType,
          title,
          durationDays,
          totalCost,
        }).catch(() => {});
      }

      return res.json({ type, id: result.id, [type]: result });
    } catch (error: any) {
      logRouteError('Error posting poster ad', error, req);
      return res.status(500).json({ message: error.message || "Failed to post ad" });
    }
  });

  // ============================================
  // END SPECIAL OFFER PAYMENT ROUTES
  // ============================================

  // Business promo code management routes
  app.get("/api/businesses/:id/promo-codes", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const codes = await storage.getPromoCodesByBusiness(businessId);
      return res.json(codes);
    } catch (error) {
      logRouteError('Error fetching business promo codes', error, req);
      return res.status(500).json({ message: "Failed to fetch promo codes" });
    }
  });

  app.post("/api/businesses/:id/promo-codes", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const schema = z.object({
        code: z.string().min(3).max(30).regex(/^[A-Z0-9_-]+$/i, "Code must contain only letters, numbers, dashes, and underscores"),
        type: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']),
        value: z.string().refine(v => { const n = parseFloat(v); return !isNaN(n) && n > 0; }, "Value must be a positive number"),
        minOrderAmount: z.string().nullable().optional().refine(v => !v || (parseFloat(v) >= 0), "Must be non-negative"),
        maxDiscount: z.string().nullable().optional().refine(v => !v || (parseFloat(v) > 0), "Must be positive"),
        usageLimit: z.number().int().positive().nullable().optional(),
        perUserLimit: z.number().int().positive().nullable().optional(),
        validFrom: z.string().optional().refine(v => !v || !isNaN(Date.parse(v)), "Must be a valid date"),
        validUntil: z.string().nullable().optional().refine(v => !v || !isNaN(Date.parse(v)), "Must be a valid date"),
        isActive: z.boolean().optional(),
        description: z.string().max(200).nullable().optional(),
      }).refine(data => {
        if (data.type === 'PERCENTAGE' && parseFloat(data.value) > 100) return false;
        return true;
      }, { message: "Percentage discount cannot exceed 100%", path: ["value"] });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid data", errors: parsed.error.flatten() });
      }

      const existing = await storage.getPromoCodeByCode(parsed.data.code);
      if (existing) {
        return res.status(409).json({ message: "A promo code with this code already exists" });
      }

      const promoCode = await storage.createPromoCode({
        code: parsed.data.code,
        type: parsed.data.type,
        value: parsed.data.value,
        businessId,
        description: parsed.data.description ?? null,
        minOrderAmount: parsed.data.minOrderAmount ?? null,
        maxDiscount: parsed.data.maxDiscount ?? null,
        usageLimit: parsed.data.usageLimit ?? null,
        perUserLimit: parsed.data.perUserLimit ?? 1,
        isActive: parsed.data.isActive ?? true,
        validFrom: parsed.data.validFrom ? new Date(parsed.data.validFrom) : new Date(),
        validUntil: parsed.data.validUntil ? new Date(parsed.data.validUntil) : null,
      });

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PROMO_CODE_CREATE', {
          promoCodeId: promoCode.id,
          promoCode: promoCode.code,
        }).catch(() => {});
      }

      return res.status(201).json(promoCode);
    } catch (error: any) {
      logRouteError('Error creating promo code', error, req);
      return res.status(500).json({ message: error.message || "Failed to create promo code" });
    }
  });

  app.patch("/api/businesses/:id/promo-codes/:codeId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      const codeId = parseInt(req.params.codeId as string);
      if (isNaN(businessId) || isNaN(codeId)) return res.status(400).json({ message: "Invalid ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const existing = await storage.getPromoCodeById(codeId);
      if (!existing || existing.businessId !== businessId) {
        return res.status(404).json({ message: "Promo code not found" });
      }

      const patchSchema = z.object({
        isActive: z.boolean().optional(),
        validUntil: z.string().nullable().optional().refine(v => !v || !isNaN(Date.parse(v)), "Must be a valid date"),
        usageLimit: z.number().int().positive().nullable().optional(),
        perUserLimit: z.number().int().positive().nullable().optional(),
        description: z.string().max(200).nullable().optional(),
        minOrderAmount: z.string().nullable().optional().refine(v => !v || (parseFloat(v) >= 0 && !isNaN(parseFloat(v))), "Must be a non-negative number"),
        maxDiscount: z.string().nullable().optional().refine(v => !v || (parseFloat(v) > 0 && !isNaN(parseFloat(v))), "Must be a positive number"),
      }).strict();

      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid data", errors: parsed.error.flatten() });
      }

      const updateData: Record<string, unknown> = { ...parsed.data };
      if (parsed.data.validUntil) {
        updateData.validUntil = new Date(parsed.data.validUntil);
      }

      const updated = await storage.updatePromoCode(codeId, updateData);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PROMO_CODE_EDIT', {
          promoCodeId: codeId,
          promoCode: existing.code,
          changedFields: Object.keys(updateData),
        }).catch(() => {});
      }

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating promo code', error, req);
      return res.status(500).json({ message: error.message || "Failed to update promo code" });
    }
  });

  app.delete("/api/businesses/:id/promo-codes/:codeId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      const codeId = parseInt(req.params.codeId as string);
      if (isNaN(businessId) || isNaN(codeId)) return res.status(400).json({ message: "Invalid ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const existing = await storage.getPromoCodeById(codeId);
      if (!existing || existing.businessId !== businessId) {
        return res.status(404).json({ message: "Promo code not found" });
      }

      await storage.deletePromoCode(codeId);

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PROMO_CODE_DELETE', {
          promoCodeId: codeId,
          promoCode: existing.code,
        }).catch(() => {});
      }

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting promo code', error, req);
      return res.status(500).json({ message: error.message || "Failed to delete promo code" });
    }
  });

  // Promo code validation API - supports both promoCodes table and legacy deals
  app.post("/api/promo/validate", async (req, res) => {
    try {
      const { code, businessId, subtotal, userId } = req.body;
      
      if (!code || !businessId) {
        return res.status(400).json({ valid: false, message: "Promo code and business ID are required" });
      }

      const normalizedCode = code.trim().toUpperCase();
      const orderSubtotal = Number(subtotal) || 0;

      // First, check the promoCodes table for proper promo codes
      const promoCode = await storage.getPromoCodeByCode(normalizedCode);
      
      if (promoCode) {
        // Validate promo code is active
        if (!promoCode.isActive) {
          return res.status(400).json({ valid: false, message: "This promo code is no longer active" });
        }

        // Check date validity
        const now = new Date();
        if (promoCode.validFrom && new Date(promoCode.validFrom) > now) {
          return res.status(400).json({ valid: false, message: "This promo code is not yet valid" });
        }
        if (promoCode.validUntil && new Date(promoCode.validUntil) < now) {
          return res.status(400).json({ valid: false, message: "This promo code has expired" });
        }

        // Check if business-specific and matches
        if (promoCode.businessId && promoCode.businessId !== parseInt(businessId)) {
          return res.status(400).json({ valid: false, message: "This promo code is not valid for this business" });
        }

        // Check usage limit
        if (promoCode.usageLimit && promoCode.usageCount >= promoCode.usageLimit) {
          return res.status(400).json({ valid: false, message: "This promo code has reached its usage limit" });
        }

        // Check per-user limit if user is logged in
        if (userId != null && promoCode.perUserLimit) {
          const userUsageCount = await storage.getPromoCodeUserUsageCount(promoCode.id, userId);
          if (userUsageCount >= promoCode.perUserLimit) {
            return res.status(400).json({ valid: false, message: "You have already used this promo code" });
          }
        }

        // Check minimum order amount
        if (promoCode.minOrderAmount && orderSubtotal < Number(promoCode.minOrderAmount)) {
          return res.json({ 
            valid: false, 
            message: `Minimum order of $${Number(promoCode.minOrderAmount).toFixed(2)} required` 
          });
        }

        // Calculate discount
        let discountAmount = 0;
        if (promoCode.type === 'PERCENTAGE') {
          discountAmount = orderSubtotal * (Number(promoCode.value) / 100);
          if (promoCode.maxDiscount && discountAmount > Number(promoCode.maxDiscount)) {
            discountAmount = Number(promoCode.maxDiscount);
          }
        } else {
          discountAmount = Math.min(Number(promoCode.value), orderSubtotal);
        }

        return res.json({
          valid: true,
          promoCodeId: promoCode.id,
          code: promoCode.code,
          discountType: promoCode.type === 'PERCENTAGE' ? 'percent' : 'fixed',
          discountValue: Number(promoCode.value),
          discountAmount: Math.round(discountAmount * 100) / 100,
          description: promoCode.description,
          message: `Promo applied: ${promoCode.description || promoCode.code}`
        });
      }

      const deals = await storage.getDealsByBusiness(parseInt(businessId));
      const now = new Date();
      const matchingDeal = deals.find(d => 
        d.isActive !== false && 
        d.discount && 
        (!d.validUntil || new Date(d.validUntil) >= now) &&
        (d.title?.toUpperCase().includes(normalizedCode) || 
         d.discount.toUpperCase().includes(normalizedCode))
      );

      if (!matchingDeal) {
        return res.status(400).json({ valid: false, message: "Invalid or expired promo code" });
      }

      // Calculate discount from deal
      let discountAmount = 0;
      let discountType = 'fixed';
      const discountStr = matchingDeal.discount || '';
      
      if (discountStr.includes('%')) {
        const percent = parseFloat(discountStr.replace(/[^0-9.]/g, ''));
        discountAmount = orderSubtotal * (percent / 100);
        discountType = 'percent';
      } else {
        discountAmount = Math.min(parseFloat(discountStr.replace(/[^0-9.]/g, '')) || 0, orderSubtotal);
      }

      return res.json({
        valid: true,
        dealId: matchingDeal.id,
        dealTitle: matchingDeal.title,
        discount: discountStr,
        discountAmount: Math.round(discountAmount * 100) / 100,
        discountType,
        message: `Promo applied: ${matchingDeal.title}`
      });
    } catch (error) {
      logRouteError('Error validating promo code', error, req);
      return res.status(500).json({ valid: false, message: "Failed to validate promo code" });
    }
  });

  app.post("/api/ads/banner", authMiddleware, async (req, res) => {
    try {
      const { businessId, planId, category, paymentMethod, paymentToken, billingAddress, payerAuth, binCountry } = req.body;
      if (!businessId || !planId || !category) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }
      const pricing = await getAdPricing();
      const plans: Record<string, { price: number; duration: number }> = {
        promotional_banner: { price: pricing.promotionalBanner30, duration: 30 },
        promotional_banner_daily: { price: pricing.promotionalBannerDaily, duration: 1 },
        promotional_banner_15: { price: pricing.promotionalBanner15, duration: 15 },
        promotional_banner_30: { price: pricing.promotionalBanner30, duration: 30 },
      };
      const plan = plans[planId];
      if (!plan) return res.status(400).json({ message: "Invalid plan ID" });
      if (paymentMethod === 'card' && paymentToken) {
        const chargeResult = await createCharge(plan.price, paymentToken, `Promotional Banner - ${business.name}`, { billingAddress, payerAuth, binCountry });
        if (!chargeResult.configured) {
          return res.status(503).json({ configured: false, message: chargeResult.message });
        }
        if (!chargeResult.success) {
          return res.status(400).json({ error: chargeResult.error });
        }
      } else if (paymentMethod === 'wallet' || paymentMethod === 'credits') {
        const credit = await storage.getBusinessCredit(businessId);
        const creditBalance = parseFloat(credit?.balance || '0');
        if (creditBalance < plan.price) {
          return res.status(400).json({ message: `Insufficient ad credits. You need $${plan.price.toFixed(2)} but have $${creditBalance.toFixed(2)}.` });
        }
        await storage.deductBusinessCredit(businessId, plan.price, `Banner Ad: ${planId} plan for ${category}`, undefined, 'AD_CAMPAIGN');
      } else {
        return res.status(400).json({ message: "Invalid payment method. Use 'card' or 'wallet'." });
      }
      const startDate = new Date();
      const endDate = addDays(startDate, plan.duration);
      const ad = await storage.createAdvertisement({
        businessId,
        title: `${business.name} Banner Ad`,
        description: `Featured ${category} listing`,
        imageUrl: business.imageUrl || "",
        link: `/business/${businessId}`,
        category: category.toUpperCase(),
        startDate,
        endDate,
        durationDays: plan.duration,
        costPerDay: (plan.price / plan.duration).toFixed(2),
        totalCost: plan.price.toFixed(2),
        isActive: true,
        paymentStatus: 'PAID',
        paidAt: new Date(),
      } as any);
      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BANNER_AD_CREATE', { planId, category, durationDays: plan.duration, totalCost: plan.price }).catch(() => {});
      }
      return res.json(ad);
    } catch (error: any) {
      logRouteError('Error creating banner ad', error, req);
      return res.status(500).json({ message: error.message || "Failed to create banner ad" });
    }
  });

  app.post("/api/ads/credits/purchase", authMiddleware, async (req, res) => {
    try {
      const { businessId, amount } = req.body;
      const numAmount = parseFloat(amount);
      if (isNaN(numAmount) || numAmount < 10) {
        return res.status(400).json({ message: "Invalid amount. Minimum purchase is 10." });
      }
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }
      const user = await storage.getUser(req.user!.id);
      const walletBalance = parseFloat(user?.walletBalance || '0');
      if (walletBalance < numAmount) {
        return res.status(400).json({ message: "Insufficient wallet balance. Please top up your wallet first." });
      }
      await storage.updateUser(req.user!.id, { walletBalance: (walletBalance - numAmount).toFixed(2) });
      const transaction = await storage.addBusinessCredit(businessId, numAmount, "Purchased advertisement credits via InWallet", "MANUAL");
      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_AD_CREDITS_PURCHASE', { amount: numAmount }).catch(() => {});
      }
      return res.json(transaction);
    } catch (error: any) {
      logRouteError('Error purchasing credits', error, req);
      return res.status(500).json({ message: error.message || "Failed to purchase credits" });
    }
  });
}
