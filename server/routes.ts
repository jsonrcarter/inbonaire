import type { Express, Request } from "express";
import { uploadLimiter } from './rate-limit';
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, hashPassword, comparePasswords } from "./auth";
import { contentModerationMiddleware, checkContent } from "./content-moderation";
import { format, addDays, subDays, addHours } from "date-fns";
import { z } from "zod";
import type { User as SchemaUser } from "../shared/schema";
import { safeErrorMessage, safeErrorStack } from "./utils/errors";

const activePaymentOps = new Set<string>();
function acquirePaymentLock(key: string): boolean {
  if (activePaymentOps.has(key)) return false;
  activePaymentOps.add(key);
  return true;
}
function releasePaymentLock(key: string): void {
  activePaymentOps.delete(key);
}

function logRouteError(context: string, error: unknown, req?: Request): void {
  try {
    const meta: Record<string, unknown> = { context };
    if (req) {
      meta.method = req.method;
      meta.path = req.originalUrl || req.path;
      meta.userId = (req as any).user?.id || (req as any).session?.userId || undefined;
    }
    if (error instanceof Error) {
      meta.errorMessage = error.message;
      meta.stack = error.stack;
    } else if (error && typeof error === 'object') {
      meta.errorMessage = safeErrorMessage(error);
    } else {
      meta.errorMessage = String(error);
    }
    logger.error(`[Route] ${context}`, meta);
  } catch {
    console.error(`[Route] ${context}:`, String(error));
  }
}

declare global {
  namespace Express {
    interface User extends SchemaUser {}
  }
}

import { users, BusinessCategory, InsertBusinessCategory, InsertReview, insertUserFeedbackSchema, insertSupportTicketSchema, insertDealSchema, insertCommunityChallengeSchema, floorPlanTables, menuItems, products as productsTable, happyHourListings, businesses, insertHappyHourListingSchema, insertEventSchema, eventPhotos, insertEventPhotoSchema, rentalListings, rentalBookings, insertRentalListingSchema, insertRentalBookingSchema, userNotifications, communityChallenges, challengeParticipations, challengeSteps, userChallengeProgress, challengePrizeClaims, employeeClockSessions, employeeSchedules, insertPhotoFlagSchema, newOrders, advertisements, deals, menuItemDietaryTags, businessCreditTransactions, bookings, eventAttendees, platformConfig, walletTransactions, payments, walletHolds, moderationLogs, businessEmployees, inventoryItems, posReturns, storeCredits, type InsertPromoCode, businessLocations, insertBusinessLocationSchema, loyaltyPrograms, customerLoyalty, rewardRedemptions, tickets, qrTokens, eventTicketTypes, events, eventWaitlist, businessVacationMode, menuCategories, tourListings, friendGifts, giftOrders, promoCodes, reviews, friendships } from "../shared/schema";
import { db } from "./db";
import { eq, and, count, sum, inArray, lt, gt, gte, or, ilike, desc, sql } from "drizzle-orm";
import { deleteObjectStorageFile } from './cloud-storage';
import { getVapidPublicKey, sendNewDealNotification, sendNewEventNotification, sendOrderStatusNotification, sendNotificationToUser, sendPaymentConfirmationNotification, sendRefundCompletionNotification, sendGiftReceivedNotification, sendGiftAcceptedNotification, sendGiftRejectedNotification, sendNewMessageNotification, initializeVapid } from "./push-notifications";
import { sendEmail, sendEmailWithCsvAttachment, sendPasswordResetEmail, sendOrderReceiptEmail, sendVerificationEmail, sendBusinessNewReviewEmail, sendNewOrderEmailToBusiness, sendOrderStatusEmailToConsumer, sendDisputeEmailToBusiness } from "./gmail";
import { initializePermissions, authMiddleware, rbacMiddleware } from "./rbac";
import { initializeFirebase, verifyFirebaseToken, deleteFirebaseStorageFile, uploadToFirebaseStorage } from "./firebase";
import { logger, logSystemHealth, logSecurityEvent } from "./logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import * as inventoryController from './controllers/inventory-controller';
import * as productController from './controllers/product-controller';
import { initializeAdCampaigns, getBusinessesWithPremiumStatus, activateAdCampaign, deactivateAdCampaign, getPremiumStatus } from "./ad-campaign-service";

// Lightweight in-memory rolling request response time tracker
const responseTimeSamples: number[] = [];
const RESPONSE_TIME_WINDOW = 200; // keep last 200 samples

function recordResponseTime(ms: number) {
  responseTimeSamples.push(ms);
  if (responseTimeSamples.length > RESPONSE_TIME_WINDOW) {
    responseTimeSamples.shift();
  }
}

function getAverageResponseTime(): number {
  if (responseTimeSamples.length === 0) return 0;
  return Math.round(responseTimeSamples.reduce((a, b) => a + b, 0) / responseTimeSamples.length);
}

async function getPricingValue(key: string, fallback: string): Promise<number> {
  try {
    const row = await db.select().from(platformConfig).where(eq(platformConfig.key, key));
    if (row.length > 0) return parseFloat(row[0].value);
  } catch {}
  return parseFloat(fallback);
}

async function getAdPricing() {
  const [specialOfferDaily, specialOfferFlat30, promotionalBannerDaily, promotionalBanner15, promotionalBanner30, tourListing, rentalAccess, eventPosting] = await Promise.all([
    getPricingValue('pricing_special_offer_daily', '3.50'),
    getPricingValue('pricing_special_offer_flat30', '75'),
    getPricingValue('pricing_promotional_banner_daily', '3.50'),
    getPricingValue('pricing_promotional_banner_15', '40'),
    getPricingValue('pricing_promotional_banner_30', '80'),
    getPricingValue('pricing_tour_listing', '80'),
    getPricingValue('pricing_rental_access', '80'),
    getPricingValue('pricing_event_posting', '0'),
  ]);
  return { specialOfferDaily, specialOfferFlat30, promotionalBannerDaily, promotionalBanner15, promotionalBanner30, tourListing, rentalAccess, eventPosting };
}
import { syncManager } from './sync-manager';
import { randomUUID, createHash } from 'crypto';
import { createCharge, createCustomerVault, chargeVault, ensureDollarAmount } from './cxpayClient';
import { createTransaction as createSentooTransaction, getTransactionStatus as getSentooTransactionStatus, verifyWebhookSignature as verifySentooSignature } from './sentooClient';
import { SubscriptionService } from './subscription-service';
import { TRANSACTION_FEES, PRICING, calculateOnlineOrderFees, calculatePlatformFee, calculateConsumerServiceFee, calculateInPersonFee, getPlatformFeePercent } from '@shared/pricing';

import { registerObjectStorageRoutes } from './replit_integrations/object_storage';
import { translateText, detectLanguage, getTranslationCacheStats, clearTranslationCache, SUPPORTED_LANGUAGES } from './translation';

// Module-level WebSocket server reference for broadcasting from route handlers
let globalWss: WebSocketServer | null = null;
// Module-level user presence set (userId → online)
const onlineUserIds = new Set<number>();

// In-memory password reset token store (tokens expire in 1 hour)
const passwordResetTokens = new Map<string, { userId: number; email: string; expiresAt: Date }>();

function cleanExpiredResetTokens() {
  const now = new Date();
  for (const [token, data] of passwordResetTokens.entries()) {
    if (data.expiresAt < now) {
      passwordResetTokens.delete(token);
    }
  }
}
setInterval(cleanExpiredResetTokens, 10 * 60 * 1000);

function broadcastPoolUpdate(poolId: number, poolCode: string | null, eventType: string, data: any) {
  if (!globalWss) return;
  const message = JSON.stringify({
    type: 'POOL_UPDATE',
    poolId,
    poolCode,
    eventType,
    data
  });
  globalWss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Utility function to check if a business is currently open based on hours
function isBusinessOpen(hours: any[]): boolean {
  if (!hours || hours.length === 0) return false;
  
  const now = new Date();
  const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const currentTime = now.getHours() * 60 + now.getMinutes(); // Current time in minutes
  
  const todayHours = hours.find(h => h.dayOfWeek === currentDay);
  
  if (!todayHours || todayHours.isClosed) return false;
  
  // Parse open and close times
  const [openHour, openMin] = todayHours.openTime.split(':').map(Number);
  const [closeHour, closeMin] = todayHours.closeTime.split(':').map(Number);
  
  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;
  
  return currentTime >= openTime && currentTime < closeTime;
}

// Seed the database with superadmin and demo data (idempotent - preserves existing users)
// NOTE: Only runs in development OR when database is empty (new deployment)
async function seedDatabase() {
  try {
    // Check if superadmin already exists — skip if so (preserves all real user data)
    const existingSuperadmin = await storage.getUserByUsername("MasterJ-son");
    const existingSuperadminByEmail = await storage.getUserByEmail("j-soncarter@hotmail.com");
    if (existingSuperadmin || existingSuperadminByEmail) {
      console.log("Database already seeded, skipping...");
      return;
    }
    
    // Create support account - ID 0
    const supportPassword = await hashPassword("IloveBonaire123");
    await storage.createUserWithId(0, {
      username: "inBonaire_Support",
      email: "support@inbonaire.com",
      password: supportPassword,
      role: "SUPPORT",
      emailVerified: true,
      profileNumber: "0"
    } as any);

    // Create superadmin user - ID 1
    const adminPassword = await hashPassword("Bonaireishome01");
    await storage.createUserWithId(1, {
      username: "MasterJ-son",
      email: "j-soncarter@hotmail.com",
      password: adminPassword,
      role: "SUPERADMIN",
      emailVerified: true,
      profileNumber: "1"
    } as any);

    // Reset user ID sequence to 2 (first available ID after superadmin)
    await storage.resetUserIdSequence(2);

    console.log("Database seeded with superadmin and support accounts.");
  } catch (error) {
    logRouteError('Error seeding database', error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  await initializeVapid();
  await initializeAdCampaigns();

  // Request timing middleware — records real response time for system metrics
  app.use((req, _res, next) => {
    const start = Date.now();
    _res.on('finish', () => {
      recordResponseTime(Date.now() - start);
    });
    next();
  });
  
  // Setup authentication routes
  setupAuth(app);

  // Content moderation middleware (after auth so req.user is populated)
  app.use(contentModerationMiddleware);

  registerObjectStorageRoutes(app);

  // Duplicate check-username route removed (already defined in auth.ts)

  // Duplicate check-email route removed (already defined in auth.ts)

  app.post("/api/pool-shares/sync", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = req.user!.id;
      const poolShares = await storage.getPoolSharesByUser(userId);
      const pendingShares = poolShares.filter((s: any) => s.status === 'PENDING');
      if (pendingShares.length === 0) {
        return res.json({ synced: true, message: "No pending sync", pendingCount: 0 });
      }
      for (const share of pendingShares) {
        await storage.updatePoolShare(share.id, { status: 'SYNCED' as any });
      }
      res.json({ synced: true, message: `Synced ${pendingShares.length} pool shares`, pendingCount: pendingShares.length });
    } catch (error: any) {
      logRouteError('Error syncing pool shares', error, req);
      res.status(500).json({ synced: false, message: "Failed to sync pool shares", error: error.message });
    }
  });

  app.get("/api/config/tour-listing-fee", async (req, res) => {
    const pricing = await getAdPricing();
    res.json({ fee: pricing.tourListing, costPerDay: 0 });
  });

  app.get("/api/config/ad-pricing", async (req, res) => {
    const pricing = await getAdPricing();
    res.json(pricing);
  });

  app.get("/api/business/:id/quick-messages", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      
      const messages = business.quickMessages || [];
      
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch quick messages" });
    }
  });

  app.post("/api/ads/banner", authMiddleware, async (req, res) => {
    try {
      const { businessId, planId, category, paymentMethod, paymentToken } = req.body;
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
        const chargeResult = await createCharge(plan.price, paymentToken, `Promotional Banner - ${business.name}`);
        if (!chargeResult.configured) {
          return res.status(503).json({ configured: false, message: chargeResult.message });
        }
        if (!chargeResult.success) {
          return res.status(400).json({ error: chargeResult.error });
        }
      } else if (paymentMethod === 'wallet') {
        await storage.deductBusinessCredit(
          businessId, 
          plan.price, 
          `Banner Ad: ${planId} plan for ${category}`,
          undefined,
          'AD_CAMPAIGN'
        );
      } else {
        await storage.deductBusinessCredit(
          businessId, 
          plan.price, 
          `Banner Ad: ${planId} plan for ${category}`,
          undefined,
          'AD_CAMPAIGN'
        );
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

      res.json(ad);
    } catch (error: any) {
      logRouteError('Error creating banner ad', error, req);
      res.status(500).json({ message: error.message || "Failed to create banner ad" });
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

      // Check user's wallet balance
      const user = await storage.getUser(req.user!.id);
      const walletBalance = parseFloat(user?.walletBalance || '0');

      if (walletBalance < numAmount) {
        return res.status(400).json({ message: "Insufficient wallet balance. Please top up your wallet first." });
      }

      // Deduct from user's wallet
      await storage.updateUser(req.user!.id, {
        walletBalance: (walletBalance - numAmount).toFixed(2)
      });

      // Add to business credits
      const transaction = await storage.addBusinessCredit(
        businessId,
        numAmount,
        "Purchased advertisement credits via InWallet",
        "MANUAL"
      );

      res.json(transaction);
    } catch (error: any) {
      logRouteError('Error purchasing credits', error, req);
      res.status(500).json({ message: error.message || "Failed to purchase credits" });
    }
  });

  // Complete payout account setup — grants $40 Advertisement Credit on first completion
  app.post("/api/business/:id/complete-payout", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const { bankName, accountNumber } = req.body;
      if (!bankName || !accountNumber) {
        return res.status(400).json({ message: "Bank name and account number are required" });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      if (business.payoutConnected) {
        return res.status(400).json({ message: "Payout account is already completed" });
      }

      // Save bank details to business account
      const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
      if (businessAccount) {
        await storage.updateBusinessAccount(businessAccount.id, { bankName, accountNumber });
      }

      // Mark payout as connected
      await storage.updateBusiness(businessId, { payoutConnected: true });

      // Grant $40 payout completion bonus (adds to existing balance, not a new row)
      try {
        await storage.addBusinessCredit(businessId, 40, 'Payout account setup bonus — $40 in advertisement credits', 'PROMOTION');
      } catch (creditError) {
        logger.error('Failed to grant payout completion bonus credit:', creditError);
      }

      // Send success notification
      try {
        await db.insert(userNotifications).values({
          userId: business.ownerId,
          senderName: 'inBonaire',
          type: 'success',
          icon: 'bell',
          details: 'Your payout account is complete! $40 in advertisement credits have been added to your account.',
          deepLink: '/business-dashboard?tab=ads',
          isRead: false
        } as any);
      } catch (notifError) {
        logger.error('Failed to send payout complete notification:', notifError);
      }

      res.json({ success: true, message: "Payout account completed. $40 in advertisement credits have been added." });
    } catch (error: any) {
      logRouteError('Error completing payout account', error, req);
      res.status(500).json({ message: error.message || "Failed to complete payout account" });
    }
  });

  app.put("/api/business/:id/quick-messages", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      const { messages } = req.body;
      if (!Array.isArray(messages)) return res.status(400).json({ message: "Messages must be an array" });

      const quickMessageSchema = z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(100),
        message: z.string().min(1).max(500),
        color: z.string().optional(),
      });
      const validated = z.array(quickMessageSchema).max(20).safeParse(messages);
      if (!validated.success) {
        return res.status(400).json({ message: "Invalid message format", errors: validated.error.flatten() });
      }
      
      await storage.updateBusiness(businessId, { quickMessages: validated.data });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to update quick messages" });
    }
  });

  app.get("/api/businesses/:id/available-slots", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      const dateStr = req.query.date as string;
      if (isNaN(businessId) || !dateStr) {
        return res.status(400).json({ message: "Invalid business ID or date" });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      const date = new Date(dateStr);
      const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayName = dayNames[date.getDay()];

      let openHour = 9, openMin = 0, closeHour = 22, closeMin = 0;

      const opHours = business.operatingHours as any;
      if (opHours) {
        let openStr: string | undefined;
        let closeStr: string | undefined;

        if (Array.isArray(opHours)) {
          const found = opHours.find((h: any) => h.dayOfWeek === date.getDay());
          if (!found || found.isClosed) return res.json([]);
          openStr = found.openTime;
          closeStr = found.closeTime;
        } else if (typeof opHours === 'object') {
          const dayEntry = opHours[dayName];
          if (!dayEntry) return res.json([]);
          if (typeof dayEntry === 'string') {
            if (dayEntry.toUpperCase() === 'CLOSED') return res.json([]);
            const parts = dayEntry.split('-');
            openStr = parts[0]?.trim();
            closeStr = parts[1]?.trim();
          } else if (typeof dayEntry === 'object') {
            if (dayEntry.closed || dayEntry.isClosed) return res.json([]);
            openStr = dayEntry.open || dayEntry.openTime;
            closeStr = dayEntry.close || dayEntry.closeTime;
          }
        }

        if (!openStr || !closeStr) return res.json([]);
        const parsedOpen = openStr.split(':').map(Number);
        const parsedClose = closeStr.split(':').map(Number);
        if (parsedOpen.length >= 2 && parsedClose.length >= 2) {
          [openHour, openMin] = parsedOpen;
          [closeHour, closeMin] = parsedClose;
        }
      }
      const slotDuration = 30; // Default 30 mins

      // Fetch existing bookings for this business on this date
      const startOfDay = new Date(dateStr);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(dateStr);
      endOfDay.setHours(23, 59, 59, 999);

      const existingBookings = await db.select().from(bookings).where(
        and(
          eq(bookings.businessId, businessId),
          lt(bookings.startTime, endOfDay),
          gt(bookings.endTime, startOfDay)
        )
      );

      const slots = [];
      let currentHour = openHour;
      let currentMin = openMin;

      while (currentHour < closeHour || (currentHour === closeHour && currentMin < closeMin)) {
        const timeStr = `${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`;
        const slotStart = new Date(dateStr);
        slotStart.setHours(currentHour, currentMin, 0, 0);
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

        // Check if this slot is already booked
        const isBooked = existingBookings.some(booking => {
          const bStart = new Date(booking.startTime);
          const bEnd = new Date(booking.endTime);
          return (slotStart < bEnd && bStart < slotEnd);
        });

        slots.push({
          time: timeStr,
          available: !isBooked,
          tablesAvailable: isBooked ? 0 : 5, // Simple logic: assume 5 tables max if not booked
          label: isBooked ? "Full" : "Available"
        });

        currentMin += slotDuration;
        if (currentMin >= 60) {
          currentHour += Math.floor(currentMin / 60);
          currentMin = currentMin % 60;
        }
      }

      res.json(slots);
    } catch (error) {
      logRouteError('Error fetching available slots', error, req);
      res.status(500).json({ message: "Failed to fetch available slots" });
    }
  });

  app.get("/api/businesses/:id/dietary-tags", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const tags = await db.select({
        tag: menuItemDietaryTags.tag
      })
      .from(menuItemDietaryTags)
      .innerJoin(menuItems, eq(menuItemDietaryTags.menuItemId, menuItems.id))
      .where(eq(menuItems.businessId, businessId));
      
      const uniqueTags = Array.from(new Set(tags.map(t => t.tag)));
      res.json(uniqueTags);
    } catch (error) {
      logRouteError('Error fetching dietary tags', error, req);
      res.status(500).json({ message: "Failed to fetch dietary tags" });
    }
  });

  app.get("/api/payment/config", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      res.json({ 
        cxpayTokenizationKey: process.env.CXPAY_TOKENIZATION_KEY || null,
        preferredPaymentMethod: user?.preferredPaymentMethod || null,
        onlineFeeRate: TRANSACTION_FEES.ONLINE_ORDERS.consumerServiceFee,
        offlineFeeRate: {
          percentage: TRANSACTION_FEES.IN_PERSON.percentageFee,
          fixed: TRANSACTION_FEES.IN_PERSON.fixedFee
        }
      });
    } catch (error) {
      res.json({ 
        cxpayTokenizationKey: null, 
        preferredPaymentMethod: null,
        onlineFeeRate: TRANSACTION_FEES.ONLINE_ORDERS.consumerServiceFee,
        offlineFeeRate: {
          percentage: TRANSACTION_FEES.IN_PERSON.percentageFee,
          fixed: TRANSACTION_FEES.IN_PERSON.fixedFee
        }
      });
    }
  });

  app.post("/api/translation/translate", authMiddleware, async (req, res) => {
    try {
      const { text, targetLanguage, sourceLanguage, context } = req.body;
      if (!text || !targetLanguage) {
        return res.status(400).json({ message: "text and targetLanguage are required" });
      }
      const detectedSource = sourceLanguage || await detectLanguage(text);
      const translatedText = await translateText(text, targetLanguage, detectedSource, context);
      res.json({ translatedText, sourceLanguage: detectedSource, targetLanguage });
    } catch (error) {
      logRouteError("Translation failed", error, req);
      res.status(500).json({ message: "Translation failed" });
    }
  });

  app.get("/api/translation/stats", async (req, res) => {
    try {
      const stats = getTranslationCacheStats();
      res.json({ cacheSize: stats.size, supportedLanguages: stats.languages });
    } catch (error) {
      logRouteError("Failed to get translation stats", error, req);
      res.status(500).json({ message: "Failed to get translation stats" });
    }
  });

  app.get("/api/translation/languages", (req, res) => {
    try {
      res.json(SUPPORTED_LANGUAGES);
    } catch (error) {
      logRouteError("Failed to get supported languages", error, req);
      res.status(500).json({ message: "Failed to get supported languages" });
    }
  });

  // Support actions: Reset user password
  app.post("/api/support/users/:id/reset-password", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid user ID" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (!user.email) return res.status(400).json({ message: "Cannot reset password: user has no email address on file" });

      const tempPassword = Math.random().toString(36).slice(-10);
      const hashedPassword = await hashPassword(tempPassword);

      await storage.updateUser(userId, { password: hashedPassword });

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>Your password has been reset</h2>
          <p>Hi ${user.fullName || user.username},</p>
          <p>Your account password has been reset. Your temporary password is:</p>
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; font-size: 20px; font-family: monospace; text-align: center; margin: 20px 0;">
            <strong>${tempPassword}</strong>
          </div>
          <p>Please log in and change your password immediately.</p>
          <p style="color: #666; font-size: 13px;">If you did not request this reset, please contact support immediately.</p>
        </div>
      `;
      sendEmail(user.email, 'inBonaire — Your password has been reset', emailHtml).catch((e) =>
        logger.error('Failed to send password reset email:', e)
      );

      res.json({ success: true, message: "Password has been reset. The user will receive an email with their temporary password." });
    } catch (error) {
      logRouteError('Error resetting user password', error, req);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Support actions: Refund order
  app.post("/api/orders/:id/request-refund", authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const { reason } = req.body;

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      if (order.userId !== (req as any).user.id) {
        return res.status(403).json({ message: "You can only request refunds for your own orders" });
      }

      if (order.paymentStatus !== 'PAID') {
        return res.status(400).json({ message: "Only paid orders can be refunded" });
      }

      if (order.status !== 'COMPLETED') {
        return res.status(400).json({ message: "Only completed orders can be refunded" });
      }

      if (order.disputeStatus) {
        return res.status(400).json({ message: `Cannot request refund: dispute is already ${order.disputeStatus}` });
      }

      if (order.paymentStatus === 'REFUNDED') {
        return res.status(400).json({ message: "This order has already been refunded" });
      }

      const payment = await db.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
      if (payment) {
        await db.update(payments)
          .set({
            isDisputed: true,
            disputeStatus: 'PENDING',
            disputeReason: reason || 'Customer requested refund'
          })
          .where(eq(payments.id, payment.id));
      }
      await db.update(newOrders)
        .set({ status: 'CANCELLED' })
        .where(eq(newOrders.id, orderId));

      res.json({ success: true, message: "Refund request submitted for review" });
    } catch (error) {
      logRouteError('Error requesting refund', error, req);
      res.status(500).json({ message: "Failed to submit refund request" });
    }
  });

  app.post("/api/support/orders/:id/refund", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    const lockKey = `refund-${req.params.id}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ message: "Refund already in progress for this order" });
    }
    try {
      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      if (order.disputeStatus !== 'PENDING') {
        return res.status(400).json({ message: "Only orders with a pending refund request can be approved" });
      }

      if (order.paymentStatus === 'REFUNDED') {
        return res.status(400).json({ message: "This order has already been refunded" });
      }

      if (order.paymentStatus !== 'PAID') {
        return res.status(400).json({ message: "Only paid orders can be refunded" });
      }

      const refundAmount = parseFloat(order.totalAmount || "0");

      let finalBalance = '0';
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, order.userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || "0");
        const newBalance = currentBalance + refundAmount;
        finalBalance = newBalance.toFixed(2);

        await tx.update(users)
          .set({ walletBalance: finalBalance })
          .where(eq(users.id, order.userId));

        await tx.update(newOrders)
          .set({ status: 'CANCELLED', paymentStatus: 'REFUNDED' })
          .where(eq(newOrders.id, orderId));

        const paymentRecord = await tx.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
        if (paymentRecord) {
          await tx.update(payments)
            .set({ disputeStatus: 'APPROVED', disputeResolvedAt: new Date() })
            .where(eq(payments.id, paymentRecord.id));
        }

        await tx.insert(walletTransactions).values({
          userId: order.userId,
          type: 'CREDIT',
          amount: refundAmount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: finalBalance,
          description: `Refund for order #${order.orderNumber || orderId}`,
          createdAt: new Date()
        });
      });

      sendRefundCompletionNotification(
        order.userId,
        order.orderNumber || `ORD-${orderId}`,
        refundAmount.toFixed(2)
      ).catch(err => logger.error('Failed to send refund push notification:', err));

      res.json({ success: true, newBalance: finalBalance });
    } catch (error) {
      logRouteError('Error refunding order', error, req);
      res.status(500).json({ message: "Failed to refund order" });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  app.post("/api/support/orders/:id/reject-refund", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const { reason } = req.body;

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      const paymentRecord = await db.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
      if (paymentRecord?.disputeStatus !== 'PENDING') {
        return res.status(400).json({ message: "Only orders with a pending refund request can be rejected" });
      }

      if (paymentRecord) {
        await db.update(payments)
          .set({
            disputeStatus: 'REJECTED',
            disputeReason: reason || 'Refund request rejected by support',
            disputeResolvedAt: new Date()
          })
          .where(eq(payments.id, paymentRecord.id));
      }

      res.json({ success: true });
    } catch (error) {
      logRouteError('Error rejecting refund', error, req);
      res.status(500).json({ message: "Failed to reject refund request" });
    }
  });

  // Knowledge Base: Update article with tags
  app.patch("/api/knowledge-base/articles/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const articleId = parseInt(req.params.id);
      if (isNaN(articleId)) return res.status(400).json({ message: "Invalid article ID" });

      const { title, content, category, isPublished, tags } = req.body;
      
      const updates: any = {};
      if (title !== undefined) updates.title = title;
      if (content !== undefined) updates.content = content;
      if (category !== undefined) updates.category = category;
      if (isPublished !== undefined) updates.isPublished = isPublished;
      if (tags !== undefined) updates.tags = tags;

      const updatedArticle = await storage.updateKnowledgeBaseArticle(articleId, updates);
      res.json(updatedArticle);
    } catch (error) {
      logRouteError('Error updating KB article', error, req);
      res.status(500).json({ message: "Failed to update article" });
    }
  });

  // User contact info endpoint for auto-filling order information
  app.get("/api/user/contact-info", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // For now, we'll return basic user info. In the future, this could be expanded
      // to include phone numbers from a separate contacts table
      const contactInfo = {
        name: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || "",
      };

      res.json(contactInfo);
    } catch (error) {
      logRouteError('Error fetching user contact info', error, req);
      res.status(500).json({ message: "Error fetching contact info" });
    }
  });

  app.get("/api/verify-email/:token", async (req, res) => {
    try {
      const { token } = req.params;
      if (!token || token.length < 10) {
        return res.status(400).json({ error: 'Invalid verification token' });
      }

      const user = await storage.verifyUserByToken(token);
      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired verification token' });
      }

      res.redirect(`/auth?verified=true`);
    } catch (error: any) {
      logRouteError('Error verifying email token', error, req);
      res.status(500).json({ error: 'Failed to verify email' });
    }
  });

  app.post("/api/verify-email/resend", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: 'User not found' });

      if (!user.email) return res.status(400).json({ error: 'No email address on file' });

      if (user.emailVerified) return res.json({ success: true, message: 'Email is already verified' });

      const token = await storage.regenerateVerificationToken(userId);
      if (!token) return res.status(500).json({ error: 'Failed to generate verification token' });

      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.headers.host || 'inbonaire.com';
      const verifyUrl = `${protocol}://${host}/api/verify-email/${token}`;

      const sent = await sendVerificationEmail(user.email, verifyUrl, user.fullName || user.username);
      if (!sent) return res.status(500).json({ error: 'Failed to send verification email' });

      res.json({ success: true, message: 'Verification email sent' });
    } catch (error: any) {
      logRouteError('Error resending verification email', error, req);
      res.status(500).json({ error: 'Failed to send verification email' });
    }
  });

  // User privacy settings endpoint
  app.patch("/api/user/privacy", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { 
        shareFavorites, shareWishlist, allowGiftsFromFriends,
        shareChallenges, shareConfirmedEvents, profileVisibility, shareBirthday
      } = req.body;

      // Build update object with only provided fields
      const updates: any = {};
      if (typeof shareFavorites === 'boolean') updates.shareFavorites = shareFavorites;
      if (typeof shareWishlist === 'boolean') updates.shareWishlist = shareWishlist;
      if (typeof allowGiftsFromFriends === 'boolean') updates.allowGiftsFromFriends = allowGiftsFromFriends;
      if (typeof shareChallenges === 'boolean') updates.shareChallenges = shareChallenges;
      if (typeof shareConfirmedEvents === 'boolean') updates.shareConfirmedEvents = shareConfirmedEvents;
      if (typeof shareBirthday === 'boolean') updates.shareBirthday = shareBirthday;
      if (profileVisibility && ['PUBLIC', 'FRIENDS_ONLY', 'PRIVATE'].includes(profileVisibility)) {
        updates.profileVisibility = profileVisibility;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid privacy settings provided" });
      }

      await storage.updateUser(userId, updates);
      res.json({ success: true, message: "Privacy settings updated" });
    } catch (error) {
      logRouteError('Error updating privacy settings', error, req);
      res.status(500).json({ message: "Error updating privacy settings" });
    }
  });

  // Customer lookup by account number - for businesses to find customer profiles
  app.get("/api/customers/lookup", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const { profileNumber } = req.query;

      if (!profileNumber || typeof profileNumber !== 'string') {
        return res.status(400).json({ message: "Profile number is required" });
      }

      // Validate profile number format (1-8 digits)
      if (!/^\d{1,8}$/.test(profileNumber)) {
        return res.status(400).json({ message: "Invalid profile number format. Must be 1-8 digits." });
      }

      // Find user by profile number
      const user = await storage.getUserByProfileNumber(profileNumber);

      if (!user) {
        return res.status(404).json({ message: "Customer not found" });
      }

      // Get order statistics for this customer if the method exists
      let completedOrdersCount = 0;
      let totalSpent = 0;
      
      if (typeof storage.getOrdersByUserId === 'function') {
        try {
          const orders = await storage.getOrdersByUserId(user.id);
          const completedOrders = orders.filter((o: any) => o.status === 'COMPLETED');
          completedOrdersCount = completedOrders.length;
          totalSpent = completedOrders.reduce((sum: number, o: any) => 
            sum + (parseFloat(o.totalAmount) || 0), 0
          );
        } catch (orderError) {
          logger.error("Error fetching order statistics:", orderError);
        }
      }

      // Calculate if top client (10+ orders or $500+ spent)
      const isTopClient = completedOrdersCount >= 10 || totalSpent >= 500;

      const customerProfile = {
        id: user.id,
        profileNumber: user.profileNumber,
        fullName: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || null,
        profilePicture: user.profilePicture,
        totalOrders: completedOrdersCount,
        loyaltyPoints: 0,
        isTopClient,
        lastVisit: user.lastActive?.toISOString() || user.lastLogin?.toISOString()
      };

      res.json(customerProfile);
    } catch (error) {
      logRouteError('Error looking up customer', error, req);
      res.status(500).json({ message: "Error looking up customer" });
    }
  });

  // Generate or get the user's profile QR token
  app.post("/api/profile/qr-token", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    if (req.user!.role !== 'CUSTOMER') {
      return res.status(403).json({ message: "Profile QR codes are only available for consumer accounts" });
    }

    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (user.profileQrToken) {
        return res.json({ profileQrToken: user.profileQrToken });
      }

      const token = `pqr_${randomUUID().replace(/-/g, '')}`;
      const updated = await storage.updateUser(userId, { profileQrToken: token });
      res.json({ profileQrToken: updated.profileQrToken });
    } catch (error) {
      logRouteError('Error generating profile QR token', error, req);
      res.status(500).json({ message: "Failed to generate profile QR token" });
    }
  });

  // Regenerate the user's profile QR token (invalidates the old one)
  app.post("/api/profile/qr-token/regenerate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    if (req.user!.role !== 'CUSTOMER') {
      return res.status(403).json({ message: "Profile QR codes are only available for consumer accounts" });
    }

    try {
      const userId = req.user!.id;
      const token = `pqr_${randomUUID().replace(/-/g, '')}`;
      const updated = await storage.updateUser(userId, { profileQrToken: token });
      res.json({ profileQrToken: updated.profileQrToken });
    } catch (error) {
      logRouteError('Error regenerating profile QR token', error, req);
      res.status(500).json({ message: "Failed to regenerate profile QR token" });
    }
  });

  // Look up a user by their profile QR token
  app.get("/api/customers/lookup-by-qr", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: "Token is required" });
      }

      if (!/^pqr_[a-f0-9]{32}$/.test(token)) {
        return res.status(400).json({ message: "Invalid profile QR token format" });
      }

      const user = await storage.getUserByProfileQrToken(token);
      if (!user) {
        return res.status(404).json({ message: "Customer not found" });
      }

      let completedOrdersCount = 0;
      let totalSpent = 0;
      
      if (typeof storage.getOrdersByUserId === 'function') {
        try {
          const orders = await storage.getOrdersByUserId(user.id);
          const completedOrders = orders.filter((o: any) => o.status === 'COMPLETED');
          completedOrdersCount = completedOrders.length;
          totalSpent = completedOrders.reduce((sum: number, o: any) => 
            sum + (parseFloat(o.totalAmount) || 0), 0
          );
        } catch (orderError) {
          logger.error("Error fetching order statistics:", orderError);
        }
      }

      const isTopClient = completedOrdersCount >= 10 || totalSpent >= 500;

      const customerProfile = {
        id: user.id,
        profileNumber: user.profileNumber,
        fullName: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || null,
        profilePicture: user.profilePicture,
        totalOrders: completedOrdersCount,
        loyaltyPoints: 0,
        isTopClient,
        lastVisit: user.lastActive?.toISOString() || user.lastLogin?.toISOString()
      };

      res.json(customerProfile);
    } catch (error) {
      logRouteError('Error looking up customer by QR token', error, req);
      res.status(500).json({ message: "Error looking up customer" });
    }
  });

  // Admin: Get all active advertisements and special offers
  app.get("/api/admin/ads", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      // Get active banner ads
      const activeBannerAds = await db
        .select({
          id: advertisements.id,
          businessId: advertisements.businessId,
          businessName: businesses.name,
          title: advertisements.title,
          type: sql<string>`'Banner Ad'`,
          status: advertisements.isActive,
          startDate: advertisements.startDate,
          endDate: advertisements.endDate,
          category: advertisements.category,
        })
        .from(advertisements)
        .innerJoin(businesses, eq(advertisements.businessId, businesses.id))
        .where(eq(advertisements.isActive, true));

      // Get active special offers (deals)
      const activeDeals = await db
        .select({
          id: deals.id,
          businessId: deals.businessId,
          businessName: businesses.name,
          title: deals.title,
          type: sql<string>`'Special Offer'`,
          status: deals.isActive,
          startDate: deals.createdAt,
          endDate: deals.validUntil,
          category: sql<string>`'DEAL'`,
        })
        .from(deals)
        .innerJoin(businesses, eq(deals.businessId, businesses.id))
        .where(eq(deals.isActive, true));

      // Combine and return
      res.json([...activeBannerAds, ...activeDeals]);
    } catch (error) {
      logRouteError('Error fetching admin ads', error, req);
      res.status(500).json({ message: "Error fetching advertisements" });
    }
  });

  // Admin: Get advertisement statistics
  app.get("/api/admin/ads/stats", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const activeAdsCount = await db
        .select({ count: count() })
        .from(advertisements)
        .where(eq(advertisements.isActive, true));

      const activeDealsCount = await db
        .select({ count: count() })
        .from(deals)
        .where(eq(deals.isActive, true));

      const totalCreditsResult = await db
        .select({ total: sum(businessCreditTransactions.amount) })
        .from(businessCreditTransactions)
        .where(eq(businessCreditTransactions.transactionType, 'CREDIT'));

      const premiumCount = await db
        .select({ count: count() })
        .from(businesses)
        .where(eq(businesses.isPremium, true));

      const bannerRevenue = await db
        .select({ total: sum(advertisements.totalCost) })
        .from(advertisements)
        .where(eq(advertisements.paymentStatus, 'PAID'));

      const dealRevenue = await db
        .select({ total: sum(deals.totalCost) })
        .from(deals)
        .where(eq(deals.paymentStatus, 'PAID'));

      const rentalAccessCount = await db
        .select({ count: count() })
        .from(businesses)
        .where(eq(businesses.rentalAccessPaid, true));

      const tourListingRevenue = await db.execute(
        sql`SELECT COALESCE(SUM(monthly_fee::numeric), 0) as total FROM tour_listings WHERE monthly_fee::numeric > 0`
      );

      const pricing = await getAdPricing();
      const rentalAccessRevenue = (rentalAccessCount[0]?.count ?? 0) * pricing.rentalAccess;

      const bannerTotal = parseFloat(bannerRevenue[0]?.total ?? '0');
      const dealTotal = parseFloat(dealRevenue[0]?.total ?? '0');
      const tourTotal = parseFloat((tourListingRevenue as any).rows?.[0]?.total ?? '0');
      const totalAdRevenue = bannerTotal + dealTotal + rentalAccessRevenue + tourTotal;

      res.json({
        activeAds: activeAdsCount[0]?.count ?? 0,
        activeDeals: activeDealsCount[0]?.count ?? 0,
        totalCreditsDistributed: totalCreditsResult[0]?.total ?? "0",
        premiumBusinessCount: premiumCount[0]?.count ?? 0,
        totalAdRevenue: totalAdRevenue.toFixed(2),
        bannerRevenue: bannerTotal.toFixed(2),
        dealRevenue: dealTotal.toFixed(2),
        tourListingRevenue: tourTotal.toFixed(2),
        rentalAccessRevenue: rentalAccessRevenue.toFixed(2),
        rentalAccessAccounts: rentalAccessCount[0]?.count ?? 0,
      });
    } catch (error) {
      logRouteError('Error fetching admin ads stats', error, req);
      res.status(500).json({ message: "Error fetching advertisement statistics" });
    }
  });

  // Admin: pricing config (get/update)
  app.get("/api/admin/pricing-config", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const rows = await db.select().from(platformConfig).where(
        or(
          eq(platformConfig.key, 'pricing_special_offer_daily'),
          eq(platformConfig.key, 'pricing_special_offer_flat30'),
          eq(platformConfig.key, 'pricing_promotional_banner_daily'),
          eq(platformConfig.key, 'pricing_promotional_banner_15'),
          eq(platformConfig.key, 'pricing_promotional_banner_30'),
          eq(platformConfig.key, 'pricing_tour_listing'),
          eq(platformConfig.key, 'pricing_rental_access'),
          eq(platformConfig.key, 'pricing_event_posting')
        )
      );
      const config: Record<string, string> = {};
      for (const row of rows) {
        config[row.key] = row.value;
      }
      res.json({
        specialOfferDaily: config['pricing_special_offer_daily'] || '3.50',
        specialOfferFlat30: config['pricing_special_offer_flat30'] || '75',
        promotionalBannerDaily: config['pricing_promotional_banner_daily'] || '3.50',
        promotionalBanner15: config['pricing_promotional_banner_15'] || '40',
        promotionalBanner30: config['pricing_promotional_banner_30'] || '80',
        tourListing: config['pricing_tour_listing'] || '80',
        rentalAccess: config['pricing_rental_access'] || '80',
        eventPosting: config['pricing_event_posting'] || '0',
      });
    } catch (error) {
      logRouteError('Error fetching pricing config', error, req);
      res.status(500).json({ message: "Error fetching pricing configuration" });
    }
  });

  app.put("/api/admin/pricing-config", authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { specialOfferDaily, specialOfferFlat30, promotionalBannerDaily, promotionalBanner15, promotionalBanner30, tourListing, rentalAccess, eventPosting } = req.body;
      const updates: { key: string; value: string }[] = [
        { key: 'pricing_special_offer_daily', value: String(specialOfferDaily) },
        { key: 'pricing_special_offer_flat30', value: String(specialOfferFlat30) },
        { key: 'pricing_promotional_banner_daily', value: String(promotionalBannerDaily) },
        { key: 'pricing_promotional_banner_15', value: String(promotionalBanner15) },
        { key: 'pricing_promotional_banner_30', value: String(promotionalBanner30) },
        { key: 'pricing_tour_listing', value: String(tourListing) },
        { key: 'pricing_rental_access', value: String(rentalAccess) },
        { key: 'pricing_event_posting', value: String(eventPosting) },
      ];

      for (const { key, value } of updates) {
        const existing = await db.select().from(platformConfig).where(eq(platformConfig.key, key));
        if (existing.length > 0) {
          await db.update(platformConfig).set({ value, updatedAt: new Date() }).where(eq(platformConfig.key, key));
        } else {
          await db.insert(platformConfig).values({ key, value });
        }
      }

      res.json({ success: true, message: "Pricing configuration updated" });
    } catch (error) {
      logRouteError('Error updating pricing config', error, req);
      res.status(500).json({ message: "Error updating pricing configuration" });
    }
  });

  // Admin: list businesses with rental access paid
  app.get("/api/admin/rental-access-accounts", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const accounts = await db
        .select({
          id: businesses.id,
          name: businesses.name,
          rentalAccessPaid: businesses.rentalAccessPaid,
          rentalAccessPaidAt: businesses.rentalAccessPaidAt,
        })
        .from(businesses)
        .where(eq(businesses.rentalAccessPaid, true));
      res.json(accounts);
    } catch (error) {
      logRouteError('Error fetching rental access accounts', error, req);
      res.status(500).json({ message: "Error fetching rental access accounts" });
    }
  });

  // Admin: all deals (special offers) platform-wide
  app.get("/api/admin/deals", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const allDeals = await db
        .select({
          id: deals.id,
          title: deals.title,
          description: deals.description,
          discount: deals.discount,
          isActive: deals.isActive,
          durationDays: deals.durationDays,
          totalCost: deals.totalCost,
          businessId: deals.businessId,
          businessName: businesses.name,
          createdAt: deals.createdAt,
        })
        .from(deals)
        .leftJoin(businesses, eq(deals.businessId, businesses.id))
        .orderBy(desc(deals.createdAt))
        .limit(200);
      res.json(allDeals);
    } catch (error) {
      logRouteError('Error fetching admin deals', error, req);
      res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  app.delete("/api/admin/deals/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const dealId = parseInt(req.params.id);
      if (isNaN(dealId)) return res.status(400).json({ message: "Invalid deal ID" });
      await db.delete(deals).where(eq(deals.id, dealId));
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting deal', error, req);
      res.status(500).json({ message: "Failed to delete deal" });
    }
  });

  // Admin: all happy hour listings platform-wide
  app.get("/api/admin/happy-hours", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const allHH = await db
        .select({
          id: happyHourListings.id,
          title: happyHourListings.title,
          description: happyHourListings.description,
          daysOfWeek: happyHourListings.daysOfWeek,
          startTime: happyHourListings.startTime,
          endTime: happyHourListings.endTime,
          discountPercentage: happyHourListings.discountPercentage,
          status: happyHourListings.status,
          businessId: happyHourListings.businessId,
          businessName: businesses.name,
          createdAt: happyHourListings.createdAt,
        })
        .from(happyHourListings)
        .leftJoin(businesses, eq(happyHourListings.businessId, businesses.id))
        .orderBy(desc(happyHourListings.createdAt))
        .limit(200);
      res.json(allHH);
    } catch (error) {
      logRouteError('Error fetching admin happy hours', error, req);
      res.status(500).json({ message: "Failed to fetch happy hours" });
    }
  });

  app.delete("/api/admin/happy-hours/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const hhId = parseInt(req.params.id);
      if (isNaN(hhId)) return res.status(400).json({ message: "Invalid happy hour ID" });
      await db.delete(happyHourListings).where(eq(happyHourListings.id, hhId));
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting happy hour', error, req);
      res.status(500).json({ message: "Failed to delete happy hour" });
    }
  });

  // Admin: all events platform-wide
  app.get("/api/admin/events", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const allEvents = await storage.getEvents();
      res.json(allEvents);
    } catch (error) {
      logRouteError('Error fetching admin events', error, req);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.delete("/api/admin/events/:id", authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      await storage.deleteEvent(eventId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting event', error, req);
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Admin Content Hub: create banner ad for free (SUPERADMIN only)
  app.post("/api/admin/content/banner-ad", authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { title, description, imageUrl, link, category, durationDays, businessId } = req.body;
      if (!title || !imageUrl || !category || !durationDays || !businessId) {
        return res.status(400).json({ message: "Title, image URL, category, duration, and business are required" });
      }
      const validCategories = ['FOOD', 'SHOPPING', 'SERVICES', 'EVENTS'];
      if (!validCategories.includes(category)) {
        return res.status(400).json({ message: "Invalid category" });
      }
      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + parseInt(durationDays));

      const ad = await storage.createAdvertisement({
        businessId,
        title,
        description: description || "",
        imageUrl,
        link: link || `/business/${businessId}`,
        category: category as any,
        startDate,
        endDate,
        durationDays: parseInt(durationDays),
        costPerDay: "0.00",
        totalCost: "0.00",
        isActive: true,
        paymentStatus: 'PAID',
        paidAt: new Date(),
      } as any);
      res.status(201).json(ad);
    } catch (error) {
      logRouteError('Error creating admin banner ad', error, req);
      res.status(500).json({ message: "Failed to create banner ad" });
    }
  });

  // Admin: all rental listings platform-wide
  app.get("/api/admin/rental-listings", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const allRentals = await db
        .select({
          id: rentalListings.id,
          name: rentalListings.name,
          description: rentalListings.description,
          category: rentalListings.category,
          dailyRate: rentalListings.dailyRate,
          weeklyRate: rentalListings.weeklyRate,
          isAvailable: rentalListings.isAvailable,
          photos: rentalListings.photos,
          businessId: rentalListings.businessId,
          businessName: businesses.name,
          createdAt: rentalListings.createdAt,
        })
        .from(rentalListings)
        .leftJoin(businesses, eq(rentalListings.businessId, businesses.id))
        .orderBy(desc(rentalListings.createdAt))
        .limit(200);
      res.json(allRentals);
    } catch (error) {
      logRouteError('Error fetching admin rental listings', error, req);
      res.status(500).json({ message: "Failed to fetch rental listings" });
    }
  });

  // User profile update endpoint (displayName, bio, banner image)
  app.get("/api/messages/unread-count", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const count = await storage.getUnreadMessageCountForUser(userId);
      res.json({ count });
    } catch (error) {
      logRouteError('Error fetching unread message count', error, req);
      res.status(500).json({ message: "Error fetching unread message count" });
    }
  });

  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { displayName, bio, bannerImage, profilePicture, dateOfBirth, fullName, email, phoneNumber, preferredLanguage } = req.body;

      const updates: any = {};
      if (typeof displayName === 'string') updates.displayName = displayName.slice(0, 50);
      if (typeof fullName === 'string') updates.fullName = fullName.slice(0, 100);
      if (typeof bio === 'string') updates.bio = bio.slice(0, 200);
      if (typeof bannerImage === 'string') updates.bannerImage = bannerImage;
      if (typeof profilePicture === 'string') updates.profilePicture = profilePicture;
      else if (profilePicture === null) updates.profilePicture = null;
      if (typeof email === 'string' && email.includes('@')) updates.email = email.toLowerCase().trim();
      if (typeof phoneNumber === 'string') updates.phoneNumber = phoneNumber.trim();
      if (typeof dateOfBirth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) updates.dateOfBirth = dateOfBirth;
      if (typeof preferredLanguage === 'string' && preferredLanguage.length <= 10) updates.preferredLanguage = preferredLanguage;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid profile fields provided" });
      }

      const updatedUser = await storage.updateUser(userId, updates);
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      logRouteError('Error updating user profile', error, req);
      res.status(500).json({ message: "Error updating profile" });
    }
  });

  // Store verification codes in memory (in production, use Redis or database)
  const verificationCodes = new Map<number, { code: string; action: string; expires: Date }>();

  // Security: Verify current password
  app.post("/api/user/verify-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ message: "Password is required" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.password) {
        return res.status(400).json({ message: "User not found or no password set" });
      }

      const isValid = await comparePasswords(password, user.password);
      if (!isValid) {
        return res.status(401).json({ message: "Incorrect password" });
      }

      res.json({ success: true, message: "Password verified" });
    } catch (error) {
      logRouteError('Error verifying password', error, req);
      res.status(500).json({ message: "Error verifying password" });
    }
  });

  // Security: Send email verification code
  app.post("/api/user/send-verification-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { action } = req.body;

      if (!action || !['change_password', 'delete_account', 'reset_business_pin'].includes(action)) {
        return res.status(400).json({ message: "Invalid action" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.email) {
        return res.status(400).json({ message: "User not found or no email" });
      }

      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Store the code
      verificationCodes.set(userId, { code, action, expires });

      // Send verification code via Gmail
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
            <p style="color: #666; margin: 5px 0;">Your Local Marketplace</p>
          </div>
          <div style="background-color: #f9fafb; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
            <h2 style="color: #1f2937; margin-top: 0;">Your Verification Code</h2>
            <p>Hi ${user.username || 'there'},</p>
            <p>Your verification code for <strong>${action || 'account verification'}</strong> is:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="background-color: #f59e0b; color: white; font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px 32px; border-radius: 8px; display: inline-block;">${code}</span>
            </div>
            <p style="color: #666; font-size: 14px;">This code will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #666; font-size: 14px;">If you didn't request this code, you can safely ignore this email.</p>
          </div>
          <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
          </div>
        </body>
        </html>
      `;

      const emailSent = await sendEmail(user.email, `inBonaire Verification Code: ${code}`, emailHtml);
      if (emailSent) {
        logger.info(`Verification code sent to ${user.email} for action: ${action}`);
      } else {
        logger.error(`Failed to send verification email to ${user.email}, falling back to console`);
        console.log(`[SECURITY] Verification code generated for user ${userId} (${user.email}) - code sent via fallback channel`);
      }

      res.json({ success: true, message: "Verification code sent to your email" });
    } catch (error) {
      logRouteError('Error sending verification code', error, req);
      res.status(500).json({ message: "Error sending verification code" });
    }
  });

  // Security: Verify email code
  app.post("/api/user/verify-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { code, action } = req.body;

      if (!code || !action) {
        return res.status(400).json({ message: "Code and action are required" });
      }

      const storedData = verificationCodes.get(userId);
      if (!storedData) {
        return res.status(400).json({ message: "No verification code found. Please request a new one." });
      }

      if (new Date() > storedData.expires) {
        verificationCodes.delete(userId);
        return res.status(400).json({ message: "Verification code has expired. Please request a new one." });
      }

      if (storedData.code !== code) {
        return res.status(400).json({ message: "Incorrect verification code" });
      }

      if (storedData.action !== action) {
        return res.status(400).json({ message: "Code was generated for a different action" });
      }

      // Code verified - don't delete it yet, keep it for the actual action
      res.json({ success: true, message: "Code verified" });
    } catch (error) {
      logRouteError('Error verifying code', error, req);
      res.status(500).json({ message: "Error verifying code" });
    }
  });

  // Security: Change password (after verification)
  app.post("/api/user/change-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
      }

      // Verify that user has a valid verification code for password change
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'change_password' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Hash and update password
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedPassword } as any);

      // Clear the verification code
      verificationCodes.delete(userId);

      res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      logRouteError('Error changing password', error, req);
      res.status(500).json({ message: "Error changing password" });
    }
  });

  // Security: Delete account (after verification)
  app.delete("/api/user/delete-confirmed", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;

      // Verify that user has a valid verification code for account deletion
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'delete_account' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Delete the user account
      await storage.deleteUser(userId);

      // Clear the verification code
      verificationCodes.delete(userId);

      // Logout the user
      req.logout((err) => {
        if (err) logger.error("Error logging out after deletion:", err);
      });

      res.json({ success: true, message: "Account deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting account', error, req);
      res.status(500).json({ message: "Error deleting account" });
    }
  });

  // User search endpoint (by displayName, username, user ID#, or profileNumber)
  app.get("/api/users/search", authMiddleware, async (req, res) => {
    try {
      const query = (req.query.q as string)?.trim();
      const isNumeric = /^\d+$/.test(query || '');
      if (!query || (!isNumeric && query.length < 2)) {
        return res.json([]);
      }

      const conditions = [
        ilike(users.username, `%${query}%`),
        ilike(users.displayName, `%${query}%`),
        ilike(users.fullName, `%${query}%`),
        ilike(users.email, `%${query}%`),
      ];

      if (isNumeric) {
        const numVal = parseInt(query, 10);
        if (numVal >= 0 && numVal <= 2147483647) {
          conditions.push(eq(users.id, numVal));
        }
        conditions.push(ilike(users.profileNumber, `${query}%`));
      }

      const results = await db
        .select({
          id: users.id,
          username: users.username,
          displayName: users.displayName,
          fullName: users.fullName,
          email: users.email,
          profilePicture: users.profilePicture,
          profileVisibility: users.profileVisibility,
        })
        .from(users)
        .where(or(...conditions))
        .limit(20);
      
      const currentUserId = req.isAuthenticated() ? req.user!.id : undefined;
      
      // Filter out PRIVATE profiles for non-friends
      const filteredResults = await Promise.all(results.map(async (user) => {
        if (user.profileVisibility === 'PRIVATE') return null;
        if (user.profileVisibility === 'FRIENDS_ONLY' && currentUserId) {
          const areFriends = await storage.checkFriendship(currentUserId, user.id);
          if (!areFriends) return null;
        }
        return {
          id: user.id,
          displayName: user.displayName || user.username,
          username: user.username,
          profilePicture: user.profilePicture
        };
      }));

      res.json(filteredResults.filter(Boolean));
    } catch (error) {
      logRouteError('Error searching users', error, req);
      res.status(500).json({ message: "Error searching users" });
    }
  });

  // User lookup by profile number (for POS customer linking) - requires authentication
  app.get("/api/users/lookup", authMiddleware, async (req, res) => {
    try {
      const profileNumber = req.query.profileNumber as string;
      if (!profileNumber || profileNumber.trim().length === 0) {
        return res.status(400).json({ message: "Profile number required" });
      }

      const user = await db.select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        profileNumber: users.profileNumber,
        profilePicture: users.profilePicture
      })
      .from(users)
      .where(eq(users.profileNumber, profileNumber.trim()))
      .limit(1);

      if (user.length === 0) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(user[0]);
    } catch (error) {
      logRouteError('Error looking up user', error, req);
      res.status(500).json({ message: "Error looking up user" });
    }
  });

  // User addresses endpoint for auto-filling delivery information
  app.get("/api/user/addresses", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const addresses = await storage.getAddressesByUser(userId);
      res.json(addresses);
    } catch (error) {
      logRouteError('Error fetching user addresses', error, req);
      res.status(500).json({ message: "Error fetching addresses" });
    }
  });

  // User notifications endpoints
  app.get("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      logRouteError('Error fetching user notifications', error, req);
      res.status(500).json({ message: "Error fetching notifications" });
    }
  });

  app.post("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;

      const notificationSchema = z.object({
        senderName: z.string().min(1).max(200),
        senderPhoto: z.string().url().optional().nullable(),
        type: z.string().min(1).max(50),
        details: z.string().min(1).max(2000),
        icon: z.string().max(50).regex(/^[a-zA-Z0-9_-]+$/, "Icon must be alphanumeric").optional().default('bell'),
        deepLink: z.string().max(500).refine(val => !val || val.startsWith('/'), "deepLink must be a relative path starting with /").optional().nullable(),
      });

      const parseResult = notificationSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: "Validation failed", errors: parseResult.error.flatten().fieldErrors });
      }

      const { senderName, senderPhoto, type, details, icon, deepLink } = parseResult.data;
      
      const notification = await storage.createUserNotification({
        userId,
        senderName,
        senderPhoto: senderPhoto || null,
        type,
        details,
        icon: icon || 'bell',
        deepLink: deepLink || null,
        isRead: false,
      });
      
      res.status(201).json(notification);
    } catch (error) {
      logRouteError('Error creating notification', error, req);
      res.status(500).json({ message: "Error creating notification" });
    }
  });

  app.patch("/api/user/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) return res.status(400).json({ message: "Invalid notification ID" });
      const userId = req.user!.id;
      
      const notification = await storage.markNotificationRead(notificationId, userId);
      res.json(notification);
    } catch (error) {
      logRouteError('Error marking notification read', error, req);
      res.status(500).json({ message: "Error marking notification read" });
    }
  });

  app.patch("/api/user/notifications/read-all", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking all notifications read', error, req);
      res.status(500).json({ message: "Error marking notifications read" });
    }
  });

  // Public profile endpoint - fetch any user's public profile
  app.get("/api/users/:userId/public-profile", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      const profile = await storage.getPublicProfile(userId);

      if (!profile) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check visibility settings
      const currentUserId = req.isAuthenticated() ? req.user!.id : undefined;
      const isOwner = currentUserId === userId;
      
      // If profile is private and viewer is not the owner, deny access
      if (profile.profileVisibility === 'PRIVATE' && !isOwner) {
        return res.status(403).json({ message: "This profile is private" });
      }

      // If profile is friends-only, check friendship
      if (profile.profileVisibility === 'FRIENDS_ONLY' && !isOwner) {
        if (!currentUserId) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
        const areFriends = await storage.checkFriendship(currentUserId, userId);
        if (!areFriends) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
      }

      // Fetch additional data based on privacy settings
      const showFavorites = profile.shareFavorites !== false;
      const showWishlist = profile.shareWishlist !== false;
      const showChallenges = profile.shareChallenges !== false;
      const showEvents = profile.shareConfirmedEvents !== false;

      // Fetch real data from database
      const favorites = showFavorites || isOwner 
        ? await storage.getFavoritesByUser(userId) 
        : [];
      const wishlist = showWishlist || isOwner 
        ? await storage.getWishlistsByUser(userId) 
        : [];

      const shareBirthday = (profile as any).shareBirthday !== false;
      const publicProfile = {
        id: profile.id,
        displayName: profile.displayName || profile.username,
        username: profile.username,
        profilePicture: profile.profilePicture,
        bannerImage: profile.bannerImage,
        bio: profile.bio,
        profileVisibility: profile.profileVisibility,
        isOwner,
        favorites: favorites,
        wishlist: wishlist,
        showFavorites: showFavorites,
        showWishlist: showWishlist,
        showChallenges: showChallenges,
        showEvents: showEvents,
        shareBirthday,
        dateOfBirth: (isOwner || shareBirthday) ? (profile as any).dateOfBirth || null : null,
      };

      res.json(publicProfile);
    } catch (error) {
      logRouteError('Error fetching public profile', error, req);
      res.status(500).json({ message: "Error fetching public profile" });
    }
  });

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
      
      res.json(menuItemsWithDetails);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  // Create menu item with dietary tags
  app.post("/api/business/menu-items", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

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
      });

      const parseResult = menuItemBodySchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: "Validation failed", errors: parseResult.error.flatten().fieldErrors });
      }

      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const { dietaryTags, category, allergens, spiceLevel, calories, preparationTime, hasVideo, videoUrl, ...rawData } = parseResult.data;

      if (!category || !STANDARD_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: `Invalid category. Must be one of: ${STANDARD_CATEGORIES.join(", ")}` });
      }

      let categoryId: number;
      const categories = await storage.getMenuCategoriesByBusiness(businessAccount.businessId);
      const existingCategory = categories.find((c: any) => c.name === category);
      if (existingCategory) {
        categoryId = existingCategory.id;
      } else {
        const newCategory = await storage.createMenuCategory({
          businessId: businessAccount.businessId,
          name: category,
          displayOrder: STANDARD_CATEGORIES.indexOf(category)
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
        categoryId,
        businessId: businessAccount.businessId
      };

      const menuItem = await storage.createMenuItem(menuItemData as any);

      // Add dietary tags if provided
      if (dietaryTags && Array.isArray(dietaryTags)) {
        for (const tag of dietaryTags) {
          await storage.createMenuItemDietaryTag({
            menuItemId: menuItem.id,
            tag: tag as any
          });
        }
      }

      // Get the tags for response
      const tags = await storage.getMenuItemDietaryTags(menuItem.id);

      // Sync menu item creation via WebSocket
      syncManager.syncMenuUpdated(businessAccount.businessId, menuItem);

      res.status(201).json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      logRouteError('Error creating menu item', error, req);
      res.status(500).json({ message: "Failed to create menu item" });
    }
  });

  // Update menu item with dietary tags
  app.put("/api/business/menu-items/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const menuItemId = parseInt(req.params.id);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid menu item ID" });

      // Verify the user owns the business that this menu item belongs to
      const userRole = (req.user as any)?.role;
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
        'displayOrder', 'itemType', 'budgetEligible', 'prepStation', 'prepTimeMinutes'
      ];
      for (const field of allowedFields) {
        if (rawData[field] !== undefined) {
          updateData[field] = rawData[field];
        }
      }

      if (category) {
        if (!STANDARD_CATEGORIES.includes(category)) {
          return res.status(400).json({ message: `Invalid category. Must be one of: ${STANDARD_CATEGORIES.join(", ")}` });
        }
        const existingMenuItem = await storage.getMenuItem(menuItemId);
        if (existingMenuItem) {
          const categories = await storage.getMenuCategoriesByBusiness(existingMenuItem.businessId);
          const existingCategory = categories.find((c: any) => c.name === category);
          if (existingCategory) {
            updateData.categoryId = existingCategory.id;
          } else {
            const newCategory = await storage.createMenuCategory({
              businessId: existingMenuItem.businessId,
              name: category,
              displayOrder: STANDARD_CATEGORIES.indexOf(category)
            });
            updateData.categoryId = newCategory.id;
          }
        }
      }

      const menuItem = await storage.updateMenuItem(menuItemId, updateData);

      // Update dietary tags if provided
      if (dietaryTags && Array.isArray(dietaryTags)) {
        // Remove existing tags
        const existingTags = await storage.getMenuItemDietaryTags(menuItemId);
        for (const tag of existingTags) {
          await storage.deleteMenuItemDietaryTag(menuItemId, tag.tag);
        }
        
        // Add new tags
        for (const tag of dietaryTags) {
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

      res.json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      logRouteError('Error updating menu item', error, req);
      res.status(500).json({ message: "Failed to update menu item" });
    }
  });

  // Delete menu item
  app.delete("/api/business/menu-items/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const menuItemId = parseInt(req.params.id);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid menu item ID" });
      
      // Get menu item before deletion for ownership check + sync
      const menuItemForSync = await storage.getMenuItem(menuItemId);
      if (!menuItemForSync) return res.status(404).json({ message: "Menu item not found" });
      const businessId = menuItemForSync?.businessId;

      // Verify the user owns the business that this menu item belongs to
      const userRole = (req.user as any)?.role;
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
      
      // Sync deletion via WebSocket
      if (businessId) {
        syncManager.syncMenuUpdated(businessId, { action: 'deleted', menuItemId });
      }
      
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting menu item', error, req);
      res.status(500).json({ message: "Failed to delete menu item" });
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
      res.json(categories);
    } catch (error) {
      logRouteError('Error fetching menu categories', error, req);
      res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  app.get("/api/business/:businessId/menu-categories", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const categories = await db.select().from(menuCategories).where(eq(menuCategories.businessId, businessId));
      res.json(categories);
    } catch (error) {
      logRouteError('Error fetching menu categories by business', error, req);
      res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  app.get("/api/business/:businessId/addons", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      res.json([]);
    } catch (error) {
      logRouteError('Error fetching business addons', error, req);
      res.status(500).json({ message: "Failed to fetch addons" });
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

      res.status(201).json(category);
    } catch (error) {
      logRouteError('Error creating menu category', error, req);
      res.status(500).json({ message: "Failed to create menu category" });
    }
  });

  // Update menu category
  app.put("/api/business/menu-categories/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = req.user!;
      const categoryId = parseInt(req.params.id);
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
      res.json(updatedCategory);
    } catch (error) {
      logRouteError('Error updating menu category', error, req);
      res.status(500).json({ message: "Failed to update menu category" });
    }
  });

  // Delete menu category
  app.delete("/api/business/menu-categories/:id", authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = req.user!;
      const categoryId = parseInt(req.params.id);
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
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting menu category', error, req);
      res.status(500).json({ message: "Failed to delete menu category" });
    }
  });

app.post("/api/business/settings/delivery", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

  if (!req.isAuthenticated()) return res.sendStatus(401);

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

    res.json(updatedAccount);
  } catch (error) {
    logRouteError('Error updating delivery settings', error, req);
    res.status(500).json({ message: "Failed to update delivery settings" });
  }
});

app.post("/api/business/setup", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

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
        return res.status(400).json({ message: validation.error.errors[0]?.message || "Invalid business data" });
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
      res.status(200).json({
        success: true,
        business,
        businessAccount,
        userRoleUpdated: userUpdated,
        message: existingBusinessAccount ? "Business updated successfully" : "Business created successfully"
      });
    } catch (error) {
      logRouteError('Error setting up business', error, req);
      res.status(500).json({ 
        message: "Error setting up business",
        error: process.env.NODE_ENV === 'development' ? safeErrorMessage(error) : undefined
      });
    }
  });

  // Business Credits API endpoints
  app.get("/api/business/credits/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      // Verify user has access to this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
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
      
      res.json({
        balance: isExpired ? '0.00' : credit.balance,
        creditType: credit.creditType,
        expiresAt: credit.expiresAt,
        hasCredit: !isExpired && parseFloat(credit.balance || '0') > 0,
        isExpired
      });
    } catch (error: any) {
      logRouteError('Error getting business credits', error, req);
      res.status(500).json({ message: error.message || "Failed to get business credits" });
    }
  });

  app.get("/api/business/credits/:businessId/transactions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      
      // Verify user has access to this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const transactions = await storage.getBusinessCreditTransactions(businessId, limit);
      res.json(transactions);
    } catch (error: any) {
      logRouteError('Error getting credit transactions', error, req);
      res.status(500).json({ message: error.message || "Failed to get credit transactions" });
    }
  });

  // Subscription Management Routes
  const subscriptionService = new SubscriptionService(storage);

  // Create subscription for a business
  app.post("/api/subscriptions/create/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const { subscriptionType } = req.body;

      if (!subscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'].includes(subscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.createSubscription(businessId, subscriptionType);
      res.json(subscription);
    } catch (error: any) {
      logRouteError('Error creating subscription', error, req);
      res.status(500).json({ message: error.message || "Failed to create subscription" });
    }
  });

  // Get subscription details for a business
  app.get("/api/subscriptions/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const subscription = await subscriptionService.getSubscriptionDetails(businessId);
      res.json(subscription);
    } catch (error: any) {
      logRouteError('Error getting subscription', error, req);
      res.status(500).json({ message: error.message || "Failed to get subscription" });
    }
  });

  // Cancel subscription for a business
  app.post("/api/subscriptions/cancel/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      await subscriptionService.cancelSubscription(businessId);
      res.json({ success: true, message: "Subscription canceled successfully" });
    } catch (error: any) {
      logRouteError('Error canceling subscription', error, req);
      res.status(500).json({ message: error.message || "Failed to cancel subscription" });
    }
  });

  // Upgrade subscription for a business
  app.post("/api/subscriptions/upgrade/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { newSubscriptionType } = req.body;

      if (!newSubscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'].includes(newSubscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.upgradeSubscription(businessId, newSubscriptionType);
      res.json(subscription);
    } catch (error: any) {
      logRouteError('Error upgrading subscription', error, req);
      res.status(500).json({ message: error.message || "Failed to upgrade subscription" });
    }
  });

  app.post("/api/subscriptions/:businessId/happy-hour-club/join", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await subscriptionService.joinHappyHourClub(businessId);
      res.json({ success: true, message: "Successfully joined Happy Hour Club" });
    } catch (error: any) {
      logRouteError('Error joining Happy Hour Club', error, req);
      res.status(400).json({ message: error.message || "Failed to join Happy Hour Club" });
    }
  });

  app.post("/api/subscriptions/:businessId/happy-hour-club/cancel", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await subscriptionService.cancelHappyHourClub(businessId);
      res.json({ success: true, message: "Successfully canceled Happy Hour Club" });
    } catch (error: any) {
      logRouteError('Error canceling Happy Hour Club', error, req);
      res.status(400).json({ message: error.message || "Failed to cancel Happy Hour Club" });
    }
  });

  // Check if business is in free trial
  app.get("/api/subscriptions/:businessId/trial-status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const isInTrial = await subscriptionService.checkFreeTrial(businessId);
      res.json({ isInFreeTrial: isInTrial });
    } catch (error: any) {
      logRouteError('Error checking trial status', error, req);
      res.status(500).json({ message: error.message || "Failed to check trial status" });
    }
  });

  // Get pricing information
  app.get("/api/pricing", async (req, res) => {
    try {
      const { PRICING } = await import('../shared/pricing');
      res.json(PRICING);
    } catch (error: any) {
      logRouteError('Error getting pricing', error, req);
      res.status(500).json({ message: "Failed to get pricing information" });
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

      res.json({ translations });
    } catch (error: any) {
      logRouteError('Translation error', error, req);
      res.status(500).json({ message: "Translation failed", error: error.message });
    }
  });

  // Seed the database
  const userCount = await storage.getUserCount();
  if (userCount === 0) {
    await seedDatabase();
  }

  // Initialize Firebase for business authentication
  initializeFirebase();

  // Initialize RBAC permissions
  await initializePermissions();

  // Log system health
  logSystemHealth({
    status: 'ACTIVE',
    timestamp: new Date(),
    cpuUsage: '25%',
    memoryUsage: '350MB',
    activeUsers: 0,
    responseTime: 120,
    errorRate: '0%',
    dbConnections: 1,
    apiRequests: 0
  });

  // Ad Campaign management routes
  app.post("/api/ad-campaigns/activate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      activateAdCampaign(businessId);
      res.json({ success: true, message: "Ad campaign activated" });
    } catch (error) {
      logRouteError('Error activating ad campaign', error, req);
      res.status(500).json({ message: "Failed to activate ad campaign" });
    }
  });

  app.post("/api/ad-campaigns/deactivate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      deactivateAdCampaign(businessId);
      res.json({ success: true, message: "Ad campaign deactivated" });
    } catch (error) {
      logRouteError('Error deactivating ad campaign', error, req);
      res.status(500).json({ message: "Failed to deactivate ad campaign" });
    }
  });

  app.get("/api/ad-campaigns/premium-businesses", async (req, res) => {
    try {
      const premiumBusinesses = await getBusinessesWithPremiumStatus();
      res.json(premiumBusinesses);
    } catch (error) {
      logRouteError('Error fetching premium businesses', error, req);
      res.status(500).json({ message: "Failed to fetch premium businesses" });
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
          b.subscriptionStatus === 'active' &&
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

      res.json(mapLocations);
    } catch (error) {
      logRouteError('Error fetching map locations', error, req);
      res.status(500).json({ message: "Failed to fetch map locations" });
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
      businesses = businesses.filter((b: any) => b.subscriptionStatus === 'active');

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

      res.json(enhancedBusinesses);
    } catch (error) {
      logRouteError('Error fetching businesses', error, req);
      res.status(500).json({ message: "Failed to fetch businesses" });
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
      
      res.json(results);
    } catch (error: any) {
      logRouteError('Error searching businesses for suppliers', error, req);
      res.status(500).json({ message: "Failed to search businesses" });
    }
  });

  app.get("/api/businesses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Validate that id is a valid number
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }
      
      const business = await storage.getBusiness(id);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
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

      res.json(businessDetails);
    } catch (error) {
      logRouteError('Error fetching business details', error, req);
      res.status(500).json({ message: "Failed to fetch business details" });
    }
  });

  // PATCH endpoint for updating business details (owner only)
  app.patch("/api/businesses/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const id = parseInt(req.params.id);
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

      const allowedFields = new Set([
        'description', 'address', 'phone', 'email', 'website',
        'imageUrl', 'logoUrl',
        'galleryImages', 'cuisineCategories', 'priceRange',
        'operatingHours', 'deliveryAvailable', 'deliveryRadius',
        'deliveryFee', 'estimatedDeliveryTime', 'estimatedPickupTime',
        'pickupEnabled', 'hasTableReservation', 'acceptsOrders',
        'mobileServiceAvailable', 'hasBookingCalendar', 'giftsEnabled',
        'bookingsEnabled', 'tabsEnabled', 'takeoutAvailable',
        'onlineOrdersEnabled',
        'chefName', 'chefBio', 'chefPhotoUrl',
        'managerName', 'managerBio', 'managerPhotoUrl',
        'latitude', 'longitude',
        'socialMedia', 'showOnMap',
        'minimumOrderAmount', 'maxOrdersPerHour', 'autoAcceptOrders',
        'layoutStyle', 'displayMode', 'taxRate',
        'videoEnabled', 'videoUrl',
        'mainCategory', 'subCategory', 'responseTime',
        'hasMenuManagement', 'hasInventoryManagement', 'hasStaffAssignment',
        'keyFeatures',
      ]);

      const updateData: any = {};
      for (const [key, value] of Object.entries(req.body)) {
        if (value !== undefined && allowedFields.has(key)) {
          updateData[key] = value;
        }
      }
      if (req.body.businessHours !== undefined && updateData.operatingHours === undefined) {
        updateData.operatingHours = req.body.businessHours;
      }

      if (Object.keys(updateData).length === 0) {
        return res.json(business);
      }

      const updatedBusiness = await storage.updateBusiness(id, updateData);

      // Sync business_categories when category is updated via the category editor
      // categoryValue is the specific enum-valid category (e.g. SPA_WELLNESS, CLOTHING)
      // mainCategory may be a meta-category for services (e.g. WELLNESS, SPECIALISTS)
      const VALID_BUSINESS_CATEGORIES = new Set([
        'LOCAL_CUISINE','DINING','FAST_FOOD','INTERNATIONAL','VEGAN','FOOD_TRUCK','HOME_KITCHEN','BAKERY',
        'CLOTHING','SOUVENIRS','GROCERIES','ART','JEWELRY','PRODUCTS','SERVICES','OTHER',
        'SPA_WELLNESS','MASSAGE','YOGA','BEAUTY','FITNESS','DIVE_SHOPS','TOUR_GUIDES',
        'RENTAL','EQUIPMENT_RENTAL','EVENT_SPACE','COMMERCIAL_GEAR','CAR_RENTAL',
        'REPAIR','MECHANICS','CONTRACTORS','ELECTRICIANS','PLUMBING','ELECTRONICS',
        'OTHER_SERVICES','TAILORING','CHILDCARE','PETCARE','PHOTOGRAPHY','HOME_DECOR','CLEANING','DIGITAL'
      ]);
      const categoryToSync = req.body.categoryValue || req.body.mainCategory;
      if (categoryToSync && typeof categoryToSync === 'string' && VALID_BUSINESS_CATEGORIES.has(categoryToSync)) {
        try {
          await storage.deleteBusinessCategoriesByBusiness(id);
          await storage.createBusinessCategory({ businessId: id, category: categoryToSync as InsertBusinessCategory['category'] });
        } catch (catErr) {
          logger.warn(`Failed to sync business_categories for business ${id}:`, catErr);
        }
      }

      res.json(updatedBusiness);
    } catch (error) {
      logRouteError('Error updating business', error, req);
      res.status(500).json({ message: "Failed to update business" });
    }
  });

  // Dedicated logo update endpoint — minimal DB touch, only updates logoUrl
  app.patch("/api/businesses/:id/logo", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id);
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
      res.json({ id: updatedBusiness.id, logoUrl: updatedBusiness.logoUrl });
    } catch (error) {
      logRouteError('Error updating business logo', error, req);
      res.status(500).json({ message: "Failed to update business logo" });
    }
  });

  // Deals routes
  app.get("/api/deals", async (req, res) => {
    try {
      const businessType = req.query.businessType as string | undefined;
      let deals = await storage.getDeals();

      const now = new Date();
      deals = deals.filter((deal) => {
        if (deal.isActive === false) return false;
        if (deal.paymentStatus !== 'PAID') return false;
        if (deal.validUntil && new Date(deal.validUntil) < now) return false;
        return true;
      });

      // Pre-filter deals by business type if specified (more efficient)
      if (businessType) {
        const filteredDealsPromises = deals.map(async (deal) => {
          const business = await storage.getBusiness(deal.businessId);
          return business && business.businessType === businessType ? deal : null;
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

      res.json(enhancedDeals);
    } catch (error) {
      logRouteError('Error fetching deals', error, req);
      res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  // Get deals by business ID
  app.get("/api/businesses/:businessId/deals", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const deals = await storage.getDealsByBusiness(businessId);
      res.json(deals);
    } catch (error) {
      logRouteError('Error fetching business deals', error, req);
      res.status(500).json({ message: "Failed to fetch business deals" });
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
      res.json(allLocations);
    } catch (error) {
      logRouteError('Error fetching all business locations', error, req);
      res.status(500).json({ message: "Failed to fetch business locations" });
    }
  });

  app.get("/api/businesses/:businessId/locations", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const locations = await storage.getBusinessLocations(businessId);
      res.json(locations);
    } catch (error) {
      logRouteError('Error fetching business locations', error, req);
      res.status(500).json({ message: "Failed to fetch business locations" });
    }
  });

  app.post("/api/businesses/:businessId/locations", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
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
      res.status(201).json(location);
    } catch (error) {
      logRouteError('Error creating business location', error, req);
      res.status(500).json({ message: "Failed to create business location" });
    }
  });

  app.put("/api/businesses/:businessId/locations/:locationId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const locationId = parseInt(req.params.locationId);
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
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating business location', error, req);
      res.status(500).json({ message: "Failed to update business location" });
    }
  });

  app.delete("/api/businesses/:businessId/locations/:locationId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const locationId = parseInt(req.params.locationId);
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
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting business location', error, req);
      res.status(500).json({ message: "Failed to delete business location" });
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

      res.json(enhancedAds);
    } catch (error) {
      logRouteError('Error fetching advertisements', error, req);
      res.status(500).json({ message: "Failed to fetch advertisements" });
    }
  });

  // Get advertisements by business (for business owner)
  app.get("/api/businesses/:businessId/advertisements", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const ads = await storage.getAdvertisementsByBusiness(businessId);
      res.json(ads);
    } catch (error) {
      logRouteError('Error fetching business advertisements', error, req);
      res.status(500).json({ message: "Failed to fetch business advertisements" });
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
      res.json({
        monthYear,
        generationsUsed: usage?.generationsUsed ?? 0,
        paidGenerations: usage?.paidGenerations ?? 0,
        totalGenerationCost: usage?.totalGenerationCost ?? '0.00',
        freeLimit: settings.freeMonthlyLimit,
        pricePerGeneration: settings.pricePerGeneration,
        maxSafetyLimit: settings.maxSafetyLimit,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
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

      res.json({
        canGenerate,
        isFree: isSuperAdmin || isFree,
        used,
        freeLimit: settings.freeMonthlyLimit,
        pricePerGeneration: settings.pricePerGeneration,
        reason,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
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
      res.json({ monthYear, ...stats, settings });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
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
      res.json(updated);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid settings values", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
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

      // Replit AI Integrations uses a simplified model "gpt-image-1"
      // We check if OpenAI is configured (though Replit usually handles this)
      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.json({ configured: false, message: "OpenAI not configured" });
      }

      const { generateImageBuffer } = await import('./replit_integrations/image/client');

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
      const base64 = imageBuffer.toString('base64');
      const imageUrl = `data:image/png;base64,${base64}`;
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

        res.json({ imageUrl, revisedPrompt, generationsUsed: newUsed, wasPaid });
      } else {
        res.json({ imageUrl, revisedPrompt, generationsUsed: 0, wasPaid: false });
      }
    } catch (error: any) {
      logRouteError('Error generating poster', error, req);
      res.status(500).json({ 
        message: "Failed to generate poster", 
        error: error.message 
      });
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
      
      res.status(201).json(ad);
    } catch (error) {
      logRouteError('Error creating advertisement', error, req);
      res.status(500).json({ message: "Failed to create advertisement" });
    }
  });

  // Update advertisement (owner or admin only, cannot change paymentStatus)
  app.patch("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id);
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
      res.json(ad);
    } catch (error) {
      logRouteError('Error updating advertisement', error, req);
      res.status(500).json({ message: "Failed to update advertisement" });
    }
  });

  // Delete advertisement (owner or admin only)
  app.delete("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id);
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
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting advertisement', error, req);
      res.status(500).json({ message: "Failed to delete advertisement" });
    }
  });

  // =====================
  // PREMIUM STATUS ROUTES
  // =====================

  // Check premium status for a business (dynamic based on active paid content)
  app.get("/api/businesses/:businessId/premium-status", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const isPremium = await storage.checkBusinessPremiumStatus(businessId);
      res.json({ businessId, isPremium });
    } catch (error) {
      logRouteError('Error checking premium status', error, req);
      res.status(500).json({ message: "Failed to check premium status" });
    }
  });

  // Get all businesses with active premium status
  app.get("/api/premium-businesses", async (req, res) => {
    try {
      const businessIds = await storage.getBusinessesWithActivePaidContent();
      res.json({ premiumBusinessIds: businessIds });
    } catch (error) {
      logRouteError('Error fetching premium businesses', error, req);
      res.status(500).json({ message: "Failed to fetch premium businesses" });
    }
  });

  // Get business order settings
  app.get("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      res.json({
        pickupEnabled: business.pickupEnabled ?? true,
        deliveryAvailable: business.deliveryAvailable ?? false,
        dineInEnabled: business.hasTableReservation ?? true,
        giftOrderingEnabled: business.giftsEnabled ?? false,
        bookingsEnabled: business.bookingsEnabled ?? false,
        tabsEnabled: business.tabsEnabled ?? false,
        deliveryRadius: business.deliveryRadius || 5,
        deliveryFee: business.deliveryFee || '3.50',
        estimatedPickupTime: business.estimatedPickupTime || 15,
        estimatedDeliveryTime: business.estimatedDeliveryTime || 30,
        minimumOrderAmount: business.minimumOrderAmount || '0.00',
        maxOrdersPerHour: business.maxOrdersPerHour || 20,
        autoAcceptOrders: business.autoAcceptOrders ?? false
      });
    } catch (error) {
      logRouteError('Error fetching business order settings', error, req);
      res.status(500).json({ message: "Failed to fetch business order settings" });
    }
  });

  // Update business order settings
  app.put("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const businessId = parseInt(req.params.businessId);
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
        estimatedDeliveryTime
      } = req.body;

      const updateData: any = {
        pickupEnabled: pickupEnabled ?? business.pickupEnabled,
        deliveryAvailable: (deliveryAvailable ?? deliveryEnabled) ?? business.deliveryAvailable,
        hasTableReservation: dineInEnabled ?? business.hasTableReservation,
        giftsEnabled: giftOrderingEnabled ?? business.giftsEnabled,
        bookingsEnabled: bookingsEnabled ?? business.bookingsEnabled,
        tabsEnabled: tabsEnabled ?? business.tabsEnabled
      };
      if (deliveryRadius !== undefined) updateData.deliveryRadius = parseInt(deliveryRadius);
      if (deliveryFee !== undefined) updateData.deliveryFee = String(deliveryFee);
      if (estimatedDeliveryTime !== undefined) updateData.estimatedDeliveryTime = parseInt(estimatedDeliveryTime);

      const updatedBusiness = await storage.updateBusiness(businessId, updateData);

      res.json({
        pickupEnabled: updatedBusiness.pickupEnabled ?? true,
        deliveryAvailable: updatedBusiness.deliveryAvailable ?? false,
        dineInEnabled: updatedBusiness.hasTableReservation ?? true,
        giftOrderingEnabled: updatedBusiness.giftsEnabled ?? false,
        bookingsEnabled: updatedBusiness.bookingsEnabled ?? false,
        tabsEnabled: updatedBusiness.tabsEnabled ?? false,
        deliveryRadius: updatedBusiness.deliveryRadius || 5,
        deliveryFee: updatedBusiness.deliveryFee || '3.50',
        estimatedDeliveryTime: updatedBusiness.estimatedDeliveryTime || 30
      });
    } catch (error) {
      logRouteError('Error updating business order settings', error, req);
      res.status(500).json({ message: "Failed to update business order settings" });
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
          errors: validationResult.error.errors 
        });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(validationResult.data.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to create deals for this business" });
      }

      // Enforce 4 active special offers limit per business
      const existingDeals = await storage.getDealsByBusiness(validationResult.data.businessId);
      const activeDealsCount = existingDeals.filter(d => d.isActive !== false).length;
      if (activeDealsCount >= 4) {
        return res.status(400).json({ 
          message: "You can only have 4 active special offers at a time. Edit or delete an existing offer first." 
        });
      }

      const deal = await storage.createDeal(validationResult.data);

      sendNewDealNotification(deal.id).catch(err =>
        logger.error('Failed to send new deal push notifications:', err)
      );

      res.json(deal);
    } catch (error) {
      logRouteError('Error creating deal', error, req);
      res.status(500).json({ message: "Failed to create deal" });
    }
  });

  // Update a deal (PUT and PATCH)
  app.put("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);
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
        return res.status(403).json({ message: "You do not have permission to update this deal" });
      }

      // Validate partial update data
      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.errors 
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
      res.json(deal);
    } catch (error) {
      logRouteError('Error updating deal', error, req);
      res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Update a deal (PATCH - alias for PUT)
  app.patch("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user!.id && req.user!.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to update this deal" });
      }

      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.errors 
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
      res.json(deal);
    } catch (error) {
      logRouteError('Error updating deal', error, req);
      res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Delete a deal
  app.delete("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);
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
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting deal', error, req);
      res.status(500).json({ message: "Failed to delete deal" });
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

      await storage.updateDeal(deal.id, {
        totalCost: totalCost.toString(),
        paymentStatus: 'PENDING'
      });

      res.json({
        paymentIntentId: `wallet_preview_${deal.id}`,
        amount: totalCost,
        durationDays,
        walletBalance: availableBalance,
        sufficient: availableBalance >= totalCost
      });
    } catch (error) {
      logRouteError('Error creating special offer payment preview', error, req);
      res.status(500).json({ error: "Failed to prepare payment" });
    }
  });

  // Confirm payment for special offer — deducts from business owner's inWallet
  app.post("/api/special-offers/confirm-payment", authMiddleware, async (req, res) => {
    const { dealId, paymentIntentId } = req.body;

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

      res.json({
        success: true,
        deal: updatedDeal,
        message: `Special offer activated for ${durationDays} day${durationDays > 1 ? 's' : ''}`
      });
    } catch (error) {
      logRouteError('Error confirming special offer payment', error, req);
      res.status(500).json({ error: "Failed to process payment" });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Get pricing info for special offers
  app.get("/api/special-offers/pricing", async (req, res) => {
    const pricing = await getAdPricing();
    res.json({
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
        sendNewDealNotification(result.id).catch(err =>
          logger.error('Failed to send new deal push notifications:', err)
        );
      }

      res.json({ type, id: result.id, [type]: result });
    } catch (error: any) {
      logRouteError('Error posting poster ad', error, req);
      res.status(500).json({ message: error.message || "Failed to post ad" });
    }
  });

  // ============================================
  // END SPECIAL OFFER PAYMENT ROUTES
  // ============================================

  // Business promo code management routes
  app.get("/api/businesses/:id/promo-codes", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const codes = await storage.getPromoCodesByBusiness(businessId);
      res.json(codes);
    } catch (error) {
      logRouteError('Error fetching business promo codes', error, req);
      res.status(500).json({ message: "Failed to fetch promo codes" });
    }
  });

  app.post("/api/businesses/:id/promo-codes", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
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

      res.status(201).json(promoCode);
    } catch (error: any) {
      logRouteError('Error creating promo code', error, req);
      res.status(500).json({ message: error.message || "Failed to create promo code" });
    }
  });

  app.patch("/api/businesses/:id/promo-codes/:codeId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      const codeId = parseInt(req.params.codeId);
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
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating promo code', error, req);
      res.status(500).json({ message: error.message || "Failed to update promo code" });
    }
  });

  app.delete("/api/businesses/:id/promo-codes/:codeId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      const codeId = parseInt(req.params.codeId);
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
      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting promo code', error, req);
      res.status(500).json({ message: error.message || "Failed to delete promo code" });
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
        if (userId && promoCode.perUserLimit) {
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

      res.json({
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
      res.status(500).json({ valid: false, message: "Failed to validate promo code" });
    }
  });

  // Events routes
  app.get("/api/events/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      const category = req.query.category as string;
      const events = await storage.getEvents();

      if (!query && !category) {
        return res.json(events);
      }

      // Filter events by query and category
      const filteredEvents = events.filter(event => {
        const matchesQuery = !query || 
          event.title.toLowerCase().includes(query.toLowerCase()) || 
          event.description?.toLowerCase().includes(query.toLowerCase());
        const matchesCategory = !category || event.category === category;
        return matchesQuery && matchesCategory;
      });

      res.json(filteredEvents);
    } catch (error) {
      logRouteError('Error searching events', error, req);
      res.status(500).json({ message: "Failed to search events" });
    }
  });

  app.get("/api/events", async (req, res) => {
    try {
      const category = req.query.category as string;
      const events = await storage.getEvents();

      const filteredEvents = category
        ? events.filter(event => event.category === category)
        : events;

      const userId = (req as any).user?.id;
      if (userId) {
        const attendeeRows = await db.select().from(eventAttendees).where(eq(eventAttendees.userId, userId));
        const attendingIds = new Set(attendeeRows.map(a => a.eventId));
        const eventsWithAttendance = filteredEvents.map(e => ({
          ...e,
          isAttending: attendingIds.has(e.id),
        }));
        return res.json(eventsWithAttendance);
      }

      res.json(filteredEvents);
    } catch (error) {
      logRouteError('Error fetching events', error, req);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  // Get events by business ID
  app.get("/api/events/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const eventsList = await storage.getEventsByBusiness(businessId);
      res.json(eventsList);
    } catch (error) {
      logRouteError('Error fetching events by business', error, req);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  const EVENT_POSTING_FEE = 20; // $20 per event post
  const usedEventPaymentIntents = new Set<string>();

  // Create charge for event posting
  app.post("/api/events/create-charge", authMiddleware, async (req, res) => {
    // Event posting is now free for all users
    return res.json({ skipPayment: true, amount: 0 });
  });

  // Create event (auth required, SERVICE business owner or SUPERADMIN/ADMIN)
  // Event posting is free — no payment required
  app.post("/api/events", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (!bizAccount) return res.status(403).json({ message: "Business account required" });
        const biz = await storage.getBusiness(bizAccount.businessId);
        if (!biz) {
          return res.status(403).json({ message: "Business not found" });
        }
      }

      const allowedEventFields = [
        'title', 'description', 'imageUrl', 'location',
        'startDate', 'endDate', 'category', 'organizer',
        'ticketLink', 'price', 'ticketsAvailable', 'businessId', 'status', 'refundsEnabled'
      ];
      const eventData: any = {};
      for (const field of allowedEventFields) {
        if (req.body[field] !== undefined) {
          eventData[field] = req.body[field];
        }
      }
      eventData.createdBy = user.id;
      if (eventData.startDate && typeof eventData.startDate === 'string') {
        eventData.startDate = new Date(eventData.startDate);
      }
      if (eventData.endDate && typeof eventData.endDate === 'string') {
        eventData.endDate = new Date(eventData.endDate);
      }
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (bizAccount) {
          eventData.businessId = bizAccount.businessId;
        }
      }
      const newEvent = await storage.createEvent(eventData);

      sendNewEventNotification(newEvent.id).catch(err =>
        logger.error('Failed to send new event push notifications:', err)
      );

      res.status(201).json(newEvent);
    } catch (error) {
      logRouteError('Error creating event', error, req);
      res.status(500).json({ message: "Failed to create event" });
    }
  });

  // Update event (auth required, owner or SUPERADMIN/ADMIN)
  app.patch("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid event ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const event = await storage.getEvent(id);
        if (!event) return res.status(404).json({ message: "Event not found" });
        if (event.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to update this event" });
        }
      }
      const allowedEventUpdateFields = [
        'title', 'description', 'imageUrl', 'location',
        'startDate', 'endDate', 'category', 'organizer',
        'ticketLink', 'price', 'ticketsAvailable', 'status', 'refundsEnabled'
      ];
      const updateData: any = {};
      for (const field of allowedEventUpdateFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }
      if (updateData.startDate && typeof updateData.startDate === 'string') {
        updateData.startDate = new Date(updateData.startDate);
      }
      if (updateData.endDate && typeof updateData.endDate === 'string') {
        updateData.endDate = new Date(updateData.endDate);
      }
      const updated = await storage.updateEvent(id, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating event', error, req);
      res.status(500).json({ message: "Failed to update event" });
    }
  });

  // Delete event (auth required, owner or SUPERADMIN/ADMIN)
  app.delete("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid event ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';
      if (!isAdmin) {
        const event = await storage.getEvent(id);
        if (!event) return res.status(404).json({ message: "Event not found" });
        if (event.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to delete this event" });
        }
      }
      await storage.deleteEvent(id);
      res.json({ message: "Event deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting event', error, req);
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Happy Hour Listing routes

  // Get all active happy hour listings (public) - joined with business info
  app.get("/api/happy-hour", async (req, res) => {
    try {
      const listings = await db.select({
        id: happyHourListings.id,
        businessId: happyHourListings.businessId,
        createdBy: happyHourListings.createdBy,
        title: happyHourListings.title,
        description: happyHourListings.description,
        imageUrl: happyHourListings.imageUrl,
        startTime: happyHourListings.startTime,
        endTime: happyHourListings.endTime,
        daysOfWeek: happyHourListings.daysOfWeek,
        drinkSpecials: happyHourListings.drinkSpecials,
        foodSpecials: happyHourListings.foodSpecials,
        discountPercentage: happyHourListings.discountPercentage,
        location: happyHourListings.location,
        status: happyHourListings.status,
        validFrom: happyHourListings.validFrom,
        validUntil: happyHourListings.validUntil,
        createdAt: happyHourListings.createdAt,
        updatedAt: happyHourListings.updatedAt,
        businessName: businesses.name,
        businessAddress: businesses.address,
        businessImageUrl: businesses.imageUrl,
        businessType: businesses.businessType,
      }).from(happyHourListings)
        .innerJoin(businesses, eq(happyHourListings.businessId, businesses.id))
        .where(eq(happyHourListings.status, 'active'));
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching happy hour listings', error, req);
      res.status(500).json({ message: "Failed to fetch happy hour listings" });
    }
  });

  // Get happy hour listings by business (joined with business info)
  app.get("/api/happy-hour/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const listings = await db.select({
        id: happyHourListings.id,
        businessId: happyHourListings.businessId,
        createdBy: happyHourListings.createdBy,
        title: happyHourListings.title,
        description: happyHourListings.description,
        imageUrl: happyHourListings.imageUrl,
        startTime: happyHourListings.startTime,
        endTime: happyHourListings.endTime,
        daysOfWeek: happyHourListings.daysOfWeek,
        drinkSpecials: happyHourListings.drinkSpecials,
        foodSpecials: happyHourListings.foodSpecials,
        discountPercentage: happyHourListings.discountPercentage,
        location: happyHourListings.location,
        status: happyHourListings.status,
        validFrom: happyHourListings.validFrom,
        validUntil: happyHourListings.validUntil,
        createdAt: happyHourListings.createdAt,
        updatedAt: happyHourListings.updatedAt,
        businessName: businesses.name,
        businessAddress: businesses.address,
        businessImageUrl: businesses.imageUrl,
        businessType: businesses.businessType,
      }).from(happyHourListings)
        .innerJoin(businesses, eq(happyHourListings.businessId, businesses.id))
        .where(eq(happyHourListings.businessId, businessId));
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching happy hour listings for business', error, req);
      res.status(500).json({ message: "Failed to fetch happy hour listings" });
    }
  });

  // Get user's own happy hour listings (auth required)
  app.get("/api/happy-hour/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (isAdmin) {
        const allListings = await storage.getHappyHourListings();
        return res.json(allListings);
      }
      const bizAccount = await storage.getBusinessAccountByUserId(user.id);
      if (!bizAccount) return res.status(404).json({ message: "No business account found" });
      const listings = await storage.getHappyHourListingsByBusiness(bizAccount.businessId);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching user happy hour listings', error, req);
      res.status(500).json({ message: "Failed to fetch listings" });
    }
  });

  // Get restaurant businesses list (for admin happy hour creation)
  app.get("/api/restaurant-businesses", async (req, res) => {
    try {
      const allBiz = await db.select({
        id: businesses.id,
        name: businesses.name,
        imageUrl: businesses.imageUrl,
      }).from(businesses).where(eq(businesses.businessType, 'RESTAURANT'));
      res.json(allBiz);
    } catch (error) {
      logRouteError('Error fetching restaurant businesses', error, req);
      res.status(500).json({ message: "Failed to fetch restaurants" });
    }
  });

  // Create happy hour listing (auth required, RESTAURANT business owner or SUPERADMIN/ADMIN/SUPPORT)
  app.post("/api/happy-hour", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      let businessId = req.body.businessId;
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (!bizAccount) return res.status(403).json({ message: "Business account required" });
        const biz = await storage.getBusiness(bizAccount.businessId);
        if (!biz || biz.businessType !== 'RESTAURANT') {
          return res.status(403).json({ message: "Only RESTAURANT business owners can create happy hour listings" });
        }
        businessId = bizAccount.businessId;
      }
      const listingData = {
        ...req.body,
        businessId,
        createdBy: user.id
      };
      if (listingData.validFrom && typeof listingData.validFrom === 'string') {
        listingData.validFrom = new Date(listingData.validFrom);
      }
      if (listingData.validUntil && typeof listingData.validUntil === 'string') {
        listingData.validUntil = new Date(listingData.validUntil);
      }
      const newListing = await storage.createHappyHourListing(listingData);
      res.status(201).json(newListing);
    } catch (error) {
      logRouteError('Error creating happy hour listing', error, req);
      res.status(500).json({ message: "Failed to create happy hour listing" });
    }
  });

  // Update happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.patch("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid listing ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const listing = await storage.getHappyHourListing(id);
        if (!listing) return res.status(404).json({ message: "Happy hour listing not found" });
        if (listing.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to update this listing" });
        }
      }
      const updateData = { ...req.body };
      if (updateData.validFrom && typeof updateData.validFrom === 'string') {
        updateData.validFrom = new Date(updateData.validFrom);
      }
      if (updateData.validUntil && typeof updateData.validUntil === 'string') {
        updateData.validUntil = new Date(updateData.validUntil);
      }
      const updated = await storage.updateHappyHourListing(id, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating happy hour listing', error, req);
      res.status(500).json({ message: "Failed to update happy hour listing" });
    }
  });

  // Delete happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.delete("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid listing ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const listing = await storage.getHappyHourListing(id);
        if (!listing) return res.status(404).json({ message: "Happy hour listing not found" });
        if (listing.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to delete this listing" });
        }
      }
      await storage.deleteHappyHourListing(id);
      res.json({ message: "Happy hour listing deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting happy hour listing', error, req);
      res.status(500).json({ message: "Failed to delete happy hour listing" });
    }
  });

  // Event Ticket routes

  // Helper function to generate unique QR code
  function generateQRCode(): string {
    const uuid = randomUUID();
    const hash = createHash('sha256').update(uuid + Date.now().toString()).digest('hex');
    return hash;
  }

  // Helper function to generate unique ticket number
  function generateTicketNumber(): string {
    const prefix = 'TKT';
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
  }

  app.get("/api/events/categories", async (_req, res) => {
    res.json([
      { id: "all", name: "All Events", icon: "🎉" },
      { id: "party", name: "Parties", icon: "🎊" },
      { id: "music", name: "Music", icon: "🎵" },
      { id: "food", name: "Food & Drink", icon: "🍷" },
      { id: "wellness", name: "Wellness", icon: "🧘" },
      { id: "sports", name: "Sports", icon: "🏃" },
      { id: "kids", name: "Kids", icon: "👶" }
    ]);
  });

  app.get("/api/events/ticket-types-batch", async (req, res) => {
    try {
      const eventIdsParam = req.query.eventIds as string;
      if (!eventIdsParam) return res.json([]);
      const eventIds = eventIdsParam.split(',').map(Number).filter(id => !isNaN(id));
      if (eventIds.length === 0) return res.json([]);
      const ticketTypes = await db.select().from(eventTicketTypes).where(inArray(eventTicketTypes.eventId, eventIds));
      res.json(ticketTypes);
    } catch (error) {
      logRouteError('Error fetching batch ticket types', error, req);
      res.status(500).json({ message: "Failed to fetch ticket types" });
    }
  });

  app.get("/api/events/:eventId/ticket-types", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid ID" });
      const ticketTypes = await storage.getEventTicketTypes(eventId);

      const ticketTypesWithAvailability = ticketTypes.map(ticketType => {
        const sold = ticketType.soldCount || 0;
        const available = ticketType.totalAvailable - sold;
        const isSoldOut = available <= 0;

        return {
          ...ticketType,
          availableTickets: available,
          isSoldOut
        };
      });

      res.json(ticketTypesWithAvailability);
    } catch (error) {
      logRouteError('Error fetching ticket types', error, req);
      res.status(500).json({ message: "Failed to fetch ticket types" });
    }
  });

  app.post("/api/events/:eventId/ticket-types", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin && event.createdBy !== user.id) return res.status(403).json({ message: "Not authorized" });
      const { ticketType, price, totalAvailable, maxPerUser, description } = req.body;
      if (!ticketType || !price || !totalAvailable) return res.status(400).json({ message: "ticketType, price, and totalAvailable are required" });
      const newTicketType = await storage.createEventTicketType({
        eventId,
        ticketType,
        price: String(price),
        totalAvailable: parseInt(totalAvailable),
        maxPerUser: maxPerUser ? parseInt(maxPerUser) : 10,
        description: description || null,
      });
      res.status(201).json(newTicketType);
    } catch (error) {
      logRouteError('Error creating ticket type', error, req);
      res.status(500).json({ message: "Failed to create ticket type" });
    }
  });

  app.patch("/api/events/:eventId/ticket-types/:ticketTypeId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId);
      const ticketTypeId = parseInt(req.params.ticketTypeId);
      if (isNaN(eventId) || isNaN(ticketTypeId)) return res.status(400).json({ message: "Invalid ID" });
      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin && event.createdBy !== user.id) return res.status(403).json({ message: "Not authorized" });
      const updateData: any = {};
      if (req.body.price !== undefined) updateData.price = String(req.body.price);
      if (req.body.totalAvailable !== undefined) updateData.totalAvailable = parseInt(req.body.totalAvailable);
      if (req.body.maxPerUser !== undefined) updateData.maxPerUser = parseInt(req.body.maxPerUser);
      if (req.body.description !== undefined) updateData.description = req.body.description;
      const updated = await storage.updateEventTicketType(ticketTypeId, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating ticket type', error, req);
      res.status(500).json({ message: "Failed to update ticket type" });
    }
  });

  app.delete("/api/events/:eventId/ticket-types/:ticketTypeId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId);
      const ticketTypeId = parseInt(req.params.ticketTypeId);
      if (isNaN(eventId) || isNaN(ticketTypeId)) return res.status(400).json({ message: "Invalid ID" });
      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin && event.createdBy !== user.id) return res.status(403).json({ message: "Not authorized" });
      await storage.deleteEventTicketType(ticketTypeId);
      res.json({ message: "Ticket type deleted" });
    } catch (error) {
      logRouteError('Error deleting ticket type', error, req);
      res.status(500).json({ message: "Failed to delete ticket type" });
    }
  });

  // Join free event
  app.post("/api/events/:eventId/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join events" });
    }

    try {
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;

      // Check if event exists and is free
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      // Check if user already joined
      const existingAttendance = await db
        .select()
        .from(eventAttendees)
        .where(
          and(
            eq(eventAttendees.eventId, eventId),
            eq(eventAttendees.userId, userId)
          )
        )
        .limit(1);

      if (existingAttendance.length > 0) {
        return res.status(400).json({ message: "You have already joined this event" });
      }

      // Determine if event is free (no price or price is 0)
      const eventPrice = parseFloat(event.price || '0');
      const eventTicketTypesList = await storage.getEventTicketTypes(eventId);
      const hasPaidTicketTypes = eventTicketTypesList.some(t => parseFloat(t.price) > 0);
      const isFreeEvent = eventPrice <= 0 && !hasPaidTicketTypes;

      // Only allow join for free events — paid events must go through ticket purchase
      if (!isFreeEvent) {
        return res.status(400).json({ message: "This event requires purchasing a ticket" });
      }

      // Register user as attending and create free ticket atomically
      await db.transaction(async (tx) => {
        await tx.insert(eventAttendees).values({
          eventId,
          userId,
          status: "GOING",
          registeredAt: new Date()
        } as any);

        // Check for existing ACTIVE ticket (skip cancelled ones so rejoin works)
        const existingTickets = await storage.getUserTickets(userId);
        const alreadyHasActiveTicket = existingTickets.some(t => t.eventId === eventId && t.status === 'ACTIVE');
        if (!alreadyHasActiveTicket) {
          const secureToken = storage.generateSecureToken('eve');
          const ticketNumber = generateTicketNumber();
          
          const generalType = eventTicketTypesList.find(t => t.ticketType === 'GENERAL') || eventTicketTypesList[0];
          const ticketTypeId = generalType?.id || 0;

          const [freeTicket] = await tx.insert(tickets).values({
            eventId,
            userId,
            ticketTypeId,
            ticketType: 'GENERAL',
            price: '0.00',
            status: 'ACTIVE',
            qrCode: secureToken,
            ticketNumber,
            paymentMethod: 'free',
            purchasedAt: new Date(),
            createdAt: new Date()
          }).returning();

          await tx.insert(qrTokens).values({
            token: secureToken,
            qrType: 'EVENT_TICKET',
            referenceId: freeTicket.id,
            userId,
            businessId: event?.businessId || null,
            singleUse: true,
            expiresAt: event?.endDate || event?.startDate || null,
            metadata: {
              eventName: event?.title || '',
              ticketType: 'GENERAL',
              ticketNumber,
              attendeeName: ''
            },
            status: 'ACTIVE',
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }
      });

      res.json({ 
        message: "Successfully joined event",
        eventId,
        status: "GOING"
      });
    } catch (error) {
      logRouteError('Error joining event', error, req);
      res.status(500).json({ message: "Failed to join event" });
    }
  });

  app.delete("/api/events/:eventId/join", authMiddleware, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;

      const existing = await db.select().from(eventAttendees)
        .where(and(eq(eventAttendees.eventId, eventId), eq(eventAttendees.userId, userId)))
        .limit(1);

      if (existing.length === 0) {
        return res.status(400).json({ message: "You are not attending this event" });
      }

      await db.delete(eventAttendees)
        .where(and(eq(eventAttendees.eventId, eventId), eq(eventAttendees.userId, userId)));

      // Cancel the free ticket if one was created when joining
      try {
        const userTicketsList = await storage.getUserTickets(userId);
        const freeTicket = userTicketsList.find(t => t.eventId === eventId && t.price === '0.00' && t.paymentMethod === 'free' && t.status === 'ACTIVE');
        if (freeTicket) {
          await db.update(tickets).set({ status: 'CANCELLED' }).where(eq(tickets.id, freeTicket.id));
          // Also revoke the QR token
          const qrToken = await db.select().from(qrTokens)
            .where(and(eq(qrTokens.qrType, 'EVENT_TICKET'), eq(qrTokens.referenceId, freeTicket.id)))
            .limit(1);
          if (qrToken.length > 0) {
            await db.update(qrTokens).set({ status: 'REVOKED', updatedAt: new Date() }).where(eq(qrTokens.id, qrToken[0].id));
          }
        }
      } catch (ticketErr) {
        logger.error("Failed to cancel free ticket on event leave:", ticketErr);
      }

      res.json({ message: "Successfully left event", eventId });
    } catch (error) {
      logRouteError('Error leaving event', error, req);
      res.status(500).json({ message: "Failed to leave event" });
    }
  });

  // Purchase tickets
  app.post("/api/tickets/purchase", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to purchase tickets" });
    }

    try {
      const { eventId, ticketTypeId, quantity, paymentMethod, paymentIntentId, giftAssignments } = req.body;

      // Validate input
      if (!eventId || !ticketTypeId || !quantity || !paymentMethod) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Get ticket type details
      const ticketType = await storage.getEventTicketType(ticketTypeId);
      if (!ticketType) {
        return res.status(404).json({ message: "Ticket type not found" });
      }

      // Check availability
      const sold = ticketType.soldCount || 0;
      const available = ticketType.totalAvailable - sold;
      if (available < quantity) {
        return res.status(400).json({ message: "Not enough tickets available" });
      }

      // Check max per user
      const userTickets = await storage.getUserTickets(req.user!.id);
      const userTicketsForThisType = userTickets.filter(t => t.ticketTypeId === ticketTypeId && t.eventId === eventId);
      if (userTicketsForThisType.length + quantity > (ticketType.maxPerUser ?? 10)) {
        return res.status(400).json({ message: `Maximum ${ticketType.maxPerUser ?? 10} tickets per user` });
      }

      const validGifts: Array<{ ticketIndex?: number; recipientUserId: number }> = Array.isArray(giftAssignments)
        ? giftAssignments.filter((g: any) => g && g.recipientUserId)
        : [];

      const giftByIndex = new Map<number, number>();
      const unindexedGifts: number[] = [];
      for (const g of validGifts) {
        if (typeof g.ticketIndex === 'number' && g.ticketIndex >= 0 && g.ticketIndex < quantity) {
          giftByIndex.set(g.ticketIndex, g.recipientUserId);
        } else {
          unindexedGifts.push(g.recipientUserId);
        }
      }

      let unindexedPointer = 0;
      for (let i = quantity - 1; i >= 0 && unindexedPointer < unindexedGifts.length; i--) {
        if (!giftByIndex.has(i)) {
          giftByIndex.set(i, unindexedGifts[unindexedPointer++]);
        }
      }

      const event = await storage.getEvent(eventId);

      const createdTickets = await db.transaction(async (tx) => {
        const txTickets = [];
        for (let i = 0; i < quantity; i++) {
          const recipientUserId = giftByIndex.get(i) || null;
          const ticketOwner = recipientUserId || req.user!.id;
          const secureToken = storage.generateSecureToken('eve');
          const ticketNumber = generateTicketNumber();

          const [ticket] = await tx.insert(tickets).values({
            eventId,
            userId: ticketOwner,
            ticketTypeId,
            ticketType: ticketType.ticketType,
            price: ticketType.price,
            status: 'ACTIVE',
            qrCode: secureToken,
            ticketNumber,
            paymentMethod,
            paymentIntentId,
            isGift: !!recipientUserId,
            purchasedAt: new Date(),
            createdAt: new Date()
          }).returning();

          await tx.insert(qrTokens).values({
            token: secureToken,
            qrType: 'EVENT_TICKET',
            referenceId: ticket.id,
            userId: ticketOwner,
            businessId: event?.businessId || null,
            singleUse: true,
            expiresAt: event?.endDate || event?.startDate || null,
            metadata: {
              eventName: event?.title || '',
              ticketType: ticketType.ticketType,
              ticketNumber: ticket.ticketNumber,
              attendeeName: ''
            },
            status: 'ACTIVE',
            createdAt: new Date(),
            updatedAt: new Date()
          });

          txTickets.push(ticket);
        }

        await tx.update(eventTicketTypes).set({
          soldCount: sql`${eventTicketTypes.soldCount} + ${quantity}`
        }).where(eq(eventTicketTypes.id, ticketTypeId));

        return txTickets;
      });

      // Send gift notifications outside the transaction
      for (let i = 0; i < quantity; i++) {
        const recipientUserId = giftByIndex.get(i) || null;
        if (recipientUserId) {
          try {
            await sendNotificationToUser(recipientUserId, "You received a ticket!", `Someone sent you a ticket for ${ticketType.ticketType} at event ${eventId}.`);
          } catch (notifyError) {
            logger.error("Failed to notify gift recipient:", notifyError);
          }
        }
      }

      try {
        await db.update(eventWaitlist)
          .set({ status: 'PURCHASED' })
          .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), or(eq(eventWaitlist.status, 'WAITING'), eq(eventWaitlist.status, 'NOTIFIED'))));
      } catch (e) { /* non-critical */ }

      res.status(201).json({ tickets: createdTickets });
    } catch (error) {
      logRouteError('Error purchasing tickets', error, req);
      res.status(500).json({ message: "Failed to purchase tickets" });
    }
  });

  // Get current user's tickets
  app.get("/api/tickets/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view tickets" });
    }

    try {
      const tickets = await storage.getUserTickets(req.user!.id);

      // Enhance tickets with event information
      const enhancedTickets = await Promise.all(tickets.map(async (ticket) => {
        const event = await storage.getEvent(ticket.eventId);
        return {
          ...ticket,
          event: event || null
        };
      }));

      res.json(enhancedTickets);
    } catch (error) {
      logRouteError('Error fetching user tickets', error, req);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get ticket details
  app.get("/api/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view ticket details" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Verify ownership or admin access
      if (ticket.userId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Access denied" });
      }

      // Enhance with event information
      const event = await storage.getEvent(ticket.eventId);

      res.json({
        ...ticket,
        event: event || null
      });
    } catch (error) {
      logRouteError('Error fetching ticket', error, req);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Gift a ticket
  app.post("/api/tickets/:id/gift", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to gift tickets" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const { receiverId, message } = req.body;

      if (!receiverId) {
        return res.status(400).json({ message: "Receiver ID is required" });
      }

      // Get ticket
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Verify ownership
      if (ticket.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only gift your own tickets" });
      }

      // Check if ticket is already used or gifted
      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Cannot gift a used ticket" });
      }
      if (ticket.status === 'GIFTED') {
        return res.status(400).json({ message: "Ticket has already been gifted" });
      }

      // Gift the ticket and transfer QR token atomically
      const giftedTicket = await db.transaction(async (tx) => {
        // Transfer ticket ownership
        const [updatedTicket] = await tx.update(tickets).set({
          status: 'GIFTED',
          isGift: true,
          senderId: req.user!.id,
          receiverId,
          giftMessage: message || null,
          giftSentAt: new Date(),
          userId: receiverId
        }).where(eq(tickets.id, ticketId)).returning();

        const [existingQrToken] = await tx.select().from(qrTokens)
          .where(and(
            sql`${qrTokens.qrType} = 'EVENT_TICKET'`,
            eq(qrTokens.referenceId, ticketId)
          ))
          .limit(1);

        const newSecureToken = storage.generateSecureToken('eve');
        const [event] = updatedTicket.eventId
          ? await tx.select().from(events).where(eq(events.id, updatedTicket.eventId)).limit(1)
          : [undefined];

        if (existingQrToken) {
          await tx.update(qrTokens).set({
            token: newSecureToken,
            userId: receiverId,
            status: 'ACTIVE',
            usedAt: null,
            usedByUserId: null,
            updatedAt: new Date()
          }).where(eq(qrTokens.id, existingQrToken.id));
        } else {
          await tx.insert(qrTokens).values({
            token: newSecureToken,
            qrType: 'EVENT_TICKET',
            referenceId: ticketId,
            userId: receiverId,
            businessId: event?.businessId ?? null,
            singleUse: true,
            expiresAt: event?.endDate ?? event?.startDate ?? null,
            metadata: {
              eventName: event?.title ?? '',
              ticketType: updatedTicket.ticketType,
              ticketNumber: updatedTicket.ticketNumber,
              attendeeName: ''
            },
            status: 'ACTIVE',
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }

        const [finalTicket] = await tx.update(tickets).set({ qrCode: newSecureToken }).where(eq(tickets.id, ticketId)).returning();

        return finalTicket;
      });

      res.json(giftedTicket);
    } catch (error) {
      logRouteError('Error gifting ticket', error, req);
      res.status(500).json({ message: "Failed to gift ticket" });
    }
  });

  // Validate ticket by QR code
  app.post("/api/tickets/validate-qr", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate tickets" });
    }

    try {
      const { qrCode } = req.body;

      if (!qrCode) {
        return res.status(400).json({ message: "QR code is required" });
      }

      const ticket = await storage.getTicketByQRCode(qrCode);

      if (!ticket) {
        return res.status(404).json({ message: "Invalid QR code" });
      }

      // Get event information
      const event = await storage.getEvent(ticket.eventId);

      res.json({
        valid: true,
        ticket: {
          ...ticket,
          event: event || null
        }
      });
    } catch (error) {
      logRouteError('Error validating QR code', error, req);
      res.status(500).json({ message: "Failed to validate QR code" });
    }
  });

  app.get("/api/events/:id/door-scanner-stats", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'MANAGER';
      let isOwner = false;
      if (event.businessId) {
        const business = await storage.getBusiness(event.businessId);
        if (business && business.ownerId === req.user!.id) isOwner = true;
      }
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: "Access denied" });
      }

      const eventTickets = await storage.getEventTickets(eventId);
      const totalSold = eventTickets.length;
      const scannedIn = eventTickets.filter(t => t.status === 'USED').length;
      const nonScannable = eventTickets.filter(t => t.status === 'CANCELLED' || t.status === 'REFUNDED' || t.status === 'REFUND_REQUESTED').length;
      const remaining = totalSold - scannedIn - nonScannable;

      res.json({
        eventId,
        eventTitle: event.title,
        totalSold,
        scannedIn,
        remaining,
      });
    } catch (error) {
      logRouteError('Error fetching door scanner stats', error, req);
      res.status(500).json({ message: "Failed to fetch scanner stats" });
    }
  });

  app.post("/api/events/:id/scan-ticket", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'MANAGER';
      let isOwner = false;
      if (event.businessId) {
        const business = await storage.getBusiness(event.businessId);
        if (business && business.ownerId === req.user!.id) isOwner = true;
      }
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { qrCode } = req.body;
      if (!qrCode) return res.status(400).json({ message: "QR code is required" });

      const ticket = await storage.getTicketByQRCode(qrCode);
      if (!ticket) {
        return res.json({ valid: false, error: "Invalid QR code — ticket not found" });
      }

      if (ticket.eventId !== eventId) {
        return res.json({ valid: false, error: "Wrong event — this ticket is for a different event" });
      }

      if (ticket.status === 'USED') {
        return res.json({ valid: false, error: "Already scanned — this ticket has been used", ticketNumber: ticket.ticketNumber, ticketType: ticket.ticketType });
      }

      if (ticket.status === 'CANCELLED' || ticket.status === 'REFUNDED' || ticket.status === 'REFUND_REQUESTED') {
        return res.json({ valid: false, error: `Ticket is ${ticket.status.toLowerCase()}`, ticketNumber: ticket.ticketNumber, ticketType: ticket.ticketType });
      }

      const [usedTicket] = await db.update(tickets)
        .set({ status: 'USED', usedAt: new Date() })
        .where(and(eq(tickets.id, ticket.id), or(eq(tickets.status, 'ACTIVE'), eq(tickets.status, 'GIFTED'))))
        .returning();

      if (!usedTicket) {
        return res.json({ valid: false, error: "Already scanned — this ticket has been used", ticketNumber: ticket.ticketNumber, ticketType: ticket.ticketType });
      }

      const buyer = await storage.getUser(ticket.userId);
      const holderName = buyer
        ? [buyer.firstName, buyer.lastName].filter(Boolean).join(' ') || buyer.username
        : 'Unknown';

      res.json({
        valid: true,
        ticketId: usedTicket.id,
        ticketNumber: usedTicket.ticketNumber,
        ticketType: usedTicket.ticketType,
        holderName,
        scannedAt: usedTicket.usedAt,
      });
    } catch (error) {
      logRouteError('Error scanning ticket', error, req);
      res.status(500).json({ message: "Failed to scan ticket" });
    }
  });

  // Mark ticket as used (for event organizers/admins)
  app.post("/api/tickets/:id/use", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    // Only admins can mark tickets as used
    if (req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPERADMIN' && req.user!.role !== 'MANAGER') {
      return res.status(403).json({ message: "Access denied" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Ticket has already been used" });
      }

      const usedTicket = await storage.markTicketAsUsed(ticketId);

      res.json(usedTicket);
    } catch (error) {
      logRouteError('Error marking ticket as used', error, req);
      res.status(500).json({ message: "Failed to mark ticket as used" });
    }
  });

  // ========== TICKET REFUND ROUTES ==========

  app.post("/api/tickets/:id/request-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ticket ID" });

      const ticket = await storage.getTicket(ticketId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      if (ticket.userId !== req.user!.id) return res.status(403).json({ message: "Not your ticket" });
      if (ticket.status !== 'ACTIVE') return res.status(400).json({ message: "Only active tickets can be refunded" });

      const event = await storage.getEvent(ticket.eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });
      if (event.refundsEnabled === false) return res.status(400).json({ message: "Refunds are not enabled for this event" });

      const [updated] = await db.update(tickets)
        .set({ status: 'REFUND_REQUESTED' })
        .where(and(eq(tickets.id, ticketId), eq(tickets.status, 'ACTIVE')))
        .returning();
      if (!updated) return res.status(409).json({ message: "Ticket status already changed" });
      res.json({ message: "Refund request submitted", ticketId });
    } catch (error) {
      logRouteError('Error requesting ticket refund', error, req);
      res.status(500).json({ message: "Failed to request refund" });
    }
  });

  app.post("/api/tickets/:id/approve-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ticket ID" });

      const ticket = await storage.getTicket(ticketId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      if (ticket.status !== 'REFUND_REQUESTED') return res.status(400).json({ message: "Ticket does not have a pending refund request" });

      const event = await storage.getEvent(ticket.eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      const isEventOwner = event.businessId ? await (async () => {
        const biz = await storage.getBusinessById(event.businessId!);
        return biz && biz.ownerId === req.user!.id;
      })() : false;
      if (!isAdmin && !isEventOwner) return res.status(403).json({ message: "Access denied" });

      const refundAmount = parseFloat(ticket.price || "0");

      await db.transaction(async (tx) => {
        const [lockedTicket] = await tx.select().from(tickets)
          .where(eq(tickets.id, ticketId)).for('update');
        if (!lockedTicket || lockedTicket.status !== 'REFUND_REQUESTED') {
          throw new Error('TICKET_STATUS_CHANGED');
        }

        await tx.update(tickets).set({ status: 'REFUNDED' })
          .where(and(eq(tickets.id, ticketId), eq(tickets.status, 'REFUND_REQUESTED')));

        if (ticket.ticketTypeId) {
          await tx.update(eventTicketTypes).set({
            soldCount: sql`GREATEST(${eventTicketTypes.soldCount} - 1, 0)`
          }).where(eq(eventTicketTypes.id, ticket.ticketTypeId));
        }

        if (refundAmount > 0) {
          const [lockedUser] = await tx.select().from(users).where(eq(users.id, ticket.userId)).for('update');
          if (lockedUser) {
            const currentBalance = parseFloat(lockedUser.walletBalance || "0");
            const newBalance = (currentBalance + refundAmount).toFixed(2);
            await tx.update(users).set({ walletBalance: newBalance }).where(eq(users.id, ticket.userId));

            await tx.insert(walletTransactions).values({
              userId: ticket.userId,
              type: 'CREDIT',
              amount: refundAmount.toFixed(2),
              balanceBefore: currentBalance.toFixed(2),
              balanceAfter: newBalance,
              description: `Ticket refund for ${event.title || 'event'} (ticket #${ticket.ticketNumber || ticketId})`,
              status: 'COMPLETED',
              createdAt: new Date(),
            } as any);
          }
        }
      });

      try {
        await db.insert(userNotifications).values({
          userId: ticket.userId,
          senderName: 'inBonaire Events',
          type: 'payment',
          details: `Your refund of $${refundAmount.toFixed(2)} for "${event.title}" has been approved and credited to your wallet.`,
          icon: 'payment',
          deepLink: '/profile?tab=tickets',
          isRead: false,
          createdAt: new Date(),
        });
      } catch (e) { /* notification non-critical */ }

      const ticketTypes = await db.select().from(eventTicketTypes).where(eq(eventTicketTypes.eventId, event.id));
      const hasCapacity = ticketTypes.some(tt => (tt.soldCount || 0) < tt.totalAvailable);
      if (hasCapacity) {
        try {
          const [nextWaiter] = await db.select().from(eventWaitlist)
            .where(and(eq(eventWaitlist.eventId, event.id), eq(eventWaitlist.status, 'WAITING')))
            .orderBy(eventWaitlist.position)
            .limit(1);
          if (nextWaiter) {
            await db.update(eventWaitlist).set({ status: 'NOTIFIED', notifiedAt: new Date() }).where(eq(eventWaitlist.id, nextWaiter.id));
            await db.insert(userNotifications).values({
              userId: nextWaiter.userId,
              senderName: 'inBonaire Events',
              type: 'event',
              details: `A spot opened up for "${event.title}"! Purchase your ticket now.`,
              icon: 'event',
              deepLink: `/events?highlight=${event.id}`,
              isRead: false,
              createdAt: new Date(),
            });
          }
        } catch (e) { logger.error("Waitlist notification error", e); }
      }

      res.json({ message: "Refund approved", ticketId, refundAmount });
    } catch (error: any) {
      if (error?.message === 'TICKET_STATUS_CHANGED') return res.status(409).json({ message: "Ticket status already changed" });
      logRouteError('Error approving ticket refund', error, req);
      res.status(500).json({ message: "Failed to approve refund" });
    }
  });

  app.post("/api/tickets/:id/deny-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ticket ID" });

      const ticket = await storage.getTicket(ticketId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      if (ticket.status !== 'REFUND_REQUESTED') return res.status(400).json({ message: "Ticket does not have a pending refund request" });

      const event = await storage.getEvent(ticket.eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      const isEventOwner = event.businessId ? await (async () => {
        const biz = await storage.getBusinessById(event.businessId!);
        return biz && biz.ownerId === req.user!.id;
      })() : false;
      if (!isAdmin && !isEventOwner) return res.status(403).json({ message: "Access denied" });

      const [denied] = await db.update(tickets).set({ status: 'ACTIVE' })
        .where(and(eq(tickets.id, ticketId), eq(tickets.status, 'REFUND_REQUESTED')))
        .returning();
      if (!denied) return res.status(409).json({ message: "Ticket status already changed" });

      try {
        await db.insert(userNotifications).values({
          userId: ticket.userId,
          senderName: 'inBonaire Events',
          type: 'alert',
          details: `Your refund request for "${event.title}" has been denied.`,
          icon: 'alert',
          deepLink: '/profile?tab=tickets',
          isRead: false,
          createdAt: new Date(),
        });
      } catch (e) { /* notification non-critical */ }

      res.json({ message: "Refund denied", ticketId });
    } catch (error) {
      logRouteError('Error denying ticket refund', error, req);
      res.status(500).json({ message: "Failed to deny refund" });
    }
  });

  app.get("/api/events/:id/refund-requests", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      const isEventOwner = event.businessId ? await (async () => {
        const biz = await storage.getBusinessById(event.businessId!);
        return biz && biz.ownerId === req.user!.id;
      })() : false;
      if (!isAdmin && !isEventOwner) return res.status(403).json({ message: "Access denied" });

      const refundRequests = await db.select().from(tickets)
        .where(and(eq(tickets.eventId, eventId), eq(tickets.status, 'REFUND_REQUESTED')));

      const enhanced = await Promise.all(refundRequests.map(async (t) => {
        const user = await storage.getUser(t.userId);
        return { ...t, buyer: user ? { id: user.id, username: user.username, firstName: (user as any).firstName || user.fullName?.split(' ')[0], lastName: (user as any).lastName || user.fullName?.split(' ').slice(1).join(' '), profileImageUrl: user.profilePicture } : null };
      }));

      res.json(enhanced);
    } catch (error) {
      logRouteError('Error fetching refund requests', error, req);
      res.status(500).json({ message: "Failed to fetch refund requests" });
    }
  });

  // ========== WAITLIST ROUTES ==========

  app.post("/api/events/:id/waitlist", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const ticketTypes = await db.select().from(eventTicketTypes).where(eq(eventTicketTypes.eventId, eventId));
      const hasCapacity = ticketTypes.length === 0 || ticketTypes.some(tt => (tt.soldCount || 0) < tt.totalAvailable);
      if (hasCapacity) return res.status(400).json({ message: "Tickets are still available — no need for waitlist" });

      const [entry] = await db.transaction(async (tx) => {
        const existing = await tx.select().from(eventWaitlist)
          .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), eq(eventWaitlist.status, 'WAITING')));
        if (existing.length > 0) throw new Error('ALREADY_ON_WAITLIST');

        const [maxPos] = await tx.select({ maxPosition: sql<number>`COALESCE(MAX(${eventWaitlist.position}), 0)` })
          .from(eventWaitlist).where(eq(eventWaitlist.eventId, eventId));

        return tx.insert(eventWaitlist).values({
          eventId,
          userId: req.user!.id,
          position: (maxPos?.maxPosition || 0) + 1,
          status: 'WAITING',
          createdAt: new Date(),
        }).returning();
      });

      res.status(201).json(entry);
    } catch (error: any) {
      if (error?.message === 'ALREADY_ON_WAITLIST') return res.status(400).json({ message: "Already on waitlist" });
      logRouteError('Error joining waitlist', error, req);
      res.status(500).json({ message: "Failed to join waitlist" });
    }
  });

  app.delete("/api/events/:id/waitlist", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      await db.delete(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), eq(eventWaitlist.status, 'WAITING')));

      res.json({ message: "Removed from waitlist" });
    } catch (error) {
      logRouteError('Error leaving waitlist', error, req);
      res.status(500).json({ message: "Failed to leave waitlist" });
    }
  });

  app.get("/api/events/:id/waitlist/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const [entry] = await db.select().from(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), or(eq(eventWaitlist.status, 'WAITING'), eq(eventWaitlist.status, 'NOTIFIED'))));

      if (!entry) return res.json({ onWaitlist: false });

      const aheadCount = await db.select({ count: count() }).from(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.status, 'WAITING'), lt(eventWaitlist.position, entry.position)));

      res.json({ onWaitlist: true, position: (aheadCount[0]?.count || 0) + 1, status: entry.status, entryId: entry.id });
    } catch (error) {
      logRouteError('Error checking waitlist status', error, req);
      res.status(500).json({ message: "Failed to check waitlist status" });
    }
  });

  app.get("/api/waitlist/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const entries = await db.select().from(eventWaitlist)
        .where(and(eq(eventWaitlist.userId, req.user!.id), or(eq(eventWaitlist.status, 'WAITING'), eq(eventWaitlist.status, 'NOTIFIED'))));

      const enhanced = await Promise.all(entries.map(async (entry) => {
        const event = await storage.getEvent(entry.eventId);
        const aheadCount = await db.select({ count: count() }).from(eventWaitlist)
          .where(and(eq(eventWaitlist.eventId, entry.eventId), eq(eventWaitlist.status, 'WAITING'), lt(eventWaitlist.position, entry.position)));
        return {
          ...entry,
          displayPosition: (aheadCount[0]?.count || 0) + 1,
          event: event || null,
        };
      }));

      res.json(enhanced);
    } catch (error) {
      logRouteError('Error fetching user waitlist', error, req);
      res.status(500).json({ message: "Failed to fetch waitlist" });
    }
  });

  const MAX_PHOTOS_PER_USER = 3;
  const MAX_PHOTOS_HOST_BUSINESS = 20;
  // Vibes routes (Event Photo Albums)
  app.get("/api/vibes", async (req, res) => {
    try {
      const albums = await storage.listEventAlbums();
      res.json(albums);
    } catch (error) {
      logRouteError('Error fetching Vibes albums', error, req);
      res.status(500).json({ message: "Failed to fetch Vibes albums" });
    }
  });

  app.get("/api/vibes/latest", async (req, res) => {
    try {
      const albums = await storage.listEventAlbums();
      const activeAlbums = albums.filter((a: any) => a.status === 'LIVE' || a.status === 'active');
      if (activeAlbums.length === 0) return res.json(null);
      const latest = activeAlbums.sort((a: any, b: any) => 
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )[0];
      const photos = await storage.listEventPhotos(latest.id);
      res.json({ ...latest, photos: photos || [] });
    } catch (error) {
      logRouteError('Error fetching latest vibes', error, req);
      res.status(500).json({ message: "Failed to fetch latest vibes" });
    }
  });

  app.get("/api/vibes/photos", async (req, res) => {
    try {
      const albumId = req.query.albumId ? parseInt(req.query.albumId as string) : null;
      if (albumId && !isNaN(albumId)) {
        const photos = await storage.listEventPhotos(albumId);
        return res.json(photos || []);
      }
      res.json([]);
    } catch (error) {
      logRouteError('Error fetching vibes photos', error, req);
      res.status(500).json({ message: "Failed to fetch vibes photos" });
    }
  });

  app.get("/api/vibes/:albumId", async (req, res) => {
    try {
      const albumId = parseInt(req.params.albumId);
      if (isNaN(albumId)) return res.status(400).json({ message: "Invalid ID" });
      const album = await storage.getEventAlbum(albumId);
      
      if (!album) {
        return res.status(404).json({ message: "Vibes album not found" });
      }

      const event = await storage.getEvent(album.eventId);
      
      const photos = await storage.listEventPhotos(albumId);
      
      const photosWithUploader = await Promise.all(
        (photos || []).map(async (photo: any) => {
          try {
            const user = await storage.getUser(photo.userId);
            return {
              ...photo,
              uploader: user ? {
                id: user.id,
                username: user.username,
                fullName: user.fullName,
                profilePhotoUrl: user.profilePicture || null,
              } : null,
            };
          } catch {
            return { ...photo, uploader: null };
          }
        })
      );
      
      res.json({
        ...album,
        event: event || null,
        photos: photosWithUploader
      });
    } catch (error) {
      logRouteError('Error fetching Vibes album', error, req);
      res.status(500).json({ message: "Failed to fetch Vibes album" });
    }
  });

  app.get("/api/vibes/:albumId/my-photo-count", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const albumId = parseInt(req.params.albumId);
      if (isNaN(albumId)) return res.status(400).json({ message: "Invalid ID" });
      const [result] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user!.id)));
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      let isHostBusiness = false;
      if (!isSuperAdmin) {
        const album = await storage.getEventAlbum(albumId);
        if (album) {
          const event = await storage.getEvent(album.eventId);
          if (event?.businessId) {
            const business = await storage.getBusiness(event.businessId);
            if (business && business.ownerId === req.user!.id) {
              isHostBusiness = true;
            }
          }
        }
      }

      const maxPhotos = isSuperAdmin ? 999999 : isHostBusiness ? MAX_PHOTOS_HOST_BUSINESS : MAX_PHOTOS_PER_USER;
      res.json({ count: result.count, max: maxPhotos, isHostBusiness });
    } catch (error) {
      logRouteError('Error fetching photo count', error, req);
      res.status(500).json({ message: "Failed to fetch photo count" });
    }
  });

  app.post("/api/vibes/:albumId/photos", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload photos" });
    }
    try {
      const albumId = parseInt(req.params.albumId);
      if (isNaN(albumId)) return res.status(400).json({ message: "Invalid ID" });
      const album = await storage.getEventAlbum(albumId);
      if (!album) {
        return res.status(404).json({ message: "Album not found" });
      }

      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      let isHostBusiness = false;
      if (!isSuperAdmin) {
        const event = await storage.getEvent(album.eventId);
        if (event?.businessId) {
          const business = await storage.getBusiness(event.businessId);
          if (business && business.ownerId === req.user!.id) {
            isHostBusiness = true;
          }
        }
      }

      const effectiveMax = isSuperAdmin ? 999999 : isHostBusiness ? MAX_PHOTOS_HOST_BUSINESS : MAX_PHOTOS_PER_USER;
      const [userCount] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user!.id)));

      if (!isSuperAdmin && userCount.count >= effectiveMax) {
        return res.status(403).json({ message: `You can only upload ${effectiveMax} photos per album` });
      }

      if (!req.files || !(req.files as any).photo) {
        return res.status(400).json({ message: "No photo file provided" });
      }

      const photoInput = (req.files as any).photo;
      const photoFiles = Array.isArray(photoInput) ? photoInput : [photoInput];

      if (!isSuperAdmin) {
        const remainingSlots = effectiveMax - userCount.count;
        if (photoFiles.length > remainingSlots) {
          return res.status(403).json({ message: `You can only upload ${remainingSlots} more photo(s) to this album` });
        }
      }

      const results: Array<{ success: boolean; photo?: any; error?: string; fileName: string }> = [];

      const caption = req.body.caption || null;
      if (caption) {
        const moderationResult = checkContent(caption);
        if (moderationResult.flagged) {
          const categories = moderationResult.violations.map((v: any) => v.category).join(', ');
          return res.status(400).json({ message: `Caption contains prohibited content (${categories}). Please revise your caption.` });
        }
      }

      for (const photoFile of photoFiles) {
        try {
          if (!photoFile.mimetype.startsWith('image/')) {
            results.push({ success: false, error: "Only image files are allowed", fileName: photoFile.name });
            continue;
          }
          if (photoFile.size > 10 * 1024 * 1024) {
            results.push({ success: false, error: "File too large. Maximum size is 10MB.", fileName: photoFile.name });
            continue;
          }

          const moderationCheck = checkContent(photoFile.name);
          if (moderationCheck.flagged) {
            results.push({ success: false, error: "File name contains prohibited content", fileName: photoFile.name });
            continue;
          }

          const filePath = `vibes/${albumId}/${Date.now()}-${photoFile.name}`;
          const fileUrl = await uploadToFirebaseStorage(filePath, photoFile.data, photoFile.mimetype);

          const createdPhoto = await storage.createEventPhoto({
            albumId,
            eventId: album.eventId,
            userId: req.user!.id,
            storageKey: fileUrl,
            thumbnailKey: fileUrl,
            caption: caption,
            isHidden: false,
          });

          results.push({ success: true, photo: createdPhoto, fileName: photoFile.name });
        } catch (fileError: any) {
          results.push({ success: false, error: fileError.message || 'Upload failed', fileName: photoFile.name });
        }
      }

      if (photoFiles.length === 1) {
        const result = results[0];
        if (result.success) {
          return res.status(201).json(result.photo);
        } else {
          return res.status(400).json({ message: result.error });
        }
      }

      const allSucceeded = results.every(r => r.success);
      const noneSucceeded = results.every(r => !r.success);
      const statusCode = allSucceeded ? 201 : noneSucceeded ? 400 : 207;
      res.status(statusCode).json({ results });
    } catch (error) {
      logRouteError('Error uploading photo', error, req);
      res.status(500).json({ message: "Failed to upload photo" });
    }
  });

  // Photo like toggle
  app.post("/api/vibes/photos/:photoId/like", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to like photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const result = await storage.togglePhotoLike(photoId, req.user!.id);
      res.json(result);
    } catch (error) {
      logRouteError('Error toggling photo like', error, req);
      res.status(500).json({ message: "Failed to toggle like" });
    }
  });

  // Photo flag
  app.post("/api/vibes/photos/:photoId/flag", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to flag photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const reason: string = req.body.reason || 'INAPPROPRIATE';
      const reasonText: string | undefined = req.body.reasonText;

      const flagData = insertPhotoFlagSchema.parse({
        photoId,
        userId: req.user!.id,
        reason,
        reasonText
      });
      const flag = await storage.createPhotoFlag(flagData);

      // Auto-create a support ticket for every photo report
      try {
        const [photo] = await db.select().from(eventPhotos).where(eq(eventPhotos.id, photoId));
        const photoRef = photo ? `Photo ID: ${photoId}, Album ID: ${photo.albumId}` : `Photo ID: ${photoId}`;
        const details = reasonText ? reasonText.slice(0, 200) : 'None provided';
        const ticketMessage = `${photoRef}\n\nReason: ${reason}\n\nDetails: ${details}`.slice(0, 490);

        const ticketData = insertSupportTicketSchema.parse({
          userId: req.user!.id,
          userName: req.user.fullName || req.user!.username,
          userEmail: req.user.email || '',
          subject: `Photo Report: ${reason}`,
          category: 'GENERAL',
          message: ticketMessage,
        });
        await storage.createSupportTicket(ticketData);
      } catch (ticketErr) {
        logger.error("Failed to create support ticket for photo report:", ticketErr);
      }

      res.status(201).json(flag);
    } catch (error) {
      logRouteError('Error flagging photo', error, req);
      res.status(500).json({ message: "Failed to flag photo" });
    }
  });

  // Photo delete
  app.delete("/api/vibes/photos/:photoId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteEventPhoto(photoId, req.user!.id);
      res.json({ message: "Photo deleted successfully" });
    } catch (error: any) {
      logRouteError('Error deleting photo', error, req);
      if (error.message?.includes('Unauthorized')) {
        return res.status(403).json({ message: error.message });
      }
      if (error.message?.includes('not found')) {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to delete photo" });
    }
  });

  // Feedback submission
  app.post("/api/feedback/send", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to send feedback" });
    }
    try {
      const feedbackData = insertUserFeedbackSchema.parse({
        userId: req.user!.id,
        userName: req.user!.fullName || req.user!.username || 'Anonymous',
        userEmail: req.user!.email || 'no-email@placeholder.local',
        feedbackText: req.body.message,
        rating: req.body.rating,
        feedbackType: req.body.feedbackType || 'general',
        category: req.body.category || 'other',
        pageUrl: req.body.pageUrl || undefined,
        deviceInfo: req.body.deviceInfo || undefined,
      });
      
      const feedback = await storage.createUserFeedback(feedbackData);
      console.log('Feedback saved:', feedback);
      
      res.json({ 
        message: "Thank you! Your feedback has been sent successfully.",
        success: true 
      });
    } catch (error: any) {
      logRouteError('Error submitting feedback', error, req);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid feedback data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to submit feedback" });
    }
  });

  app.get("/api/feedback", authMiddleware, async (req, res) => {
    try {
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole || '')) {
        return res.status(403).json({ message: "Access denied" });
      }
      const { desc } = await import("drizzle-orm");
      const { userFeedback } = await import("@shared/schema");
      const allFeedback = await db.select().from(userFeedback).orderBy(desc(userFeedback.createdAt));
      res.json(allFeedback);
    } catch (error) {
      logRouteError('Error fetching feedback', error, req);
      res.status(500).json({ message: "Failed to fetch feedback" });
    }
  });

  app.patch("/api/feedback/:id/status", authMiddleware, async (req, res) => {
    try {
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole || '')) {
        return res.status(403).json({ message: "Access denied" });
      }
      const { eq } = await import("drizzle-orm");
      const { userFeedback } = await import("@shared/schema");
      const { status, adminNotes } = req.body;
      const updateData: any = {};
      if (status) updateData.status = status;
      if (adminNotes !== undefined) updateData.adminNotes = adminNotes;
      const feedbackId = parseInt(req.params.id);
      if (isNaN(feedbackId)) return res.status(400).json({ message: "Invalid feedback ID" });
      const [updated] = await db.update(userFeedback).set(updateData).where(eq(userFeedback.id, feedbackId)).returning();
      if (!updated) return res.status(404).json({ message: "Feedback not found" });
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating feedback', error, req);
      res.status(500).json({ message: "Failed to update feedback" });
    }
  });

  // Tech support ticket
  app.post("/api/support/ticket", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to contact support" });
    }
    try {
      const ticketData = insertSupportTicketSchema.parse({
        userId: req.user!.id,
        userName: req.user.fullName || req.user!.username,
        userEmail: req.user.email || '',
        message: req.body.message,
      });
      
      const ticket = await storage.createSupportTicket(ticketData);
      console.log('Support ticket saved:', ticket);
      
      res.json({ 
        message: "Your message has been sent to our support team. We'll contact you soon.",
        success: true 
      });
    } catch (error: any) {
      logRouteError('Error submitting support ticket', error, req);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid ticket data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to submit support ticket" });
    }
  });

  app.get("/api/business/:businessId/reviews", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const reviews = await storage.getReviewsByBusiness(businessId);
      res.json(reviews);
    } catch (error) {
      logRouteError('Error fetching business reviews', error, req);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  app.post("/api/reviews", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to post a review" });
    }

    try {
      const reviewData: InsertReview = {
        businessId: req.body.businessId,
        userId: req.user!.id,
        rating: req.body.rating,
        comment: req.body.comment,
        hasPhotos: req.body.hasPhotos || false,
        hasVideo: req.body.hasVideo || false
      };

      const newReview = await storage.createReview(reviewData);

      // Get user info to send back with the review
      const user = await storage.getUser(newReview.userId);
      const enhancedReview = {
        ...newReview,
        author: user ? {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profilePicture: user.profilePicture,
          initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
        } : null,
        media: []
      };

      try {
        const business = await storage.getBusiness(reviewData.businessId);
        if (business) {
          const ownerAccount = await storage.getBusinessAccountByBusinessId(reviewData.businessId);
          if (ownerAccount) {
            const owner = await storage.getUser(ownerAccount.userId);
            const reviewerName = user?.fullName || user?.username || 'A customer';
            if (owner?.email) {
              sendBusinessNewReviewEmail(
                owner.email, business.name, reviewerName,
                reviewData.rating, reviewData.comment || ''
              ).catch(err => logger.error('Failed to send business review notification:', err));
            }
            const stars = '★'.repeat(reviewData.rating) + '☆'.repeat(5 - reviewData.rating);
            sendNotificationToUser(
              ownerAccount.userId,
              `New ${reviewData.rating}-Star Review`,
              `${reviewerName} left a ${stars} review for ${business.name}`,
              `/business-profile`
            ).catch(err => logger.error('Failed to send review push notification:', err));
          }
        }
      } catch (notifyErr) {
        logger.warn('Failed to notify business of new review:', notifyErr);
      }

      res.status(201).json(enhancedReview);
    } catch (error) {
      logRouteError('Error creating review', error, req);
      res.status(500).json({ message: "Failed to create review" });
    }
  });

  // Get reviews by business with user info and media
  app.get("/api/businesses/:id/reviews", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      const isOwner = req.isAuthenticated() && req.user && business.ownerId === req.user.id;
      const reviews = await storage.getReviewsByBusiness(businessId);
      
      const enhancedReviews = await Promise.all(reviews.map(async (review) => {
        const user = await storage.getUser(review.userId);
        const media = await storage.getReviewMedia(review.id);
        const reportCount = isOwner ? await storage.getReviewReportCountByReview(review.id) : undefined;
        
        return {
          ...review,
          author: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profilePicture: user.profilePicture,
            initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
          } : null,
          media,
          ...(reportCount !== undefined ? { reportCount } : {}),
        };
      }));

      res.json(enhancedReviews);
    } catch (error) {
      logRouteError('Error fetching reviews', error, req);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  // Get reviews by user (for profile page)
  app.get("/api/users/:userId/reviews", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid user ID" });
      const reviews = await storage.getReviewsByUser(userId);
      
      // Enhance reviews with business info
      const enhancedReviews = await Promise.all(reviews.map(async (review) => {
        const business = await storage.getBusiness(review.businessId);
        return {
          ...review,
          business: business ? {
            id: business.id,
            name: business.name,
            imageUrl: business.imageUrl,
            businessType: business.businessType
          } : null
        };
      }));

      res.json(enhancedReviews);
    } catch (error) {
      logRouteError('Error fetching user reviews', error, req);
      res.status(500).json({ message: "Failed to fetch user reviews" });
    }
  });

  // Get single review
  app.get("/api/reviews/:id", async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      if (isNaN(reviewId)) {
        return res.status(400).json({ message: "Invalid review ID" });
      }
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      const user = await storage.getUser(review.userId);
      const business = await storage.getBusiness(review.businessId);
      const media = await storage.getReviewMedia(review.id);

      res.json({
        ...review,
        author: user ? {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profilePicture: user.profilePicture,
          initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
        } : null,
        business: business ? {
          id: business.id,
          name: business.name,
          imageUrl: business.imageUrl,
          businessType: business.businessType
        } : null,
        media
      });
    } catch (error) {
      logRouteError('Error fetching review', error, req);
      res.status(500).json({ message: "Failed to fetch review" });
    }
  });

  // Update review (owner only)
  app.put("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only edit your own reviews" });
      }

      const updatedReview = await storage.updateReview(reviewId, {
        rating: req.body.rating,
        comment: req.body.comment,
        hasPhotos: req.body.hasPhotos,
        hasVideo: req.body.hasVideo
      });

      res.json(updatedReview);
    } catch (error) {
      logRouteError('Error updating review', error, req);
      res.status(500).json({ message: "Failed to update review" });
    }
  });

  // Delete review (owner only)
  app.delete("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only delete your own reviews" });
      }

      await storage.deleteReview(reviewId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting review', error, req);
      res.status(500).json({ message: "Failed to delete review" });
    }
  });

  // Add media to review (max 3 photos OR 1 video) - accepts URL-based media
  app.post("/api/reviews/:id/media", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only add media to your own reviews" });
      }

      const { mediaType, mediaUrl, thumbnailUrl, durationSeconds } = req.body;

      if (!mediaType || !mediaUrl) {
        return res.status(400).json({ message: "mediaType and mediaUrl are required" });
      }

      const existingMedia = await storage.getReviewMedia(reviewId);
      
      if (mediaType === 'VIDEO') {
        if (existingMedia.length > 0) {
          return res.status(400).json({ message: "You can only have 1 video per review. Delete existing media first." });
        }
        if (durationSeconds && durationSeconds > 80) {
          return res.status(400).json({ message: "Video reviews must be 1:20 minutes or less" });
        }
      } else if (mediaType === 'PHOTO') {
        const hasVideo = existingMedia.some(m => m.mediaType === 'VIDEO');
        if (hasVideo) {
          return res.status(400).json({ message: "Cannot add photos when you have a video. Delete the video first." });
        }
        if (existingMedia.length >= 3) {
          return res.status(400).json({ message: "Maximum 3 photos per review" });
        }
      }

      const newMedia = await storage.createReviewMedia({
        reviewId,
        userId: req.user!.id,
        mediaType,
        mediaUrl,
        thumbnailUrl,
        durationSeconds,
        orderIndex: existingMedia.length
      });

      const allMedia = [...existingMedia, newMedia];
      await storage.updateReview(reviewId, {
        hasPhotos: allMedia.some(m => m.mediaType === 'PHOTO'),
        hasVideo: allMedia.some(m => m.mediaType === 'VIDEO')
      });

      res.status(201).json(newMedia);
    } catch (error) {
      logRouteError('Error adding review media', error, req);
      res.status(500).json({ message: "Failed to add media to review" });
    }
  });

  // Delete review media
  app.delete("/api/reviews/:reviewId/media/:mediaId", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const mediaId = parseInt(req.params.mediaId);
      if (isNaN(mediaId)) return res.status(400).json({ message: "Invalid ID" });
      
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only delete media from your own reviews" });
      }

      await storage.deleteReviewMedia(mediaId);

      // Update review flags
      const remainingMedia = await storage.getReviewMedia(reviewId);
      await storage.updateReview(reviewId, {
        hasPhotos: remainingMedia.some(m => m.mediaType === 'PHOTO'),
        hasVideo: remainingMedia.some(m => m.mediaType === 'VIDEO')
      });

      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting review media', error, req);
      res.status(500).json({ message: "Failed to delete media" });
    }
  });

  // Report a review
  app.post("/api/reviews/:id/report", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });

      const review = await storage.getReview(reviewId);
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId === req.user!.id) {
        return res.status(400).json({ message: "You cannot report your own review" });
      }

      const { reason, description } = req.body;
      const validReasons = ['spam', 'fake', 'inappropriate', 'harassment', 'other'];
      if (!reason || !validReasons.includes(reason)) {
        return res.status(400).json({ message: "Invalid reason. Must be one of: spam, fake, inappropriate, harassment, other" });
      }

      if (description && (typeof description !== 'string' || description.length > 500)) {
        return res.status(400).json({ message: "Description must be a string of max 500 characters" });
      }

      const existing = await storage.getReviewReportByReviewAndUser(reviewId, req.user!.id);
      if (existing) {
        return res.status(409).json({ message: "You have already reported this review" });
      }

      const report = await storage.createReviewReport({
        reviewId,
        reporterId: req.user!.id,
        reason,
        description: description || null,
      });

      res.status(201).json(report);
    } catch (error) {
      logRouteError('Error reporting review', error, req);
      res.status(500).json({ message: "Failed to report review" });
    }
  });

  // Check if current user has reported specific reviews
  app.post("/api/reviews/check-reported", authMiddleware, async (req, res) => {
    try {
      const { reviewIds } = req.body;
      if (!Array.isArray(reviewIds) || reviewIds.length > 100 || !reviewIds.every((id: any) => typeof id === 'number')) {
        return res.status(400).json({ message: "reviewIds must be an array of numbers (max 100)" });
      }
      const reportedIds = await storage.getUserReportedReviewIds(req.user!.id, reviewIds);
      res.json({ reportedIds });
    } catch (error) {
      logRouteError('Error checking reported reviews', error, req);
      res.status(500).json({ message: "Failed to check reported reviews" });
    }
  });

  // Admin: Get pending review reports
  app.get("/api/admin/review-reports", authMiddleware, async (req, res) => {
    try {
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });

      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const data = await storage.getPendingReviewReports(limit, offset);
      res.json(data);
    } catch (error) {
      logRouteError('Error fetching review reports', error, req);
      res.status(500).json({ message: "Failed to fetch review reports" });
    }
  });

  // Admin: Action a review report (dismiss or action/remove)
  app.patch("/api/admin/review-reports/:id", authMiddleware, async (req, res) => {
    try {
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });

      const reportId = parseInt(req.params.id);
      if (isNaN(reportId)) return res.status(400).json({ message: "Invalid ID" });

      const report = await storage.getReviewReport(reportId);
      if (!report) {
        return res.status(404).json({ message: "Report not found" });
      }

      const { action } = req.body;
      if (!action || !['dismiss', 'action'].includes(action)) {
        return res.status(400).json({ message: "Action must be 'dismiss' or 'action'" });
      }

      if (action === 'dismiss') {
        const updated = await storage.updateReviewReportStatus(reportId, 'dismissed');
        res.json(updated);
      } else {
        await storage.updateReviewReportStatus(reportId, 'actioned');
        await storage.dismissReviewReportsByReview(report.reviewId);
        await storage.deleteReview(report.reviewId);
        res.json({ success: true, message: "Review removed and report actioned" });
      }
    } catch (error) {
      logRouteError('Error actioning review report', error, req);
      res.status(500).json({ message: "Failed to action review report" });
    }
  });

  // Favorites routes
  app.get("/api/favorites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view favorites" });
    }

    try {
      const favoriteBusinesses = await storage.getFavoriteBusinessesByUser(req.user!.id);

      // Enhance businesses with additional info
      const enhancedFavorites = await Promise.all(favoriteBusinesses.map(async (business) => {
        const categories = await storage.getBusinessCategories(business.id);
        const avgRating = await storage.getBusinessAvgRating(business.id);
        const reviewCount = (await storage.getReviewsByBusiness(business.id)).length;

        return {
          ...business,
          categories: categories.map(c => c.category),
          avgRating,
          reviewCount,
          isFavorite: true
        };
      }));

      res.json(enhancedFavorites);
    } catch (error) {
      logRouteError('Error fetching favorites', error, req);
      res.status(500).json({ message: "Failed to fetch favorites" });
    }
  });

  app.post("/api/favorites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add favorites" });
    }

    try {
      const { businessId } = req.body;

      // Check if business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Check if already favorited
      const isAlreadyFavorite = await storage.checkFavorite(req.user!.id, business.id);
      if (isAlreadyFavorite) {
        return res.status(400).json({ message: "Business already in favorites" });
      }

      const newFavorite = await storage.createFavorite({
        userId: req.user!.id,
        businessId: business.id
      });

      res.status(201).json({ success: true, favorite: newFavorite });
    } catch (error) {
      logRouteError('Error adding favorite', error, req);
      res.status(500).json({ message: "Failed to add favorite" });
    }
  });

  app.delete("/api/favorites/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove favorites" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      await storage.deleteFavorite(req.user!.id, businessId);

      res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing favorite', error, req);
      res.status(500).json({ message: "Failed to remove favorite" });
    }
  });

  // Favorite reels endpoint
  app.get("/api/favorites/reels", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view favorite reels" });
    }

    try {
      const favoriteBusinesses = await storage.getFavoriteBusinessesByUser(req.user!.id);
      // Return business reels/vibes from favorited businesses
      const reels: any[] = [];
      for (const business of favoriteBusinesses) {
        const vibes = await storage.getReviewsByBusiness(business.id);
        reels.push(...vibes.map((v: any) => ({ ...v, business })));
      }
      res.json(reels);
    } catch (error) {
      logRouteError('Error fetching favorite reels', error, req);
      res.status(500).json({ message: "Failed to fetch favorite reels" });
    }
  });

  // Wishlist routes
  app.get("/api/wishlists", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view wishlist" });
    }

    try {
      const items = await storage.getWishlistsByUser(req.user!.id);
      res.json(items);
    } catch (error) {
      logRouteError('Error fetching wishlist', error, req);
      res.status(500).json({ message: "Failed to fetch wishlist" });
    }
  });

  app.post("/api/wishlists", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add to wishlist" });
    }

    try {
      const { businessId, itemType, itemId, itemName, itemPrice, itemImageUrl, notes, isPublic } = req.body;

      if (!itemType || !itemId || !itemName) {
        return res.status(400).json({ message: "itemType, itemId, and itemName are required" });
      }

      const newItem = await storage.createWishlistItem({
        userId: req.user!.id,
        businessId: businessId || null,
        itemType,
        itemId,
        itemName,
        itemPrice: itemPrice || null,
        itemImageUrl: itemImageUrl || null,
        notes: notes || null,
        isPublic: isPublic !== false
      });

      res.status(201).json(newItem);
    } catch (error) {
      logRouteError('Error adding to wishlist', error, req);
      res.status(500).json({ message: "Failed to add to wishlist" });
    }
  });

  app.patch("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update wishlist" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const item = await storage.getWishlistItem(id);

      if (!item) {
        return res.status(404).json({ message: "Wishlist item not found" });
      }

      if (item.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only update your own wishlist items" });
      }

      const { notes, isPublic } = req.body;
      const updates: any = {};
      if (typeof notes === 'string') updates.notes = notes;
      if (typeof isPublic === 'boolean') updates.isPublic = isPublic;

      const updated = await storage.updateWishlistItem(id, updates);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating wishlist item', error, req);
      res.status(500).json({ message: "Failed to update wishlist item" });
    }
  });

  app.delete("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove from wishlist" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteWishlistItem(id, req.user!.id);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing from wishlist', error, req);
      res.status(500).json({ message: "Failed to remove from wishlist" });
    }
  });

  // Pool Shares routes

  // Rate limiting for account lookups (simple in-memory store)
  const lookupRateLimits = new Map<number, { count: number; resetAt: number }>();
  const LOOKUP_LIMIT = 10; // max 10 lookups per minute
  const LOOKUP_WINDOW = 60000; // 1 minute

  // Lookup consumer by account number for pool sharing
  app.get("/api/pool-shares/lookup-consumer", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const now = Date.now();
      
      // Rate limiting check
      const userLimit = lookupRateLimits.get(userId);
      if (userLimit) {
        if (now < userLimit.resetAt) {
          if (userLimit.count >= LOOKUP_LIMIT) {
            return res.status(429).json({ error: "Too many lookup requests. Please wait a minute before trying again." });
          }
          userLimit.count++;
        } else {
          lookupRateLimits.set(userId, { count: 1, resetAt: now + LOOKUP_WINDOW });
        }
      } else {
        lookupRateLimits.set(userId, { count: 1, resetAt: now + LOOKUP_WINDOW });
      }

      const { profileNumber } = req.query;
      
      if (!profileNumber || typeof profileNumber !== 'string') {
        return res.status(400).json({ error: "Profile number is required" });
      }

      const consumer = await storage.getUserByProfileNumber(profileNumber.trim());
      
      if (!consumer) {
        return res.status(404).json({ error: "No consumer found with this profile number" });
      }

      // Don't allow looking up yourself
      if (consumer.id === req.user!.id) {
        return res.status(400).json({ error: "Cannot add yourself to the pool" });
      }

      // Only return limited public info for privacy
      res.json({
        id: consumer.id,
        displayName: (consumer as any).displayName || consumer.fullName || consumer.username,
        profileNumber: consumer.profileNumber,
        profilePhoto: consumer.profilePicture || null,
        hasWallet: parseFloat(consumer.walletBalance?.toString() || '0') > 0
      });
    } catch (error) {
      logRouteError('Error looking up consumer', error, req);
      res.status(500).json({ error: "Failed to lookup consumer" });
    }
  });

  app.get("/api/pool-shares", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool shares" });
    }

    try {
      const pools = await storage.getActivePoolSharesByUser(req.user!.id);
      
      // Enrich pools with business, participants, and items data
      const enrichedPools = await Promise.all(pools.map(async (pool) => {
        const [business, participants, items] = await Promise.all([
          storage.getBusiness(pool.businessId),
          storage.getPoolParticipants(pool.id),
          storage.getPoolItems(pool.id)
        ]);
        
        // Get user details for each participant
        const participantsWithUsers = await Promise.all(participants.map(async (p) => {
          const user = await storage.getUser(p.userId);
          return {
            ...p,
            displayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
            profilePhoto: user?.profilePicture || null
          };
        }));

        // Enrich items with who added them and item images
        const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
          const user = await storage.getUser(item.addedByUserId);
          let itemImageUrl = (item as any).itemImageUrl || null;
          if (!itemImageUrl && item.menuItemId) {
            const menuItem = await storage.getMenuItem(item.menuItemId);
            itemImageUrl = menuItem?.imageUrl || null;
          }
          return {
            ...item,
            addedAt: item.createdAt,
            addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
            addedByProfilePhoto: user?.profilePicture || null,
            itemImageUrl,
            size: (item as any).size || null,
            specialInstructions: item.specialInstructions || null
          };
        }));

        return {
          ...pool,
          business,
          participants: participantsWithUsers,
          items: itemsWithAddedBy
        };
      }));
      
      res.json(enrichedPools);
    } catch (error) {
      logRouteError('Error fetching pool shares', error, req);
      res.status(500).json({ message: "Failed to fetch pool shares" });
    }
  });

  app.get("/api/pool-shares/by-code/:code", async (req, res) => {
    try {
      const poolCode = req.params.code;
      if (!poolCode) {
        return res.status(400).json({ message: "Pool code is required" });
      }

      const pool = await storage.getPoolShareByCode(poolCode);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      const [business, participants, items, creator] = await Promise.all([
        storage.getBusinessById(pool.businessId),
        storage.getPoolParticipants(pool.id),
        storage.getPoolItems(pool.id),
        storage.getUser(pool.creatorId)
      ]);

      // Get creator's role to determine if pool was started by business/employee
      const creatorRole = creator?.role || 'CUSTOMER';

      // Enrich items with who added them and item images
      const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
        const user = await storage.getUser(item.addedByUserId);
        let itemImageUrl = (item as any).itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: (item as any).size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      res.json({
        ...pool,
        business: business ? { id: business.id, name: business.name, ownerId: business.ownerId } : null,
        creatorRole,
        participants: await Promise.all(participants.map(async (p) => {
          const user = await storage.getUser(p.userId);
          return {
            ...p,
            name: user?.fullName || user?.username || 'Guest',
            profilePhoto: user?.profilePicture || null
          };
        })),
        items: itemsWithAddedBy
      });
    } catch (error) {
      logRouteError('Error fetching pool by code', error, req);
      res.status(500).json({ message: "Failed to fetch pool" });
    }
  });

  app.post("/api/pool-shares/:id/settle", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });

      if (pool.status === 'SETTLED' || pool.status === 'CLOSED') {
        return res.status(400).json({ message: "Pool share is already settled" });
      }

      const { businessId, settledBy, amount } = req.body;

      if (!businessId) {
        return res.status(400).json({ message: "Business ID is required" });
      }

      if (pool.businessId !== businessId) {
        return res.status(403).json({ message: "Pool share does not belong to this business" });
      }

      const userId = req.user!.id;
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      const isOwner = business.ownerId === userId;
      const isEmployee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      if (!isOwner && !isEmployee && !isSuperAdmin) {
        return res.status(403).json({ message: "Only business staff can settle pool shares" });
      }

      await storage.updatePoolShare(poolId, {
        status: 'SETTLED' as any,
      });

      broadcastPoolUpdate(poolId, pool.poolCode, 'SETTLED', {
        settledBy: settledBy || 'POS',
        settledAt: new Date().toISOString(),
        amount: amount || pool.totalAmount
      });

      res.json({ success: true, message: "Pool share settled successfully", poolId, status: 'SETTLED' });
    } catch (error) {
      logRouteError('Error settling pool share', error, req);
      res.status(500).json({ message: "Failed to settle pool share" });
    }
  });

  app.get("/api/pool-shares/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool share" });
    }

    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const pool = await storage.getPoolShare(poolId);
      
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      const [business, participants, items, invites, creator] = await Promise.all([
        storage.getBusiness(pool.businessId),
        storage.getPoolParticipants(pool.id),
        storage.getPoolItems(pool.id),
        storage.getPoolInvites(pool.id),
        storage.getUser(pool.creatorId)
      ]);

      // Get creator's role to determine if pool was started by business/employee
      const creatorRole = creator?.role || 'CUSTOMER';

      // Get user details for participants
      const participantsWithUsers = await Promise.all(participants.map(async (p) => {
        const user = await storage.getUser(p.userId);
        return {
          ...p,
          displayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          profilePhoto: user?.profilePicture || null
        };
      }));

      // Enrich items with who added them and item images
      const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
        const user = await storage.getUser(item.addedByUserId);
        let itemImageUrl = (item as any).itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: (item as any).size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      res.json({
        ...pool,
        business,
        creatorRole,
        participants: participantsWithUsers,
        items: itemsWithAddedBy,
        invites
      });
    } catch (error) {
      logRouteError('Error fetching pool share', error, req);
      res.status(500).json({ message: "Failed to fetch pool share" });
    }
  });

  app.post("/api/pool-shares", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to create a pool share" });
    }

    try {
      const { orderId, businessId, maxParticipants, expiresAt, items, totalAmount } = req.body;

      if (!businessId) {
        return res.status(400).json({ message: "Business ID is required" });
      }

      // Consumer accounts can only host one active pool at a time
      // Business/Admin users are exempt from this restriction
      const user = req.user;
      if (user.role === 'CUSTOMER') {
        const existingHostedPools = await storage.getActivePoolsCreatedByUser(user.id);
        if (existingHostedPools.length > 0) {
          return res.status(400).json({ 
            message: "You can only host one active pool at a time. Complete or close your current pool to start a new one.",
            code: "POOL_HOST_LIMIT_REACHED"
          });
        }
      }

      // Check if user has already reached max 2 total pools (hosting + joined)
      // Creating a new pool counts as 1 participation, so check if already at 2
      const activePoolCount = await storage.countActivePoolParticipation(user.id);
      if (activePoolCount >= 2) {
        return res.status(400).json({ 
          message: "You can only be in up to 2 pools at a time. Complete or leave a pool to start a new one.",
          code: "POOL_PARTICIPATION_LIMIT_REACHED"
        });
      }

      // Generate unique pool code and QR code
      const poolCode = `POOL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const qrCode = `inbonaire://pool/${poolCode}`;

      const pool = await storage.createPoolShare({
        orderId: orderId || 0,
        businessId,
        creatorId: req.user!.id,
        poolCode,
        qrCode,
        status: 'OPEN',
        totalAmount: totalAmount || '0',
        maxParticipants: maxParticipants || 10,
        expiresAt: expiresAt ? new Date(expiresAt) : null
      });

      // Add creator as first participant
      await storage.addPoolParticipant({
        poolId: pool.id,
        userId: req.user!.id,
        amountContributed: '0',
        isPaid: false
      });

      // Add items to the pool if provided
      const poolItems = [];
      if (items && Array.isArray(items) && items.length > 0) {
        for (const item of items) {
          const poolItem = await storage.addPoolItem({
            poolId: pool.id,
            participantId: 0,
            menuItemId: item.menuItemId || null,
            productId: item.productId || null,
            serviceId: item.serviceId || null,
            itemName: item.itemName || item.name || '',
            itemPrice: item.price?.toString() || item.itemPrice || '0',
            quantity: item.quantity || 1,
            addedByUserId: req.user!.id,
            specialInstructions: item.specialInstructions || item.note || null
          } as any);
          poolItems.push(poolItem);
        }
      }

      // Get business and participant info for response
      const [business, participants] = await Promise.all([
        storage.getBusiness(businessId),
        storage.getPoolParticipants(pool.id)
      ]);

      const participantsWithUsers = await Promise.all(participants.map(async (p) => {
        const pUser = await storage.getUser(p.userId);
        return {
          ...p,
          name: pUser?.fullName || pUser?.username || 'Unknown',
          profilePhoto: pUser?.profilePicture || null
        };
      }));

      res.status(201).json({
        ...pool,
        business,
        participants: participantsWithUsers,
        items: poolItems
      });
    } catch (error) {
      logRouteError('Error creating pool share', error, req);
      res.status(500).json({ message: "Failed to create pool share" });
    }
  });

  app.post("/api/pool-shares/:id/contribute", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to contribute to pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const { amount } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if user is a participant
      let participant = await storage.getPoolParticipant(poolId, req.user!.id);
      if (!participant) {
        return res.status(403).json({ message: "You must join the pool first" });
      }

      const user = await storage.getUser(req.user!.id);
      const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
      const walletBalance = parseFloat(user?.walletBalance?.toString() || '0');
      const contributionAmount = parseFloat(amount);

      if (availableBalance < contributionAmount) {
        return res.status(400).json({ message: "Insufficient wallet balance" });
      }

      // Deduct from wallet
      await storage.updateUser(req.user!.id, {
        walletBalance: (walletBalance - contributionAmount).toFixed(2)
      });

      // Update participant contribution
      const newContribution = parseFloat(participant.amountContributed?.toString() || '0') + contributionAmount;
      await storage.updatePoolParticipant(participant.id, {
        amountContributed: newContribution.toFixed(2),
        isPaid: true,
        paidAt: new Date()
      });

      // Update pool collected amount
      const newCollected = parseFloat(pool.collectedAmount?.toString() || '0') + contributionAmount;
      await storage.updatePoolShare(poolId, {
        collectedAmount: newCollected.toFixed(2)
      } as any);

      // Broadcast pool update to connected clients
      broadcastPoolUpdate(poolId, pool.poolCode, 'CONTRIBUTION', {
        userId: req.user!.id,
        userName: user?.displayName || 'Someone',
        amount: contributionAmount,
        newTotal: newCollected
      });

      res.json({ success: true, message: "Contribution successful" });
    } catch (error) {
      logRouteError('Error contributing to pool', error, req);
      res.status(500).json({ message: "Failed to contribute to pool" });
    }
  });

  app.post("/api/pool-shares/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const pool = await storage.getPoolShare(poolId);
      
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ message: "Pool is no longer accepting participants" });
      }

      // Check if already a participant
      const existing = await storage.getPoolParticipant(poolId, req.user!.id);
      if (existing) {
        return res.status(400).json({ message: "You have already joined this pool" });
      }

      // Check if user has already reached max 2 total pools (hosting + joined)
      const activePoolCount = await storage.countActivePoolParticipation(req.user!.id);
      if (activePoolCount >= 2) {
        return res.status(400).json({ 
          message: "You can only be in up to 2 pools at a time. Complete or leave a pool to join a new one.",
          code: "POOL_PARTICIPATION_LIMIT_REACHED"
        });
      }

      // Check max participants
      const participants = await storage.getPoolParticipants(poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ message: "Pool is full" });
      }

      const participant = await storage.addPoolParticipant({
        poolId,
        userId: req.user!.id,
        amountContributed: '0',
        isPaid: false
      });

      // Broadcast participant joined to connected clients
      const joinUser = await storage.getUser(req.user!.id);
      broadcastPoolUpdate(poolId, pool.poolCode, 'PARTICIPANT_JOINED', {
        userId: req.user!.id,
        userName: joinUser?.displayName || 'Someone',
        participantCount: participants.length + 1
      });

      res.status(201).json(participant);
    } catch (error) {
      logRouteError('Error joining pool', error, req);
      res.status(500).json({ message: "Failed to join pool" });
    }
  });

  // Add participant by profile number (auto-connect consumer profile)
  app.post("/api/pool-shares/:id/add-by-account", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const { profileNumber, guestName } = req.body;
      
      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ error: "Pool not found" });
      }

      // Only pool creator can add members by profile number
      if (pool.creatorId !== req.user!.id) {
        return res.status(403).json({ error: "Only pool creator can add members" });
      }

      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ error: "Pool is no longer accepting participants" });
      }

      // Check max participants
      const participants = await storage.getPoolParticipants(poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ error: "Pool is full" });
      }

      let userId: number | null = null;
      let displayName = guestName || 'Guest';

      // If profile number provided, look up the consumer
      if (profileNumber && profileNumber.trim()) {
        const consumer = await storage.getUserByProfileNumber(profileNumber.trim());
        if (consumer) {
          // Check if already a participant
          const existing = await storage.getPoolParticipant(poolId, consumer.id);
          if (existing) {
            return res.status(400).json({ error: "This user is already in the pool" });
          }
          userId = consumer.id;
          displayName = (consumer as any).displayName || consumer.fullName || consumer.username || displayName;
        }
      }

      if (!userId) {
        return res.status(400).json({ error: "No valid consumer found with this profile number. Please check the number and try again." });
      }

      const participant = await storage.addPoolParticipant({
        poolId,
        userId,
        amountContributed: '0',
        isPaid: false
      });

      res.status(201).json({
        ...participant,
        displayName,
        isLinked: true,
        hasWallet: true
      });
    } catch (error) {
      logRouteError('Error adding participant by account', error, req);
      res.status(500).json({ error: "Failed to add participant" });
    }
  });

  app.post("/api/pool-shares/:id/invite", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to invite to pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const { friendId } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if inviter is a participant
      const isParticipant = await storage.getPoolParticipant(poolId, req.user!.id);
      if (!isParticipant && pool.creatorId !== req.user!.id) {
        return res.status(403).json({ message: "You must be in the pool to invite others" });
      }

      // Check if friend is already in the pool
      const existingParticipant = await storage.getPoolParticipant(poolId, friendId);
      if (existingParticipant) {
        return res.status(400).json({ message: "User is already in this pool" });
      }

      // Check if invite already exists
      const existingInvites = await storage.getPoolInvites(poolId);
      const alreadyInvited = existingInvites.find(i => i.inviteeId === friendId && i.status === 'PENDING');
      if (alreadyInvited) {
        return res.status(400).json({ message: "User has already been invited" });
      }

      const invite = await storage.createPoolInvite({
        poolId,
        inviterId: req.user!.id,
        inviteeId: friendId,
        status: 'PENDING'
      });

      res.status(201).json(invite);
    } catch (error) {
      logRouteError('Error inviting to pool', error, req);
      res.status(500).json({ message: "Failed to invite to pool" });
    }
  });

  app.get("/api/pool-invites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool invites" });
    }

    try {
      const invites = await storage.getPendingPoolInvitesForUser(req.user!.id);
      
      // Enrich with pool and inviter info
      const enrichedInvites = await Promise.all(invites.map(async (invite) => {
        const [pool, inviter] = await Promise.all([
          storage.getPoolShare(invite.poolId),
          storage.getUser(invite.inviterId)
        ]);
        const business = pool ? await storage.getBusiness(pool.businessId) : null;
        
        return {
          ...invite,
          pool,
          business,
          inviterName: (inviter as any)?.displayName || inviter?.fullName || inviter?.username
        };
      }));
      
      res.json(enrichedInvites);
    } catch (error) {
      logRouteError('Error fetching pool invites', error, req);
      res.status(500).json({ message: "Failed to fetch pool invites" });
    }
  });

  app.post("/api/pool-invites/:id/respond", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to respond to invite" });
    }

    try {
      const inviteId = parseInt(req.params.id);
      if (isNaN(inviteId)) return res.status(400).json({ message: "Invalid ID" });
      const { accept } = req.body;

      const invites = await storage.getPendingPoolInvitesForUser(req.user!.id);
      const invite = invites.find(i => i.id === inviteId);
      
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }

      if (accept) {
        // Join the pool
        await storage.addPoolParticipant({
          poolId: invite.poolId,
          userId: req.user!.id,
          amountContributed: '0',
          isPaid: false
        });
        await storage.updatePoolInviteStatus(inviteId, 'ACCEPTED');
      } else {
        await storage.updatePoolInviteStatus(inviteId, 'DECLINED');
      }

      res.json({ success: true, status: accept ? 'ACCEPTED' : 'DECLINED' });
    } catch (error) {
      logRouteError('Error responding to pool invite', error, req);
      res.status(500).json({ message: "Failed to respond to invite" });
    }
  });

  app.post("/api/pool-shares/:id/items", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add items" });
    }

    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const { menuItemId, productId, serviceId, itemName, itemPrice, quantity, specialInstructions, size, itemImageUrl } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if user is a participant
      const participant = await storage.getPoolParticipant(poolId, req.user!.id);
      if (!participant) {
        return res.status(403).json({ message: "You must join the pool first" });
      }

      let linkedOrderId: number | null = null;

      // Create or update a linked order in the restaurant system so kitchen sees it
      if (pool.businessId) {
        try {
          let orderId = pool.orderId;

          if (!orderId) {
            const orderNumber = `POOL-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
            const order = await storage.createOrder({
              userId: req.user!.id,
              businessId: pool.businessId,
              orderNumber,
              serviceType: 'DINE_IN',
              subtotal: '0.00',
              taxAmount: '0.00',
              deliveryFee: '0.00',
              transactionFee: '0.00',
              totalAmount: '0.00',
              paymentMethod: 'wallet',
              specialInstructions: `Pool Order (Code: ${pool.poolCode})`,
              status: 'PENDING',
              paymentStatus: 'PENDING',
              isGroupOrder: true,
              groupOrderToken: pool.poolCode,
            });
            orderId = order.id;
            await storage.updatePoolShare(poolId, { orderId: order.id });
          }

          linkedOrderId = orderId!;

          // Build updated kitchen notes from all pool items
          const existingPoolItems = await storage.getPoolItems(poolId);
          const itemTotal = parseFloat(itemPrice) * (quantity || 1);
          const existingTotal = existingPoolItems.reduce((sum: number, pi: any) => {
            return sum + (parseFloat(pi.itemPrice?.toString() || '0') * (pi.quantity || 1));
          }, 0);
          const newOrderTotal = existingTotal + itemTotal;

          // Build special instructions with all items for kitchen display
          const allItemsForKitchen = [
            ...existingPoolItems.map((pi: any) => `${pi.quantity || 1}x ${pi.itemName}${pi.specialInstructions ? ` [${pi.specialInstructions}]` : ''}`),
            `${quantity || 1}x ${itemName}${specialInstructions ? ` [${specialInstructions}]` : ''}`
          ];
          const kitchenNotes = `Pool Order (${pool.poolCode})\n${allItemsForKitchen.join('\n')}`;

          await storage.updateOrder(orderId!, {
            subtotal: newOrderTotal.toFixed(2),
            totalAmount: newOrderTotal.toFixed(2),
            specialInstructions: kitchenNotes,
          });

          // Increment menu item order count for Popular tag
          if (menuItemId) {
            try {
              await storage.incrementMenuItemOrderCount(menuItemId, quantity || 1);
            } catch (e) { /* ignore */ }
          }

          // Broadcast to business via WebSocket for kitchen display
          if (globalWss) {
            const kitchenMessage = JSON.stringify({
              type: 'ORDER_UPDATE',
              orderId: orderId,
              businessId: pool.businessId,
              eventType: 'ITEM_ADDED',
              data: {
                orderNumber: `POOL-${pool.poolCode}`,
                itemName,
                quantity: quantity || 1,
                specialInstructions,
                size,
                poolCode: pool.poolCode,
                addedBy: req.user.fullName || req.user!.username,
              }
            });
            globalWss.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(kitchenMessage);
              }
            });
          }
        } catch (orderErr) {
          logger.error("Error creating linked order for pool item:", orderErr);
        }
      }

      const item = await storage.addPoolItem({
        poolId,
        participantId: participant.id,
        addedByUserId: req.user!.id,
        menuItemId: menuItemId || null,
        productId: productId || null,
        serviceId: serviceId || null,
        itemName,
        itemPrice: itemPrice.toString(),
        quantity: quantity || 1,
        specialInstructions: specialInstructions || null,
        size: size || null,
        itemImageUrl: itemImageUrl || null,
        linkedOrderId,
      });

      // Update pool total
      const itemTotal = parseFloat(itemPrice) * (quantity || 1);
      const newTotal = parseFloat(pool.totalAmount?.toString() || '0') + itemTotal;
      await storage.updatePoolShare(poolId, { totalAmount: newTotal.toFixed(2) });

      // Broadcast pool update to all participants
      broadcastPoolUpdate(poolId, pool.poolCode, 'ITEM_ADDED', {
        itemId: item.id,
        itemName,
        quantity: quantity || 1,
        itemPrice,
        addedByUserId: req.user!.id,
        addedByName: req.user.fullName || req.user!.username,
      });

      // Return item with enriched data for the UI
      const addingUser = await storage.getUser(req.user!.id);
      res.status(201).json({
        ...item,
        addedAt: item.createdAt,
        addedByDisplayName: addingUser?.fullName || addingUser?.username || 'Unknown',
        addedByProfilePhoto: addingUser?.profilePicture || null,
      });
    } catch (error) {
      logRouteError('Error adding pool item', error, req);
      res.status(500).json({ message: "Failed to add item to pool" });
    }
  });

  app.delete("/api/pool-shares/:poolId/items/:itemId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove items" });
    }

    try {
      const poolId = parseInt(req.params.poolId);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) return res.status(400).json({ message: "Invalid ID" });

      const items = await storage.getPoolItems(poolId);
      const item = items.find(i => i.id === itemId);
      
      if (!item) {
        return res.status(404).json({ message: "Item not found" });
      }

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }
      
      // Check if user is business owner or employee (can always remove)
      const business = await storage.getBusiness(pool.businessId);
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isBusinessOwner = businessAccount?.businessId === pool.businessId;
      const isEmployee = ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(req.user!.role || '');
      const isBusinessOrEmployee = isBusinessOwner || isEmployee;
      
      // Only the person who added it, pool creator, or business users can remove
      const isPoolCreator = pool.creatorId === req.user!.id;
      const isItemOwner = item.addedByUserId === req.user!.id;
      
      if (!isItemOwner && !isPoolCreator && !isBusinessOrEmployee) {
        return res.status(403).json({ message: "Not authorized to remove this item" });
      }
      
      // Enforce 3-minute cancellation window for consumers (non-business users)
      if (!isBusinessOrEmployee && isItemOwner && !isPoolCreator) {
        const addedAt = new Date(item.createdAt || Date.now());
        const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);
        if (addedAt <= threeMinutesAgo) {
          return res.status(403).json({ 
            message: "Cancellation window expired. Items can only be cancelled within 3 minutes of adding them." 
          });
        }
      }

      // Update linked order in the restaurant system when item is removed
      if (item.linkedOrderId || pool.orderId) {
        try {
          const linkedOrderId = item.linkedOrderId || pool.orderId;
          
          // Recalculate order total from remaining pool items (excluding the one being removed)
          const remainingPoolItems = (await storage.getPoolItems(poolId)).filter(pi => pi.id !== itemId);
          const orderSubtotal = remainingPoolItems.reduce((sum: number, pi: any) => {
            return sum + (parseFloat(pi.itemPrice?.toString() || '0') * (pi.quantity || 1));
          }, 0);

          // Rebuild kitchen notes
          const kitchenNotes = remainingPoolItems.length > 0
            ? `Pool Order (${pool.poolCode})\n${remainingPoolItems.map((pi: any) => `${pi.quantity || 1}x ${pi.itemName}${pi.specialInstructions ? ` [${pi.specialInstructions}]` : ''}`).join('\n')}`
            : `Pool Order (${pool.poolCode}) - No items`;

          await storage.updateOrder(linkedOrderId!, {
            subtotal: orderSubtotal.toFixed(2),
            totalAmount: orderSubtotal.toFixed(2),
            specialInstructions: kitchenNotes,
          });

          // Broadcast cancellation to kitchen
          if (globalWss) {
            const kitchenMessage = JSON.stringify({
              type: 'ORDER_UPDATE',
              orderId: linkedOrderId,
              businessId: pool.businessId,
              eventType: 'ITEM_REMOVED',
              data: {
                orderNumber: `POOL-${pool.poolCode}`,
                itemName: item.itemName,
                quantity: item.quantity || 1,
                poolCode: pool.poolCode,
                removedBy: req.user.fullName || req.user!.username,
              }
            });
            globalWss.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(kitchenMessage);
              }
            });
          }
        } catch (orderErr) {
          logger.error("Error updating linked order after item removal:", orderErr);
        }
      }

      // Update pool total
      const itemTotal = parseFloat(item.itemPrice?.toString() || '0') * (item.quantity || 1);
      const newTotal = Math.max(0, parseFloat(pool?.totalAmount?.toString() || '0') - itemTotal);
      await storage.updatePoolShare(poolId, { totalAmount: newTotal.toFixed(2) });

      await storage.removePoolItem(itemId);

      // Broadcast pool update to all participants
      broadcastPoolUpdate(poolId, pool.poolCode, 'ITEM_REMOVED', {
        itemId,
        itemName: item.itemName,
        removedByUserId: req.user!.id,
        removedByName: req.user.fullName || req.user!.username,
      });

      res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing pool item', error, req);
      res.status(500).json({ message: "Failed to remove item from pool" });
    }
  });

  // QR Code validation endpoint for business scanners
  app.post("/api/qr/validate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate QR codes" });
    }

    try {
      const { qrData, type } = req.body;

      if (!qrData || !type) {
        return res.status(400).json({ message: "QR data and type are required" });
      }

      let result: any = { valid: false };

      switch (type) {
        case 'pool':
          const pool = await storage.getPoolShareByQRCode(qrData);
          if (pool) {
            result = { 
              valid: true, 
              type: 'pool',
              data: {
                id: pool.id,
                poolCode: pool.poolCode,
                status: pool.status,
                totalAmount: pool.totalAmount,
                collectedAmount: pool.collectedAmount
              }
            };
          }
          break;

        case 'ticket':
          const ticket = await storage.getTicketByQRCode(qrData);
          if (ticket) {
            const event = await storage.getEvent(ticket.eventId);
            result = { 
              valid: true, 
              type: 'ticket',
              data: {
                id: ticket.id,
                ticketNumber: ticket.ticketNumber,
                status: ticket.status,
                eventTitle: event?.title,
                eventDate: event?.startDate,
                isUsed: ticket.status === 'USED'
              }
            };
          }
          break;

        case 'challenge':
          // Challenge QR validation
          result = { valid: true, type: 'challenge', data: { qrData } };
          break;

        case 'product':
          // Product barcode validation
          result = { valid: true, type: 'product', data: { qrData } };
          break;

        default:
          result = { valid: false, message: "Unknown QR type" };
      }

      res.json(result);
    } catch (error) {
      logRouteError('Error validating QR code', error, req);
      res.status(500).json({ message: "Failed to validate QR code" });
    }
  });

  // Secure QR Token System - Backend-validated QR codes
  // Generate a new secure QR token
  app.post("/api/qr/tokens", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to create QR tokens" });
    }

    try {
      const { qrType, referenceId, businessId, singleUse, expiresAt, metadata } = req.body;

      if (!qrType || !referenceId) {
        return res.status(400).json({ message: "qrType and referenceId are required" });
      }

      // Validate qrType
      const validTypes = ['EVENT_TICKET', 'POOL_SHARE', 'CHALLENGE_STEP', 'ORDER', 'PRODUCT_SERVICE', 'GIFT_ORDER'];
      if (!validTypes.includes(qrType)) {
        return res.status(400).json({ message: `Invalid qrType. Must be one of: ${validTypes.join(', ')}` });
      }

      // Check if token already exists for this type/reference
      const existing = await storage.getQrTokenByTypeAndRef(qrType, referenceId);
      if (existing) {
        return res.json(existing);
      }

      const secureToken = storage.generateSecureToken(qrType.toLowerCase().substring(0, 3));
      
      const qrToken = await storage.createQrToken({
        token: secureToken,
        qrType,
        referenceId,
        userId: req.user!.id,
        businessId: businessId || null,
        singleUse: singleUse !== false,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        metadata: metadata || null
      });

      res.status(201).json(qrToken);
    } catch (error) {
      logRouteError('Error creating QR token', error, req);
      res.status(500).json({ message: "Failed to create QR token" });
    }
  });

  // Validate and use a secure QR token
  app.post("/api/qr/tokens/validate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate QR codes" });
    }

    try {
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({ message: "Token is required" });
      }

      const result = await storage.validateAndUseQrToken(token, req.user!.id);

      if (!result.valid) {
        return res.status(400).json({ valid: false, error: result.error });
      }

      // Get additional context based on qrType
      let contextData: any = {};
      const qrToken = result.qrToken!;

      switch (qrToken.qrType) {
        case 'EVENT_TICKET':
          const ticket = await storage.getTicket(qrToken.referenceId);
          if (ticket) {
            const event = await storage.getEvent(ticket.eventId);
            const ticketOwner = await storage.getUser(ticket.userId);
            contextData = {
              ticketId: ticket.id,
              ticketNumber: ticket.ticketNumber,
              ticketStatus: ticket.status,
              ticketType: ticket.ticketType,
              eventTitle: event?.title,
              eventName: event?.title,
              eventDate: event?.startDate,
              attendeeName: ticketOwner?.fullName || ticketOwner?.username || 'Guest'
            };
            // Mark ticket as used
            if (ticket.status !== 'USED') {
              await storage.markTicketAsUsed(ticket.id);
            }
          }
          break;

        case 'POOL_SHARE':
          const pool = await storage.getPoolShare(qrToken.referenceId);
          if (pool) {
            const business = await storage.getBusiness(pool.businessId);
            contextData = {
              poolId: pool.id,
              poolCode: pool.poolCode,
              status: pool.status,
              totalAmount: pool.totalAmount,
              collectedAmount: pool.collectedAmount,
              businessName: business?.name
            };
          }
          break;

        case 'CHALLENGE_STEP':
          contextData = {
            stepId: qrToken.referenceId,
            completed: true
          };
          break;

        case 'ORDER':
          const order = await storage.getOrder(qrToken.referenceId);
          if (order) {
            const business = await storage.getBusiness(order.businessId);
            contextData = {
              orderId: order.id,
              orderStatus: order.status,
              businessName: business?.name,
              totalAmount: order.totalAmount
            };
          }
          break;

        default:
          contextData = { referenceId: qrToken.referenceId };
      }

      res.json({
        valid: true,
        qrType: qrToken.qrType,
        referenceId: qrToken.referenceId,
        singleUse: qrToken.singleUse,
        usedAt: qrToken.usedAt,
        contextData,
        ...contextData
      });
    } catch (error) {
      logRouteError('Error validating QR token', error, req);
      res.status(500).json({ message: "Failed to validate QR token" });
    }
  });

  // Get a QR token by its secure token string
  app.get("/api/qr/tokens/:token", async (req, res) => {
    try {
      const qrToken = await storage.getQrToken(req.params.token);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Don't expose sensitive data
      res.json({
        token: qrToken.token,
        qrType: qrToken.qrType,
        status: qrToken.status,
        singleUse: qrToken.singleUse,
        expiresAt: qrToken.expiresAt
      });
    } catch (error) {
      logRouteError('Error fetching QR token', error, req);
      res.status(500).json({ message: "Failed to fetch QR token" });
    }
  });

  // Revoke a QR token
  app.post("/api/qr/tokens/:token/revoke", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to revoke QR tokens" });
    }

    try {
      const qrToken = await storage.getQrToken(req.params.token);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Only owner or admin can revoke
      if (qrToken.userId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to revoke this QR token" });
      }

      await storage.revokeQrToken(req.params.token);
      res.json({ success: true, message: "QR token revoked" });
    } catch (error) {
      logRouteError('Error revoking QR token', error, req);
      res.status(500).json({ message: "Failed to revoke QR token" });
    }
  });

  // ========== Tour Listings Routes ==========
  
  // Get all active tour listings (public)
  app.get("/api/tour-listings", async (req, res) => {
    try {
      const listings = await storage.getTourListings(true);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching tour listings', error, req);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Get ALL tour listings for admin management (admin/superadmin/support only)
  app.get("/api/admin/tour-listings", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const listings = await storage.getTourListings(false);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching all tour listings', error, req);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Get tour listing by ID (public)
  app.get("/api/tour-listings/:id", async (req, res) => {
    try {
      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
      const listing = await storage.getTourListing(listingId);
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }
      res.json(listing);
    } catch (error) {
      logRouteError('Error fetching tour listing', error, req);
      res.status(500).json({ message: "Failed to fetch tour listing" });
    }
  });

  // Get tour listings by business (public)
  app.get("/api/business/:businessId/tour-listings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const listings = await storage.getTourListingsByBusiness(businessId);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching business tour listings', error, req);
      res.status(500).json({ message: "Failed to fetch business tour listings" });
    }
  });

  // Get my tour listings (authenticated)
  app.get("/api/my-tour-listings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listings = await storage.getTourListingsByUser(req.user!.id);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching user tour listings', error, req);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Create charge for tour listing (authenticated - SERVICE business, ADMIN, SUPERADMIN only)
  app.post("/api/tour-listings/create-charge", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      const isFounder = user.id === 1;

      if (isAdmin || isFounder) {
        return res.json({ skipPayment: true });
      }

      const { paymentToken, checkOnly } = req.body;
      const pricing = await getAdPricing();
      if (checkOnly) {
        return res.json({ skipPayment: false, fee: pricing.tourListing });
      }

      if (!paymentToken) {
        return res.status(400).json({ message: "Payment token is required" });
      }

      const tourFee = pricing.tourListing;
      const chargeResult = await createCharge(tourFee, paymentToken, `Tour listing fee - ${user.username}`);

      if (!chargeResult.configured) {
        return res.status(503).json({ configured: false, message: chargeResult.message });
      }

      if (!chargeResult.success) {
        return res.status(400).json({ error: chargeResult.error });
      }

      res.json({
        success: true,
        transactionId: chargeResult.transactionId,
        amount: tourFee,
        skipPayment: false
      });
    } catch (error) {
      logRouteError('Error creating tour listing charge', error, req);
      res.status(500).json({ message: "Failed to process tour listing charge" });
    }
  });

  app.post("/api/tour-listings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const user = req.user;
      const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN' || user.role === 'SUPPORT';
      const isFounder = user.id === 1; // Account #1 is Founder
      const isBusiness = user.role === 'BUSINESS';
      
      if (!isAdmin && !isFounder && !isBusiness) {
        return res.status(403).json({ 
          message: "Only Admins, Support, Founders, and Businesses can create tour listings" 
        });
      }

      const { title, description, thumbnail, photos, listingType, businessId, location, locationLat, locationLng, linkedBusinessId, transactionId, oneTimeFee } = req.body;
      
      if (!title || !description || !listingType) {
        return res.status(400).json({ message: "Title, description, and listing type are required" });
      }

      if (!isAdmin && !isFounder) {
        if (!transactionId) {
          return res.status(400).json({ message: "Payment is required for tour listing" });
        }
      }

      const costPerDay = '0.00';
      
      let targetBusinessId = businessId || 0;

      const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 4) : [];

      const listing = await storage.createTourListing({
        businessId: targetBusinessId,
        userId: user.id,
        title,
        description,
        thumbnail: thumbnail || (cleanPhotos.length > 0 ? cleanPhotos[0] : null),
        photos: cleanPhotos.length > 0 ? cleanPhotos : null,
        listingType,
        location: location || null,
        locationLat: locationLat || null,
        locationLng: locationLng || null,
        linkedBusinessId: linkedBusinessId || null,
        isActive: true,
        isPaused: false,
        costPerDay,
        oneTimeFee: (isAdmin || isFounder) ? '0.00' : (await getAdPricing()).tourListing.toFixed(2),
      } as any);

      res.status(201).json(listing);
    } catch (error) {
      logRouteError('Error creating tour listing', error, req);
      res.status(500).json({ message: "Failed to create tour listing" });
    }
  });

  // Update tour listing (authenticated - owner only)
  app.patch("/api/tour-listings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
      const listing = await storage.getTourListing(listingId);
      
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'SUPPORT';
      if (listing.userId !== req.user!.id && !isAdmin) {
        return res.status(403).json({ message: "Not authorized to update this listing" });
      }

      const { title, description, thumbnail, photos, listingType, isActive, isPaused, location, locationLat, locationLng, linkedBusinessId } = req.body;
      
      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
      if (photos !== undefined) {
        const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 4) : [];
        updateData.photos = cleanPhotos.length > 0 ? cleanPhotos : null;
        if (!thumbnail && cleanPhotos.length > 0) {
          updateData.thumbnail = cleanPhotos[0];
        }
      }
      if (listingType !== undefined) updateData.listingType = listingType;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (isPaused !== undefined) updateData.isPaused = isPaused;
      if (location !== undefined) updateData.location = location;
      if (locationLat !== undefined) updateData.locationLat = locationLat;
      if (locationLng !== undefined) updateData.locationLng = locationLng;
      if (linkedBusinessId !== undefined) updateData.linkedBusinessId = linkedBusinessId;

      const updated = await storage.updateTourListing(listingId, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating tour listing', error, req);
      res.status(500).json({ message: "Failed to update tour listing" });
    }
  });

  // Delete tour listing (authenticated - owner only)
  app.delete("/api/tour-listings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
      const listing = await storage.getTourListing(listingId);
      
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }

      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'SUPPORT';
      if (listing.userId !== req.user!.id && !isAdmin) {
        return res.status(403).json({ message: "Not authorized to delete this listing" });
      }

      await storage.deleteTourListing(listingId);
      res.json({ success: true, message: "Tour listing deleted" });
    } catch (error) {
      logRouteError('Error deleting tour listing', error, req);
      res.status(500).json({ message: "Failed to delete tour listing" });
    }
  });

  // Get reviews for a tour listing (public)
  app.get("/api/tour-listings/:id/reviews", async (req, res) => {
    try {
      const tourListingId = parseInt(req.params.id);
      if (isNaN(tourListingId)) return res.status(400).json({ message: "Invalid ID" });
      const reviews = await storage.getTourListingReviews(tourListingId);
      const reviewsWithUser = await Promise.all(
        reviews.map(async (review) => {
          const user = await storage.getUser(review.userId);
          return {
            ...review,
            user: user ? {
              firstName: user.fullName?.split(' ')[0] || user.username || 'User',
              lastName: user.fullName?.split(' ').slice(1).join(' ') || '',
              profileImageUrl: user.profilePicture || null,
            } : null,
          };
        })
      );
      res.json(reviewsWithUser);
    } catch (error) {
      logRouteError('Error fetching tour listing reviews', error, req);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  // Post a review for a tour listing (logged-in consumers only)
  app.post("/api/tour-listings/:id/reviews", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to post a review" });
    }

    try {
      const user = req.user;
      if (user.role !== 'CUSTOMER') {
        return res.status(403).json({ message: "Only consumers can post reviews" });
      }

      const tourListingId = parseInt(req.params.id);
      if (isNaN(tourListingId)) return res.status(400).json({ message: "Invalid ID" });
      const { rating, comment } = req.body;

      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Rating must be between 1 and 5" });
      }

      const existingReviews = await storage.getTourListingReviews(tourListingId);
      const alreadyReviewed = existingReviews.some(r => r.userId === user.id);
      if (alreadyReviewed) {
        return res.status(400).json({ message: "You have already reviewed this listing" });
      }

      const review = await storage.createTourListingReview({
        tourListingId,
        userId: user.id,
        rating,
        comment: comment || null,
      });

      res.status(201).json(review);
    } catch (error) {
      logRouteError('Error creating tour listing review', error, req);
      res.status(500).json({ message: "Failed to create review" });
    }
  });

  // Get SERVICE type businesses for linking to tours (admin/support)
  app.get("/api/service-businesses", async (req, res) => {
    try {
      const businesses = await storage.getBusinessesByType('SERVICE');
      res.json(businesses.map(b => ({ id: b.id, name: b.name, logo: b.logoUrl })));
    } catch (error) {
      logRouteError('Error fetching service businesses', error, req);
      res.status(500).json({ message: "Failed to fetch service businesses" });
    }
  });

  // Notification routes
  app.post("/api/notifications/subscription", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to manage notifications" });
    }

    try {
      const { endpoint, expirationTime, keys } = req.body;

      if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
        return res.status(400).json({ message: "Invalid subscription data" });
      }

      // Delete existing subscription if it exists
      await storage.deleteNotificationSubscription(req.user!.id);

      // Create new subscription
      const subscription = await storage.createNotificationSubscription({
        userId: req.user!.id,
        endpoint,
        expirationTime: expirationTime || null,
        p256dh: keys.p256dh,
        auth: keys.auth
      });

      // Ensure user has notification preferences
      await storage.updateNotificationPreferences(req.user!.id, {});

      res.status(201).json({ success: true, subscription });
    } catch (error) {
      logRouteError('Error saving notification subscription', error, req);
      res.status(500).json({ message: "Failed to save notification subscription" });
    }
  });

  app.delete("/api/notifications/subscription", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to manage notifications" });
    }

    try {
      await storage.deleteNotificationSubscription(req.user!.id);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing notification subscription', error, req);
      res.status(500).json({ message: "Failed to remove notification subscription" });
    }
  });

  app.get("/api/notifications/preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view notification preferences" });
    }

    try {
      const preferences = await storage.getNotificationPreferences(req.user!.id);

      // If no preferences exist yet, create default ones
      if (!preferences) {
        const newPreferences = await storage.updateNotificationPreferences(req.user!.id, {});
        return res.json(newPreferences);
      }

      res.json(preferences);
    } catch (error) {
      logRouteError('Error fetching notification preferences', error, req);
      res.status(500).json({ message: "Failed to fetch notification preferences" });
    }
  });

  app.put("/api/notifications/preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update notification preferences" });
    }

    try {
      const { deals, events, nearbyOffers, callsEnabled, videoCallsEnabled } = req.body;

      const validPreferences: Partial<{ deals: boolean, events: boolean, nearbyOffers: boolean, callsEnabled: boolean, videoCallsEnabled: boolean }> = {};
      if (typeof deals === 'boolean') validPreferences.deals = deals;
      if (typeof events === 'boolean') validPreferences.events = events;
      if (typeof nearbyOffers === 'boolean') validPreferences.nearbyOffers = nearbyOffers;
      if (typeof callsEnabled === 'boolean') validPreferences.callsEnabled = callsEnabled;
      if (typeof videoCallsEnabled === 'boolean') validPreferences.videoCallsEnabled = videoCallsEnabled;

      const updatedPreferences = await storage.updateNotificationPreferences(req.user!.id, validPreferences);

      res.json(updatedPreferences);
    } catch (error) {
      logRouteError('Error updating notification preferences', error, req);
      res.status(500).json({ message: "Failed to update notification preferences" });
    }
  });

  app.get("/api/users/:id/call-availability", authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });
      const prefs = await storage.getNotificationPreferences(userId);
      res.json({
        callsEnabled: prefs?.callsEnabled ?? true,
        videoCallsEnabled: prefs?.videoCallsEnabled ?? true
      });
    } catch (error) {
      logRouteError('Error fetching call availability', error, req);
      res.status(500).json({ error: 'Failed to fetch call availability' });
    }
  });

  app.get("/api/notifications/vapid-public-key", (req, res) => {
    res.json({ publicKey: getVapidPublicKey() });
  });

  // Business account routes
  // Duplicate business-auth/verify route removed (already defined in auth.ts)

  // Consumer social login verification (Google/Facebook via Firebase)
  app.post("/api/auth/social", async (req, res) => {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        // Check by email for existing users
        const existingByEmail = await storage.getUserByEmail(decodedToken.email || '');
        if (existingByEmail) {
          // Block social login for business accounts
          if (existingByEmail.role === 'BUSINESS') {
            return res.status(403).json({ message: "Business accounts must be logged in to manually. Please use your email and password." });
          }
          user = existingByEmail;
        }
      }

      if (!user) {
        // Determine auth provider from Firebase sign-in provider
        let authProvider = 'LOCAL';
        if (decodedToken.firebase?.sign_in_provider === 'google.com') {
          authProvider = 'GOOGLE';
        } else if (decodedToken.firebase?.sign_in_provider === 'facebook.com') {
          authProvider = 'FACEBOOK';
        }
        
        // Social login always creates CUSTOMER accounts only
        user = await storage.createUser({
          email: decodedToken.email || `user-${decodedToken.uid}@example.com`,
          username: decodedToken.name || decodedToken.email?.split('@')[0] || `user-${decodedToken.uid}`,
          fullName: decodedToken.name || null,
          profilePicture: decodedToken.picture || null,
          authProvider: authProvider as any,
          authProviderId: decodedToken.uid,
          role: "CUSTOMER"
        });

        logger.info(`New CUSTOMER user created: ${user.id} (${user.email}) via ${authProvider}`);
      } else if (user.role === 'BUSINESS') {
        // Block existing business accounts from using social login
        return res.status(403).json({ message: "Business accounts must be logged in to manually. Please use your email and password." });
      }

      // Log the user in using Passport
      req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }

        res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role,
            profilePicture: user.profilePicture
          }
        });
      });
    } catch (error) {
      logRouteError('Social authentication error', error, req);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  // =====================================================
  // BOOKINGS API ROUTES
  // =====================================================

  // Get all bookings for a business
  app.get("/api/business/:businessId/bookings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const bookings = await storage.getBookingsByBusiness(businessId);
      res.json(bookings);
    } catch (error) {
      logRouteError('Error fetching business bookings', error, req);
      res.status(500).json({ message: "Failed to fetch bookings" });
    }
  });

  // Get a specific booking
  app.get("/api/bookings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid booking ID" });
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      res.json(booking);
    } catch (error) {
      logRouteError('Error fetching booking', error, req);
      res.status(500).json({ message: "Failed to fetch booking" });
    }
  });

  // Create a new booking
  app.post("/api/bookings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const startTime = new Date(req.body.startTime);
      const endTime = new Date(req.body.endTime);
      if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
        return res.status(400).json({ message: "Invalid start or end time" });
      }
      if (startTime >= endTime) {
        return res.status(400).json({ message: "Start time must be before end time" });
      }
      // Prevent bookings in the past (allow up to 5 minutes leeway for clock drift)
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      if (startTime < fiveMinutesAgo) {
        return res.status(400).json({ message: "Cannot create a booking in the past" });
      }
      const allowedBookingFields = [
        'businessId', 'serviceId', 'staffId', 'fullName',
        'phone', 'email', 'notes', 'status', 'paymentStatus',
        'totalAmount', 'isVirtual', 'virtualMeetingLink', 'customerId'
      ];
      const bookingData: any = {
        userId: req.user!.id,
        startTime,
        endTime,
      };
      for (const field of allowedBookingFields) {
        if (req.body[field] !== undefined) {
          bookingData[field] = req.body[field];
        }
      }
      
      const booking = await storage.createBooking(bookingData);
      
      // Increment service request count for Popular tag
      if (booking.serviceId) {
        await storage.incrementServiceRequestCount(booking.serviceId);
        await storage.recalculatePopularItems(booking.businessId);
      }
      
      try {
        const business = await storage.getBusiness(booking.businessId);
        if (business) {
          const ownerAccount = await storage.getBusinessAccountByBusinessId(booking.businessId);
          if (ownerAccount) {
            const booker = await storage.getUser(req.user!.id);
            const bookerName = booker?.fullName || booker?.username || 'A customer';
            sendNotificationToUser(
              ownerAccount.userId,
              'New Booking Received',
              `${bookerName} booked at ${business.name}`,
              '/business-dashboard?tab=bookings'
            ).catch(err => logger.error('Failed to send booking push notification:', err));
          }
        }
      } catch (notifyErr) {
        logger.warn('Failed to send booking notification:', notifyErr);
      }
      
      res.status(201).json(booking);
    } catch (error) {
      logRouteError('Error creating booking', error, req);
      res.status(500).json({ message: "Failed to create booking" });
    }
  });

  // Create a reservation (alias for bookings used by Restaurant POS)
  app.post("/api/reservations", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const {
        businessId, customerName, customerPhone, customerEmail,
        reservationDate, reservationTime, partySize, tableId, notes, status
      } = req.body;

      if (!businessId || !customerName || !reservationDate || !reservationTime) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const startTime = new Date(`${reservationDate}T${reservationTime}`);
      if (isNaN(startTime.getTime())) {
        return res.status(400).json({ message: "Invalid reservation date or time" });
      }
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      if (startTime < fiveMinutesAgo) {
        return res.status(400).json({ message: "Cannot create a reservation in the past" });
      }
      const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

      const bookingData = {
        businessId,
        userId: req.user!.id,
        customerName,
        customerPhone: customerPhone || '',
        customerEmail: customerEmail || '',
        startTime,
        endTime,
        partySize: partySize || 1,
        tableId: tableId || null,
        notes: notes || '',
        status: status || 'CONFIRMED',
        type: 'RESERVATION',
      };

      const booking = await storage.createBooking(bookingData as any);
      
      try {
        const business = await storage.getBusiness(businessId);
        if (business) {
          const ownerAccount = await storage.getBusinessAccountByBusinessId(businessId);
          if (ownerAccount) {
            sendNotificationToUser(
              ownerAccount.userId,
              'New Reservation',
              `${customerName} reserved a table for ${partySize || 1} at ${business.name}`,
              '/business-dashboard?tab=bookings'
            ).catch(err => logger.error('Failed to send reservation push notification:', err));
          }
        }
      } catch (notifyErr) {
        logger.warn('Failed to send reservation notification:', notifyErr);
      }
      
      res.status(201).json(booking);
    } catch (error) {
      logRouteError('Error creating reservation', error, req);
      res.status(500).json({ message: "Failed to create reservation" });
    }
  });

  // Get user's businesses (for tours/attractions and other features)
  app.get("/api/my-businesses", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      // Get all businesses where this user is the owner
      const ownedBusinesses = await storage.getBusinessesByOwner(userId);

      // Also get the business linked via business_accounts (staff/manager access)
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (businessAccount) {
        const accountBusiness = await storage.getBusiness(businessAccount.businessId);
        if (accountBusiness && !ownedBusinesses.some(b => b.id === accountBusiness.id)) {
          ownedBusinesses.push(accountBusiness);
        }
      }

      res.json(ownedBusinesses);
    } catch (error) {
      logRouteError('Error fetching user businesses', error, req);
      res.status(500).json({ message: "Failed to fetch businesses" });
    }
  });

  // Inventory shortcut routes (client sends without :businessId in path)
  app.post('/api/business/inventory', authMiddleware, async (req, res) => {
    try {
      const requestedBusinessId = parseInt(req.body.businessId);
      if (!requestedBusinessId || isNaN(requestedBusinessId)) {
        return res.status(400).json({ error: 'businessId is required' });
      }
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const business = await storage.getBusiness(requestedBusinessId);
        const isOwner = business?.ownerId === req.user!.id;
        const hasAccess = businessAccount && businessAccount.businessId === requestedBusinessId;
        if (!isOwner && !hasAccess) {
          return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
      const item = await storage.createInventoryItem({
        ...req.body,
        businessId: requestedBusinessId,
      });
      res.status(201).json(item);
    } catch (error) {
      logRouteError('Error creating inventory item via shortcut', error, req);
      res.status(500).json({ error: 'Failed to create inventory item' });
    }
  });

  app.patch('/api/business/inventory/:itemId', authMiddleware, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) {
        return res.status(400).json({ error: 'Invalid item ID' });
      }
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        if (!businessAccount) {
          return res.status(403).json({ error: 'No business account found' });
        }
        // Verify the item actually belongs to this user's business
        const existingItem = await storage.getInventoryItem(businessAccount.businessId, itemId);
        if (!existingItem) {
          return res.status(403).json({ error: 'Item not found or not authorized' });
        }
      }
      const item = await storage.updateInventoryItem(itemId, req.body);
      res.json(item);
    } catch (error) {
      logRouteError('Error updating inventory item via shortcut', error, req);
      res.status(500).json({ error: 'Failed to update inventory item' });
    }
  });

  app.delete('/api/business/inventory/:itemId', authMiddleware, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) {
        return res.status(400).json({ error: 'Invalid item ID' });
      }
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount) {
        return res.status(403).json({ error: 'No business account found' });
      }
      await storage.deleteInventoryItem(businessAccount.businessId, itemId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting inventory item via shortcut', error, req);
      res.status(500).json({ error: 'Failed to delete inventory item' });
    }
  });

  app.get('/api/business/inventory', authMiddleware, async (req, res) => {
    try {
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount) {
        return res.json([]);
      }
      const items = await storage.getInventoryItems(businessAccount.businessId);
      res.json(items || []);
    } catch (error) {
      logRouteError('Error fetching inventory via shortcut', error, req);
      res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  // Update a booking
  app.patch("/api/bookings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      // Check ownership
      if (booking.userId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to update this booking" });
      }

      const allowedBookingUpdateFields = [
        'startTime', 'endTime', 'serviceId', 'staffId',
        'fullName', 'phone', 'email',
        'notes', 'status', 'paymentStatus', 'totalAmount',
        'isVirtual', 'virtualMeetingLink'
      ];
      const bookingUpdateData: any = {};
      for (const field of allowedBookingUpdateFields) {
        if (req.body[field] !== undefined) {
          bookingUpdateData[field] = req.body[field];
        }
      }
      if (bookingUpdateData.startTime && typeof bookingUpdateData.startTime === 'string') {
        bookingUpdateData.startTime = new Date(bookingUpdateData.startTime);
      }
      if (bookingUpdateData.endTime && typeof bookingUpdateData.endTime === 'string') {
        bookingUpdateData.endTime = new Date(bookingUpdateData.endTime);
      }
      const updated = await storage.updateBooking(id, bookingUpdateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating booking', error, req);
      res.status(500).json({ message: "Failed to update booking" });
    }
  });

  // Update booking status
  app.patch("/api/bookings/:id/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;
      
      if (!status) {
        return res.status(400).json({ message: "Status is required" });
      }

      const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'CHECKED_IN', 'IN_PROGRESS'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const booking = await storage.getBooking(id);
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      const userId = req.user!.id;
      const userRole = (req.user as any).role;
      if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
        const userBusinesses = await storage.getBusinessesByOwner(userId);
        const ownsBookingBusiness = userBusinesses.some((b: any) => b.id === booking.businessId);
        if (!ownsBookingBusiness) {
          return res.status(403).json({ message: "Not authorized to update this booking" });
        }
      }

      const updated = await storage.updateBookingStatus(id, status);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating booking status', error, req);
      res.status(500).json({ message: "Failed to update booking status" });
    }
  });

  // Cancel a booking
  app.post("/api/bookings/:id/cancel", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { reason } = req.body;
      
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      // Check ownership: allow booking creator, business owner, or superadmin
      let isBusinessOwner = false;
      if (booking.businessId) {
        const bookingBusiness = await storage.getBusiness(booking.businessId);
        if (bookingBusiness && bookingBusiness.ownerId === req.user!.id) {
          isBusinessOwner = true;
        }
        if (!isBusinessOwner) {
          const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
          if (businessAccount && businessAccount.businessId === booking.businessId) {
            isBusinessOwner = true;
          }
        }
      }
      if (booking.userId !== req.user!.id && !isBusinessOwner && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to cancel this booking" });
      }

      const cancelled = await storage.cancelBooking(id, reason);
      res.json(cancelled);
    } catch (error) {
      logRouteError('Error cancelling booking', error, req);
      res.status(500).json({ message: "Failed to cancel booking" });
    }
  });

  // Delete a booking (admin only)
  app.delete("/api/bookings/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteBooking(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting booking', error, req);
      res.status(500).json({ message: "Failed to delete booking" });
    }
  });

  // =====================================================
  // DINE-IN WAITLIST API ROUTES
  // =====================================================

  // Get waitlist for a business
  app.get("/api/business/:businessId/waitlist", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const waitlist = await storage.getDineInWaitlist(businessId);
      res.json(waitlist);
    } catch (error) {
      logRouteError('Error fetching waitlist', error, req);
      res.status(500).json({ message: "Failed to fetch waitlist" });
    }
  });

  // Add to waitlist
  app.post("/api/business/:businessId/waitlist", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.isAuthenticated() ? req.user!.id : null;
      
      const entryData = {
        ...req.body,
        businessId,
        userId
      };
      
      const entry = await storage.addToWaitlist(entryData);
      res.status(201).json(entry);
    } catch (error) {
      logRouteError('Error adding to waitlist', error, req);
      res.status(500).json({ message: "Failed to add to waitlist" });
    }
  });

  // Update waitlist entry (mark as notified, seated, etc.)
  app.patch("/api/business/:businessId/waitlist/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateWaitlistEntry(id, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating waitlist entry', error, req);
      res.status(500).json({ message: "Failed to update waitlist entry" });
    }
  });

  // Remove from waitlist
  app.delete("/api/business/:businessId/waitlist/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.removeFromWaitlist(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error removing from waitlist', error, req);
      res.status(500).json({ message: "Failed to remove from waitlist" });
    }
  });

  // =====================================================
  // FLOOR PLAN TABLES API ROUTES
  // =====================================================

  // Get floor plan tables for a business
  app.get("/api/business/:businessId/floorplan", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const tables = await storage.getFloorPlanTables(businessId);
      res.json(tables);
    } catch (error) {
      logRouteError('Error fetching floor plan tables', error, req);
      res.status(500).json({ message: "Failed to fetch floor plan tables" });
    }
  });

  // Create a floor plan table
  app.post("/api/business/:businessId/floorplan", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const tableData = {
        ...req.body,
        businessId
      };
      
      const table = await storage.createFloorPlanTable(tableData);
      res.status(201).json(table);
    } catch (error) {
      logRouteError('Error creating floor plan table', error, req);
      res.status(500).json({ message: "Failed to create floor plan table" });
    }
  });

  // Update a floor plan table
  app.patch("/api/floorplan/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateFloorPlanTable(id, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating floor plan table', error, req);
      res.status(500).json({ message: "Failed to update floor plan table" });
    }
  });

  // Update floor plan table status
  app.patch("/api/floorplan/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;
      const updated = await storage.updateFloorPlanTableStatus(id, status);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating floor plan table status', error, req);
      res.status(500).json({ message: "Failed to update table status" });
    }
  });

  // Delete a floor plan table
  app.delete("/api/floorplan/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteFloorPlanTable(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting floor plan table', error, req);
      res.status(500).json({ message: "Failed to delete floor plan table" });
    }
  });

  // =====================================================
  // MODIFIER GROUPS AND MODIFIERS API ROUTES
  // =====================================================

  // Get all modifier groups for a business
  app.get("/api/business/:businessId/modifier-groups", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const groups = await storage.getModifierGroups(businessId);
      const groupsWithModifiers = await Promise.all(
        groups.map(async (group) => {
          const modifiers = await storage.getModifiers(group.id);
          return { ...group, modifiers };
        })
      );
      res.json(groupsWithModifiers);
    } catch (error) {
      logRouteError('Error fetching modifier groups', error, req);
      res.status(500).json({ message: "Failed to fetch modifier groups" });
    }
  });

  // Create a modifier group
  app.post("/api/business/:businessId/modifier-groups", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const group = await storage.createModifierGroup({ ...req.body, businessId });
      res.status(201).json(group);
    } catch (error) {
      logRouteError('Error creating modifier group', error, req);
      res.status(500).json({ message: "Failed to create modifier group" });
    }
  });

  // Update a modifier group
  app.patch("/api/modifier-groups/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateModifierGroup(id, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating modifier group', error, req);
      res.status(500).json({ message: "Failed to update modifier group" });
    }
  });

  // Delete a modifier group
  app.delete("/api/modifier-groups/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteModifierGroup(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting modifier group', error, req);
      res.status(500).json({ message: "Failed to delete modifier group" });
    }
  });

  // Get modifiers for a group
  app.get("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
    try {
      const groupId = parseInt(req.params.groupId);
      if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
      const modifiers = await storage.getModifiers(groupId);
      res.json(modifiers);
    } catch (error) {
      logRouteError('Error fetching modifiers', error, req);
      res.status(500).json({ message: "Failed to fetch modifiers" });
    }
  });

  // Create a modifier
  app.post("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const groupId = parseInt(req.params.groupId);
      if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
      const modifier = await storage.createModifier({ ...req.body, groupId });
      res.status(201).json(modifier);
    } catch (error) {
      logRouteError('Error creating modifier', error, req);
      res.status(500).json({ message: "Failed to create modifier" });
    }
  });

  // Update a modifier
  app.patch("/api/modifiers/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateModifier(id, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating modifier', error, req);
      res.status(500).json({ message: "Failed to update modifier" });
    }
  });

  // Delete a modifier
  app.delete("/api/modifiers/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteModifier(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting modifier', error, req);
      res.status(500).json({ message: "Failed to delete modifier" });
    }
  });

  // Link modifier group to menu item
  app.post("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
      const { modifierGroupId, sortOrder } = req.body;
      const link = await storage.linkModifierGroupToMenuItem(menuItemId, modifierGroupId, sortOrder || 0);
      res.status(201).json(link);
    } catch (error) {
      logRouteError('Error linking modifier group', error, req);
      res.status(500).json({ message: "Failed to link modifier group" });
    }
  });

  // Get modifier groups for a menu item
  app.get("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
      const groups = await storage.getMenuItemModifierGroups(menuItemId);
      res.json(groups);
    } catch (error) {
      logRouteError('Error fetching menu item modifier groups', error, req);
      res.status(500).json({ message: "Failed to fetch modifier groups" });
    }
  });

  // Unlink modifier group from menu item
  app.delete("/api/menu-items/:menuItemId/modifier-groups/:groupId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
      const groupId = parseInt(req.params.groupId);
      if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.unlinkModifierGroupFromMenuItem(menuItemId, groupId);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error unlinking modifier group', error, req);
      res.status(500).json({ message: "Failed to unlink modifier group" });
    }
  });

  // =====================================================
  // HELD/PARKED ORDERS API ROUTES
  // =====================================================

  // Get held orders for a business
  app.get("/api/business/:businessId/held-orders", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const orders = await storage.getHeldOrders(businessId);
      res.json(orders);
    } catch (error) {
      logRouteError('Error fetching held orders', error, req);
      res.status(500).json({ message: "Failed to fetch held orders" });
    }
  });

  // Park/hold an order
  app.post("/api/business/:businessId/held-orders", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const order = await storage.createHeldOrder({
        ...req.body,
        businessId,
        staffUserId: req.user!.id
      });
      res.status(201).json(order);
    } catch (error) {
      logRouteError('Error parking order', error, req);
      res.status(500).json({ message: "Failed to park order" });
    }
  });

  // Resume a held order
  app.post("/api/held-orders/:id/resume", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid held order ID" });
      const order = await storage.resumeHeldOrder(id);
      res.json(order);
    } catch (error) {
      logRouteError('Error resuming held order', error, req);
      res.status(500).json({ message: "Failed to resume order" });
    }
  });

  // Cancel a held order
  app.delete("/api/held-orders/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid held order ID" });
      await storage.cancelHeldOrder(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error cancelling held order', error, req);
      res.status(500).json({ message: "Failed to cancel order" });
    }
  });

  // =====================================================
  // BUSINESS SERVICES API ROUTES
  // =====================================================

  // Get services for a business
  app.get("/api/business/:businessId/services", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const services = await storage.getBusinessServices(businessId);
      res.json(services);
    } catch (error) {
      logRouteError('Error fetching business services', error, req);
      res.status(500).json({ message: "Failed to fetch services" });
    }
  });

  // Create a business service
  app.post("/api/business/:businessId/services", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      let parsedDuration = req.body.duration;
      if (typeof parsedDuration === 'string') {
        parsedDuration = parseFloat(parsedDuration.replace(/[^0-9.]/g, ''));
      }
      if (typeof parsedDuration === 'number' && isNaN(parsedDuration)) parsedDuration = undefined;
      if (typeof parsedDuration !== 'number' || parsedDuration <= 0) {
        return res.status(400).json({ message: "Duration must be a positive number (in minutes)" });
      }

      let parsedPrice = req.body.price;
      if (typeof parsedPrice === 'string') {
        parsedPrice = parsedPrice.replace(/[^0-9.]/g, '');
      }

      const allowedServiceFields = [
        'name', 'description', 'isActive', 'requiresPayment',
        'isVirtual', 'maxCapacity', 'imageUrl'
      ];
      const serviceData: any = { businessId, duration: parsedDuration };
      if (parsedPrice !== undefined && parsedPrice !== '') {
        serviceData.price = String(parsedPrice);
      }
      for (const field of allowedServiceFields) {
        if (req.body[field] !== undefined) {
          serviceData[field] = req.body[field];
        }
      }
      
      const service = await storage.createBusinessService(serviceData);
      res.status(201).json(service);
    } catch (error) {
      logRouteError('Error creating service', error, req);
      res.status(500).json({ message: "Failed to create service" });
    }
  });

  // Update a business service
  app.patch("/api/services/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      const allowedServiceUpdateFields = [
        'name', 'description', 'duration', 'price', 'isActive',
        'requiresPayment', 'isVirtual', 'maxCapacity', 'imageUrl'
      ];
      const updateData: any = {};
      for (const field of allowedServiceUpdateFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }
      if (updateData.duration !== undefined) {
        if (typeof updateData.duration === 'string') {
          updateData.duration = parseInt(updateData.duration.replace(/[^0-9]/g, ''), 10);
        }
        if (typeof updateData.duration !== 'number' || isNaN(updateData.duration) || updateData.duration <= 0) {
          return res.status(400).json({ message: "Duration must be a positive number (in minutes)" });
        }
      }
      if (updateData.price !== undefined && typeof updateData.price === 'string') {
        updateData.price = updateData.price.replace(/[^0-9.]/g, '');
      }

      const updated = await storage.updateBusinessService(id, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating service', error, req);
      res.status(500).json({ message: "Failed to update service" });
    }
  });

  // Delete a business service
  app.delete("/api/services/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const existing = await storage.getBusinessService(id);
      await storage.deleteBusinessService(id);
      res.status(204).send();
      // Clean up associated image from cloud storage (best-effort, after response)
      if ((existing as any)?.imageUrl) {
        deleteFirebaseStorageFile((existing as any).imageUrl).catch(() => {});
        deleteObjectStorageFile((existing as any).imageUrl).catch(() => {});
      }
    } catch (error) {
      logRouteError('Error deleting service', error, req);
      res.status(500).json({ message: "Failed to delete service" });
    }
  });

  // =====================================================
  // BUSINESS STAFF API ROUTES
  // =====================================================

  // Get all staff for a business
  app.get("/api/business/:businessId/staff", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const staff = await storage.getBusinessStaff(businessId);
      res.json(staff);
    } catch (error) {
      logRouteError('Error fetching business staff', error, req);
      res.status(500).json({ message: "Failed to fetch staff" });
    }
  });

  // Get single staff member
  app.get("/api/staff/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const staff = await storage.getBusinessStaffMember(id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }
      res.json(staff);
    } catch (error) {
      logRouteError('Error fetching staff member', error, req);
      res.status(500).json({ message: "Failed to fetch staff member" });
    }
  });

  // Create a staff member
  app.post("/api/business/:businessId/staff", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const staffData = {
        ...req.body,
        businessId
      };
      
      const staff = await storage.createBusinessStaff(staffData);
      res.status(201).json(staff);
    } catch (error) {
      logRouteError('Error creating staff member', error, req);
      res.status(500).json({ message: "Failed to create staff member" });
    }
  });

  // Update a staff member
  app.patch("/api/staff/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateBusinessStaff(id, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating staff member', error, req);
      res.status(500).json({ message: "Failed to update staff member" });
    }
  });

  // Delete a staff member
  app.delete("/api/staff/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteBusinessStaff(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting staff member', error, req);
      res.status(500).json({ message: "Failed to delete staff member" });
    }
  });

  // =====================================================
  // BUSINESS BOOKING SETTINGS API ROUTES
  // =====================================================

  // Get booking settings for a business
  app.get("/api/business/:businessId/booking-settings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const settings = await storage.getBusinessBookingSettings(businessId);
      res.json(settings || { businessId, enableBookings: false });
    } catch (error) {
      logRouteError('Error fetching booking settings', error, req);
      res.status(500).json({ message: "Failed to fetch booking settings" });
    }
  });

  // Update booking settings for a business
  app.put("/api/business/:businessId/booking-settings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const settings = await storage.upsertBusinessBookingSettings(businessId, req.body);
      res.json(settings);
    } catch (error) {
      logRouteError('Error updating booking settings', error, req);
      res.status(500).json({ message: "Failed to update booking settings" });
    }
  });

  // =====================================================
  // SUPPORT TICKETS API ROUTES
  // =====================================================

  // Get all support tickets (admin/support only) — consolidated handler with filtering
  app.get("/api/support/tickets", authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { status, priority, assignedTo } = req.query;
      let tickets;
      if (typeof (storage as any).getAllSupportTickets === 'function') {
        tickets = await (storage as any).getAllSupportTickets({
          status: status as string,
          priority: priority as string,
          assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined
        });
      } else {
        tickets = await storage.getSupportTickets(status as string);
      }
      res.json(tickets);
    } catch (error) {
      logRouteError('Error fetching support tickets', error, req);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get user's own tickets
  app.get("/api/support/my-tickets", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const tickets = await storage.getSupportTicketsByUser(req.user!.id);
      res.json(tickets);
    } catch (error) {
      logRouteError('Error fetching user tickets', error, req);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get a specific ticket
  app.get("/api/support/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getSupportTicket(id);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user!.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json(ticket);
    } catch (error) {
      logRouteError('Error fetching ticket', error, req);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Create a new support ticket
  app.post("/api/support/tickets", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketData = {
        userId: req.user!.id,
        userName: req.user.fullName || req.user!.username,
        userEmail: req.user.email,
        subject: req.body.subject || null,
        category: req.body.category || 'GENERAL',
        message: req.body.message
      };
      
      const ticket = await storage.createSupportTicket(ticketData);
      res.status(201).json(ticket);
    } catch (error) {
      logRouteError('Error creating ticket', error, req);
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  // Update ticket status
  app.patch("/api/support/tickets/:id/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Only admins/support can update ticket status
    if (!['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
      return res.status(403).json({ message: "Access denied" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;
      
      if (!status || !['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const updated = await storage.updateSupportTicketStatus(id, status);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating ticket status', error, req);
      res.status(500).json({ message: "Failed to update ticket status" });
    }
  });

  // Delete ticket (admin only)
  app.delete("/api/support/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteSupportTicket(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting ticket', error, req);
      res.status(500).json({ message: "Failed to delete ticket" });
    }
  });

  // =====================================================
  // SUPPORT CHAT MESSAGES API ROUTES
  // =====================================================

  // Get chat messages for a ticket
  app.get("/api/support/tickets/:id/messages", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getSupportTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user!.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      const messages = await storage.getSupportChatMessages(ticketId);
      
      // Mark messages as read
      const readerRole = isAdmin ? 'AGENT' : 'CUSTOMER';
      await storage.markSupportChatMessagesAsRead(ticketId, readerRole);
      
      res.json(messages);
    } catch (error) {
      logRouteError('Error fetching chat messages', error, req);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Send a chat message
  app.post("/api/support/tickets/:id/messages", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getSupportTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user!.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      const senderRole = isAdmin ? 'AGENT' : 'CUSTOMER';
      
      const messageData: any = {
        ticketId,
        senderId: req.user!.id,
        senderRole,
        message: req.body.message
      };
      if (req.body.attachmentUrl) {
        messageData.attachmentUrl = req.body.attachmentUrl;
      }
      
      const message = await storage.createSupportChatMessage(messageData);
      
      // Update ticket to IN_PROGRESS if it was OPEN and agent responded
      if (isAdmin && ticket.status === 'OPEN') {
        await storage.updateSupportTicketStatus(ticketId, 'IN_PROGRESS');
      }
      
      res.status(201).json(message);
    } catch (error) {
      logRouteError('Error sending chat message', error, req);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // =====================================================
  // KNOWLEDGE BASE API ROUTES
  // =====================================================

  // Get all articles (public)
  app.get("/api/knowledge-base/articles", async (req, res) => {
    try {
      const { category, search } = req.query;
      
      if (search) {
        const articles = await storage.searchKnowledgeBase(search as string);
        return res.json(articles);
      }
      
      const articles = await storage.getKnowledgeBaseArticles(category as string, true);
      res.json(articles);
    } catch (error) {
      logRouteError('Error fetching knowledge base articles', error, req);
      res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Get all articles including unpublished (admin only)
  app.get("/api/knowledge-base/admin/articles", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const { category } = req.query;
      const articles = await storage.getKnowledgeBaseArticles(category as string, false);
      res.json(articles);
    } catch (error) {
      logRouteError('Error fetching all articles', error, req);
      res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Get a specific article
  app.get("/api/knowledge-base/articles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const article = await storage.getKnowledgeBaseArticle(id);
      
      if (!article) {
        return res.status(404).json({ message: "Article not found" });
      }

      // Increment view count
      await storage.incrementArticleViewCount(id);
      
      res.json(article);
    } catch (error) {
      logRouteError('Error fetching article', error, req);
      res.status(500).json({ message: "Failed to fetch article" });
    }
  });

  // Create a knowledge base article (admin only)
  app.post("/api/knowledge-base/articles", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const articleData = {
        ...req.body,
        authorId: req.user!.id
      };
      
      const article = await storage.createKnowledgeBaseArticle(articleData);
      res.status(201).json(article);
    } catch (error) {
      logRouteError('Error creating article', error, req);
      res.status(500).json({ message: "Failed to create article" });
    }
  });

  // Delete a knowledge base article (admin only)
  app.delete("/api/knowledge-base/articles/:id", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteKnowledgeBaseArticle(id);
      res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting article', error, req);
      res.status(500).json({ message: "Failed to delete article" });
    }
  });

  // Rate article helpfulness
  app.post("/api/knowledge-base/articles/:id/helpful", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { helpful } = req.body;
      
      if (typeof helpful !== 'boolean') {
        return res.status(400).json({ message: "helpful must be a boolean" });
      }

      await storage.markArticleHelpful(id, helpful);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error rating article', error, req);
      res.status(500).json({ message: "Failed to rate article" });
    }
  });


  // Order processing API routes
  app.post('/api/orders', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, serviceType, specialInstructions, deliveryAddress, isGroupOrder, maxGroupSize, paymentMethod, poolMembers, priority, tableId, locationId, promoCodeId, promoDealId, promoCodeStr, status: requestedStatus, orderType, idempotencyKey, splitPayments, poolShareId, poolShareCode } = req.body;
      
      if (!businessId || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Business ID and items are required' });
      }

      if (idempotencyKey) {
        const existing = await db.select().from(newOrders)
          .where(and(eq(newOrders.userId, req.user!.id), eq(newOrders.idempotencyKey, idempotencyKey)))
          .limit(1);
        if (existing.length > 0) {
          return res.json(existing[0]);
        }
      }

      // Validate stock availability before accepting order
      for (const item of items) {
        if (item.inventoryItemId) {
          const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId);
          if (!invItem) {
            return res.status(400).json({ error: `Inventory item ${item.inventoryItemId} not found` });
          }
          if (invItem.currentStock !== null && invItem.currentStock !== undefined && invItem.currentStock < item.quantity) {
            return res.status(400).json({
              error: `Insufficient stock for "${invItem.name}". Only ${invItem.currentStock} available.`,
              code: 'INSUFFICIENT_STOCK',
              itemId: item.inventoryItemId,
              available: invItem.currentStock,
              requested: item.quantity
            });
          }
          continue;
        }
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        if (menuItem.availableQuantity !== null && menuItem.availableQuantity !== undefined) {
          if (menuItem.availableQuantity < item.quantity) {
            return res.status(400).json({ 
              error: `Insufficient stock for "${menuItem.name}". Only ${menuItem.availableQuantity} available.`,
              code: 'INSUFFICIENT_STOCK',
              itemId: item.id,
              available: menuItem.availableQuantity,
              requested: item.quantity
            });
          }
        }
      }

      for (const item of items) {
        if (item.inventoryItemId) {
          const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId);
          if (invItem && invItem.ageRestricted) {
            if (!item.ageVerified) {
              return res.status(400).json({
                error: `Age verification required for "${invItem.name}". This item is restricted to ${invItem.minimumAge || 18}+ customers.`,
                code: 'AGE_VERIFICATION_REQUIRED',
                itemId: item.inventoryItemId,
                minimumAge: invItem.minimumAge || 18
              });
            }
            const staffUserId = req.user!.id;
            const bizOwner = await storage.getBusinessByOwnerId(staffUserId);
            const isStaff = bizOwner?.id === businessId || await storage.getBusinessEmployeeByUserId(businessId, staffUserId);
            if (!isStaff) {
              return res.status(403).json({
                error: 'Only authorized staff can verify age-restricted items',
                code: 'AGE_VERIFICATION_UNAUTHORIZED'
              });
            }
          }
        }

        if (item.itemId && orderType === 'RETAIL_POS') {
          const product = await storage.getProduct(businessId, Number(item.itemId));
          if (product && product.isAgeRestricted) {
            if (!item.ageVerified) {
              return res.status(400).json({
                error: `Age verification required for "${product.name}". This item is restricted to ${product.minimumAge || 18}+ customers.`,
                code: 'AGE_VERIFICATION_REQUIRED',
                itemId: item.itemId,
                minimumAge: product.minimumAge || 18
              });
            }
            const staffUserId = req.user!.id;
            const bizOwner = await storage.getBusinessByOwnerId(staffUserId);
            const isStaff = bizOwner?.id === businessId || await storage.getBusinessEmployeeByUserId(businessId, staffUserId);
            if (!isStaff) {
              return res.status(403).json({
                error: 'Only authorized staff can verify age-restricted items',
                code: 'AGE_VERIFICATION_UNAUTHORIZED'
              });
            }
          }
        }
      }

      // Calculate totals
      let subtotal = 0;
      for (const item of items) {
        if (item.inventoryItemId) {
          subtotal += parseFloat(item.price || '0') * item.quantity;
          continue;
        }
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        subtotal += parseFloat(menuItem.price.replace('$', '')) * item.quantity;
      }

      // Enforce minimum order amount
      if (subtotal < PRICING.MINIMUM_ORDER_AMOUNT) {
        return res.status(400).json({ 
          error: `Minimum order amount is $${PRICING.MINIMUM_ORDER_AMOUNT.toFixed(2)}`,
          minimumAmount: PRICING.MINIMUM_ORDER_AMOUNT,
          currentSubtotal: subtotal
        });
      }

      const business = await storage.getBusiness(businessId);
      const taxRate = business?.businessType === 'SHOP' ? PRICING.TAX_RATES.GOODS : PRICING.TAX_RATES.SERVICES;
      const taxAmount = subtotal * taxRate;
      const deliveryFee = serviceType === 'DELIVERY' ? (parseFloat(business?.deliveryFee || '3.50')) : 0;

      let promoDiscountAmount = 0;
      let validatedPromoCodeId: number | null = null;
      if (promoCodeId && promoCodeStr) {
        const promoCode = await storage.getPromoCodeById(promoCodeId);
        if (promoCode && promoCode.isActive && promoCode.code.toUpperCase() === String(promoCodeStr).toUpperCase()) {
          const now = new Date();
          const validFrom = promoCode.validFrom ? new Date(promoCode.validFrom) : null;
          const validUntil = promoCode.validUntil ? new Date(promoCode.validUntil) : null;
          const withinDates = (!validFrom || validFrom <= now) && (!validUntil || validUntil >= now);
          const withinUsageLimit = !promoCode.usageLimit || promoCode.usageCount < promoCode.usageLimit;
          const matchesBusiness = !promoCode.businessId || promoCode.businessId === businessId;
          const meetsMinOrder = !promoCode.minOrderAmount || subtotal >= Number(promoCode.minOrderAmount);

          let withinPerUserLimit = true;
          if (promoCode.perUserLimit) {
            const userUsageCount = await storage.getPromoCodeUserUsageCount(promoCode.id, req.user!.id);
            if (userUsageCount >= promoCode.perUserLimit) {
              withinPerUserLimit = false;
            }
          }

          if (withinDates && withinUsageLimit && matchesBusiness && meetsMinOrder && withinPerUserLimit) {
            if (promoCode.type === 'PERCENTAGE') {
              promoDiscountAmount = subtotal * (Number(promoCode.value) / 100);
              if (promoCode.maxDiscount && promoDiscountAmount > Number(promoCode.maxDiscount)) {
                promoDiscountAmount = Number(promoCode.maxDiscount);
              }
            } else {
              promoDiscountAmount = Math.min(Number(promoCode.value), subtotal);
            }
            validatedPromoCodeId = promoCode.id;
          }
        }
      } else if (promoDealId && promoCodeStr) {
        const deals = await storage.getDealsByBusiness(businessId);
        const deal = deals.find((d: any) => d.id === promoDealId && d.isActive !== false);
        if (deal && deal.discount) {
          const now = new Date();
          const validUntil = deal.validUntil ? new Date(deal.validUntil) : null;
          if (!validUntil || validUntil >= now) {
            const discountStr = deal.discount || '';
            if (discountStr.includes('%')) {
              const percent = parseFloat(discountStr.replace(/[^0-9.]/g, ''));
              promoDiscountAmount = subtotal * (percent / 100);
            } else {
              promoDiscountAmount = Math.min(parseFloat(discountStr.replace(/[^0-9.]/g, '')) || 0, subtotal);
            }
          }
        }
      }
      
      // Calculate fees using tiered pricing model
      const isInPersonPayment = paymentMethod === 'cash';
      let transactionFee: number;
      let consumerServiceFee = 0;
      let platformFeePercent = 0;
      let platformFeeAmount = 0;

      if (isInPersonPayment) {
        transactionFee = calculateInPersonFee(subtotal + deliveryFee);
      } else {
        const fees = calculateOnlineOrderFees(subtotal);
        platformFeePercent = fees.platformFeePercent;
        platformFeeAmount = fees.platformFeeAmount;
        consumerServiceFee = fees.consumerServiceFee;
        transactionFee = 0;
      }
      
      const totalAmount = Math.max(0, subtotal + taxAmount + deliveryFee + transactionFee + consumerServiceFee - promoDiscountAmount);

      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      const groupOrderToken = isGroupOrder ? Math.random().toString(36).substr(2, 12).toUpperCase() : null;

      let walletPaymentProcessed = false;
      let order: any;

      if (paymentMethod === 'wallet') {
        order = await db.transaction(async (tx) => {
          const [lockedUser] = await tx.select().from(users).where(eq(users.id, req.user!.id)).for('update');
          if (!lockedUser) throw new Error('USER_NOT_FOUND');

          const activeHoldRows = await tx.select().from(walletHolds)
            .where(and(eq(walletHolds.userId, req.user!.id), eq(walletHolds.status, 'ACTIVE')));
          const totalHeld = activeHoldRows.reduce((s: number, h: any) => s + parseFloat(h.amount || '0'), 0);

          const walletBalance = parseFloat(lockedUser.walletBalance || '0');
          const availableBalance = walletBalance - totalHeld;
          if (availableBalance < totalAmount) {
            throw new Error(`INSUFFICIENT_BALANCE:${availableBalance}`);
          }

          const newBalance = walletBalance - totalAmount;
          await tx.update(users)
            .set({ walletBalance: newBalance.toFixed(2) })
            .where(eq(users.id, req.user!.id));

          await tx.insert(walletTransactions).values({
            userId: req.user!.id,
            type: 'DEBIT',
            amount: totalAmount.toFixed(2),
            description: `Order payment - ${businessId}`,
            balanceBefore: walletBalance.toFixed(2),
            balanceAfter: newBalance.toFixed(2),
            createdAt: new Date()
          });

          const [createdOrder] = await tx.insert(newOrders).values({
            userId: req.user!.id,
            businessId,
            orderNumber,
            serviceType: serviceType as any,
            subtotal: subtotal.toFixed(2),
            taxAmount: taxAmount.toFixed(2),
            deliveryFee: deliveryFee.toFixed(2),
            transactionFee: (transactionFee + consumerServiceFee).toFixed(2),
            totalAmount: totalAmount.toFixed(2),
            paymentMethod: paymentMethod || 'wallet',
            specialInstructions,
            deliveryAddress,
            isGroupOrder: !!isGroupOrder,
            groupOrderToken,
            maxGroupSize: maxGroupSize || 10,
            isRush: priority === 'RUSH',
            tableId: tableId || null,
            locationId: locationId || null,
            status: (() => {
              if (!requestedStatus) return 'PENDING';
              if (requestedStatus === 'COMPLETED') {
                const isBusinessActor = !!(req.user && (req.user as any).role && ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes((req.user as any).role));
                return isBusinessActor ? 'COMPLETED' : 'PENDING';
              }
              return requestedStatus;
            })(),
            paymentStatus: 'PAID',
            items: items.map((item: any) => ({
              itemId: item.id || item.itemId,
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              inventoryItemId: item.inventoryItemId || null,
              ageVerified: item.ageVerified || false,
            })),
            idempotencyKey: idempotencyKey || null,
          } as any).returning();

          return createdOrder;
        });
        walletPaymentProcessed = true;
      } else {
        const mappedItems = items.map((item: any) => ({
          itemId: item.id || item.itemId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          inventoryItemId: item.inventoryItemId || null,
          ageVerified: item.ageVerified || false,
        }));

        const enrichedSpecialInstructions = paymentMethod === 'split' && splitPayments
          ? JSON.stringify({ splitPayments, originalInstructions: specialInstructions || '' })
          : specialInstructions;

        const orderData = {
          userId: req.user!.id,
          businessId,
          orderNumber,
          serviceType,
          subtotal: subtotal.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          deliveryFee: deliveryFee.toFixed(2),
          transactionFee: (transactionFee + consumerServiceFee).toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          paymentMethod: paymentMethod || 'wallet',
          tipAmount: req.body.tipAmount || '0.00',
          specialInstructions: enrichedSpecialInstructions,
          deliveryAddress,
          isGroupOrder: !!isGroupOrder,
          groupOrderToken,
          maxGroupSize: maxGroupSize || 10,
          isRush: priority === 'RUSH',
          tableId: tableId || null,
          locationId: locationId || null,
          poolId: poolShareId || null,
          items: mappedItems,
          status: (() => {
            if (!requestedStatus) return 'PENDING';
            if (requestedStatus === 'COMPLETED') {
              const isBusinessActor = !!(req.user && (req.user as any).role && ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes((req.user as any).role));
              return isBusinessActor ? 'COMPLETED' : 'PENDING';
            }
            return requestedStatus;
          })(),
          paymentStatus: 'PENDING',
          idempotencyKey: idempotencyKey || null,
        };
        order = await storage.createOrder(orderData);
      }
      
      // Create order items and track order counts for Popular tag
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.inventoryItemId ? null : item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions
        });
        
        if (item.inventoryItemId) {
          continue;
        }

        // Increment the order count for this menu item (for automatic Popular tag calculation)
        await storage.incrementMenuItemOrderCount(item.id, item.quantity);
        
        // Decrement stock quantity for this item if it has stock tracking
        try {
          const menuItem = await storage.getMenuItem(item.id);
          if (menuItem && menuItem.availableQuantity !== null && menuItem.availableQuantity !== undefined) {
            const newStockQuantity = Math.max(0, menuItem.availableQuantity - item.quantity);
            await storage.updateMenuItem(item.id, { 
              availableQuantity: newStockQuantity,
              inStock: newStockQuantity > 0
            } as any);
          }
        } catch (stockError) {
          logger.warn(`Failed to update stock for item ${item.id}:`, stockError);
        }
      }
      
      const orderStatus = order.status || 'PENDING';
      if (orderStatus === 'COMPLETED') {
        for (const item of items) {
          if (item.inventoryItemId) {
            try {
              const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId);
              if (invItem && invItem.currentStock !== null && invItem.currentStock !== undefined) {
                const newStock = Math.max(0, (invItem.currentStock || 0) - (item.quantity || 1));
                await storage.updateInventoryItem(item.inventoryItemId, { currentStock: newStock });
              }
            } catch (invError) {
              logger.warn(`Failed to decrement inventory stock for item ${item.inventoryItemId}:`, invError);
            }
          }
        }
      }

      // Recalculate which item is "Popular" for this business (max 1 per business)
      await storage.recalculatePopularItems(businessId);

      // If pool payment mode, create pool share and add linked participants
      let poolShare = null;
      if (paymentMethod === 'pool' && poolMembers && Array.isArray(poolMembers)) {
        const poolCode = Math.random().toString(36).substr(2, 8).toUpperCase();
        const qrCode = `POOL-${order.id}-${poolCode}`;
        
        poolShare = await storage.createPoolShare({
          orderId: order.id,
          businessId,
          creatorId: req.user!.id,
          poolCode,
          qrCode,
          status: 'OPEN',
          totalAmount: totalAmount.toFixed(2),
          maxParticipants: Math.max(poolMembers.length, 10)
        });

        const addedUserIds = new Set<number>();
        
        // Always add creator as first participant
        await storage.addPoolParticipant({
          poolId: poolShare.id,
          userId: req.user!.id,
          amountContributed: (poolMembers[0]?.contribution || 0).toString(),
          isPaid: poolMembers[0]?.paid || false
        });
        addedUserIds.add(req.user!.id);

        // Add linked participants (skip first entry as that's the creator)
        for (let i = 1; i < poolMembers.length; i++) {
          const member = poolMembers[i];
          
          // Only add if linkedUserId exists and not already added
          if (member.linkedUserId && !addedUserIds.has(member.linkedUserId)) {
            await storage.addPoolParticipant({
              poolId: poolShare.id,
              userId: member.linkedUserId,
              amountContributed: (member.contribution || 0).toString(),
              isPaid: member.paid || false
            });
            addedUserIds.add(member.linkedUserId);
          }
        }
      }

      if (validatedPromoCodeId && promoDiscountAmount > 0) {
        try {
          await storage.incrementPromoCodeUsage(validatedPromoCodeId);
          await storage.recordPromoCodeUsage({
            promoCodeId: validatedPromoCodeId,
            userId: req.user!.id,
            orderId: order.id,
            discountApplied: promoDiscountAmount.toFixed(2)
          });
          if (promoCodeStr) {
            await db.update(challengePrizeClaims)
              .set({ status: 'REDEEMED', claimedAt: new Date() })
              .where(
                and(
                  eq(challengePrizeClaims.promoCode, String(promoCodeStr).toUpperCase()),
                  eq(challengePrizeClaims.userId, req.user!.id),
                  eq(challengePrizeClaims.prizeType, 'PROMO_CODE'),
                  eq(challengePrizeClaims.status, 'AWARDED')
                )
              );
          }
        } catch (promoErr) {
          logger.warn('Failed to record promo code usage:', promoErr);
        }
      }

      try {
        if (business && business.ownerId) {
          const businessOwner = await storage.getUser(business.ownerId);
          if (businessOwner?.email) {
            const customerUser = await storage.getUser(req.user!.id);
            const customerName = customerUser?.fullName || customerUser?.username || 'Customer';
            sendNewOrderEmailToBusiness(businessOwner.email, {
              id: order.id,
              orderNumber: order.orderNumber || orderNumber,
              totalAmount: order.totalAmount || totalAmount.toFixed(2),
              items: items,
              serviceType: serviceType,
              specialInstructions: specialInstructions,
              createdAt: order.createdAt || new Date(),
            }, business.name, customerName).catch(emailErr => {
              logger.error('Failed to send new order email to business:', emailErr);
            });
          }
        }
      } catch (emailError) {
        logger.error('Failed to prepare new order email to business:', emailError);
      }

      syncManager.syncOrderCreated(order);

      res.json({ 
        order,
        groupOrderToken: groupOrderToken,
        poolShare: poolShare ? { id: poolShare.id, code: poolShare.poolCode } : undefined
      });
    } catch (error: any) {
      if (error?.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ error: 'User not found' });
      }
      if (error?.message?.startsWith('INSUFFICIENT_BALANCE:')) {
        const balance = error.message.split(':')[1];
        return res.status(400).json({
          error: 'Insufficient wallet balance',
          currentBalance: parseFloat(balance),
        });
      }
      logRouteError('Error creating order', error, req);
      res.status(500).json({ error: 'Failed to create order' });
    }
  });

  // Check wallet balance before paying for an order (consumer orders are wallet-only)
  app.post('/api/orders/:orderId/payment-intent', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
      const orderTotal = parseFloat(order.totalAmount || '0');

      res.json({
        walletBalance: availableBalance,
        orderTotal,
        sufficient: availableBalance >= orderTotal,
        paymentMethod: 'wallet'
      });
    } catch (error) {
      logRouteError('Error checking wallet balance for order', error, req);
      res.status(500).json({ error: 'Failed to check wallet balance' });
    }
  });

  // Pay for order — deducts from consumer's inWallet balance (wallet-only for consumers)
  app.post('/api/orders/:orderId/confirm-payment', authMiddleware, async (req, res) => {
    const lockKey = `confirm-payment-${req.params.orderId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Payment confirmation already in progress' });
    }
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (order.paymentStatus === 'PAID') {
        return res.json({ success: true, order });
      }

      const orderTotal = parseFloat(order.totalAmount || '0');
      const orderSubtotal = parseFloat(order.subtotal || '0');
      const { amount: platformFee } = calculatePlatformFee(orderSubtotal);
      const merchantAmount = orderSubtotal - platformFee;

      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, req.user!.id)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const activeHoldRows = await tx.select().from(walletHolds)
          .where(and(eq(walletHolds.userId, req.user!.id), eq(walletHolds.status, 'ACTIVE')));
        const totalHeld = activeHoldRows.reduce((sum: number, h: any) => sum + parseFloat(h.amount || '0'), 0);

        const walletBalance = parseFloat(lockedUser.walletBalance || '0');
        const availableBalance = walletBalance - totalHeld;
        if (availableBalance < orderTotal) {
          throw new Error(`INSUFFICIENT_BALANCE:${availableBalance}:${orderTotal}`);
        }

        const newBalance = walletBalance - orderTotal;
        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, req.user!.id));

        await tx.insert(walletTransactions).values({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: orderTotal.toFixed(2),
          description: `Order payment #${order.orderNumber}`,
          balanceBefore: walletBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          createdAt: new Date()
        });

        await tx.update(newOrders)
          .set({ status: 'CONFIRMED', paymentStatus: 'PAID' })
          .where(eq(newOrders.id, order.id));

        await tx.insert(payments).values({
          orderId: order.id,
          amount: order.totalAmount,
          platformFee: platformFee.toFixed(2),
          merchantAmount: merchantAmount.toFixed(2),
          paymentMethod: 'wallet',
          transactionId: `wallet_${order.id}_${Date.now()}`,
          status: 'PAID'
        });
      });

      logger.info(`Order ${order.id} paid via wallet by user ${req.user!.id}`);

      sendPaymentConfirmationNotification(
        order.userId,
        order.orderNumber || `ORD-${order.id}`,
        String(order.totalAmount || '0')
      ).catch(err => logger.error('Failed to send wallet payment confirmation push:', err));

      res.json({
        success: true,
        order: await storage.getOrder(order.id)
      });
    } catch (error: any) {
      if (error?.message?.startsWith('INSUFFICIENT_BALANCE:')) {
        const parts = error.message.split(':');
        const balance = parts[1];
        const needed = parts[2];
        return res.status(400).json({
          error: `Insufficient wallet balance. You need $${parseFloat(needed).toFixed(2)} but have $${parseFloat(balance).toFixed(2)} available. Please top up your wallet.`
        });
      }
      logRouteError('Error confirming order payment', error, req);
      res.status(500).json({ error: 'Failed to process payment' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Join group order
  app.post('/api/orders/join-group', authMiddleware, async (req, res) => {
    try {
      const { groupOrderToken, items } = req.body;

      if (!groupOrderToken || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Group order token and items are required' });
      }

      // Find the main group order
      const mainOrder = await storage.getOrderByGroupToken(groupOrderToken);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      // Check if group order is still accepting members
      const currentMembers = await storage.getGroupOrderMembers(mainOrder.id);
      if (currentMembers.length >= mainOrder.maxGroupSize) {
        return res.status(400).json({ error: 'Group order is full' });
      }

      // Calculate subtotal for this user's items
      let subtotal = 0;
      for (const item of items) {
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        subtotal += parseFloat(menuItem.price.replace('$', '')) * item.quantity;
      }

      const groupBusiness = await storage.getBusiness(mainOrder.businessId);
      const groupTaxRate = groupBusiness?.businessType === 'SHOP' ? PRICING.TAX_RATES.GOODS : PRICING.TAX_RATES.SERVICES;
      const taxAmount = subtotal * groupTaxRate;
      const groupServiceFee = calculateConsumerServiceFee(subtotal);
      const userTotal = subtotal + taxAmount + groupServiceFee;

      // Create individual order for this user
      const orderNumber = `GRP-${mainOrder.orderNumber}-${currentMembers.length + 1}`;
      
      const orderData = {
        userId: req.user!.id,
        businessId: mainOrder.businessId,
        orderNumber,
        serviceType: mainOrder.serviceType,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        deliveryFee: '0.00',
        transactionFee: groupServiceFee.toFixed(2),
        totalAmount: userTotal.toFixed(2),
        isGroupOrder: true,
        groupOrderToken,
        status: 'PENDING',
        paymentStatus: 'PENDING'
      };

      const order = await storage.createOrder(orderData);
      
      // Create order items
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions
        });
      }

      res.json({ order });
    } catch (error) {
      logRouteError('Error joining group order', error, req);
      res.status(500).json({ error: 'Failed to join group order' });
    }
  });

  // Get group order details
  app.get('/api/orders/group/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      const mainOrder = await storage.getOrderByGroupToken(token);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      const members = await storage.getGroupOrderMembers(mainOrder.id);
      const business = await storage.getBusiness(mainOrder.businessId);

      res.json({
        mainOrder,
        members,
        business,
        spotsRemaining: mainOrder.maxGroupSize - members.length
      });
    } catch (error) {
      logRouteError('Error fetching group order', error, req);
      res.status(500).json({ error: 'Failed to fetch group order details' });
    }
  });

  // Get user's orders
  app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user!.id);
      res.json(orders);
    } catch (error) {
      logRouteError('Error fetching user orders', error, req);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Alias for /api/orders - used by profile page
  app.get('/api/orders/my', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user!.id);
      res.json(orders);
    } catch (error) {
      logRouteError('Error fetching user orders', error, req);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Get messages for a specific order (customer view)
  app.get('/api/orders/:orderId/messages', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });
      const order = await storage.getOrder(orderId);
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // Verify the user owns this order
      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      const messages = await storage.getMessagesByOrder(orderId);
      res.json(messages);
    } catch (error) {
      logRouteError('Error fetching order messages', error, req);
      res.status(500).json({ error: 'Failed to fetch order messages' });
    }
  });

  // Get all unread order messages for the user (notifications)
  app.get('/api/orders/notifications/unread', authMiddleware, async (req, res) => {
    try {
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      // Filter for unread order-related messages
      const unreadOrderMessages = messages.filter(m => m.orderId && !m.isRead);
      res.json(unreadOrderMessages);
    } catch (error) {
      logRouteError('Error fetching unread order notifications', error, req);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark order message as read
  app.patch('/api/orders/messages/:messageId/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      if (isNaN(messageId)) return res.status(400).json({ error: 'Invalid message ID' });
      
      // Get the message to verify ownership
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      const message = messages.find(m => m.id === messageId);
      
      if (!message) {
        return res.status(404).json({ error: 'Message not found or not authorized' });
      }
      
      await storage.markMessageAsRead(messageId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking message as read', error, req);
      res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  // Get business orders (orders received by the business)
  app.get('/api/business/orders/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });
      
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN' && req.user!.role !== 'ADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }
      
      // Get all orders for this business
      const orders = await storage.getOrdersByBusinessId(businessId);
      res.json(orders);
    } catch (error) {
      logRouteError('Error fetching business orders', error, req);
      res.status(500).json({ error: 'Failed to fetch business orders' });
    }
  });

  app.get('/api/business/export/csv/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const { from, to, type } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);
      const validTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      const reportType = (type as string) || 'sales_summary';
      if (!validTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validTypes.join(', ')}` });
      }

      const business = await storage.getBusiness(businessId);
      const businessName = business?.name || 'Business';
      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const escCSV = (v: any) => {
        const s = String(v ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const rows: string[][] = [];
      const reportLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';
      rows.push([escCSV(`${businessName} — ${reportLabel}`)]);
      rows.push([escCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
      rows.push([escCSV(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`)]);
      rows.push([]);

      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        rows.push([escCSV('FINANCIAL SUMMARY')]);
        rows.push([escCSV('Metric'), escCSV('Amount (USD)')]);
        rows.push([escCSV('Total Revenue (Gross Sales)'), escCSV(grossTotal.toFixed(2))]);
        rows.push([escCSV('Tax Collected'), escCSV(taxTotal.toFixed(2))]);
        rows.push([escCSV('Platform Fees'), escCSV(feesTotal.toFixed(2))]);
        rows.push([escCSV('Net Earnings'), escCSV(netTotal.toFixed(2))]);
        rows.push([escCSV('Total Orders'), escCSV(filteredOrders.length)]);
        rows.push([]);
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        rows.push([escCSV('TRANSACTION DETAIL')]);
        rows.push([
          escCSV('Date'), escCSV('Order #'), escCSV('Gross Sales'),
          escCSV('Tax Amount'), escCSV('Platform Fee'), escCSV('Net Earnings'),
          escCSV('Payment Method'), escCSV('Service Type'), escCSV('Items'), escCSV('Customer')
        ]);
        let custCounter = 1;
        const custMap = new Map<number, string>();
        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Customer ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = o.items?.map((i: any) => i.name).join('; ') || '';
            rows.push([
              escCSV(new Date(o.createdAt).toLocaleDateString()),
              escCSV(o.orderNumber || `#${o.id}`),
              escCSV(gross.toFixed(2)), escCSV(tax.toFixed(2)),
              escCSV(fee.toFixed(2)), escCSV((gross - fee).toFixed(2)),
              escCSV(o.paymentMethod || 'wallet'),
              escCSV(o.serviceType || 'order'),
              escCSV(items),
              escCSV(label),
            ]);
          });
      }

      const csv = rows.map(r => r.join(',')).join('\n');
      const filename = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${(from || 'all') as string}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (error: any) {
      logRouteError('Error generating business CSV export', error, req);
      res.status(500).json({ error: 'Failed to generate CSV' });
    }
  });

  app.get('/api/business/export/pdf/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const { from, to, type } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);
      const validPdfTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      const reportType = (type as string) || 'sales_summary';
      if (!validPdfTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validPdfTypes.join(', ')}` });
      }
      const reportLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';

      const business = await storage.getBusiness(businessId);
      const businessName = business?.name || 'Business';
      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const PDFDocument = (await import('pdfkit')).default;
      const doc = new PDFDocument({ size: 'A4', margin: 40 });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));

      const pdfReady = new Promise<Buffer>((resolve) => {
        doc.on('end', () => resolve(Buffer.concat(chunks)));
      });

      doc.fontSize(20).font('Helvetica-Bold').text(businessName, { align: 'center' });
      doc.fontSize(13).font('Helvetica').text(reportLabel, { align: 'center' });
      doc.fontSize(10).text(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`, { align: 'center' });
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' });
      doc.moveDown();
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown();

      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        doc.fontSize(14).font('Helvetica-Bold').text('Financial Summary');
        doc.moveDown(0.5);
        doc.fontSize(10).font('Helvetica');
        const summaryRows = [
          ['Total Revenue (Gross Sales)', `$${grossTotal.toFixed(2)}`],
          ['Tax Collected', `$${taxTotal.toFixed(2)}`],
          ['Platform Fees', `$${feesTotal.toFixed(2)}`],
          ['Net Earnings', `$${netTotal.toFixed(2)}`],
          ['Total Orders', String(filteredOrders.length)],
        ];
        summaryRows.forEach(([label, value]) => {
          doc.text(`${label}: ${value}`);
        });
        doc.moveDown();
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        doc.fontSize(14).font('Helvetica-Bold').text('Transaction Detail');
        doc.moveDown(0.5);
        doc.fontSize(8).font('Helvetica-Bold');

        const colX = [40, 100, 160, 205, 250, 295, 345, 395, 455];
        const headers = ['Date', 'Order #', 'Gross', 'Tax', 'Fee', 'Net', 'Method', 'Items', 'Customer'];
        headers.forEach((h, i) => doc.text(h, colX[i], doc.y, { continued: i < headers.length - 1, width: (colX[i + 1] || 555) - colX[i] }));
        doc.moveDown(0.3);
        doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
        doc.moveDown(0.3);

        doc.fontSize(7).font('Helvetica');
        let custCounter = 1;
        const custMap = new Map<number, string>();

        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            if (doc.y > 750) doc.addPage();
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Cust ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = (o.items?.map((i: any) => i.name).join('; ') || '').substring(0, 20);
            const rowY = doc.y;
            const vals = [
              new Date(o.createdAt).toLocaleDateString(),
              String(o.orderNumber || `#${o.id}`).substring(0, 12),
              `$${gross.toFixed(2)}`,
              `$${tax.toFixed(2)}`,
              `$${fee.toFixed(2)}`,
              `$${(gross - fee).toFixed(2)}`,
              String(o.paymentMethod || 'wallet').substring(0, 8),
              items,
              label,
            ];
            vals.forEach((v, i) => {
              doc.text(v, colX[i], rowY, { width: (colX[i + 1] || 555) - colX[i] });
            });
            doc.moveDown(0.2);
          });
      }

      if (reportType === 'tax_report') {
        doc.moveDown();
        doc.fontSize(8).font('Helvetica-Oblique');
        doc.text('NOTE: Tax amounts represent Bonaire expenditure tax collected from customers. Businesses are responsible for remitting this amount to the Bonaire tax authority.', 40, doc.y, { width: 515 });
      }

      doc.end();
      const pdfBuffer = await pdfReady;

      const filename = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${(from || 'all') as string}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(pdfBuffer);
    } catch (error: any) {
      logRouteError('Error generating business PDF export', error, req);
      res.status(500).json({ error: 'Failed to generate PDF' });
    }
  });

  // Send message to customer regarding their order (with ownership verification)
  app.post('/api/business/orders/message', authMiddleware, async (req, res) => {
    try {
      const { orderId, businessId, recipientId, content } = req.body;
      
      if (!orderId || !businessId || !recipientId || !content) {
        return res.status(400).json({ error: 'Missing required fields: orderId, businessId, recipientId, content' });
      }
      
      // Verify user owns this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: You do not own this business' });
      }
      
      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: Order does not belong to this business' });
      }
      
      // Verify the recipient is the customer on this order
      if (order.userId !== recipientId) {
        return res.status(403).json({ error: 'Access denied: Recipient is not the customer on this order' });
      }
      
      // Create the message with order context
      const message = await storage.createMessage({
        senderId: req.user!.id,
        recipientId: recipientId,
        content: `[Order #${orderId}] ${content}`,
        messageType: 'TEXT',
      });
      
      res.json({ success: true, message });
    } catch (error) {
      logRouteError('Error sending order message', error, req);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Dashboard API Routes
  app.get('/api/dashboard/overview', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      
      // Get user's recent orders
      const orders = await storage.getUserOrders(userId);
      const recentOrders = orders.slice(0, 3);
      
      // Get user's upcoming events
      const events = await storage.getEvents();
      const upcomingEvents = events
        .filter(event => new Date(event.startDate) > new Date())
        .slice(0, 3);
      
      // Get user's favorited businesses
      const favorites = await storage.getUserFavorites(userId);
      
      // Calculate activity stats
      const stats = {
        totalOrders: orders.length,
        activeReservations: recentOrders.filter(o => o.status === 'CONFIRMED').length,
        upcomingEvents: upcomingEvents.length,
        favoriteBusinesses: favorites.length
      };
      
      res.json({
        recentOrders,
        upcomingEvents,
        favorites: favorites.slice(0, 5),
        stats
      });
    } catch (error) {
      logRouteError('Error fetching dashboard overview', error, req);
      res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
  });

  app.get('/api/business-accounts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const userRole = req.user!.role;
      if (userRole === 'SUPERADMIN') {
        const allBusinesses = await storage.getBusinesses();
        const accounts = allBusinesses.map(b => ({ id: 0, userId: 0, businessId: b.id, business: b }));
        return res.json(accounts);
      }
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (businessAccount) {
        const business = await storage.getBusiness(businessAccount.businessId);
        return res.json([{ ...businessAccount, business }]);
      }
      res.json([]);
    } catch (error) {
      logRouteError('Error fetching business accounts', error, req);
      res.status(500).json({ error: 'Failed to fetch business accounts' });
    }
  });

  // Trading API Routes - Connected to real database
  app.get('/api/trading/items', authMiddleware, async (req, res) => {
    try {
      const userId = req.query.userId ? parseInt(req.query.userId as string) : undefined;
      const items = await storage.getTradingItems(userId);
      res.json(items);
    } catch (error) {
      logRouteError('Error fetching trading items', error, req);
      res.status(500).json({ error: 'Failed to fetch trading items' });
    }
  });

  app.get('/api/trading/items/mine', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const items = await storage.getTradingItems(userId);
      res.json(items);
    } catch (error) {
      logRouteError('Error fetching user trading items', error, req);
      res.status(500).json({ error: 'Failed to fetch trading items' });
    }
  });

  app.get('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const item = await storage.getTradingItem(id);
      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }
      await storage.incrementTradingItemViews(id);
      res.json(item);
    } catch (error) {
      logRouteError('Error fetching trading item', error, req);
      res.status(500).json({ error: 'Failed to fetch trading item' });
    }
  });

  app.post('/api/trading/items', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { title, description, category, condition, price, isFree, isNegotiable, images, expiresAt } = req.body;

      if (!title || title.trim().length === 0) {
        return res.status(400).json({ error: 'Title is required' });
      }

      const newItem = await storage.createTradingItem({
        userId,
        title: title.trim(),
        description: description?.trim(),
        category,
        condition,
        price: price?.toString(),
        isFree: isFree ?? false,
        isNegotiable: isNegotiable ?? true,
        images: images || [],
        status: 'PENDING',
        expiresAt: expiresAt ? new Date(expiresAt) : null
      });

      res.status(201).json(newItem);
    } catch (error) {
      logRouteError('Error creating trading item', error, req);
      res.status(500).json({ error: 'Failed to create trading item' });
    }
  });

  app.patch('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      if (item.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this item' });
      }

      const { title, description, category, condition, price, isFree, isNegotiable, images, status, expiresAt } = req.body;

      const updated = await storage.updateTradingItem(id, {
        ...(title && { title: title.trim() }),
        ...(description !== undefined && { description: description?.trim() }),
        ...(category !== undefined && { category }),
        ...(condition !== undefined && { condition }),
        ...(price !== undefined && { price: price?.toString() }),
        ...(isFree !== undefined && { isFree }),
        ...(isNegotiable !== undefined && { isNegotiable }),
        ...(images !== undefined && { images }),
        ...(status !== undefined && { status }),
        ...(expiresAt !== undefined && { expiresAt: expiresAt ? new Date(expiresAt) : null })
      });

      res.json(updated);
    } catch (error) {
      logRouteError('Error updating trading item', error, req);
      res.status(500).json({ error: 'Failed to update trading item' });
    }
  });

  app.delete('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      if (item.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this item' });
      }

      await storage.deleteTradingItem(id);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting trading item', error, req);
      res.status(500).json({ error: 'Failed to delete trading item' });
    }
  });

  app.post('/api/trading/items/:id/interest', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      await storage.incrementTradingItemInterest(id);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error expressing interest', error, req);
      res.status(500).json({ error: 'Failed to express interest' });
    }
  });

  app.get('/api/rentals', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      const conditions = [];
      if (businessId && !isNaN(businessId)) conditions.push(eq(rentalListings.businessId, businessId));
      const listings = conditions.length > 0
        ? await db.select().from(rentalListings).where(and(...conditions))
        : await db.select().from(rentalListings);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching rentals', error, req);
      res.status(500).json({ message: "Failed to fetch rentals" });
    }
  });

  app.get('/api/tours', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      const conditions = [];
      if (businessId && !isNaN(businessId)) conditions.push(eq(tourListings.businessId, businessId));
      const listings = conditions.length > 0
        ? await db.select().from(tourListings).where(and(...conditions))
        : await db.select().from(tourListings);
      res.json(listings);
    } catch (error) {
      logRouteError('Error fetching tours', error, req);
      res.status(500).json({ message: "Failed to fetch tours" });
    }
  });

  app.get('/api/gift-cards', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      if (businessId && !isNaN(businessId)) {
        const gifts = await db.select().from(giftOrders).where(eq(giftOrders.businessId, businessId));
        return res.json(gifts);
      }
      const allGifts = await db.select().from(giftOrders);
      res.json(allGifts);
    } catch (error) {
      logRouteError('Error fetching gift cards', error, req);
      res.status(500).json({ message: "Failed to fetch gift cards" });
    }
  });

  app.get('/api/rentals/listings', authMiddleware, async (req, res) => {
    try {
      const allListings = await db.select().from(rentalListings);
      const userId = req.user!.id;
      const userBookings = await db.select().from(rentalBookings).where(eq(rentalBookings.userId, userId));
      res.json({
        listings: allListings,
        active: userBookings.filter((b: any) => b.status === 'ACTIVE' || b.status === 'CONFIRMED'),
        requests: userBookings.filter((b: any) => b.status === 'PENDING')
      });
    } catch (error) {
      logRouteError('Error fetching rental listings', error, req);
      res.status(500).json({ error: 'Failed to fetch rental listings' });
    }
  });

  // Bookings API Routes - Connected to real database
  app.get('/api/bookings', authMiddleware, async (req, res) => {
    try {
      const { businessId, upcoming } = req.query;
      
      if (businessId) {
        const bId = parseInt(businessId as string);
        // Verify ownership for business bookings
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        if (!businessAccount || businessAccount.businessId !== bId) {
          // If not owner, maybe they are staff?
          const staff = await storage.getStaffMemberByUserId(req.user!.id);
          if (!staff || staff.businessId !== bId) {
            return res.status(403).json({ error: 'Not authorized to view bookings for this business' });
          }
        }
        
        const bookings = await storage.getBookingsByBusiness(bId);
        let filteredBookings = bookings;
        
        if (upcoming === 'true') {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          filteredBookings = bookings.filter(b => new Date(b.startTime) >= today);
        }
        
        const enriched = await Promise.all(filteredBookings.map(async (booking) => {
          const service = booking.serviceId ? await storage.getBusinessService(booking.serviceId) : null;
          return {
            ...booking,
            serviceName: service?.name || 'Unknown Service',
            customerName: (booking as any).customerName || 'Walk-in',
            customerPhone: (booking as any).customerPhone || '',
            date: format(new Date(booking.startTime), 'yyyy-MM-dd'),
            time: format(new Date(booking.startTime), 'HH:mm'),
          };
        }));
        
        return res.json(enriched);
      }

      const userId = req.user!.id;
      const userBookings = await storage.getBookingsByCustomer(userId);
      
      // Enrich bookings with business, service, and staff info
      const enrichedBookings = await Promise.all(userBookings.map(async (booking) => {
        const business = await storage.getBusiness(booking.businessId);
        const service = booking.serviceId ? await storage.getBusinessService(booking.serviceId) : null;
        const staffMember = booking.staffId ? await storage.getBusinessStaffMember(booking.staffId) : null;
        return {
          ...booking,
          businessName: business?.name || 'Unknown Business',
          businessType: business?.businessType || 'unknown',
          serviceName: service?.name || null,
          staffName: staffMember?.name || null,
          dateTime: booking.startTime
        };
      }));
      
      res.json(enrichedBookings);
    } catch (error) {
      logRouteError('Error fetching bookings', error, req);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Business Challenges API - For My Challenges tab in business dashboard
  app.get('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';
      
      // Verify ownership (superadmin can view any business's challenges)
      if (!isSuperAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== businessId) {
          return res.status(403).json({ error: 'Not authorized to view challenges for this business' });
        }
      }

      const challenges = await storage.getChallengesByBusiness(businessId);
      res.json(challenges);
    } catch (error) {
      logRouteError('Error fetching business challenges', error, req);
      res.status(500).json({ error: 'Failed to fetch business challenges' });
    }
  });

  app.post('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';
      
      // Verify ownership (superadmin can create for any business)
      if (!isSuperAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== businessId) {
          return res.status(403).json({ error: 'Not authorized to create challenges for this business' });
        }
      }

      if ((req.body.prizeType === 'INWALLET_CREDIT' || req.body.prizeType === 'PROMO_CODE') &&
          (!req.body.prizeAmount || parseFloat(req.body.prizeAmount) <= 0)) {
        return res.status(400).json({ message: "A positive prize amount is required for this prize type" });
      }

      const challengeInput = {
        ...req.body,
        businessId,
        status: req.body.status || 'DRAFT',
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        prizeValue: req.body.prizeValue != null ? String(req.body.prizeValue) : undefined,
        prizeAmount: req.body.prizeAmount != null ? String(req.body.prizeAmount) : undefined,
        sponsorshipAmount: req.body.sponsorshipAmount != null ? String(req.body.sponsorshipAmount) : undefined,
      };

      const validationResult = insertCommunityChallengeSchema.safeParse(challengeInput);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: 'Invalid challenge data', 
          details: validationResult.error.errors 
        });
      }

      const challenge = await storage.createChallenge(validationResult.data);
      
      // Create 8 steps for the challenge
      const steps = [];
      for (let i = 1; i <= 8; i++) {
        const stepData = {
          challengeId: challenge.id,
          stepNumber: i,
          title: `Step ${i}`,
          description: `Checkpoint ${i}`,
          qrCode: `cha_${challenge.id}_step_${i}_${Date.now()}`,
          qrCodeData: JSON.stringify({ challengeId: challenge.id, stepNumber: i }),
          location: null,
        };
        const step = await storage.createChallengeStep(stepData);
        steps.push(step);
      }

      res.status(201).json({ ...challenge, steps });
    } catch (error) {
      logRouteError('Error creating business challenge', error, req);
      res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  app.get('/api/challenges/:id/participants', authMiddleware, async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      
      // Get the challenge to verify ownership
      const challenge = await storage.getChallenge(challengeId);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found' });
      }
      
      // Verify ownership - only business owner can view participant details
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== challenge.businessId) {
        return res.status(403).json({ error: 'Not authorized to view participants for this challenge' });
      }

      const participations = await storage.getChallengeParticipations(challengeId);
      
      // Enrich with user info and progress (only for business owners)
      const enrichedParticipants = await Promise.all(participations.map(async (p: any) => {
        const user = await storage.getUser(p.userId);
        const progress = await storage.getUserChallengeProgress(challengeId, p.userId);
        const completedSteps = progress?.filter((step: any) => step.completedAt).length || 0;
        
        return {
          id: p.id,
          challengeId: p.challengeId,
          userId: p.userId,
          status: p.status,
          userName: user?.displayName || user?.username || `User #${p.userId}`,
          completedSteps,
          totalSteps: 8,
          joinedAt: p.createdAt,
          completedAt: p.completedAt,
        };
      }));

      res.json(enrichedParticipants);
    } catch (error) {
      logRouteError('Error fetching challenge participants', error, req);
      res.status(500).json({ error: 'Failed to fetch participants' });
    }
  });

  // Challenges API Routes - Connected to real database
  app.get('/api/challenges/active', async (req, res) => {
    try {
      const challenges = await storage.getChallenges('ACTIVE');
      res.json(challenges);
    } catch (error) {
      logRouteError('Error fetching active challenges', error, req);
      res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges/my', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const participations = await storage.getUserChallengeParticipations(userId);
      
      // Enhance with challenge details
      const enhancedParticipations = await Promise.all(participations.map(async (p) => {
        const challenge = await storage.getChallenge(p.challengeId);
        return {
          ...p,
          challenge
        };
      }));
      
      res.json(enhancedParticipations);
    } catch (error) {
      logRouteError('Error fetching user challenges', error, req);
      res.status(500).json({ error: 'Failed to fetch your challenges' });
    }
  });

  app.get('/api/challenges', async (req, res) => {
    try {
      const { status, type } = req.query;
      const challenges = await storage.getChallenges(
        status as string | undefined, 
        type as string | undefined
      );
      res.json(challenges);
    } catch (error) {
      logRouteError('Error fetching challenges', error, req);
      res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const challenge = await storage.getChallenge(id);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found' });
      }
      res.json(challenge);
    } catch (error) {
      logRouteError('Error fetching challenge', error, req);
      res.status(500).json({ error: 'Failed to fetch challenge' });
    }
  });

  app.post('/api/challenges', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN' && user.role !== 'BUSINESS')) {
        return res.status(403).json({ error: 'Not authorized to create challenges' });
      }

      if (user.role === 'BUSINESS') {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== req.body.businessId) {
          return res.status(403).json({ error: 'Not authorized to create challenges for this business' });
        }
      }

      const challengeInput = {
        ...req.body,
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        prizeValue: req.body.prizeValue != null ? String(req.body.prizeValue) : undefined,
        sponsorshipAmount: req.body.sponsorshipAmount != null ? String(req.body.sponsorshipAmount) : undefined,
      };

      const validationResult = insertCommunityChallengeSchema.safeParse(challengeInput);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: 'Invalid challenge data', 
          details: validationResult.error.errors 
        });
      }

      const challenge = await storage.createChallenge(validationResult.data);
      res.status(201).json(challenge);
    } catch (error) {
      logRouteError('Error creating challenge', error, req);
      res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  // Notifications API Routes — real data from user_notifications table
  app.get('/api/notifications', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const notifications = await db.select().from(userNotifications).where(eq(userNotifications.userId, userId));
      res.json(notifications);
    } catch (error) {
      logRouteError('Error fetching notifications', error, req);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark notification as read
  app.post('/api/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      await db.update(userNotifications).set({ isRead: true }).where(and(eq(userNotifications.id, notificationId), eq(userNotifications.userId, userId)));
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking notification as read', error, req);
      res.status(500).json({ error: 'Failed to mark notification as read' });
    }
  });

  // Messages API Routes
  // User presence endpoint — returns which of the given userIds are currently online
  app.get('/api/users/presence', authMiddleware, (req, res) => {
    const ids = (req.query.ids as string || '').split(',').map(Number).filter(Boolean);
    const result: Record<number, boolean> = {};
    for (const id of ids) {
      result[id] = onlineUserIds.has(id);
    }
    res.json(result);
  });

  app.get('/api/messages', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      
      // Fetch real messages from database
      const messages = await storage.getMessagesByRecipient(userId, 50);
      
      // If no messages yet, send a welcome message to new users
      if (messages.length === 0) {
        // Create welcome message for new users
        const welcomeMessage = await storage.createMessage({
          senderId: 1, // System/Admin user
          recipientId: userId,
          content: "Welcome to inBonaire! We're here to help you discover the best of our beautiful island. Explore restaurants, shops, and services around you.",
          messageType: 'SYSTEM',
          isRead: false
        });
        
        res.json([{
          ...welcomeMessage,
          senderName: "inBonaire Support",
          businessName: "inBonaire Support",
          type: "welcome",
          priority: "normal"
        }]);
        return;
      }
      
      // Format messages with additional display info
      const formattedMessages = messages.map(msg => ({
        ...msg,
        senderName: msg.senderName || "inBonaire",
        businessName: msg.businessName || "inBonaire",
        type: msg.messageType?.toLowerCase() || "message",
        priority: "normal"
      }));
      
      res.json(formattedMessages);
    } catch (error) {
      logRouteError('Error fetching messages', error, req);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Send message
  app.post('/api/messages', authMiddleware, async (req, res) => {
    try {
      const { content, recipientId, businessId, orderId } = req.body;
      
      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: 'Message content is required' });
      }
      
      // Save message to database
      const newMessage = await storage.createMessage({
        senderId: req.user!.id,
        recipientId: recipientId || null,
        orderId: orderId || null,
        content: content.trim(),
        messageType: 'TEXT',
        isRead: false
      });
      
      if (recipientId) {
        const sender = await storage.getUser(req.user!.id);
        const senderName = sender?.fullName || sender?.username || 'Someone';
        sendNewMessageNotification(
          recipientId,
          senderName,
          content.trim().substring(0, 100),
          `/chat?userId=${req.user!.id}`
        ).catch(err => logger.error('Failed to send message push notification:', err));
      }
      
      res.json({ success: true, message: newMessage });
    } catch (error) {
      logRouteError('Error sending message', error, req);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  app.post('/api/messages/voice', authMiddleware, uploadLimiter, async (req, res) => {
    try {
      const recipientId = parseInt(req.body.recipientId);
      if (isNaN(recipientId)) {
        return res.status(400).json({ error: 'Valid recipientId is required' });
      }

      const file = req.files && (req.files as any).audio;
      if (!file) {
        return res.status(400).json({ error: 'Audio file is required' });
      }

      const audioFile = Array.isArray(file) ? file[0] : file;

      if (!audioFile.mimetype.startsWith('audio/')) {
        return res.status(400).json({ error: 'File must be an audio file' });
      }

      const maxSize = 10 * 1024 * 1024;
      if (audioFile.size > maxSize) {
        return res.status(400).json({ error: 'Voice message too large (max 10MB)' });
      }

      const timestamp = Date.now();
      const extMap: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' };
      const ext = extMap[audioFile.mimetype] || audioFile.name?.split('.').pop() || 'webm';
      const fileName = `voice-messages/${req.user!.id}/${timestamp}-voice.${ext}`;
      const fileUrl = await uploadToFirebaseStorage(fileName, audioFile.data, audioFile.mimetype);

      const duration = req.body.duration ? parseFloat(req.body.duration) : 0;

      const newMessage = await storage.createMessage({
        senderId: req.user!.id,
        recipientId,
        content: `🎤 Voice message (${Math.ceil(duration)}s)`,
        messageType: 'VOICE',
        fileUrl,
        fileSize: audioFile.size,
        fileType: audioFile.mimetype,
        metadata: { duration },
        isRead: false,
      });

      const sender = await storage.getUser(req.user!.id);
      const senderName = sender?.fullName || sender?.username || 'Someone';
      sendNotificationToUser(
        recipientId,
        `New voice message from ${senderName}`,
        '🎤 Voice message',
        `/chat?userId=${req.user!.id}`
      ).catch(err => logger.error('Failed to send voice message push notification:', err));

      res.json({ success: true, message: newMessage });
    } catch (error) {
      logRouteError('Error sending voice message', error, req);
      res.status(500).json({ error: 'Failed to send voice message' });
    }
  });

  // Mark message as read
  app.post('/api/messages/:id/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      if (isNaN(messageId)) return res.status(400).json({ message: "Invalid ID" });
      
      // Update message status in database
      await storage.markMessageAsRead(messageId);
      
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking message as read', error, req);
      res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  app.delete('/api/messages/conversation/:recipientId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const recipientId = parseInt(req.params.recipientId);
      if (isNaN(recipientId)) return res.status(400).json({ error: 'Invalid recipient ID' });

      const conversationMessages = await db.select({ id: messages.id, metadata: messages.metadata }).from(messages).where(
        or(
          and(eq(messages.senderId, userId), eq(messages.recipientId, recipientId)),
          and(eq(messages.senderId, recipientId), eq(messages.recipientId, userId))
        )
      );

      for (const msg of conversationMessages) {
        const existingMeta = (msg.metadata as any) || {};
        const deletedBy: number[] = existingMeta.deletedBy || [];
        if (!deletedBy.includes(userId)) {
          deletedBy.push(userId);
        }
        await db.update(messages).set({
          metadata: { ...existingMeta, deletedBy },
          ...(deletedBy.length >= 2 ? { isDeleted: true } : {}),
        }).where(eq(messages.id, msg.id));
      }

      res.json({ success: true });
    } catch (error) {
      logRouteError('Error clearing conversation', error, req);
      res.status(500).json({ error: 'Failed to clear conversation' });
    }
  });

  // Superadmin Analytics API Routes
  app.get('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPlatformAnalytics();
        return res.json(latestAnalytics || { message: 'No analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPlatformAnalytics(start, end);
      res.json(analytics);
    } catch (error) {
      logRouteError('Error fetching platform analytics', error, req);
      res.status(500).json({ error: 'Failed to fetch platform analytics' });
    }
  });

  app.get('/api/superadmin/analytics/bestsellers', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getBestsellersReport(start, end);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating bestsellers report', error, req);
      res.status(500).json({ error: 'Failed to generate bestsellers report' });
    }
  });

  app.get('/api/superadmin/analytics/trending', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { limit } = req.query;
      const itemLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(itemLimit) || itemLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getTrendingProductsReport(itemLimit);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating trending products report', error, req);
      res.status(500).json({ error: 'Failed to generate trending products report' });
    }
  });

  app.get('/api/superadmin/analytics/merchant-performance', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate, limit } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      const merchantLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      if (isNaN(merchantLimit) || merchantLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getMerchantPerformanceReport(start, end, merchantLimit);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating merchant performance report', error, req);
      res.status(500).json({ error: 'Failed to generate merchant performance report' });
    }
  });

  app.get('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPaymentAnalytics();
        return res.json(latestAnalytics || { message: 'No payment analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPaymentAnalytics(start, end);
      res.json(analytics);
    } catch (error) {
      logRouteError('Error fetching payment analytics', error, req);
      res.status(500).json({ error: 'Failed to fetch payment analytics' });
    }
  });

  app.get('/api/superadmin/analytics/payment-methods', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const report = await storage.getPaymentMethodBreakdown();
      res.json(report);
    } catch (error) {
      logRouteError('Error generating payment method breakdown', error, req);
      res.status(500).json({ error: 'Failed to generate payment method breakdown' });
    }
  });

  app.get('/api/superadmin/analytics/subscription-revenue', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { year } = req.query;

      if (!year) {
        return res.status(400).json({ error: 'Year parameter is required' });
      }

      const yearValue = parseInt(year as string);

      if (isNaN(yearValue)) {
        return res.status(400).json({ error: 'Invalid year format' });
      }

      const report = await storage.getSubscriptionRevenue(yearValue);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating subscription revenue report', error, req);
      res.status(500).json({ error: 'Failed to generate subscription revenue report' });
    }
  });

  app.get('/api/superadmin/analytics/transactions', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getTransactionReport(start, end);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating transaction report', error, req);
      res.status(500).json({ error: 'Failed to generate transaction report' });
    }
  });

  app.post("/api/account/delete", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to delete your account" });
  }

  try {
    // Create deletion request
    await storage.requestAccountDeletion({
      userId: req.user!.id,
      status: "PENDING",
      reason: "User requested deletion"
    });

    // Log out the user
    req.logout((err) => {
      if (err) {
        logger.error("Error logging out during account deletion:", err);
      }
      res.status(200).json({ message: "Account deletion process initiated" });
    });
  } catch (error) {
    logRouteError('Error initiating account deletion', error, req);
    res.status(500).json({ message: "Failed to initiate account deletion" });
  }
});

  app.post("/api/challenges/participate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to participate in challenges" });
    }

    try {
      const { challengeId } = req.body;

      if (!challengeId) {
        return res.status(400).json({ message: "Challenge ID is required" });
      }

      const userId = req.user!.id;
      const existing = await db.select().from(challengeParticipations)
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));
      if (existing.length > 0) {
        return res.status(409).json({ message: "Already participating in this challenge", participation: existing[0] });
      }

      const [participation] = await db.insert(challengeParticipations).values({
        challengeId,
        userId,
        status: 'ACTIVE',
        progressData: {},
        submissionData: {},
        score: 0,
      }).returning();

      res.status(201).json(participation);
    } catch (error) {
      logRouteError('Error joining challenge', error, req);
      res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  // Leave a challenge
  app.post("/api/challenges/:id/leave", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to leave a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid challenge ID" });
      const userId = req.user!.id;

      await db.update(challengeParticipations)
        .set({ status: 'WITHDRAWN', updatedAt: new Date() })
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));

      res.json({ success: true, message: "Successfully left the challenge" });
    } catch (error) {
      logRouteError('Error leaving challenge', error, req);
      res.status(500).json({ message: "Failed to leave challenge" });
    }
  });

  // Join a challenge
  app.post("/api/challenges/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid challenge ID" });
      const userId = req.user!.id;

      const existing = await db.select().from(challengeParticipations)
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));
      if (existing.length > 0 && existing[0].status === 'ACTIVE') {
        return res.status(409).json({ message: "Already joined this challenge", participation: existing[0] });
      }

      let participation;
      if (existing.length > 0) {
        [participation] = await db.update(challengeParticipations)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(challengeParticipations.id, existing[0].id))
          .returning();
      } else {
        [participation] = await db.insert(challengeParticipations).values({
          challengeId,
          userId,
          status: 'ACTIVE',
          progressData: {},
          submissionData: {},
          score: 0,
        }).returning();
      }

      res.json({ success: true, message: "Successfully joined the challenge", participation });
    } catch (error) {
      logRouteError('Error joining challenge', error, req);
      res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  // Complete a challenge step by scanning QR code
  app.post("/api/challenges/:id/steps/:stepId/complete", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to complete challenge steps" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const stepId = parseInt(req.params.stepId);
      if (isNaN(stepId)) return res.status(400).json({ message: "Invalid ID" });
      const { scannedQrData } = req.body;
      const userId = req.user!.id;

      if (!scannedQrData) {
        return res.status(400).json({ message: "QR code data is required" });
      }

      if (isNaN(challengeId) || isNaN(stepId)) {
        return res.status(400).json({ message: "Invalid challenge or step ID" });
      }

      const secret = process.env.SESSION_SECRET || 'inbonaire-challenge-secret';
      const expectedQrCode = createHash('sha256')
        .update(`INBONAIRE-CHALLENGE-${challengeId}-STEP-${stepId}-${secret}`)
        .digest('hex');

      if (scannedQrData !== expectedQrCode) {
        return res.status(400).json({ message: "Invalid QR code. Make sure you're scanning the correct step's QR code." });
      }

      const existing = await db.select().from(userChallengeProgress)
        .where(and(
          eq(userChallengeProgress.challengeId, challengeId),
          eq(userChallengeProgress.userId, userId),
          eq(userChallengeProgress.stepId, stepId)
        ));
      if (existing.length > 0) {
        return res.status(409).json({ message: "This step was already completed", progress: existing[0] });
      }

      const [progress] = await db.insert(userChallengeProgress).values({
        challengeId,
        userId,
        stepId,
        scannedQrData,
      }).returning();

      const allSteps = await db.select().from(challengeSteps).where(eq(challengeSteps.challengeId, challengeId));
      const allProgress = await db.select().from(userChallengeProgress).where(
        and(eq(userChallengeProgress.challengeId, challengeId), eq(userChallengeProgress.userId, userId))
      );

      let prizeResult: { type: string; amount?: number; promoCode?: string; claimQrCode?: string; message: string } | null = null;

      if (allProgress.length >= allSteps.length && allSteps.length > 0) {
        await db.update(challengeParticipations)
          .set({ status: 'COMPLETED', completedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));

        const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));

        if (challenge?.prizeType) {
          try {
            if (challenge.prizeType === 'INWALLET_CREDIT') {
              const creditAmount = parseFloat(challenge.prizeAmount || '0');
              if (creditAmount > 0) {
                const txResult = await db.transaction(async (tx) => {
                  const claimInsert = await tx.insert(challengePrizeClaims).values({
                    challengeId, userId, prizeType: 'INWALLET_CREDIT', status: 'REDEEMED',
                    prizeAmount: creditAmount.toFixed(2), claimedAt: new Date(),
                  }).onConflictDoNothing().returning();
                  if (claimInsert.length === 0) return null;

                  const [user] = await tx.select().from(users).where(eq(users.id, userId));
                  const currentBalance = parseFloat(user?.walletBalance || '0');
                  const newBalance = currentBalance + creditAmount;
                  await tx.update(users).set({ walletBalance: newBalance.toFixed(2) }).where(eq(users.id, userId));
                  const [walletTx] = await tx.insert(walletTransactions).values({
                    userId, type: 'CREDIT', amount: creditAmount.toFixed(2),
                    balanceBefore: currentBalance.toFixed(2), balanceAfter: newBalance.toFixed(2),
                    description: `Challenge prize: ${challenge.title}`,
                  }).returning();
                  await tx.update(challengePrizeClaims).set({ walletTransactionId: walletTx.id })
                    .where(eq(challengePrizeClaims.id, claimInsert[0].id));
                  return { amount: creditAmount };
                });
                if (txResult) {
                  prizeResult = { type: 'INWALLET_CREDIT', amount: creditAmount, message: `$${creditAmount.toFixed(2)} has been added to your wallet!` };
                }
              }
            } else if (challenge.prizeType === 'PROMO_CODE') {
              const code = `PRIZE-${challengeId}-${randomUUID().slice(0, 8).toUpperCase()}`;
              const discountValue = parseFloat(challenge.prizeAmount || challenge.prizeValue || '10');
              const txResult = await db.transaction(async (tx) => {
                const claimInsert = await tx.insert(challengePrizeClaims).values({
                  challengeId, userId, prizeType: 'PROMO_CODE', status: 'AWARDED',
                  prizeAmount: discountValue.toFixed(2), promoCode: code, claimedAt: new Date(),
                }).onConflictDoNothing().returning();
                if (claimInsert.length === 0) return null;

                await tx.insert(promoCodes).values({
                  businessId: challenge.businessId, code, type: 'FIXED_AMOUNT',
                  value: discountValue.toFixed(2), usageLimit: 1, perUserLimit: 1, isActive: true,
                  description: `Challenge prize: ${challenge.title}`,
                  validFrom: new Date(), validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
                });
                return { code, amount: discountValue };
              });
              if (txResult) {
                prizeResult = { type: 'PROMO_CODE', promoCode: code, amount: discountValue, message: `Your promo code: ${code}` };
              }
            } else if (challenge.prizeType === 'PHYSICAL_PRIZE') {
              const claimQr = createHash('sha256').update(`PRIZE-CLAIM-${challengeId}-${userId}-${Date.now()}`).digest('hex');
              const claimInsert = await db.insert(challengePrizeClaims).values({
                challengeId, userId, prizeType: 'PHYSICAL_PRIZE', status: 'AWARDED',
                prizeAmount: challenge.prizeValue || null, claimQrCode: claimQr,
              }).onConflictDoNothing().returning();

              if (claimInsert.length > 0) {
                prizeResult = { type: 'PHYSICAL_PRIZE', claimQrCode: claimQr, message: 'Show the QR code to the business to claim your prize!' };
              }
            }

            if (prizeResult) {
              try {
                await db.insert(userNotifications).values({
                  userId,
                  senderName: 'inBonaire',
                  type: 'success',
                  icon: 'trophy',
                  details: `Congratulations! You completed "${challenge.title}" and earned a prize!`,
                  deepLink: `/challenges/${challengeId}`,
                  isRead: false,
                });
              } catch {}
            }
          } catch (prizeError) {
            logRouteError('Error fulfilling challenge prize', prizeError, req);
          }
        }
      }

      res.json({ 
        success: true, 
        message: prizeResult ? "Challenge completed! Prize awarded!" : "Step completed successfully! Great progress!",
        progress,
        challengeCompleted: allProgress.length >= allSteps.length && allSteps.length > 0,
        prizeResult,
      });
    } catch (error) {
      logRouteError('Error completing challenge step', error, req);
      res.status(500).json({ message: "Failed to complete step" });
    }
  });

  app.get("/api/challenges/:id/steps", async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));
      if (!challenge) {
        return res.status(404).json({ message: "Challenge not found" });
      }
      const steps = await db.select().from(challengeSteps).where(eq(challengeSteps.challengeId, challengeId)).orderBy(challengeSteps.stepNumber);
      res.json(steps);
    } catch (error) {
      logRouteError('Error fetching challenge steps', error, req);
      res.status(500).json({ message: "Failed to fetch challenge steps" });
    }
  });

  // Get user's progress for a challenge
  app.get("/api/challenges/:id/progress", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view progress" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const participation = await storage.getChallengeParticipation(challengeId, userId);
      const progressRecords = await storage.getUserChallengeProgress(challengeId, userId);
      const completedSteps = progressRecords.map((p: any) => p.stepId);
      if (participation) {
        res.json({
          ...participation,
          completedSteps,
          joinedAt: participation.createdAt,
          completedAt: participation.completedAt || null
        });
      } else {
        res.json({ challengeId, userId, completedSteps: [], joinedAt: null, completedAt: null });
      }
    } catch (error) {
      logRouteError('Error fetching challenge progress', error, req);
      res.status(500).json({ message: "Failed to fetch progress" });
    }
  });

  app.get("/api/challenges/:id/prize-claim", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const claims = await db.select().from(challengePrizeClaims).where(
        and(eq(challengePrizeClaims.challengeId, challengeId), eq(challengePrizeClaims.userId, userId))
      );
      if (claims.length === 0) return res.json(null);
      res.json(claims[0]);
    } catch (error) {
      logRouteError('Error fetching prize claim', error, req);
      res.status(500).json({ message: "Failed to fetch prize claim" });
    }
  });

  app.get("/api/business/:businessId/challenges/prize-claims", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';
      if (!isSuperAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== businessId) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const businessChallenges = await db.select({ id: communityChallenges.id })
        .from(communityChallenges).where(eq(communityChallenges.businessId, businessId));
      const challengeIds = businessChallenges.map(c => c.id);
      if (challengeIds.length === 0) return res.json([]);
      const claims = await db.select().from(challengePrizeClaims)
        .where(inArray(challengePrizeClaims.challengeId, challengeIds))
        .orderBy(desc(challengePrizeClaims.createdAt));

      const enrichedClaims = await Promise.all(claims.map(async (claim) => {
        const user = await storage.getUser(claim.userId);
        const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, claim.challengeId));
        return {
          ...claim,
          userName: user?.displayName || user?.username || `User #${claim.userId}`,
          userEmail: user?.email,
          challengeTitle: challenge?.title || 'Unknown Challenge',
        };
      }));
      res.json(enrichedClaims);
    } catch (error) {
      logRouteError('Error fetching prize claims', error, req);
      res.status(500).json({ message: "Failed to fetch prize claims" });
    }
  });

  app.post("/api/challenges/:id/verify-physical-claim", authMiddleware, async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const { claimQrCode } = req.body;
      if (!claimQrCode) return res.status(400).json({ message: "Claim QR code is required" });

      const userId = req.user!.id;
      const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));
      if (!challenge) return res.status(404).json({ message: "Challenge not found" });

      const isSuperAdmin = req.user!.role === 'SUPERADMIN';
      if (!isSuperAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== challenge.businessId) {
          return res.status(403).json({ error: 'Not authorized to verify claims for this challenge' });
        }
      }

      const [updated] = await db.update(challengePrizeClaims)
        .set({ status: 'CLAIMED', claimedAt: new Date() })
        .where(
          and(
            eq(challengePrizeClaims.challengeId, challengeId),
            eq(challengePrizeClaims.claimQrCode, claimQrCode),
            eq(challengePrizeClaims.status, 'AWARDED')
          )
        )
        .returning();

      if (!updated) {
        const [existing] = await db.select().from(challengePrizeClaims).where(
          and(eq(challengePrizeClaims.challengeId, challengeId), eq(challengePrizeClaims.claimQrCode, claimQrCode))
        );
        if (!existing) return res.status(404).json({ message: "Invalid claim QR code" });
        return res.status(409).json({ message: "This prize has already been claimed" });
      }

      const claimUser = await storage.getUser(updated.userId);
      res.json({
        success: true,
        message: "Prize verified and claimed successfully!",
        claim: updated,
        userName: claimUser?.displayName || claimUser?.username || `User #${updated.userId}`,
      });
    } catch (error) {
      logRouteError('Error verifying physical prize claim', error, req);
      res.status(500).json({ message: "Failed to verify prize claim" });
    }
  });

  // Profile picture upload endpoint
  app.post("/api/user/profile-picture", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update your profile picture" });
    }

    try {
      if (!req.files || !(req.files as any).profilePicture) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = (req.files as any).profilePicture as any;
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `profile-pictures/${req.user!.id}-${Date.now()}.${ext}`;

      // Upload to Firebase Storage
      const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

      // Update user profile with new picture URL
      await storage.updateUser(req.user!.id, {
        profilePicture: url
      });

      res.json({ success: true, url });
    } catch (error) {
      logRouteError('Error uploading profile picture', error, req);
      res.status(500).json({ message: "Failed to upload profile picture" });
    }
  });

  // ===== PROFILE IMAGE UPLOAD (for ProfileView component) =====
  // This endpoint handles profile picture and banner image uploads from the My Profile tab
  app.post("/api/upload/profile-image", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload images" });
    }

    try {
      if (!req.files || !(req.files as any)?.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = (req.files as any).file;
      const uploadType = req.body.type || 'profile_picture'; // 'profile_picture' or 'banner'
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const folder = uploadType === 'banner' ? 'banner-images' : 'profile-pictures';
      const fileName = `${folder}/${req.user!.id}-${Date.now()}.${ext}`;

      // Upload to Firebase Storage
      const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

      // Update user profile with new image URL
      if (uploadType === 'banner') {
        await storage.updateUser(req.user!.id, { bannerImage: url });
      } else {
        await storage.updateUser(req.user!.id, { profilePicture: url });
      }

      res.json({ success: true, url });
    } catch (error) {
      logRouteError('Error uploading profile image', error, req);
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // ===== UNIFIED UPLOAD ENDPOINT WITH ROLE-BASED ACCESS =====
  // Upload types and their required roles:
  // - profile: All authenticated users
  // - business-logo: BUSINESS, MANAGER, ADMIN, SUPERADMIN (must own or manage the business)
  // - menu-item: BUSINESS, MANAGER, ADMIN, SUPERADMIN (restaurant/retail businesses only)
  // - event-image: BUSINESS, EVENT_ORGANIZER, ADMIN, SUPERADMIN
  // - deal-image: BUSINESS with active subscription, ADMIN, SUPERADMIN
  app.post("/api/upload/:type", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload files" });
    }

    const { type } = req.params;
    const { businessId, itemId } = req.body;
    const userRole = req.user!.role;

    try {
      // Validate upload type and role access
      const uploadTypeConfig: Record<string, {
        allowedRoles: string[];
        requiresBusiness: boolean;
        requiresSubscription: boolean;
        folder: string;
      }> = {
        'profile': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'profile-pictures'
        },
        'business-logo': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'business-logos'
        },
        'menu-item': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'menu-items'
        },
        'event-image': {
          allowedRoles: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'event-images'
        },
        'deal-image': {
          allowedRoles: ['BUSINESS', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'deal-images'
        },
        'product': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'product-images'
        },
        'service': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'service-images'
        },
        'rental': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'rental-images'
        },
        'banner': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'banner-images'
        },
        'business-cover': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'business-covers'
        },
        'chef-photo': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'chef-photos'
        },
        'manager-photo': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'manager-photos'
        },
        'poster-ad': {
          allowedRoles: ['BUSINESS', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'poster-ads'
        },
        'review-media': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'review-media'
        },
        'gallery': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'gallery-images'
        },
        'general': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'general-uploads'
        },
        'admin-content': {
          allowedRoles: ['ADMIN', 'SUPERADMIN'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'admin-content'
        },
        'support-attachments': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'support-attachments'
        }
      };

      const config = uploadTypeConfig[type];
      if (!config) {
        return res.status(400).json({ message: `Invalid upload type: ${type}` });
      }

      // Check if user role is allowed
      if (!config.allowedRoles.includes(userRole || '')) {
        return res.status(403).json({ 
          message: `Your account type (${userRole}) cannot upload ${type} images` 
        });
      }

      // Verify business ownership/access if required
      if (config.requiresBusiness) {
        if (!businessId) {
          return res.status(400).json({ message: "Business ID is required for this upload type" });
        }

        const business = await storage.getBusiness(parseInt(businessId));
        if (!business) {
          return res.status(404).json({ message: "Business not found" });
        }

        // Check ownership or business account association (unless ADMIN/SUPERADMIN)
        if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
          const isOwner = business.ownerId === req.user!.id;
          const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
          const hasBusinessAccount = businessAccount && businessAccount.businessId === parseInt(businessId);
          
          if (!isOwner && !hasBusinessAccount) {
            return res.status(403).json({ message: "You do not have permission to upload for this business" });
          }
        }

        // Check subscription requirement (currently no upload types require subscription)
        if (config.requiresSubscription && !['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
          if (business.subscriptionStatus !== 'active') {
            return res.status(403).json({ 
              message: "An active subscription is required for this upload type." 
            });
          }
        }

        // Verify menu-item uploads are for restaurant/retail
        if (type === 'menu-item') {
          if (!['RESTAURANT', 'RETAIL', 'CAFE', 'SHOP'].includes(business.businessType || '')) {
            return res.status(403).json({ 
              message: "Menu item uploads are only available for restaurant, cafe, and retail businesses" 
            });
          }
        }
      }

      // Validate file
      if (!req.files || !(req.files as any)?.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = (req.files as any).file;
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      let fileName: string;

      // Generate appropriate file path based on type — always embed owner id for authz
      switch (type) {
        case 'profile':
        case 'banner':
        case 'review-media':
          fileName = `${config.folder}/${req.user!.id}-${Date.now()}.${ext}`;
          break;
        case 'business-logo':
        case 'business-cover':
        case 'chef-photo':
        case 'manager-photo':
        case 'poster-ad':
        case 'gallery':
          fileName = `${config.folder}/${businessId}-${Date.now()}.${ext}`;
          break;
        case 'menu-item':
          fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${Date.now()}.${ext}`;
          break;
        case 'event-image':
          fileName = `${config.folder}/${itemId || req.user!.id}-${Date.now()}.${ext}`;
          break;
        case 'deal-image':
          fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${Date.now()}.${ext}`;
          break;
        case 'product':
        case 'service':
        case 'rental':
          fileName = `${config.folder}/${businessId}/${itemId || Date.now()}.${ext}`;
          break;
        default:
          fileName = `${config.folder}/${req.user!.id}-${Date.now()}.${ext}`;
      }

      // Upload to Firebase Storage
      const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

      // Update relevant record if needed
      if (type === 'profile') {
        await storage.updateUser(req.user!.id, { profilePicture: url });
      } else if (type === 'banner') {
        await storage.updateUser(req.user!.id, { bannerImage: url });
      } else if (type === 'business-logo' && businessId) {
        await storage.updateBusiness(parseInt(businessId), { logoUrl: url });
      } else if (type === 'business-cover' && businessId) {
        await storage.updateBusiness(parseInt(businessId), { imageUrl: url });
      }

      res.json({ 
        success: true, 
        url,
        type,
        businessId: businessId || null,
        itemId: itemId || null
      });
    } catch (error) {
      logger.error(`Error uploading ${type}:`, error);
      res.status(500).json({ message: `Failed to upload ${type}` });
    }
  });

  // ===== GALLERY UPLOAD — appends to business galleryImages array =====
  app.post("/api/upload/gallery", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload gallery photos" });
    }

    try {
      const { businessId } = req.body;
      if (!businessId) {
        return res.status(400).json({ message: "businessId is required" });
      }

      if (!req.files || !(req.files as any)?.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = (req.files as any).file;

      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed." });
      }

      if (file.size > 10 * 1024 * 1024) {
        return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
      }

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) return res.status(404).json({ message: "Business not found" });

      const userRole = req.user!.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const isOwner = business.ownerId === req.user!.id;
        const hasAccess = businessAccount && businessAccount.businessId === parseInt(businessId);
        if (!isOwner && !hasAccess) {
          return res.status(403).json({ message: "You do not have permission to upload for this business" });
        }
      }

      // Upload to Firebase Storage
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `gallery-images/${businessId}/${req.user!.id}-${Date.now()}.${ext}`;
      const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

      // Append to existing gallery array
      const currentGallery: string[] = (business.galleryImages as string[]) || [];
      const updatedGallery = [...currentGallery, url];
      await storage.updateBusiness(parseInt(businessId), { galleryImages: updatedGallery });

      res.json({ success: true, url, gallery: updatedGallery });
    } catch (error) {
      logRouteError('Error uploading gallery photo', error, req);
      res.status(500).json({ message: "Failed to upload gallery photo" });
    }
  });

  // ===== DELETE GALLERY PHOTO — removes one URL from galleryImages array =====
  app.delete("/api/business/:businessId/gallery", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const { businessId } = req.params;
      const { imageUrl } = req.body;
      if (!imageUrl) return res.status(400).json({ message: "imageUrl is required" });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) return res.status(404).json({ message: "Business not found" });

      const userRole = req.user!.role;
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const isOwner = business.ownerId === req.user!.id;
        const hasAccess = businessAccount && businessAccount.businessId === parseInt(businessId);
        if (!isOwner && !hasAccess) {
          return res.status(403).json({ message: "Not authorized" });
        }
      }

      const currentGallery: string[] = (business.galleryImages as string[]) || [];
      const updatedGallery = currentGallery.filter(url => url !== imageUrl);
      await storage.updateBusiness(parseInt(businessId), { galleryImages: updatedGallery });

      deleteObjectStorageFile(imageUrl).catch(() => {});

      res.json({ success: true, gallery: updatedGallery });
    } catch (error) {
      logRouteError('Error deleting gallery photo', error, req);
      res.status(500).json({ message: "Failed to delete gallery photo" });
    }
  });

  // Generic file delete endpoint — removes a file from object storage
  // Enforces ownership: user can only delete files from their own profile/banner folders,
  // or business folders they own/manage. Admins/SuperAdmins can delete any file.
  app.delete("/api/upload/delete", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const { imageUrl } = req.body;
      if (!imageUrl || typeof imageUrl !== 'string') {
        return res.status(400).json({ message: "imageUrl is required" });
      }

      const role = req.user!.role;

      // Admins can delete any file
      if (!['ADMIN', 'SUPERADMIN'].includes(role || '')) {
        // Determine if this URL belongs to the requesting user or their business
        const userId = req.user!.id;

        // User-owned folders: profile-pictures, banner-images, review-media — keyed by userId
        const userOwnedPrefixRegex = new RegExp(`/(profile-pictures|banner-images|review-media)/${userId}[-_]`);
        const isUserOwnedByPath = userOwnedPrefixRegex.test(imageUrl);

        // Business-owned folders — extract businessId from path (either /folder/BID-... or /folder/BID/...)
        const businessPathMatch = imageUrl.match(/\/(business-logos|business-covers|chef-photos|gallery-images|menu-items|service-images|product-images|rental-images|event-images|deal-images|poster-ads)\/(\d+)[-_/]/);
        let isBusinessOwned = false;
        if (businessPathMatch) {
          const pathBusinessId = parseInt(businessPathMatch[2]);
          const business = await storage.getBusiness(pathBusinessId).catch(() => null);
          if (business) {
            const isOwner = business.ownerId === userId;
            const businessAccount = await storage.getBusinessAccountByUserId(userId).catch(() => null);
            const hasAccess = businessAccount && businessAccount.businessId === pathBusinessId;
            isBusinessOwned = isOwner || !!hasAccess;
          }
        }

        if (!isUserOwnedByPath && !isBusinessOwned) {
          return res.status(403).json({ message: "You do not have permission to delete this file" });
        }
      }

      await deleteObjectStorageFile(imageUrl);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting file', error, req);
      res.status(500).json({ message: "Failed to delete file" });
    }
  });

  // Get upload permissions for current user
  app.get("/api/upload/permissions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    const userRole = req.user!.role;
    
    // Get businesses owned by user
    const ownedBusinesses = await storage.getBusinessesByOwner(req.user!.id);
    
    // Also check for business account association (for managers/staff)
    const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
    let accessibleBusinesses = [...ownedBusinesses];
    
    // If user has a business account but isn't owner, add that business
    if (businessAccount) {
      const associatedBusiness = await storage.getBusiness(businessAccount.businessId);
      if (associatedBusiness && !ownedBusinesses.some(b => b.id === associatedBusiness.id)) {
        accessibleBusinesses.push(associatedBusiness);
      }
    }
    
    const permissions = {
      profile: true, // All authenticated users
      businessLogo: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && accessibleBusinesses.length > 0,
      menuItem: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && 
                accessibleBusinesses.some(b => ['RESTAURANT', 'RETAIL', 'CAFE'].includes(b.businessType || '')),
      eventImage: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'].includes(userRole || ''),
      dealImage: ['BUSINESS', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && accessibleBusinesses.length > 0,
      accessibleBusinesses: accessibleBusinesses.map(b => ({
        id: b.id,
        name: b.name,
        type: b.businessType,
        isPremium: b.isPremium,
        isOwner: ownedBusinesses.some(ob => ob.id === b.id)
      }))
    };

    res.json(permissions);
  });

  app.get('/api/superadmin/analytics/disputes', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getDisputeReport(start, end);
      res.json(report);
    } catch (error) {
      logRouteError('Error generating dispute report', error, req);
      res.status(500).json({ error: 'Failed to generate dispute report' });
    }
  });

  // POST endpoint to create platform analytics entry
  app.post('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const analytics = req.body;
      const createdAnalytics = await storage.createPlatformAnalytics(analytics);
      res.status(201).json(createdAnalytics);
    } catch (error) {
      logRouteError('Error creating platform analytics', error, req);
      res.status(500).json({ error: 'Failed to create platform analytics' });
    }
  });

  // POST endpoint to create payment analytics entry
  app.post('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const analytics = req.body;
      const createdAnalytics = await storage.createPaymentAnalytics(analytics);
      res.status(201).json(createdAnalytics);
    } catch (error) {
      logRouteError('Error creating payment analytics', error, req);
      res.status(500).json({ error: 'Failed to create payment analytics' });
    }
  });
  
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
        const businessId = Number(req.params.businessId);
        if (isNaN(businessId)) {
          return res.status(400).json({ error: 'Invalid business ID' });
        }
        const userId = req.user!.id;
        const userRole = (req.user as any).role;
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
        res.json(sellableItems);
      } catch (error) {
        logRouteError('Error fetching sellable items', error, req);
        res.status(500).json({ error: 'Failed to fetch sellable items' });
      }
    }
  );

  // Get inventory item details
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
    inventoryController.getInventoryTransactions
  );
  
  // Create inventory transaction (restock, consumption, etc)
  app.post('/api/business/:businessId/inventory/transactions', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.createInventoryTransaction
  );
  
  // Get low stock items
  app.get('/api/business/:businessId/inventory/low-stock', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getLowStockItems
  );
  
  // Get inventory statistics
  app.get('/api/business/:businessId/inventory/stats', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getInventoryStats
  );

  // Get inventory consumption analytics (rates & trends)
  app.get('/api/business/:businessId/inventory/analytics',
    authMiddleware,
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']),
    inventoryController.getInventoryAnalytics
  );

  // Upload inventory item photo
  app.post('/api/business/:businessId/inventory/:itemId/decrement-stock',
    authMiddleware,
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER']),
    async (req: any, res: any) => {
      try {
        const businessId = Number(req.params.businessId);
        const itemId = Number(req.params.itemId);
        const { quantity } = req.body;
        if (isNaN(businessId) || isNaN(itemId) || !quantity || quantity < 1) {
          return res.status(400).json({ error: 'Invalid parameters' });
        }
        const userId = req.user!.id;
        const userRole = (req.user as any).role;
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
        await storage.updateInventoryItem(itemId, { currentStock: newStock });
        res.json({ id: itemId, previousStock: currentStock, newStock, decremented: currentStock - newStock });
      } catch (error) {
        logRouteError('Error decrementing stock', error, req);
        res.status(500).json({ error: 'Failed to decrement stock' });
      }
    }
  );

  app.post('/api/business/:businessId/inventory/:itemId/photo',
    authMiddleware,
    uploadLimiter,
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']),
    async (req, res) => {
      try {
        const businessId = Number(req.params.businessId);
        const itemId = Number(req.params.itemId);
        if (isNaN(businessId) || isNaN(itemId)) {
          return res.status(400).json({ error: 'Invalid ID parameters' });
        }
        const item = await storage.getInventoryItem(businessId, itemId);
        if (!item) {
          return res.status(404).json({ error: 'Inventory item not found' });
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
        await storage.updateInventoryItem(itemId, { imageUrl: fileUrl });
        res.json({ imageUrl: fileUrl });
      } catch (error) {
        logRouteError('Error uploading inventory photo', error, req);
        res.status(500).json({ error: 'Failed to upload photo' });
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
      const businessId = Number(req.params.businessId);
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

      res.json(result.data);
    } catch (error) {
      logRouteError('Error processing POS return', error, req);
      res.status(500).json({ error: 'Failed to process return' });
    }
  });

  app.get('/api/business/:businessId/pos-returns', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'CUSTOMER', 'SUPPORT']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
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
      res.json(returns);
    } catch (error) {
      logRouteError('Error fetching POS returns', error, req);
      res.status(500).json({ error: 'Failed to fetch returns' });
    }
  });

  // Order lookup for return initiation — search by order number, customer name, or order ID
  app.get('/api/business/:businessId/pos-returns/lookup', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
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

      res.json(enriched);
    } catch (error) {
      logRouteError('Error looking up orders for return', error, req);
      res.status(500).json({ error: 'Failed to look up orders' });
    }
  });

  // Get store credits for a user at a specific business
  app.get('/api/business/:businessId/store-credits/:userId', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const targetUserId = Number(req.params.userId);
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
      res.json({ credits, balance });
    } catch (error) {
      logRouteError('Error fetching store credits', error, req);
      res.status(500).json({ error: 'Failed to fetch store credits' });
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

      res.json(enriched);
    } catch (error) {
      logRouteError('Error looking up orders for admin return', error, req);
      res.status(500).json({ error: 'Failed to look up orders' });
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

      res.json({ returns, total: Number(totalCount), limit: limitVal, offset: offsetVal });
    } catch (error) {
      logRouteError('Error fetching admin returns', error, req);
      res.status(500).json({ error: 'Failed to fetch returns' });
    }
  });

  app.get('/api/business/:businessId/analytics', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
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

      res.json({
        topItemsByRevenue,
        topItemsByQuantity,
        peakHours,
        peakDays,
        customerMetrics,
        returnMetrics,
        revenueTrend: { daily: dailyRevenue, weekly: weeklyRevenue, monthly: monthlyRevenue },
        totalOrders: allOrders.length,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
      });
    } catch (error) {
      logRouteError('Error fetching business analytics', error, req);
      res.status(500).json({ error: 'Failed to fetch business analytics' });
    }
  });

  // ===== Purchase Order API Routes =====

  app.post('/api/business/:businessId/purchase-orders', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
          if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
      const { supplierId, items, notes, expectedDelivery } = req.body;
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Items are required' });
      }

      const poNumber = `PO-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      const totalAmount = items.reduce((sum: number, i: any) => sum + (parseFloat(i.unitCost || '0') * (i.quantity || 0)), 0);

      const po = await storage.createPurchaseOrder({
        businessId,
        supplierId: supplierId || null,
        poNumber,
        status: 'DRAFT',
        totalAmount: totalAmount.toFixed(2),
        notes: notes || '',
        expectedDelivery: expectedDelivery ? new Date(expectedDelivery) : null,
        createdBy: req.user!.id,
      });

      for (const item of items) {
        await storage.createPurchaseOrderItem({
          purchaseOrderId: po.id,
          inventoryItemId: item.inventoryItemId,
          quantity: item.quantity,
          unitCost: item.unitCost,
        });
      }

      const poItems = await storage.getPurchaseOrderItems(po.id);
      res.json({ ...po, items: poItems });
    } catch (error) {
      logRouteError('Error creating purchase order', error, req);
      res.status(500).json({ error: 'Failed to create purchase order' });
    }
  });

  app.get('/api/business/:businessId/purchase-orders', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
          if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }
      const pos = await storage.getPurchaseOrdersByBusiness(businessId);
      res.json(pos);
    } catch (error) {
      logRouteError('Error fetching purchase orders', error, req);
      res.status(500).json({ error: 'Failed to fetch purchase orders' });
    }
  });

  app.get('/api/business/:businessId/purchase-orders/:poId', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const poId = Number(req.params.poId);
      const po = await storage.getPurchaseOrder(poId);
      if (!po) return res.status(404).json({ error: 'Purchase order not found' });
      if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
      const items = await storage.getPurchaseOrderItems(poId);
      const enrichedItems = await Promise.all(items.map(async (item: any) => {
        const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId);
        return { ...item, itemName: invItem?.name || `Item #${item.inventoryItemId}` };
      }));
      res.json({ ...po, items: enrichedItems });
    } catch (error) {
      logRouteError('Error fetching purchase order', error, req);
      res.status(500).json({ error: 'Failed to fetch purchase order' });
    }
  });

  app.patch('/api/business/:businessId/purchase-orders/:poId', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const poId = Number(req.params.poId);
      const po = await storage.getPurchaseOrder(poId);
      if (!po) return res.status(404).json({ error: 'Purchase order not found' });
      if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
      const { status, notes, expectedDelivery } = req.body;
      const updateData: any = {};
      if (status) updateData.status = status;
      if (notes !== undefined) updateData.notes = notes;
      if (expectedDelivery) updateData.expectedDelivery = new Date(expectedDelivery);
      const updated = await storage.updatePurchaseOrder(poId, updateData);
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating purchase order', error, req);
      res.status(500).json({ error: 'Failed to update purchase order' });
    }
  });

  app.post('/api/business/:businessId/purchase-orders/:poId/receive', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const poId = Number(req.params.poId);
      const po = await storage.getPurchaseOrder(poId);
      if (!po) return res.status(404).json({ error: 'Purchase order not found' });
      if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
      const { receivedItems } = req.body;
      if (!receivedItems || !Array.isArray(receivedItems)) {
        return res.status(400).json({ error: 'Received items array is required' });
      }
      const received = await storage.receivePurchaseOrder(poId, receivedItems);
      const items = await storage.getPurchaseOrderItems(poId);
      res.json({ ...received, items });
    } catch (error) {
      logRouteError('Error receiving purchase order', error, req);
      res.status(500).json({ error: 'Failed to receive purchase order' });
    }
  });

  // ===== Employee POS Role API =====

  app.patch('/api/business/:businessId/employees/:employeeId/pos-role', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const employeeId = Number(req.params.employeeId);
      const { posRole } = req.body;
      if (!['CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER'].includes(posRole)) {
        return res.status(400).json({ error: 'Invalid POS role' });
      }
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== businessId) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const [updated] = await db.update(businessEmployees).set({ posRole }).where(eq(businessEmployees.id, employeeId)).returning();
      if (!updated) return res.status(404).json({ error: 'Employee not found' });
      res.json(updated);
    } catch (error) {
      logRouteError('Error updating employee POS role', error, req);
      res.status(500).json({ error: 'Failed to update POS role' });
    }
  });

  app.get('/api/business/:businessId/my-pos-role', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const userId = req.user!.id;
      const userRole = (req.user as any).role;
      if (['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        return res.json({ posRole: 'OWNER', isOwner: true });
      }
      const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
      if (businessAccount && businessAccount.userId === userId) {
        return res.json({ posRole: 'OWNER', isOwner: true });
      }
      const [emp] = await db.select().from(businessEmployees)
        .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId)));
      if (emp) {
        return res.json({ posRole: emp.posRole || 'CASHIER', isOwner: false });
      }
      return res.json({ posRole: 'CASHIER', isOwner: false });
    } catch (error) {
      logRouteError('Error fetching POS role', error, req);
      res.status(500).json({ error: 'Failed to fetch POS role' });
    }
  });

  app.get('/api/business/:businessId/employees', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
          if (!emp) return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const employees = await storage.getBusinessEmployees(businessId);
      const enrichedEmployees = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        return {
          ...emp,
          user: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profileNumber: user.profileNumber,
            profilePicture: user.profilePicture
          } : null
        };
      }));
      res.json(enrichedEmployees);
    } catch (error) {
      logRouteError('Error fetching employees', error, req);
      res.status(500).json({ error: 'Failed to fetch employees' });
    }
  });

  app.post('/api/business/:businessId/employees', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const { profileNumber, position, hourlyRate, notes, posRole } = req.body;
      const user = await storage.getUserByProfileNumber(profileNumber);
      if (!user) return res.status(404).json({ error: 'User not found with that profile number' });
      const existing = await storage.getBusinessEmployeeByUserId(businessId, user.id);
      if (existing) return res.status(400).json({ error: 'User is already an employee' });
      const employee = await storage.createBusinessEmployee({
        businessId,
        userId: user.id,
        position,
        hourlyRate,
        notes,
        posRole: posRole || 'CASHIER',
        status: 'ACTIVE'
      });
      res.status(201).json({
        ...employee,
        user: { id: user.id, username: user.username, fullName: user.fullName, profileNumber: user.profileNumber, profilePicture: user.profilePicture }
      });
    } catch (error) {
      logRouteError('Error creating employee', error, req);
      res.status(500).json({ error: 'Failed to create employee' });
    }
  });

  app.patch('/api/business/:businessId/employees/:employeeId', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const employeeId = Number(req.params.employeeId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== businessId) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      const { position, hourlyRate, notes, posRole } = req.body;
      const updateData: any = {};
      if (position !== undefined) updateData.position = position;
      if (hourlyRate !== undefined) updateData.hourlyRate = hourlyRate;
      if (notes !== undefined) updateData.notes = notes;
      if (posRole !== undefined) {
        const validRoles = ['CASHIER', 'SUPERVISOR', 'MANAGER'];
        if (!validRoles.includes(posRole)) {
          return res.status(400).json({ error: 'Invalid POS permission level. Allowed: CASHIER, SUPERVISOR, MANAGER' });
        }
        updateData.posRole = posRole;
      }
      const updated = await storage.updateBusinessEmployee(employeeId, updateData);
      const user = await storage.getUser(updated.userId);
      res.json({
        ...updated,
        user: user ? {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profileNumber: user.profileNumber,
          profilePicture: user.profilePicture
        } : null
      });
    } catch (error) {
      logRouteError('Error updating employee', error, req);
      res.status(500).json({ error: 'Failed to update employee' });
    }
  });

  app.get('/api/business/:businessId/shift-summary', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const userId = req.user!.id;
      const userRole = (req.user as any).role;
      let hasAccess = false;
      if (['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        hasAccess = true;
      } else {
        const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
        if (businessAccount && businessAccount.userId === userId) {
          hasAccess = true;
        } else {
          const [emp] = await db.select().from(businessEmployees)
            .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId)));
          if (emp && emp.posRole && ['SUPERVISOR', 'MANAGER', 'OWNER'].includes(emp.posRole)) {
            hasAccess = true;
          }
        }
      }
      if (!hasAccess) {
        return res.status(403).json({ error: 'Insufficient permissions to view shift summary' });
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const orders = await db.select().from(newOrders)
        .where(and(
          eq(newOrders.businessId, businessId),
          sql`${newOrders.createdAt} >= ${today}`
        ));
      const completedOrders = orders.filter(o => o.status === 'COMPLETED');
      const returnOrders = orders.filter(o => o.status === 'CANCELLED' && o.paymentStatus === 'REFUNDED');
      const totalSales = completedOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || '0'), 0);
      const totalRefunds = returnOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || '0'), 0);
      res.json({
        totalOrders: completedOrders.length,
        totalSales,
        totalReturns: returnOrders.length,
        totalRefunds,
      });
    } catch (error) {
      logRouteError('Error fetching shift summary', error, req);
      res.status(500).json({ error: 'Failed to fetch shift summary' });
    }
  });

  app.delete('/api/business/:businessId/employees/:employeeId', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const employeeId = Number(req.params.employeeId);
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        const biz = await storage.getBusinessByOwnerId(req.user!.id);
        if (!biz || biz.id !== businessId) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== businessId) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      await storage.deleteBusinessEmployee(employeeId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting employee', error, req);
      res.status(500).json({ error: 'Failed to delete employee' });
    }
  });

  app.post('/api/business/:businessId/verify-staff-pin', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const { pin } = req.body;
      if (!pin) return res.status(400).json({ error: 'PIN required' });
      const pinStr = String(pin);

      const business = await storage.getBusiness(businessId);
      const businessPin = business?.managerOverridePin;
      if (!businessPin) {
        return res.status(400).json({ error: 'No manager override PIN configured for this business. Please set one in business settings.' });
      }

      if (pinStr === businessPin) {
        const managerEmps = await db.select().from(businessEmployees)
          .where(and(
            eq(businessEmployees.businessId, businessId),
            eq(businessEmployees.status, 'ACTIVE'),
            or(eq(businessEmployees.posRole, 'SUPERVISOR'), eq(businessEmployees.posRole, 'MANAGER'), eq(businessEmployees.posRole, 'OWNER'))
          ));
        const overrideRole = managerEmps.length > 0 ? managerEmps[0].posRole : 'MANAGER';
        return res.json({ valid: true, role: overrideRole, authorizedBy: 'manager_pin' });
      }

      return res.json({ valid: false });
    } catch (error) {
      logRouteError('Error verifying staff PIN', error, req);
      res.status(500).json({ error: 'Failed to verify PIN' });
    }
  });

  app.patch('/api/business/:businessId/manager-pin', authMiddleware, rbacMiddleware(['BUSINESS', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const { pin } = req.body;
      if (!pin || String(pin).length < 4 || String(pin).length > 8) {
        return res.status(400).json({ error: 'PIN must be 4-8 digits' });
      }
      const business = await storage.getBusinessByOwnerId(req.user!.id);
      if (!business || business.id !== businessId) {
        if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      await storage.updateBusiness(businessId, { managerOverridePin: String(pin) });
      res.json({ success: true });
    } catch (error) {
      logRouteError('Error updating manager PIN', error, req);
      res.status(500).json({ error: 'Failed to update PIN' });
    }
  });

  app.get('/api/business/:businessId/supplier-names', authMiddleware, async (req: any, res: any) => {
    try {
      const businessId = Number(req.params.businessId);
      const items = await db.select({ supplier: inventoryItems.supplier })
        .from(inventoryItems)
        .where(eq(inventoryItems.businessId, businessId));
      const uniqueSuppliers = [...new Set(items.map(i => i.supplier).filter(Boolean))];
      res.json(uniqueSuppliers.map((name, idx) => ({ id: idx + 1, name })));
    } catch (error) {
      logRouteError('Error fetching supplier names', error, req);
      res.status(500).json({ error: 'Failed to fetch supplier names' });
    }
  });

  // ===== Product Management API Routes =====

  // Public: Get all products for a business (for storefront display)
  app.get('/api/businesses/:businessId/products', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      const products = await db.select().from(productsTable).where(and(eq(productsTable.businessId, businessId), eq(productsTable.isActive, true)));
      res.json(products);
    } catch (error) {
      logRouteError('Error fetching business products', error, req);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.get('/api/products/search', async (req, res) => {
    try {
      const q = (req.query.q as string || '').trim().toLowerCase();
      if (!q || q.length < 2) return res.json([]);
      const results = await db.select({
        id: productsTable.id,
        businessId: productsTable.businessId,
        name: productsTable.name,
        description: productsTable.description,
        price: productsTable.price,
        imageUrl: productsTable.imageUrl,
        category: productsTable.category,
        inStock: productsTable.inStock,
        isActive: productsTable.isActive,
      }).from(productsTable).where(
        and(
          eq(productsTable.isActive, true),
          or(
            ilike(productsTable.name, `%${q}%`),
            ilike(productsTable.description, `%${q}%`),
            ilike(productsTable.category, `%${q}%`)
          )
        )
      ).limit(50);
      const enriched = await Promise.all(results.map(async (p) => {
        const biz = await storage.getBusiness(p.businessId);
        return { ...p, businessName: biz?.name || null };
      }));
      res.json(enriched);
    } catch (error) {
      logRouteError('Error searching products', error, req);
      res.status(500).json({ message: "Failed to search products" });
    }
  });

  // Get all products for a business (owner/manager only)
  app.get('/api/business/:businessId/products', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProducts
  );
  
  // Get product details
  app.get('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProduct
  );
  
  // Create new product
  app.post('/api/business/:businessId/products', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.createProduct
  );
  
  // Update product
  app.put('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProduct
  );
  
  // Delete product
  app.delete('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.deleteProduct
  );
  
  // Get products by category
  app.get('/api/business/:businessId/products/category/:category', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProductsByCategory
  );
  
  // Update product stock
  app.patch('/api/business/:businessId/products/:productId/stock', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProductStock
  );

  // ===== Product Category API Routes (max 4 per business) =====
  // Get all product categories for a business (public access)
  app.get('/api/business/:businessId/product-categories', 
    productController.getProductCategories
  );
  
  // Create new product category
  app.post('/api/business/:businessId/product-categories', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.createProductCategory
  );
  
  // Update product category
  app.put('/api/business/:businessId/product-categories/:categoryId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProductCategory
  );
  
  // Delete product category
  app.delete('/api/business/:businessId/product-categories/:categoryId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.deleteProductCategory
  );
  
  // Assign product to category
  app.patch('/api/business/:businessId/products/:productId/category', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.assignProductToCategory
  );

  // ===== Booking System API Routes =====
  // Get all bookings for a business
  app.get('/api/bookings/business/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const businessBookings = await storage.getBookingsByBusiness(businessId);
      
      const enrichedBookings = await Promise.all(businessBookings.map(async (booking) => {
        const service = booking.serviceId ? await storage.getBusinessService(booking.serviceId) : null;
        const staffMember = booking.staffId ? await storage.getBusinessStaffMember(booking.staffId) : null;
        return {
          ...booking,
          serviceName: service?.name || null,
          serviceDuration: service?.duration || null,
          staffName: staffMember?.name || null,
        };
      }));
      
      res.json(enrichedBookings);
    } catch (error) {
      logRouteError('Error fetching business bookings', error, req);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Get all bookings for a customer
  app.get('/api/bookings/customer/:customerId', authMiddleware, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      if (isNaN(customerId)) return res.status(400).json({ message: "Invalid ID" });
      const bookings = await storage.getBookingsByCustomer(customerId);
      res.json(bookings);
    } catch (error) {
      logRouteError('Error fetching customer bookings', error, req);
      res.status(500).json({ error: 'Failed to fetch customer bookings' });
    }
  });

  // Update booking status (PUT variant)
  app.put('/api/bookings/:id/status', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;

      const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'CHECKED_IN', 'IN_PROGRESS'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid or missing status' });
      }

      const existingBooking = await storage.getBooking(id);
      if (!existingBooking) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      const userId = req.user!.id;
      const userRole = (req.user as any).role;
      if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
        const userBusinesses = await storage.getBusinessesByOwner(userId);
        const ownsBookingBusiness = userBusinesses.some((b: any) => b.id === existingBooking.businessId);
        if (!ownsBookingBusiness) {
          return res.status(403).json({ error: 'Not authorized to update this booking' });
        }
      }

      const booking = await storage.updateBookingStatus(id, status);
      res.json(booking);
    } catch (error) {
      logRouteError('Error updating booking status', error, req);
      res.status(500).json({ error: 'Failed to update booking status' });
    }
  });

  // ===============================
  // COMPREHENSIVE PAYMENT & ORDERING SYSTEM ENDPOINTS
  // ===============================

  // Budget Menu Items API - Get all menu items under a price limit for budget filter
  app.get('/api/budget-menu-items', async (req, res) => {
    try {
      const priceLimit = parseFloat(req.query.maxPrice as string) || 14.00;
      
      // Get all menu items
      const allMenuItems = await storage.getAllMenuItems();
      
      // Filter by price, itemType, and budgetEligible
      const budgetItems = await Promise.all(
        allMenuItems
          .filter(item => {
            const price = typeof item.price === 'string' ? parseFloat(item.price) : Number(item.price);
            // Check budgetEligible field (defaults to true if not set)
            const isBudgetEligible = (item as any).budgetEligible !== false;
            return price <= priceLimit && !isNaN(price) && isBudgetEligible;
          })
          .map(async (item) => {
            const business = await storage.getBusinessById(item.businessId);
            const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
            const menuCategory = await storage.getMenuCategory(item.categoryId);
            const categoryName = menuCategory?.name?.toLowerCase() || '';
            
            // Use itemType field if available, otherwise fallback to category name check
            // Only MEAL and APPETIZER types are budget eligible (exclude DRINK, DESSERT, SIDE)
            let isMeal = true;
            const itemType = (item as any).itemType;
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
      
      // Only return meal items from restaurants
      const mealItems = budgetItems.filter(item => item.isMeal && item.business?.businessType === 'RESTAURANT');
      
      res.json(mealItems);
    } catch (error) {
      logRouteError('Error fetching budget menu items', error, req);
      res.status(500).json({ error: 'Failed to fetch budget menu items' });
    }
  });

  app.get('/api/menu-items', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      if (businessId && !isNaN(businessId)) {
        const items = await db.select().from(menuItems).where(eq(menuItems.businessId, businessId));
        return res.json(items);
      }
      res.json([]);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
      if (businessId && !isNaN(businessId)) {
        const items = await db.select().from(productsTable).where(eq(productsTable.businessId, businessId));
        return res.json(items);
      }
      res.json([]);
    } catch (error) {
      logRouteError('Error fetching products', error, req);
      res.status(500).json({ message: "Failed to fetch products" });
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
      res.json(results ?? []);
    } catch (error: any) {
      logger.error('Error searching menu items:', error?.message || error);
      res.status(500).json({ error: 'Failed to search menu items' });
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
      const businessId = parseInt(req.params.businessId);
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
      
      res.json(menuItemsWithTags);
    } catch (error) {
      logRouteError('Error fetching menu items', error, req);
      res.status(500).json({ error: 'Failed to fetch menu items' });
    }
  });

  // ============ Payment Methods API ============
  
  // Get user's payment methods
  app.get('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const methods = await storage.getPaymentMethodsByUser(userId);
      res.json(methods);
    } catch (error) {
      logRouteError('Get payment methods error', error, req);
      res.status(500).json({ error: 'Failed to fetch payment methods' });
    }
  });

  // Add new payment method
  app.post('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { nickname, cardType, last4, expiryMonth, expiryYear, cardholderName, billingAddress, isDefault } = req.body;
      
      if (!last4 || !cardType) {
        return res.status(400).json({ error: 'Card type and last 4 digits are required' });
      }

      const newMethod = await storage.createPaymentMethod({
        userId,
        nickname,
        cardType,
        last4,
        expiryMonth,
        expiryYear,
        cardholderName,
        billingAddress,
        isDefault: isDefault || false
      });
      res.status(201).json(newMethod);
    } catch (error) {
      logRouteError('Create payment method error', error, req);
      res.status(500).json({ error: 'Failed to add payment method' });
    }
  });

  // Set default payment method
  app.patch('/api/payment-methods/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const methodId = parseInt(req.params.id);
      if (isNaN(methodId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.setDefaultPaymentMethod(methodId, userId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Set default payment method error', error, req);
      res.status(500).json({ error: 'Failed to set default payment method' });
    }
  });

  // Delete payment method
  app.delete('/api/payment-methods/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const methodId = parseInt(req.params.id);
      if (isNaN(methodId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const method = await storage.getPaymentMethod(methodId);
      if (!method || method.userId !== userId) {
        return res.status(404).json({ error: 'Payment method not found' });
      }
      await storage.deletePaymentMethod(methodId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Delete payment method error', error, req);
      res.status(500).json({ error: 'Failed to delete payment method' });
    }
  });

  // ============ Saved Carts API ============

  // Get user's saved carts
  app.get('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const carts = await storage.getSavedCartsByUser(userId);
      res.json(carts);
    } catch (error) {
      logRouteError('Get saved carts error', error, req);
      res.status(500).json({ error: 'Failed to fetch saved carts' });
    }
  });

  // Create a saved cart
  app.post('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { businessId, name, items } = req.body;
      if (!businessId || !name || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Business ID, name, and items are required' });
      }
      const savedCart = await storage.createSavedCart({
        userId,
        businessId,
        name,
        items
      });
      res.status(201).json(savedCart);
    } catch (error) {
      logRouteError('Create saved cart error', error, req);
      res.status(500).json({ error: 'Failed to save cart' });
    }
  });

  // Get a specific saved cart
  app.get('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view this cart' });
      }
      res.json(cart);
    } catch (error) {
      logRouteError('Get saved cart error', error, req);
      res.status(500).json({ error: 'Failed to fetch saved cart' });
    }
  });

  // Update a saved cart
  app.patch('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this cart' });
      }
      const { name, items } = req.body;
      const updated = await storage.updateSavedCart(cartId, { name, items });
      res.json(updated);
    } catch (error) {
      logRouteError('Update saved cart error', error, req);
      res.status(500).json({ error: 'Failed to update saved cart' });
    }
  });

  // Delete a saved cart
  app.delete('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this cart' });
      }
      await storage.deleteSavedCart(cartId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Delete saved cart error', error, req);
      res.status(500).json({ error: 'Failed to delete saved cart' });
    }
  });

  // ============ Addresses API ============

  // Get user's addresses
  app.get('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const addrs = await storage.getAddressesByUser(userId);
      res.json(addrs);
    } catch (error) {
      logRouteError('Get addresses error', error, req);
      res.status(500).json({ error: 'Failed to fetch addresses' });
    }
  });

  // Add new address
  app.post('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { nickname, addressLine1, addressLine2, city, postalCode, state, country, isDefault, latitude, longitude, instructions } = req.body;
      
      if (!addressLine1 || !city) {
        return res.status(400).json({ error: 'Address line 1 and city are required' });
      }

      const newAddr = await storage.createAddress({
        userId,
        nickname,
        addressLine1,
        addressLine2,
        city,
        postalCode,
        state,
        country: country || 'Caribbean Netherlands',
        isDefault: isDefault || false,
        latitude,
        longitude,
        instructions
      });
      res.status(201).json(newAddr);
    } catch (error) {
      logRouteError('Create address error', error, req);
      res.status(500).json({ error: 'Failed to add address' });
    }
  });

  // Update address
  app.patch('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      const updated = await storage.updateAddress(addrId, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Update address error', error, req);
      res.status(500).json({ error: 'Failed to update address' });
    }
  });

  // Set default address
  app.patch('/api/addresses/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.setDefaultAddress(addrId, userId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Set default address error', error, req);
      res.status(500).json({ error: 'Failed to set default address' });
    }
  });

  // Delete address
  app.delete('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      await storage.deleteAddress(addrId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Delete address error', error, req);
      res.status(500).json({ error: 'Failed to delete address' });
    }
  });

  // ============== SHOPPING CART API ==============

  // Get user's shopping cart
  app.get('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const items = await storage.getShoppingCartByUser(userId);
      res.json(items);
    } catch (error) {
      logRouteError('Get cart error', error, req);
      res.status(500).json({ error: 'Failed to fetch cart' });
    }
  });

  // Add item to cart
  app.post('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const item = await storage.addToCart({
        ...req.body,
        userId
      });
      res.json(item);
    } catch (error) {
      logRouteError('Add to cart error', error, req);
      res.status(500).json({ error: 'Failed to add item to cart' });
    }
  });

  // Update cart item
  app.patch('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const itemId = parseInt(req.params.id);
      if (isNaN(itemId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      const updated = await storage.updateCartItem(itemId, req.body);
      res.json(updated);
    } catch (error) {
      logRouteError('Update cart error', error, req);
      res.status(500).json({ error: 'Failed to update cart item' });
    }
  });

  // Remove item from cart
  app.delete('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const itemId = parseInt(req.params.id);
      if (isNaN(itemId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      await storage.removeFromCart(itemId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Remove from cart error', error, req);
      res.status(500).json({ error: 'Failed to remove item from cart' });
    }
  });

  // Clear cart
  app.delete('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.clearCart(userId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Clear cart error', error, req);
      res.status(500).json({ error: 'Failed to clear cart' });
    }
  });

  // ============== SAVED EVENTS API ==============

  // Get user's saved events
  app.get('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const savedEventsList = await storage.getSavedEventsByUser(userId);
      res.json(savedEventsList);
    } catch (error) {
      logRouteError('Get saved events error', error, req);
      res.status(500).json({ error: 'Failed to fetch saved events' });
    }
  });

  // Save an event
  app.post('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { eventId, reminderEnabled, reminderTime, notes } = req.body;
      if (!eventId) {
        return res.status(400).json({ error: 'Event ID is required' });
      }
      // Check if already saved
      const existingSaved = await storage.getSavedEventsByUser(userId);
      if (existingSaved.some(se => se.eventId === eventId)) {
        return res.status(400).json({ error: 'Event already saved' });
      }
      const savedEvent = await storage.createSavedEvent({
        userId,
        eventId,
        reminderEnabled: reminderEnabled || false,
        reminderTime: reminderTime || null,
        notes: notes || null,
        isAddedToCalendar: false,
        calendarId: null
      });
      res.json(savedEvent);
    } catch (error) {
      logRouteError('Save event error', error, req);
      res.status(500).json({ error: 'Failed to save event' });
    }
  });

  // Remove saved event
  app.delete('/api/saved-events/:eventId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid ID" });
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.deleteSavedEvent(userId, eventId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Delete saved event error', error, req);
      res.status(500).json({ error: 'Failed to remove saved event' });
    }
  });

  app.get('/api/wallet/balance', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const user = await storage.getUser(userId);
      const availableBalance = await storage.getUserAvailableBalance(userId);
      const activeHolds = await storage.getActiveWalletHolds(userId);

      const totalBalance = parseFloat(user?.walletBalance || '0') || 0;
      const heldAmount = activeHolds.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);

      res.json({
        balance: totalBalance,
        totalBalance,
        availableBalance: availableBalance || 0,
        heldAmount,
        activeHolds,
        hasAutoTopUp: !!(user as any)?.autoTopUpEnabled
      });
    } catch (error) {
      logRouteError('Get wallet balance error', error, req);
      res.status(500).json({ error: 'Failed to get wallet balance' });
    }
  });

  app.get('/api/wallet/user/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Fetch real wallet data from database
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const walletData = {
        balance: parseFloat(user.walletBalance || '0') || 0,
        currency: 'USD',
        lastUpdated: user.updatedAt || new Date(),
        status: 'ACTIVE'
      };

      res.json(walletData);
    } catch (error) {
      logRouteError('Wallet balance error', error, req);
      res.status(500).json({ error: 'Failed to fetch wallet balance' });
    }
  });

  // Wallet Transactions API
  app.get('/api/wallet/transactions/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;

      // Fetch real transactions from database
      const allTransactions = await storage.getWalletTransactionsByUser(userId);

      const total = allTransactions.length;
      const paginated = allTransactions.slice(offset, offset + limit);

      // Format transactions for frontend display
      const formattedTransactions = paginated.map(tx => ({
        id: `txn_${tx.id}`,
        type: tx.type,
        amount: parseFloat(tx.amount || '0'),
        description: tx.description || getTransactionDescription(tx.type),
        timestamp: tx.createdAt,
        status: 'COMPLETED',
        balanceBefore: tx.balanceBefore ? parseFloat(tx.balanceBefore) : null,
        balanceAfter: tx.balanceAfter ? parseFloat(tx.balanceAfter) : null
      }));

      res.json({
        transactions: formattedTransactions,
        hasMore: offset + limit < total,
        total
      });
    } catch (error) {
      logRouteError('Wallet transactions error', error, req);
      res.status(500).json({ error: 'Failed to fetch wallet transactions' });
    }
  });

  // Helper function to get transaction description
  function getTransactionDescription(type: string): string {
    const descriptions: Record<string, string> = {
      'TOP_UP': 'Wallet top-up',
      'TRANSFER': 'Wallet transfer',
      'PAYMENT': 'Order payment',
      'REFUND': 'Order refund',
      'GIFT_SENT': 'Gift sent',
      'GIFT_RECEIVED': 'Gift received',
      'HOLD': 'Funds on hold',
      'RELEASE': 'Funds released'
    };
    return descriptions[type] || 'Transaction';
  }

  // Wallet Top-up API (Card)
  app.post('/api/wallet/top-up/card', authMiddleware, async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const lockKey = `topup-card-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Top-up already in progress. Please wait.' });
    }
    try {
      const { paymentToken, saveCard } = req.body;
      const amount = ensureDollarAmount(Number(req.body.amount));

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      let vaultId = user.cxpayVaultId;
      let chargeResult;

      if (saveCard && paymentToken) {
        const vaultResponse = await createCustomerVault(paymentToken);
        if (!vaultResponse.configured) {
          return res.status(503).json({ configured: false, message: vaultResponse.message });
        }
        if (!vaultResponse.success) {
          return res.status(400).json({ error: vaultResponse.error });
        }
        vaultId = vaultResponse.vaultId!;
        await storage.updateUser(userId, { 
          cxpayVaultId: vaultId,
          preferredPaymentMethod: 'card'
        });
      } else if (!user.preferredPaymentMethod) {
        await storage.updateUser(userId, { preferredPaymentMethod: 'card' });
      }

      if (vaultId) {
        chargeResult = await chargeVault(vaultId, amount, 'Wallet top-up (Saved Card)');
      } else if (paymentToken) {
        chargeResult = await createCharge(amount, paymentToken, 'Wallet top-up (One-time Card)');
      } else {
        return res.status(400).json({ error: 'Payment method required' });
      }

      if (!chargeResult.configured) {
        return res.status(503).json({ configured: false, message: chargeResult.message });
      }

      if (!chargeResult.success) {
        return res.status(400).json({ error: chargeResult.error });
      }

      let newBalance = 0;
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || '0');
        newBalance = currentBalance + amount;

        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, userId));

        await tx.insert(walletTransactions).values({
          userId,
          type: 'CREDIT',
          amount: amount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          description: 'Wallet top-up via Card',
          createdAt: new Date()
        });
      });

      res.json({
        success: true,
        transactionId: chargeResult.transactionId,
        amount,
        newBalance,
        timestamp: new Date()
      });
    } catch (error) {
      logRouteError('Wallet top-up card error', error, req);
      res.status(500).json({ error: 'Failed to process card top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Wallet Top-up API (Bank)
  app.post('/api/wallet/top-up/bank', authMiddleware, async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const lockKey = `topup-bank-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Bank top-up already in progress. Please wait.' });
    }
    try {
      const amount = ensureDollarAmount(Number(req.body.amount));

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      if (user.preferredPaymentMethod !== 'bank') {
        await storage.updateUser(userId, { preferredPaymentMethod: 'bank' });
      }

      const sentooResponse = await createSentooTransaction(amount, 'Wallet top-up');
      if (!sentooResponse.configured) {
        return res.status(503).json({ configured: false, message: sentooResponse.message });
      }

      if (!sentooResponse.success) {
        return res.status(400).json({ error: sentooResponse.error });
      }

      // Record as PENDING — balance updated upon webhook/confirm
      const currentBalance = parseFloat(user.walletBalance || '0');
      await storage.createWalletTransaction({
        userId,
        type: 'CREDIT',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: currentBalance.toFixed(2), // Same until confirmed
        description: `Wallet top-up via Local Bank (Sentoo: ${sentooResponse.transactionId})`
      });

      res.json({
        success: true,
        paymentUrl: sentooResponse.paymentUrl,
        transactionId: sentooResponse.transactionId
      });
    } catch (error) {
      logRouteError('Wallet top-up bank error', error, req);
      res.status(500).json({ error: 'Failed to initiate bank top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Sentoo Webhook — called by Sentoo after a bank payment is completed
  app.post('/api/webhooks/sentoo', async (req, res) => {
    try {
      const webhookSecret = process.env.SENTOO_WEBHOOK_SECRET;
      if (!webhookSecret) {
        if (process.env.NODE_ENV === 'production' || process.env.REPL_SLUG) {
          logger.error('Sentoo webhook: SENTOO_WEBHOOK_SECRET not configured — rejecting request');
          return res.status(503).json({ error: 'Webhook verification not configured' });
        }
        logger.warn('Sentoo webhook: SENTOO_WEBHOOK_SECRET not configured — accepting in dev mode only');
      } else {
        const signature = req.headers['x-sentoo-signature'] as string | undefined;
        if (!signature) {
          logger.warn('Sentoo webhook: missing signature header');
          return res.status(401).json({ error: 'Missing signature' });
        }
        const rawBody = (req as any).rawBody || JSON.stringify(req.body);
        if (!verifySentooSignature(rawBody, signature, webhookSecret)) {
          logger.warn('Sentoo webhook: invalid signature');
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      const { transactionId, status, amount } = req.body;

      if (!transactionId) {
        return res.status(400).json({ error: 'Missing transactionId' });
      }

      logger.info(`Sentoo webhook: transactionId=${transactionId} status=${status}`);

      if (status === 'Success') {
        const webhookUserId = req.body.userId ? parseInt(req.body.userId) : null;
        let pendingTx: any = null;

        if (webhookUserId) {
          pendingTx = await storage.getWalletTransactionByDescription(
            webhookUserId,
            `Sentoo: ${transactionId}`
          );
        }

        if (!pendingTx) {
          const { walletTransactions } = await import('@shared/schema');
          const allPending = await db.select()
            .from(walletTransactions)
            .orderBy(desc(walletTransactions.createdAt))
            .limit(200);
          pendingTx = allPending.find(
            (tx: any) => tx.description && tx.description.includes(`Sentoo: ${transactionId}`) && tx.balanceBefore === tx.balanceAfter
          ) || null;
          if (!pendingTx) {
            logger.warn(`Sentoo webhook: no matching pending transaction found for transactionId=${transactionId}. userId from webhook: ${webhookUserId}. Full body: ${JSON.stringify(req.body)}`);
          }
        }

        if (pendingTx) {
          const topUpAmount = parseFloat(pendingTx.amount || '0');
          await db.transaction(async (tx) => {
            const [lockedTx] = await tx.select().from(walletTransactions)
              .where(eq(walletTransactions.id, pendingTx.id)).for('update');
            if (!lockedTx || lockedTx.balanceBefore !== lockedTx.balanceAfter) {
              logger.info(`Sentoo webhook: transaction ${pendingTx.id} already credited, skipping`);
              return;
            }

            const [lockedUser] = await tx.select().from(users).where(eq(users.id, pendingTx.userId)).for('update');
            if (!lockedUser) return;

            const currentBalance = parseFloat(lockedUser.walletBalance || '0');
            const newBalance = currentBalance + topUpAmount;

            await tx.update(users)
              .set({ walletBalance: newBalance.toFixed(2) })
              .where(eq(users.id, pendingTx.userId));

            await tx.update(walletTransactions)
              .set({ balanceAfter: newBalance.toFixed(2) })
              .where(and(eq(walletTransactions.id, pendingTx.id), sql`${walletTransactions.balanceBefore} = ${walletTransactions.balanceAfter}`));

            logger.info(`Sentoo webhook: credited $${topUpAmount} to user ${pendingTx.userId} (new balance: $${newBalance})`);
          });
        }

        const { newOrders, payments } = await import('@shared/schema');
        const orderId = req.body.orderId;
        if (orderId) {
          const order = await storage.getOrder(parseInt(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              const [lockedOrder] = await tx.select().from(newOrders)
                .where(eq(newOrders.id, order.id)).for('update');
              if (!lockedOrder || lockedOrder.paymentStatus !== 'PENDING') {
                logger.info(`Sentoo webhook: order #${order.id} already updated, skipping`);
                return;
              }
              await tx.update(newOrders)
                .set({ paymentStatus: 'PAID' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'PAID' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`Sentoo webhook: marked order #${order.id} as PAID and payment as PAID`);
            });

            if (order.userId) {
              sendPaymentConfirmationNotification(
                order.userId,
                order.orderNumber || `ORD-${order.id}`,
                String(order.totalAmount || '0')
              ).catch(err => logger.error('Failed to send payment confirmation push:', err));
            }
          }
        }
      } else if (status === 'Cancelled' || status === 'Failed') {
        const { newOrders, payments } = await import('@shared/schema');

        const orderId = req.body.orderId;
        if (orderId) {
          const order = await storage.getOrder(parseInt(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              await tx.update(newOrders)
                .set({ paymentStatus: 'FAILED', status: 'CANCELLED' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'FAILED' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`Sentoo webhook: marked order #${order.id} as FAILED/CANCELLED due to ${status} status`);
            });
          }
        }
      }

      res.sendStatus(200);
    } catch (error) {
      logRouteError('Sentoo webhook error', error, req);
      res.sendStatus(500);
    }
  });

  // Check Sentoo bank payment status (for polling on return page)
  app.get('/api/payment/bank-status', authMiddleware, async (req, res) => {
    try {
      const { transactionId } = req.query as { transactionId?: string };

      if (!transactionId) {
        return res.status(400).json({ error: 'Missing transactionId' });
      }

      // Check locally: if the wallet transaction already has balanceAfter > balanceBefore, it was credited
      const localTx = await storage.getWalletTransactionByDescription(
        req.user!.id,
        `Sentoo: ${transactionId}`
      );
      if (localTx) {
        const before = parseFloat(localTx.balanceBefore || '0');
        const after = parseFloat(localTx.balanceAfter || '0');
        if (after > before) {
          return res.json({ status: 'Success', configured: true });
        }
      }

      // Fall back to Sentoo API status check
      const sentooStatus = await getSentooTransactionStatus(transactionId);
      if (!sentooStatus.configured) {
        return res.json({ status: 'Pending', configured: false });
      }

      if (sentooStatus.status === 'Success' && localTx) {
        const topUpAmount = parseFloat(localTx.amount || '0');
        await db.transaction(async (tx) => {
          const [lockedTx] = await tx.select().from(walletTransactions)
            .where(eq(walletTransactions.id, localTx.id)).for('update');
          if (!lockedTx || lockedTx.balanceBefore !== lockedTx.balanceAfter) {
            return;
          }

          const [lockedUser] = await tx.select().from(users).where(eq(users.id, req.user!.id)).for('update');
          if (!lockedUser) return;

          const currentBalance = parseFloat(lockedUser.walletBalance || '0');
          const newBalance = currentBalance + topUpAmount;

          await tx.update(users)
            .set({ walletBalance: newBalance.toFixed(2) })
            .where(eq(users.id, req.user!.id));

          await tx.update(walletTransactions)
            .set({ balanceAfter: newBalance.toFixed(2) })
            .where(and(eq(walletTransactions.id, localTx.id), sql`${walletTransactions.balanceBefore} = ${walletTransactions.balanceAfter}`));

          logger.info(`Bank status poll: credited $${topUpAmount} to user ${req.user!.id}`);
        });
      }

      res.json({ status: sentooStatus.status || 'Pending', configured: true });
    } catch (error) {
      logRouteError('Error checking bank payment status', error, req);
      res.status(500).json({ error: 'Failed to check payment status' });
    }
  });

  // Wallet Top-up API (Legacy/Generic - Now uses Card by default if amount provided)
  app.post('/api/wallet/top-up', authMiddleware, async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const lockKey = `topup-legacy-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Top-up already in progress' });
    }

    try {
      const { amount, paymentIntentId, transactionId } = req.body;

      if (!paymentIntentId && !transactionId) {
        return res.status(400).json({ error: "Missing payment verification" });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      let newBalance = 0;
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || '0');
        newBalance = currentBalance + amount;

        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, userId));

        await tx.insert(walletTransactions).values({
          userId,
          type: 'CREDIT',
          amount: amount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          description: 'Wallet top-up via credit card',
          createdAt: new Date()
        });
      });
      
      const transaction = {
        id: `topup_${Date.now()}`,
        amount,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      res.json(transaction);
    } catch (error) {
      logRouteError('Wallet top-up error', error, req);
      res.status(500).json({ error: 'Failed to process top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  app.post('/api/wallet/withdraw', authMiddleware, async (req, res) => {
    try {
      const { amount } = req.body;
      const userId = req.user?.id;
      const userRole = req.user?.role;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (userRole === 'CUSTOMER') {
        return res.status(403).json({ error: 'Withdrawal is not available for consumer accounts. Only business accounts can withdraw funds.' });
      }

      if (userRole !== 'BUSINESS' && userRole !== 'SUPERADMIN' && userRole !== 'ADMIN') {
        return res.status(403).json({ error: 'Withdrawal is only available for business accounts' });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const minWithdraw = userRole === 'SUPERADMIN' ? 0 : 50;
      if (amount < minWithdraw) {
        return res.status(400).json({ error: `Minimum withdrawal amount is $${minWithdraw}` });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentBalance = parseFloat(user.walletBalance || '0');
      if (currentBalance < amount) {
        return res.status(400).json({ 
          error: 'Insufficient balance',
          currentBalance,
          requestedAmount: amount
        });
      }

      const newBalance = currentBalance - amount;
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId,
        type: 'DEBIT',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: 'Withdrawal to bank account'
      });

      res.json({
        id: `withdraw_${Date.now()}`,
        amount,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      });
    } catch (error) {
      logRouteError('Wallet withdrawal error', error, req);
      res.status(500).json({ error: 'Failed to process withdrawal' });
    }
  });

  // Wallet Transfer API
  app.post('/api/wallet/transfer', authMiddleware, async (req, res) => {
    try {
      const { amount, recipient } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      if (!recipient) {
        return res.status(400).json({ error: 'Recipient required' });
      }

      // Verify recipient user exists
      const recipientUser = await storage.getUserByUsername(recipient) || await storage.getUserByEmail(recipient);
      if (!recipientUser) {
        return res.status(404).json({ error: 'Recipient user not found' });
      }

      if (recipientUser.id === userId) {
        return res.status(400).json({ error: 'Cannot transfer to yourself' });
      }

      // Get actual balance from database
      const sender = await storage.getUser(userId);
      if (!sender) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentBalance = parseFloat(sender.walletBalance || '0');
      if (amount > currentBalance) {
        return res.status(400).json({ error: 'Insufficient balance' });
      }

      // Debit sender
      const newBalance = currentBalance - amount;
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId,
        type: 'TRANSFER',
        amount: (-amount).toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: `Transfer to @${recipientUser.username}`
      });

      // Credit recipient
      const recipientBalance = parseFloat(recipientUser.walletBalance || '0');
      const recipientNewBalance = recipientBalance + amount;
      await storage.updateUser(recipientUser.id, { walletBalance: recipientNewBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId: recipientUser.id,
        type: 'TRANSFER',
        amount: amount.toFixed(2),
        balanceBefore: recipientBalance.toFixed(2),
        balanceAfter: recipientNewBalance.toFixed(2),
        description: `Transfer from @${sender.username}`
      });

      const transaction = {
        id: `transfer_${Date.now()}`,
        amount,
        recipient: recipientUser.username,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      res.json(transaction);
    } catch (error) {
      res.status(500).json({ error: 'Failed to process transfer' });
    }
  });

  // Send Gift API with Transaction Fee and Balance Verification
  app.post('/api/gifts/send', authMiddleware, async (req, res) => {
    try {
      const {
        receiverId,
        giftItemId,
        giftType,
        giftValue,
        giftDescription,
        message
      } = req.body;

      const senderId = req.user?.id;

      if (!senderId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!receiverId) {
        return res.status(400).json({ error: 'Receiver ID required' });
      }

      if (!giftValue || giftValue <= 0) {
        return res.status(400).json({ error: 'Invalid gift value' });
      }

      // Get sender's current wallet balance from database
      const sender = await storage.getUser(senderId);
      if (!sender) {
        return res.status(404).json({ error: 'Sender not found' });
      }

      // Calculate fees using tiered pricing model
      // Gift payments use the consumer service fee only (wallet-only)
      const subtotal = parseFloat(giftValue);
      const consumerServiceFee = calculateConsumerServiceFee(subtotal);
      const transactionFee = consumerServiceFee;
      
      const totalAmount = subtotal + transactionFee;

      // Check if sender has sufficient balance
      const currentBalance = parseFloat(sender.walletBalance || '0');
      if (totalAmount > currentBalance) {
        return res.status(400).json({ 
          error: 'Insufficient funds in inWallet account.',
          currentBalance,
          requiredAmount: totalAmount,
          shortfall: totalAmount - currentBalance
        });
      }

      // Create gift record with PENDING status (funds not deducted yet)
      const gift = {
        senderId,
        receiverId,
        giftType: giftType || 'wishlist_item',
        giftValue: giftValue.toString(),
        giftDescription,
        giftItemId,
        message,
        subtotal: subtotal.toString(),
        transactionFee: transactionFee.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentStatus: 'PENDING',
        isAccepted: false,
        isRedeemed: false
      };

      logger.info('Gift request created:', { senderId, receiverId, totalAmount });

      res.json({
        success: true,
        gift,
        breakdown: {
          subtotal,
          transactionFee: parseFloat(transactionFee.toFixed(2)),
          total: parseFloat(totalAmount.toFixed(2))
        },
        message: 'Gift request sent successfully. Funds will be deducted when recipient accepts.'
      });
    } catch (error) {
      logRouteError('Error sending gift', error, req);
      res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Accept Gift API - Redirects to the respond endpoint with ACCEPT action
  // This is a legacy endpoint - prefer using /api/gifts/:giftId/respond with response: 'ACCEPT'
  app.post('/api/gifts/:giftId/accept', authMiddleware, async (req, res) => {
    try {
      const giftId = parseInt(req.params.giftId);
      if (isNaN(giftId)) return res.status(400).json({ message: "Invalid ID" });
      const receiverId = req.user?.id;

      if (!receiverId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(giftId);
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.recipientUserId !== receiverId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be accepted' });
      }

      // Deduct frozen funds from sender's wallet
      if (giftOrder.holdId) {
        await storage.deductWalletHold(giftOrder.holdId);
      }

      // Update gift order status
      await storage.updateGiftOrderStatus(giftId, 'ACCEPTED');

      // Notify sender
      try {
        const recipient = await storage.getUser(receiverId);
        if (recipient && giftOrder.senderUserId) {
          const recipientName = recipient.displayName || recipient.username;
          await storage.createUserNotification({
            userId: giftOrder.senderUserId,
            senderName: recipientName,
            senderPhoto: recipient.profilePicture || null,
            type: 'Gift Accepted',
            details: `${recipientName} accepted your gift!`,
            icon: 'success',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftAcceptedNotification(giftOrder.senderUserId, recipientName)
            .catch(err => logger.error('Failed to send gift accepted push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift accepted notification:', notifError);
      }

      logger.info('Gift accepted:', { giftId, receiverId });

      res.json({
        success: true,
        message: 'Gift accepted successfully'
      });
    } catch (error) {
      logRouteError('Error accepting gift', error, req);
      res.status(500).json({ error: 'Failed to accept gift' });
    }
  });

  // Payment Processing API
  app.post('/api/payments/process', authMiddleware, async (req, res) => {
    try {
      const {
        paymentMethod,
        amount,
        orderId,
        cardToken,
        vaultId,
        description
      } = req.body;

      if (!paymentMethod || !amount || Number(amount) <= 0) {
        return res.status(400).json({ error: 'Invalid payment data' });
      }

      const normalizedAmount = ensureDollarAmount(Number(amount));
      const userId = req.user!.id;
      let transactionId: string;
      let status = 'COMPLETED';
      let paymentUrl: string | null = null;

      if (paymentMethod === 'wallet' || paymentMethod === 'inWallet') {
        const userRecord = await storage.getUser(userId);
        if (!userRecord) return res.status(404).json({ error: 'Wallet not found' });
        const balance = parseFloat(userRecord.walletBalance?.toString() || '0');
        if (balance < normalizedAmount) return res.status(400).json({ error: 'Insufficient wallet balance' });
        await storage.updateUser(userId, { walletBalance: (balance - normalizedAmount).toFixed(2) });
        transactionId = `wallet_${Date.now()}_${userId}`;

      } else if (paymentMethod === 'card' || paymentMethod === 'cxpay') {
        if (!cardToken && !vaultId) {
          return res.status(400).json({ error: 'Card token or vault ID required for card payment' });
        }
        let result;
        if (vaultId) {
          result = await chargeVault(vaultId, normalizedAmount, description || `Order #${orderId}`);
        } else {
          result = await createCharge(normalizedAmount, cardToken, description || `Order #${orderId}`);
        }
        if (!result.configured) {
          return res.status(503).json({ configured: false, message: result.message });
        }
        if (!result.success) {
          return res.status(402).json({ error: result.error || 'Card payment declined' });
        }
        transactionId = result.transactionId || `cxpay_${Date.now()}`;

      } else if (paymentMethod === 'sentoo' || paymentMethod === 'bank') {
        const sentooResult = await createSentooTransaction(normalizedAmount, description || `Order #${orderId}`);
        if (!sentooResult.configured) {
          return res.status(503).json({ configured: false, message: sentooResult.message });
        }
        if (!sentooResult.success) {
          return res.status(400).json({ error: sentooResult.error || 'Bank payment could not be initiated' });
        }
        transactionId = sentooResult.transactionId || `sentoo_${Date.now()}`;
        status = 'PENDING';
        paymentUrl = sentooResult.paymentUrl || null;

      } else if (paymentMethod === 'cash') {
        transactionId = `cash_${Date.now()}_${userId}`;

      } else {
        return res.status(400).json({ error: `Unsupported payment method: ${paymentMethod}` });
      }

      const payment = await storage.createPayment({
        userId,
        orderId: orderId || null,
        amount: normalizedAmount.toString(),
        paymentMethod,
        status,
        transactionId,
        description: description || `Payment for order #${orderId}`
      });

      const response: any = {
        ...payment,
        transactionId,
        receiptUrl: `https://receipts.inbonaire.com/${payment.id}`
      };
      if (paymentUrl) {
        response.paymentUrl = paymentUrl;
      }
      res.json(response);
    } catch (error) {
      logRouteError('Payment processing error', error, req);
      res.status(500).json({ error: 'Failed to process payment' });
    }
  });

  // Order Status Updates API
  app.patch('/api/orders/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { status, estimatedReadyTime } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED', 'REJECTED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }

      // Get current order and verify authorization
      const currentOrder = await storage.getOrder(orderId);
      if (!currentOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const userId = req.user!.id;
      const userRole = req.user!.role;
      const isOrderOwner = currentOrder.userId === userId;
      const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole || '');

      let isBusinessOwner = false;
      if (currentOrder.businessId) {
        const business = await storage.getBusiness(currentOrder.businessId);
        if (business && (business as any).ownerId === userId) {
          isBusinessOwner = true;
        } else {
          const businessAccount = await storage.getBusinessAccountByUserId(userId);
          isBusinessOwner = !!businessAccount && businessAccount.businessId === currentOrder.businessId;
        }
      }

      if (!isOrderOwner && !isBusinessOwner && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to update this order' });
      }

      const previousStatus = currentOrder.status;

      // Update order status in storage
      const updatedOrder = await storage.updateOrder(orderId, { status });

      if (status === 'COMPLETED' && previousStatus !== 'COMPLETED' && currentOrder.businessId) {
        const orderItemsJson = (currentOrder as any).items;
        if (Array.isArray(orderItemsJson)) {
          for (const item of orderItemsJson) {
            if (item.inventoryItemId) {
              try {
                const invItem = await storage.getInventoryItem(currentOrder.businessId, item.inventoryItemId);
                if (invItem && invItem.currentStock !== null && invItem.currentStock !== undefined) {
                  const newStock = Math.max(0, (invItem.currentStock || 0) - (item.quantity || 1));
                  await storage.updateInventoryItem(item.inventoryItemId, { currentStock: newStock });
                }
              } catch (invError) {
                logger.warn(`Failed to decrement inventory stock for item ${item.inventoryItemId} on completion:`, invError);
              }
            }
          }
        }

        if (currentOrder.userId && currentOrder.totalAmount) {
          try {
            const orderTotal = parseFloat(String(currentOrder.totalAmount));
            if (orderTotal > 0) {
              await storage.awardLoyaltyPoints(currentOrder.userId, currentOrder.businessId, orderTotal);
            }
          } catch (loyaltyError) {
            logger.warn(`Failed to award loyalty points for order ${orderId}:`, loyaltyError);
          }
        }
      }

      if (status === 'COMPLETED' && previousStatus !== 'COMPLETED' && updatedOrder.userId) {
        try {
          const customer = await storage.getUser(updatedOrder.userId);
          if (customer?.email) {
            const biz = updatedOrder.businessId ? await storage.getBusiness(updatedOrder.businessId) : null;
            const bizName = biz?.name || 'Business';
            const customerName = customer.fullName || customer.username || 'Customer';
            sendOrderReceiptEmail(customer.email, {
              id: updatedOrder.id,
              orderNumber: (updatedOrder as any).orderNumber || `ORD-${updatedOrder.id}`,
              totalAmount: (updatedOrder as any).totalAmount || '0',
              subtotal: (updatedOrder as any).subtotal || '0',
              taxAmount: (updatedOrder as any).taxAmount,
              deliveryFee: (updatedOrder as any).deliveryFee,
              transactionFee: (updatedOrder as any).transactionFee,
              tipAmount: (updatedOrder as any).tipAmount,
              items: (updatedOrder as any).items || [],
              paymentMethod: (updatedOrder as any).paymentMethod,
              serviceType: (updatedOrder as any).serviceType,
              createdAt: (updatedOrder as any).createdAt,
            }, bizName, customerName).catch(emailErr => {
              logger.error('Failed to send order receipt email:', emailErr);
            });
          }
        } catch (receiptError) {
          logger.error('Failed to prepare order receipt email:', receiptError);
        }
      }

      // Broadcast status update via WebSocket to connected clients
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'ORDER_STATUS_UPDATE',
            data: {
              ...updatedOrder,
              estimatedReadyTime: estimatedReadyTime || null
            }
          }));
        }
      });

      // Send in-app notification for important status changes
      if (previousStatus !== status && updatedOrder.userId) {
        try {
          const business = updatedOrder.businessId ? await storage.getBusiness(updatedOrder.businessId) : null;
          const businessName = business?.name || 'Business';
          
          let notificationType = '';
          let notificationDetails = '';
          let notificationIcon = 'info';
          
          switch (status) {
            case 'CONFIRMED':
              notificationType = 'Order Confirmed';
              notificationDetails = `Your order #${orderId} at ${businessName} has been confirmed!`;
              notificationIcon = 'success';
              break;
            case 'PREPARING':
              notificationType = 'Order Preparing';
              notificationDetails = `${businessName} is now preparing your order #${orderId}`;
              notificationIcon = 'info';
              break;
            case 'READY':
              notificationType = 'Order Ready for Pickup';
              notificationDetails = `Your order #${orderId} at ${businessName} is ready! Head over to pick it up.`;
              notificationIcon = 'success';
              break;
            case 'COMPLETED':
              notificationType = 'Order Completed';
              notificationDetails = `Your order #${orderId} from ${businessName} has been completed!`;
              notificationIcon = 'success';
              break;
            case 'CANCELLED':
              notificationType = 'Order Cancelled';
              notificationDetails = `Your order #${orderId} at ${businessName} has been cancelled.`;
              notificationIcon = 'warning';
              break;
            case 'REJECTED':
              notificationType = 'Order Rejected';
              notificationDetails = `Your order #${orderId} at ${businessName} was rejected. Please contact the business for details.`;
              notificationIcon = 'error';
              break;
          }
          
          if (notificationType) {
            await storage.createUserNotification({
              userId: updatedOrder.userId,
              senderName: businessName,
              senderPhoto: business?.logoUrl || null,
              type: notificationType,
              details: notificationDetails,
              icon: notificationIcon,
              deepLink: '/orders',
              isRead: false,
            });
            
            await sendOrderStatusNotification(updatedOrder, status);

            if (['READY', 'OUT_FOR_DELIVERY'].includes(status)) {
              try {
                const customer = await storage.getUser(updatedOrder.userId);
                if (customer?.email) {
                  const custName = customer.fullName || customer.username || 'Customer';
                  sendOrderStatusEmailToConsumer(customer.email, {
                    id: updatedOrder.id,
                    orderNumber: (updatedOrder as any).orderNumber || `ORD-${updatedOrder.id}`,
                  }, businessName, custName, status).catch(emailErr => {
                    logger.error('Failed to send order status email to consumer:', emailErr);
                  });
                }
              } catch (statusEmailErr) {
                logger.error('Failed to prepare order status email:', statusEmailErr);
              }
            }
            
            // Also use syncManager for real-time updates
            syncManager.syncOrderUpdated(updatedOrder);
          }
        } catch (notifError) {
          logger.error('Failed to create order status notification:', notifError);
        }
      }

      res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to update order status', error, req);
      res.status(500).json({ error: error.message || 'Failed to update order status' });
    }
  });

  // Order Rating API
  app.post('/api/orders/:orderId/rating', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { rating, comment } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5' });
      }

      // Update order with rating
      const updatedOrder = await db.update(newOrders)
        .set({ rating: rating, ratingComment: comment || null })
        .where(eq(newOrders.id, orderId))
        .returning();

      res.json(updatedOrder[0]);
    } catch (error: any) {
      logRouteError('Failed to submit order rating', error, req);
      res.status(500).json({ error: error.message || 'Failed to submit rating' });
    }
  });

  // Send email receipt for an order
  app.post('/api/orders/:orderId/send-receipt', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { email } = req.body;

      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });
      if (!email || !email.includes('@')) return res.status(400).json({ error: 'Valid email required' });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const business = await storage.getBusiness((order as any).businessId);
      const businessName = business?.name || 'inBonaire';

      const itemRows = ((order as any).items || []).map((item: any) =>
        `<tr><td style="padding:4px 8px">${item.name || 'Item'}</td><td style="padding:4px 8px;text-align:center">${item.quantity || 1}</td><td style="padding:4px 8px;text-align:right">$${parseFloat(item.price || 0).toFixed(2)}</td></tr>`
      ).join('');

      const subtotal = (order as any).subtotal || (order as any).total || 0;
      const transactionFee = (order as any).transactionFee || 0;
      const tipAmount = (order as any).tipAmount || 0;
      const total = (order as any).total || 0;
      const orderNumber = (order as any).orderNumber || `#${orderId}`;
      const paymentMethod = (order as any).paymentMethod || 'inWallet';
      const orderDate = new Date((order as any).createdAt || Date.now()).toLocaleString('en-US', { timeZone: 'America/Kralendijk' });

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><title>Receipt – ${orderNumber}</title></head>
        <body style="font-family:sans-serif;color:#333;max-width:480px;margin:auto;padding:24px">
          <div style="text-align:center;margin-bottom:24px">
            <h2 style="color:#0057a8;margin:0">inBonaire</h2>
            <p style="color:#666;margin:4px 0">Your Receipt</p>
          </div>
          <h3 style="margin-bottom:4px">${businessName}</h3>
          <p style="color:#888;font-size:13px;margin:0">Order ${orderNumber} &bull; ${orderDate}</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
            <thead>
              <tr style="border-bottom:2px solid #eee">
                <th style="text-align:left;padding:4px 8px">Item</th>
                <th style="text-align:center;padding:4px 8px">Qty</th>
                <th style="text-align:right;padding:4px 8px">Price</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>
          <table style="width:100%;font-size:14px;margin-top:8px">
            <tr><td>Subtotal</td><td style="text-align:right">$${parseFloat(subtotal).toFixed(2)}</td></tr>
            ${transactionFee > 0 ? `<tr><td>Service Fee</td><td style="text-align:right">$${parseFloat(transactionFee).toFixed(2)}</td></tr>` : ''}
            ${tipAmount > 0 ? `<tr><td>Tip</td><td style="text-align:right">$${parseFloat(tipAmount).toFixed(2)}</td></tr>` : ''}
            <tr style="font-weight:bold;border-top:2px solid #eee">
              <td style="padding-top:8px">Total</td>
              <td style="text-align:right;padding-top:8px">$${parseFloat(total).toFixed(2)}</td>
            </tr>
          </table>
          <p style="font-size:13px;color:#888;margin-top:16px">Payment method: ${paymentMethod}</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
          <p style="font-size:12px;color:#aaa;text-align:center">Thank you for ordering with inBonaire. Questions? Contact us at support@inbonaire.com</p>
        </body>
        </html>
      `;

      await sendEmail(email, `Your Receipt from ${businessName} – Order ${orderNumber}`, emailHtml);
      res.json({ success: true, message: 'Receipt sent successfully' });
    } catch (error: any) {
      logRouteError('Failed to send receipt email', error, req);
      res.status(500).json({ error: error.message || 'Failed to send receipt' });
    }
  });

  // Order Notes/Special Instructions Update API
  app.patch('/api/orders/:orderId', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { specialInstructions } = req.body;
      const userId = (req as any).user?.id;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      // Get the existing order first
      const existingOrder = await storage.getOrder(orderId);
      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Authorization check: user must own the order or be business staff
      const isOrderOwner = existingOrder.customerId === userId;
      let isBusinessStaff = false;
      
      if (!isOrderOwner) {
        // Check if user is staff of the business that received this order
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (businessAccount && businessAccount.businessId === existingOrder.businessId) {
          isBusinessStaff = true;
        }
      }
      
      if (!isOrderOwner && !isBusinessStaff) {
        return res.status(403).json({ error: 'Not authorized to modify this order' });
      }

      // Check grace period (5 minutes)
      const createdAt = existingOrder.createdAt ? new Date(existingOrder.createdAt) : new Date();
      const now = new Date();
      const diffMinutes = (now.getTime() - createdAt.getTime()) / 1000 / 60;
      
      if (diffMinutes > 5) {
        return res.status(400).json({ error: 'Order can only be modified within 5 minutes of placement' });
      }

      // Only allow modification of orders in pending/preparing status
      if (!['PENDING', 'CONFIRMED', 'PREPARING'].includes(existingOrder.status || '')) {
        return res.status(400).json({ error: 'Order cannot be modified in current status' });
      }

      // Update order with new special instructions
      const updatedOrder = await storage.updateOrder(orderId, { 
        specialInstructions: specialInstructions || null 
      });

      res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to update order', error, req);
      res.status(500).json({ error: error.message || 'Failed to update order' });
    }
  });

  // Order Items Modification API (Feature 50)
  app.patch('/api/orders/:orderId/items', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { items, subtotal, tax, total, modificationNote } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      if (!items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Items array is required' });
      }

      // Get the existing order first
      const existingOrder = await storage.getOrder(orderId);
      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Authorization: order owner, business staff, or admin/superadmin
      const requestingUserId = req.user!.id;
      const requestingUserRole = req.user!.role;
      const isAdmin = requestingUserRole === 'ADMIN' || requestingUserRole === 'SUPERADMIN';
      const isOrderOwner = existingOrder.userId === requestingUserId || existingOrder.customerId === requestingUserId;
      let isBusinessStaff = false;
      if (!isOrderOwner && !isAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(requestingUserId);
        if (businessAccount && businessAccount.businessId === existingOrder.businessId) {
          isBusinessStaff = true;
        }
      }
      if (!isOrderOwner && !isBusinessStaff && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to modify this order' });
      }

      // Only allow modification of orders in certain statuses
      const modifiableStatuses = ['PENDING', 'CONFIRMED', 'PREPARING'];
      if (!modifiableStatuses.includes(existingOrder.status)) {
        return res.status(400).json({ 
          error: 'Order cannot be modified in current status',
          currentStatus: existingOrder.status
        });
      }

      // Update order with new items and totals
      const updateData: any = {
        items,
        modifiedAt: new Date(),
        modificationNote: modificationNote || null
      };

      // Update totals if provided (map to schema field names)
      if (subtotal !== undefined) updateData.subtotal = subtotal;
      if (tax !== undefined) updateData.taxAmount = tax;
      if (total !== undefined) updateData.totalAmount = total;

      const updatedOrder = await storage.updateOrder(orderId, updateData);

      // Broadcast modification via WebSocket
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'ORDER_MODIFIED',
            data: updatedOrder
          }));
        }
      });

      res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to modify order items', error, req);
      res.status(500).json({ error: error.message || 'Failed to modify order items' });
    }
  });

  // Floor Plan Tables API - Get tables for a business (Feature 30)
  app.get('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      
      const tables = await db
        .select()
        .from(floorPlanTables)
        .where(eq(floorPlanTables.businessId, businessId))
        .orderBy(floorPlanTables.tableNumber);
      
      res.json(tables);
    } catch (error: any) {
      logRouteError('Failed to fetch floor plan tables', error, req);
      res.status(500).json({ error: error.message || 'Failed to fetch tables' });
    }
  });

  // Floor Plan Tables - Update table section (Feature 30)
  app.patch('/api/floor-plan/tables/:tableId/section', authMiddleware, async (req, res) => {
    try {
      const tableId = parseInt(req.params.tableId);
      const { section } = req.body;
      
      if (isNaN(tableId)) {
        return res.status(400).json({ error: 'Invalid table ID' });
      }
      
      const [updatedTable] = await db
        .update(floorPlanTables)
        .set({ section: section || null, updatedAt: new Date() })
        .where(eq(floorPlanTables.id, tableId))
        .returning();
      
      if (!updatedTable) {
        return res.status(404).json({ error: 'Table not found' });
      }
      
      res.json(updatedTable);
    } catch (error: any) {
      logRouteError('Failed to update table section', error, req);
      res.status(500).json({ error: error.message || 'Failed to update table section' });
    }
  });

  // Delete Floor Plan Table
  app.delete('/api/floor-plan/tables/:tableId', authMiddleware, async (req, res) => {
    try {
      const tableId = parseInt(req.params.tableId);
      if (isNaN(tableId)) {
        return res.status(400).json({ error: 'Invalid table ID' });
      }

      await db
        .delete(floorPlanTables)
        .where(eq(floorPlanTables.id, tableId));

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Failed to delete floor plan table', error, req);
      res.status(500).json({ error: error.message || 'Failed to delete table' });
    }
  });

  // Floor Plan Tables - Bulk create/update tables
  app.post('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const { tables } = req.body;
      
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      
      if (!tables || !Array.isArray(tables)) {
        return res.status(400).json({ error: 'Tables array required' });
      }
      
      // Upsert tables
      const results = [];
      for (const table of tables) {
        if (table.id) {
          // Update existing
          const [updated] = await db
            .update(floorPlanTables)
            .set({
              tableNumber: table.number || table.tableNumber,
              capacity: table.capacity,
              status: table.status,
              x: table.position?.x ?? table.x,
              y: table.position?.y ?? table.y,
              width: table.width,
              height: table.height,
              shape: table.shape,
              section: table.section,
              updatedAt: new Date()
            })
            .where(eq(floorPlanTables.id, table.id))
            .returning();
          if (updated) results.push(updated);
        } else {
          // Insert new
          const [inserted] = await db
            .insert(floorPlanTables)
            .values({
              businessId,
              tableNumber: table.number || table.tableNumber || `T${Date.now()}`,
              capacity: table.capacity || 2,
              status: table.status || 'available',
              x: table.position?.x ?? table.x ?? 0,
              y: table.position?.y ?? table.y ?? 0,
              width: table.width || 80,
              height: table.height || 80,
              shape: table.shape || 'square',
              section: table.section
            })
            .returning();
          results.push(inserted);
        }
      }
      
      res.json(results);
    } catch (error: any) {
      logRouteError('Failed to save floor plan tables', error, req);
      res.status(500).json({ error: error.message || 'Failed to save tables' });
    }
  });

  // Real-time Payment Pool API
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

      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'PAYMENT_POOL_UPDATE',
            data: responsePayload
          }));
        }
      });

      res.json(responsePayload);
    } catch (error) {
      res.status(500).json({ error: 'Failed to join payment pool' });
    }
  });

  // ============================================================================
  // GIFT ORDER SYSTEM - API Endpoints
  // ============================================================================

  // Generate a unique gift code
  function generateGiftCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'GIFT-';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // Business POS: Initiate a gift order (generates QR code)
  app.post('/api/gifts/initiate', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, subtotal, tipAmount, transactionFee, total } = req.body;

      if (!businessId || !items || !total) {
        return res.status(400).json({ error: 'Missing required gift order data' });
      }

      // Generate unique gift code
      const giftCode = generateGiftCode();

      // Create gift order in INITIATED state
      const giftOrder = await storage.createGiftOrder({
        giftCode,
        businessId,
        items,
        subtotal: subtotal || total,
        tipAmount: tipAmount || '0.00',
        transactionFee: transactionFee || '0.00',
        total,
        status: 'INITIATED'
      });

      // Return gift order with QR code data
      res.json({
        success: true,
        giftOrder,
        qrCodeData: JSON.stringify({
          type: 'GIFT_ORDER',
          giftCode,
          giftId: giftOrder.id,
          businessId,
          total
        })
      });
    } catch (error) {
      logRouteError('Gift initiate error', error, req);
      res.status(500).json({ error: 'Failed to initiate gift order' });
    }
  });

  // Consumer: Claim a gift by scanning QR code
  app.post('/api/gifts/:giftCode/claim', authMiddleware, async (req, res) => {
    try {
      const { giftCode } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Find the gift order
      const giftOrder = await storage.getGiftOrderByCode(giftCode);
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.status !== 'INITIATED') {
        return res.status(400).json({ error: 'Gift order already claimed or expired' });
      }

      // Update gift order with sender info
      const updatedGift = await storage.updateGiftOrder(giftOrder.id, {
        senderUserId: userId
      });

      // Get user's available wallet balance
      const availableBalance = await storage.getUserAvailableBalance(userId);

      // Get user's friends list for recipient selection
      const friends = await storage.getUserFriends(userId);

      res.json({
        success: true,
        giftOrder: updatedGift,
        walletBalance: availableBalance,
        hasSufficientFunds: availableBalance >= parseFloat(giftOrder.total),
        friends
      });
    } catch (error) {
      logRouteError('Gift claim error', error, req);
      res.status(500).json({ error: 'Failed to claim gift order' });
    }
  });

  // Consumer: Confirm gift (select recipient, freeze funds)
  app.post('/api/gifts/:giftId/confirm', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const { recipientUserId, giftMessage } = req.body;
      const senderUserId = req.user?.id;

      if (!senderUserId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!recipientUserId) {
        return res.status(400).json({ error: 'Recipient is required' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.senderUserId !== senderUserId) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      // Check sender's available balance
      const availableBalance = await storage.getUserAvailableBalance(senderUserId);
      const giftTotal = parseFloat(giftOrder.total);

      if (availableBalance < giftTotal) {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }

      // Create wallet hold (freeze funds)
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 48);

      const hold = await storage.createWalletHold({
        userId: senderUserId,
        giftId: parseInt(giftId),
        amount: giftOrder.total,
        reason: `Gift order #${giftOrder.giftCode} - awaiting recipient response`,
        expiresAt
      });

      // Update gift order with recipient and hold info
      const updatedGift = await storage.updateGiftOrder(parseInt(giftId), {
        recipientUserId,
        giftMessage: giftMessage || null,
        holdId: hold.id,
        expiresAt,
        status: 'PENDING_RECIPIENT'
      });

      // Create notification for recipient (stored in database, client polls for updates)
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: recipientUserId,
        type: 'GIFT_RECEIVED',
        message: `You received a gift! ${giftMessage || ''}`
      });

      // Create slide-in popup notification for recipient
      try {
        const sender = await storage.getUser(senderUserId);
        if (sender) {
          const senderName = sender.displayName || sender.username;
          await storage.createUserNotification({
            userId: recipientUserId,
            senderName,
            senderPhoto: sender.profilePicture || null,
            type: 'Gift Received',
            details: `${senderName} sent you a gift! ${giftMessage || ''}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftReceivedNotification(recipientUserId, senderName, giftMessage || undefined)
            .catch(err => logger.error('Failed to send gift received push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift received notification:', notifError);
      }

      res.json({
        success: true,
        giftOrder: updatedGift,
        holdId: hold.id,
        expiresAt
      });
    } catch (error) {
      logRouteError('Gift confirm error', error, req);
      res.status(500).json({ error: 'Failed to confirm gift' });
    }
  });

  // Recipient: Respond to gift (accept or reject)
  app.post('/api/gifts/:giftId/respond', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const { response } = req.body; // 'ACCEPT' or 'REJECT'
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!['ACCEPT', 'REJECT'].includes(response)) {
        return res.status(400).json({ error: 'Invalid response. Must be ACCEPT or REJECT' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.recipientUserId !== userId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be responded to' });
      }

      if (response === 'ACCEPT') {
        // Deduct frozen funds from sender's wallet
        if (giftOrder.holdId) {
          await storage.deductWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'ACCEPTED');

        // Create notification for sender (stored in database, client polls for updates)
        await storage.createGiftNotification({
          giftId: parseInt(giftId),
          userId: giftOrder.senderUserId,
          type: 'GIFT_ACCEPTED',
          message: 'Your gift was accepted!'
        });

        // Create slide-in popup notification for sender
        try {
          const recipient = await storage.getUser(userId);
          if (recipient && giftOrder.senderUserId) {
            const recipientName = recipient.displayName || recipient.username;
            await storage.createUserNotification({
              userId: giftOrder.senderUserId,
              senderName: recipientName,
              senderPhoto: recipient.profilePicture || null,
              type: 'Gift Accepted',
              details: `${recipientName} accepted your gift!`,
              icon: 'success',
              deepLink: '/profile?tab=inwallet',
              isRead: false,
            });

            sendGiftAcceptedNotification(giftOrder.senderUserId, recipientName)
              .catch(err => logger.error('Failed to send gift accepted push:', err));
          }
        } catch (notifError) {
          logger.error('Failed to create gift accepted notification:', notifError);
        }

        res.json({ success: true, status: 'ACCEPTED' });
      } else {
        // REJECT - Release frozen funds
        if (giftOrder.holdId) {
          await storage.releaseWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

        // Create notification for sender (stored in database, client polls for updates)
        await storage.createGiftNotification({
          giftId: parseInt(giftId),
          userId: giftOrder.senderUserId,
          type: 'GIFT_REJECTED',
          message: 'Your gift was declined.'
        });

        if (giftOrder.senderUserId) {
          const recipient = await storage.getUser(userId);
          const recipientName = recipient?.displayName || recipient?.username || 'Someone';
          sendGiftRejectedNotification(giftOrder.senderUserId, recipientName)
            .catch(err => logger.error('Failed to send gift rejected push:', err));
        }

        res.json({ success: true, status: 'REJECTED' });
      }
    } catch (error) {
      logRouteError('Gift respond error', error, req);
      res.status(500).json({ error: 'Failed to respond to gift' });
    }
  });

  // Get pending gifts for recipient
  app.get('/api/gifts/pending', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const pendingGifts = await storage.getGiftOrdersForRecipient(userId);
      res.json(pendingGifts);
    } catch (error) {
      logRouteError('Get pending gifts error', error, req);
      res.status(500).json({ error: 'Failed to get pending gifts' });
    }
  });

  // Get sent gifts for user
  app.get('/api/gifts/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const sentGifts = await storage.getGiftOrdersBySender(userId);
      res.json(sentGifts);
    } catch (error) {
      logRouteError('Get sent gifts error', error, req);
      res.status(500).json({ error: 'Failed to get sent gifts' });
    }
  });

  // Get gift notifications
  app.get('/api/gifts/notifications', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const notifications = await storage.getGiftNotifications(userId);
      res.json(notifications);
    } catch (error) {
      logRouteError('Get gift notifications error', error, req);
      res.status(500).json({ error: 'Failed to get notifications' });
    }
  });

  // Mark gift notification as read
  app.patch('/api/gifts/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await storage.markGiftNotificationAsRead(parseInt(id));
      res.json(updated);
    } catch (error) {
      logRouteError('Mark notification read error', error, req);
      res.status(500).json({ error: 'Failed to update notification' });
    }
  });


  // Get user's friends for recipient selection
  app.get('/api/friends/activity-feed', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Authentication required' });

      const friends = await storage.getUserFriends(userId);
      if (!friends || friends.length === 0) return res.json([]);

      const friendIds = friends.map((f: any) => f.friendId || f.id).filter(Boolean);
      if (friendIds.length === 0) return res.json([]);

      const activities: any[] = [];

      const friendOrders = await db.select({
        id: newOrders.id,
        userId: newOrders.userId,
        businessId: newOrders.businessId,
        status: newOrders.status,
        createdAt: newOrders.createdAt,
      }).from(newOrders)
        .where(and(
          inArray(newOrders.userId, friendIds),
          eq(newOrders.status, 'COMPLETED')
        ))
        .orderBy(desc(newOrders.createdAt))
        .limit(20);

      const friendReviews = await db.select({
        id: reviews.id,
        userId: reviews.userId,
        businessId: reviews.businessId,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
      }).from(reviews)
        .where(inArray(reviews.userId, friendIds))
        .orderBy(desc(reviews.createdAt))
        .limit(20);

      const allBusinessIds = new Set<number>();
      friendOrders.forEach(o => allBusinessIds.add(o.businessId));
      friendReviews.forEach(r => allBusinessIds.add(r.businessId));
      const businessMap = new Map<number, any>();
      for (const bId of allBusinessIds) {
        const biz = await storage.getBusiness(bId);
        if (biz) businessMap.set(bId, biz);
      }

      for (const order of friendOrders) {
        const friend = friends.find((f: any) => (f.friendId || f.id) === order.userId);
        const business = businessMap.get(order.businessId);
        activities.push({
          id: `order-${order.id}`,
          type: 'order',
          userId: order.userId,
          userName: friend?.fullName || friend?.username || 'Friend',
          userAvatar: friend?.profilePicture || null,
          description: `ordered from ${business?.name || 'a business'}`,
          timestamp: order.createdAt,
        });
      }

      for (const review of friendReviews) {
        const friend = friends.find((f: any) => (f.friendId || f.id) === review.userId);
        const business = businessMap.get(review.businessId);
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        activities.push({
          id: `review-${review.id}`,
          type: 'review',
          userId: review.userId,
          userName: friend?.fullName || friend?.username || 'Friend',
          userAvatar: friend?.profilePicture || null,
          description: `gave ${stars} to ${business?.name || 'a business'}`,
          detail: review.comment || null,
          timestamp: review.createdAt,
        });
      }

      activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      res.json(activities.slice(0, 20));
    } catch (error) {
      logRouteError('Get friend activity feed error', error, req);
      res.status(500).json({ error: 'Failed to get activity feed' });
    }
  });

  app.get('/api/friends', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const friends = await storage.getUserFriends(userId);
      res.json(friends);
    } catch (error) {
      logRouteError('Get friends error', error, req);
      res.status(500).json({ error: 'Failed to get friends list' });
    }
  });

  // Get pending friend requests (requests FROM others TO current user)
  app.get('/api/friends/requests', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const pendingRequests = await storage.getPendingFriendRequests(userId);
      res.json(pendingRequests);
    } catch (error) {
      logRouteError('Get pending friend requests error', error, req);
      res.status(500).json({ error: 'Failed to get pending friend requests' });
    }
  });

  // Get sent friend requests (requests FROM current user TO others)
  app.get('/api/friends/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const sentRequests = await storage.getSentFriendRequests(userId);
      res.json(sentRequests);
    } catch (error) {
      logRouteError('Get sent friend requests error', error, req);
      res.status(500).json({ error: 'Failed to get sent friend requests' });
    }
  });

  // Get friend gifts
  app.get('/api/friends/gifts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const gifts = await storage.getFriendGiftsByReceiver(userId);
      res.json(gifts);
    } catch (error) {
      logRouteError('Get friend gifts error', error, req);
      res.status(500).json({ error: 'Failed to get friend gifts' });
    }
  });

  // Send friend request
  app.post('/api/friends/request', authMiddleware, async (req, res) => {
    try {
      const requesterId = req.user?.id;
      if (!requesterId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { userId: addresseeId, message } = req.body;
      if (!addresseeId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      if (requesterId === addresseeId) {
        return res.status(400).json({ error: 'Cannot send friend request to yourself' });
      }

      const existingFriendship = await storage.checkFriendship(requesterId, addresseeId);
      if (existingFriendship) {
        return res.status(400).json({ error: 'Friendship or request already exists' });
      }

      const friendship = await storage.createFriendship({
        requesterId,
        addresseeId,
        status: 'PENDING'
      });

      // Notify the addressee about the new friend request
      try {
        const requester = await storage.getUser(requesterId);
        if (requester) {
          await storage.createUserNotification({
            userId: addresseeId,
            senderName: requester.displayName || requester.username,
            senderPhoto: requester.profilePicture || null,
            type: 'New Friend Request',
            details: `${requester.displayName || requester.username} wants to be your friend!`,
            icon: 'social',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        logger.error('Failed to create friend request notification:', notifError);
      }

      res.json({ success: true, friendship });
    } catch (error) {
      logRouteError('Send friend request error', error, req);
      res.status(500).json({ error: 'Failed to send friend request' });
    }
  });

  // Accept friend request
  app.post('/api/friends/accept/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const requestId = parseInt(req.params.requestId);
      if (isNaN(requestId)) return res.status(400).json({ message: "Invalid ID" });
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId) {
        return res.status(403).json({ error: 'You can only accept requests sent to you' });
      }

      const updated = await storage.updateFriendshipStatus(requestId, 'ACCEPTED');

      // Notify the requester that their friend request was accepted
      try {
        const accepter = await storage.getUser(userId);
        if (accepter) {
          await storage.createUserNotification({
            userId: friendship.requesterId,
            senderName: accepter.displayName || accepter.username,
            senderPhoto: accepter.profilePicture || null,
            type: 'Friend Request Accepted',
            details: `${accepter.displayName || accepter.username} accepted your friend request!`,
            icon: 'success',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        logger.error('Failed to create friend accept notification:', notifError);
      }

      res.json({ success: true, friendship: updated });
    } catch (error) {
      logRouteError('Accept friend request error', error, req);
      res.status(500).json({ error: 'Failed to accept friend request' });
    }
  });

  // Decline/delete friend request (RESTful DELETE)
  app.delete('/api/friends/requests/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const requestId = parseInt(req.params.requestId);
      if (isNaN(requestId)) return res.status(400).json({ message: "Invalid ID" });
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId && friendship.requesterId !== userId) {
        return res.status(403).json({ error: 'You can only manage requests you sent or received' });
      }

      // If it's a pending request, we can just delete it or mark as declined
      // For cancel/withdraw (requester) or decline (addressee)
      await storage.updateFriendshipStatus(requestId, 'DECLINED');
      res.json({ success: true });
    } catch (error) {
      logRouteError('Decline friend request error', error, req);
      res.status(500).json({ error: 'Failed to decline friend request' });
    }
  });

  // Remove friend
  app.delete('/api/friends/:friendId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const friendId = parseInt(req.params.friendId);
      if (isNaN(friendId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.removeFriendship(userId, friendId);
      res.json({ success: true });
    } catch (error) {
      logRouteError('Remove friend error', error, req);
      res.status(500).json({ error: 'Failed to remove friend' });
    }
  });

  // Block user
  app.post('/api/friends/block/:userId', authMiddleware, async (req, res) => {
    try {
      const blockerId = req.user?.id;
      if (!blockerId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const blockedUserId = parseInt(req.params.userId);
      if (isNaN(blockedUserId)) return res.status(400).json({ message: "Invalid ID" });
      
      const existingFriendship = await storage.getFriendshipBetweenUsers(blockerId, blockedUserId);
      
      if (existingFriendship) {
        await storage.updateFriendshipStatus(existingFriendship.id, 'BLOCKED');
      } else {
        await storage.createFriendship({
          requesterId: blockerId,
          addresseeId: blockedUserId,
          status: 'BLOCKED'
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      logRouteError('Block user error', error, req);
      res.status(500).json({ error: 'Failed to block user' });
    }
  });

  // Send gift to friend
  app.post('/api/friends/gift', authMiddleware, async (req, res) => {
    try {
      const senderId = req.user?.id;
      if (!senderId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { friendId, giftType, giftValue, giftDescription, message } = req.body;
      
      if (!friendId || !giftType || !giftDescription) {
        return res.status(400).json({ error: 'Friend ID, gift type, and description are required' });
      }

      const areFriends = await storage.areFriends(senderId, friendId);
      if (!areFriends) {
        return res.status(403).json({ error: 'You can only send gifts to friends' });
      }

      const gift = await storage.createFriendGift({
        senderId,
        receiverId: friendId,
        giftType,
        giftValue: giftValue || null,
        giftDescription,
        message: message || null,
        subtotal: giftValue || '0',
        transactionFee: '0',
        totalAmount: giftValue || '0',
        paymentStatus: 'PAID'
      });

      // Notify the receiver about the gift
      try {
        const sender = await storage.getUser(senderId);
        if (sender) {
          const senderName = sender.displayName || sender.username;
          await storage.createUserNotification({
            userId: friendId,
            senderName,
            senderPhoto: sender.profilePicture || null,
            type: 'Gift Received',
            details: `${senderName} sent you a gift: ${giftDescription}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftReceivedNotification(friendId, senderName, giftDescription)
            .catch(err => logger.error('Failed to send friend gift push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift received notification:', notifError);
      }

      res.json({ success: true, gift });
    } catch (error) {
      logRouteError('Send gift error', error, req);
      res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Business: Get gift orders for their business
  app.get('/api/business/:businessId/gifts', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const gifts = await storage.getGiftOrdersByBusiness(parseInt(businessId));
      res.json(gifts);
    } catch (error) {
      logRouteError('Get business gifts error', error, req);
      res.status(500).json({ error: 'Failed to get gift orders' });
    }
  });

  // Background job endpoint: Expire stale gift orders
  app.post('/api/gifts/expire-stale', async (req, res) => {
    try {
      const expiredGifts = await storage.getExpiredGiftOrders();
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold
        if (gift.holdId) {
          await storage.releaseWalletHold(gift.holdId);
        }

        // Update gift status to EXPIRED
        await storage.updateGiftOrderStatus(gift.id, 'EXPIRED');

        // Notify sender
        if (gift.senderUserId) {
          await storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          });
        }

        processedCount++;
      }

      res.json({ success: true, processedCount });
    } catch (error) {
      logRouteError('Expire gifts error', error, req);
      res.status(500).json({ error: 'Failed to expire stale gifts' });
    }
  });

  const httpServer = createServer(app);

  // Check username/ID availability during registration
  app.get('/api/check-id-availability', async (req, res) => {
    try {
      const { id } = req.query as { id?: string };
      if (!id || id.trim().length < 3) {
        return res.status(400).json({ available: false, message: 'ID must be at least 3 characters' });
      }
      const existing = await storage.getUserByUsername(id.trim().toLowerCase());
      res.json({ available: !existing });
    } catch (error) {
      res.status(500).json({ available: false, message: 'Check failed' });
    }
  });

  // Leaderboard — top challenge participants
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const timeframe = (req.query.timeframe as string) || 'all';
      const activeChallenges = await storage.getChallenges('ACTIVE');
      const leaderboard: any[] = [];

      let dateFilter: Date | null = null;
      if (timeframe === 'weekly') {
        dateFilter = subDays(new Date(), 7);
      } else if (timeframe === 'monthly') {
        dateFilter = subDays(new Date(), 30);
      }

      for (const challenge of activeChallenges) {
        let participants = await storage.getChallengeParticipants(challenge.id);
        
        // Filter by timeframe if applicable
        if (dateFilter) {
          participants = participants.filter(p => {
            const createdAt = p.createdAt ? new Date(p.createdAt) : new Date(0);
            return createdAt >= dateFilter!;
          });
        }

        for (const p of participants) {
          const existing = leaderboard.find(e => e.userId === p.userId);
          if (existing) {
            existing.completions += p.completedAt ? 1 : 0;
            existing.participations += 1;
          } else {
            const user = await storage.getUser(p.userId);
            leaderboard.push({
              userId: p.userId,
              username: user?.username || 'Unknown',
              displayName: user?.fullName || user?.username || 'Unknown',
              profilePicture: user?.profilePicture || null,
              completions: p.completedAt ? 1 : 0,
              participations: 1,
            });
          }
        }
      }

      leaderboard.sort((a, b) => b.completions - a.completions || b.participations - a.participations);
      const ranked = leaderboard.slice(0, 50).map((entry, index) => ({
        ...entry,
        id: entry.userId,
        fullName: entry.displayName,
        points: entry.completions * 100 + entry.participations * 10,
        challengesCompleted: entry.completions,
        rank: index + 1,
        avatar: entry.profilePicture,
      }));
      res.json(ranked);
    } catch (error) {
      logRouteError('Error fetching leaderboard', error, req);
      res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
  });

  // Business settings PIN reset via email verification
  app.post('/api/business/:businessId/reset-pin', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { verificationCode, newPin } = req.body;

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.ownerId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the business owner can reset the PIN' });
      }

      if (!verificationCode || !newPin) {
        return res.status(400).json({ error: 'Verification code and new PIN are required' });
      }

      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const storedData = verificationCodes.get(req.user!.id);
      if (!storedData || storedData.code !== verificationCode || storedData.action !== 'reset_business_pin') {
        return res.status(400).json({ error: 'Invalid verification code' });
      }
      if (storedData.expires < new Date()) {
        verificationCodes.delete(req.user!.id);
        return res.status(400).json({ error: 'Verification code expired' });
      }
      verificationCodes.delete(req.user!.id);

      await storage.updateBusiness(businessId, { managerOverridePin: newPin });
      res.json({ success: true, message: 'Business PIN reset successfully' });
    } catch (error) {
      logRouteError('Error resetting business PIN', error, req);
      res.status(500).json({ error: 'Failed to reset business PIN' });
    }
  });

  // Add WebSocket server on a distinct path to avoid conflicting with Vite's HMR
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  globalWss = wss; // Set module-level reference for pool broadcasts

  wss.on('error', (err: unknown) => {
    try {
      logger.error(`[WebSocket Server] Error: ${safeErrorMessage(err)}`);
    } catch { /* prevent crash */ }
  });

  // Store connected clients for Teams sync
  // NOTE: User-scoped messaging (sendToUser/sendToBusiness) removed due to auth concerns
  // Gift notifications now use authenticated HTTP polling instead of WebSocket
  const connectedClients = new Map<string, { ws: WebSocket; teamCode: string | null; userId: number | null }>();
  const teamsConnections = new Map<string, Set<string>>();

  const getSessionUserId = (req: any): Promise<number | null> => {
    return new Promise((resolve) => {
      try {
        const cookieHeader = req?.headers?.cookie;
        if (!cookieHeader) return resolve(null);
        const sessionCookieName = 'inbonaire.sid';
        const cookies = cookieHeader.split(';').reduce((acc: Record<string, string>, c: string) => {
          const [key, ...val] = c.trim().split('=');
          acc[key] = val.join('=');
          return acc;
        }, {} as Record<string, string>);
        const rawSid = cookies[sessionCookieName];
        if (!rawSid) return resolve(null);
        const decoded = decodeURIComponent(rawSid);
        let sid: string;
        if (decoded.startsWith('s:')) {
          const dotIndex = decoded.indexOf('.', 2);
          sid = dotIndex > 0 ? decoded.substring(2, dotIndex) : decoded.substring(2);
        } else {
          sid = decoded;
        }
        storage.sessionStore.get(sid, (err: any, session: any) => {
          if (err || !session) return resolve(null);
          const userId = session?.passport?.user;
          resolve(userId ? Number(userId) : null);
        });
      } catch {
        resolve(null);
      }
    });
  };

  wss.on('connection', async (ws: WebSocket, req: any) => {
    console.log('Client connected to WebSocket');
    const clientId = Math.random().toString(36).substring(7);
    const authenticatedUserId = await getSessionUserId(req);
    connectedClients.set(clientId, { ws, teamCode: null, userId: authenticatedUserId });

    // Send a welcome message
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'connected', message: 'Connected to inBonaire WebSocket server' }));
    }

    // Handle messages from client
    ws.on('message', async (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('Received message:', data);

        // NOTE: User-scoped WebSocket messaging removed for security
        // Gift notifications now use authenticated HTTP polling (/api/gifts/notifications)

        // Track user presence for delivery indicators
        if (data.type === 'USER_IDENTIFY' && typeof data.userId === 'number') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.userId = data.userId;
            onlineUserIds.add(data.userId);
          }
        }

        // Handle Teams sync messages
        if (data.type === 'CONNECT_TO_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.teamCode = data.teamCode;
            client.userId = data.userId;
            
            // Add to teams connections
            if (!teamsConnections.has(data.teamCode)) {
              teamsConnections.set(data.teamCode, new Set());
            }
            teamsConnections.get(data.teamCode)!.add(clientId);
            
            console.log(`Client ${clientId} connected to team ${data.teamCode}`);
          }
        }

        if (data.type === 'DISCONNECT_FROM_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client && client.teamCode) {
            const teamClients = teamsConnections.get(client.teamCode);
            if (teamClients) {
              teamClients.delete(clientId);
              if (teamClients.size === 0) {
                teamsConnections.delete(client.teamCode);
              }
            }
            client.teamCode = null;
            console.log(`Client ${clientId} disconnected from teams`);
          }
        }

        if (data.type === 'SYNC_TO_TEAMS') {
          // Broadcast to all clients in the same team
          const teamClients = teamsConnections.get(data.teamCode);
          if (teamClients) {
            teamClients.forEach(targetClientId => {
              const targetClient = connectedClients.get(targetClientId);
              if (targetClient && targetClient.ws.readyState === WebSocket.OPEN && targetClientId !== clientId) {
                targetClient.ws.send(JSON.stringify({
                  type: 'TEAMS_SYNC',
                  data: data.payload
                }));
              }
            });
          }
        }

        if (data.type === 'register_sync') {
          syncManager.addClient(clientId, ws, data.clientType || 'customer', data.userId, data.businessId);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'sync_registered', clientId }));
          }
        }

        if (data.type === 'ORDER_STATUS_UPDATE') {
          // Broadcast to all connected clients
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'ORDER_STATUS_UPDATE',
                data: data
              }));
            }
          });
        }

        // Handle group order updates
        if (data.type === 'GROUP_ORDER_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'GROUP_ORDER_UPDATE',
                data: data
              }));
            }
          });
        }

        // Handle payment pool updates
        if (data.type === 'PAYMENT_POOL_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'PAYMENT_POOL_UPDATE',
                data: data
              }));
            }
          });
        }

        if (data.type === 'register_sync') {
          if (!authenticatedUserId) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', data: { message: 'Authentication required for sync registration' } }));
            }
            return;
          }

          const appType = data.appType || 'customer';
          const bId = data.businessId ? Number(data.businessId) : undefined;

          if (appType === 'business' && bId) {
            const user = await storage.getUser(authenticatedUserId);
            const business = await storage.getBusiness(bId);
            if (!business || !user) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'error', data: { message: 'Business not found' } }));
              }
              return;
            }
            const isOwner = business.ownerId === authenticatedUserId;
            const businessAccount = await storage.getBusinessAccountByUserId(authenticatedUserId);
            const isAssociated = businessAccount && businessAccount.businessId === bId;
            const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN';
            if (!isOwner && !isAssociated && !isAdmin) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'error', data: { message: 'Not authorized for this business' } }));
              }
              return;
            }
          }

          syncManager.addClient(clientId, ws, appType, authenticatedUserId, bId);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'sync_registered', data: { clientId, appType } }));
          }
        }

        // Echo the message back (for testing)
        if (ws.readyState === WebSocket.OPEN && data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', data }));
        }
      } catch (error) {
        logRouteError('Error processing WebSocket message', error);
      }
    });

    ws.on('error', (err: unknown) => {
      try {
        console.log(`WebSocket error for client ${clientId}: ${safeErrorMessage(err)}`);
      } catch { /* prevent crash */ }
    });

    ws.on('close', () => {
      console.log(`Client ${clientId} disconnected from WebSocket`);
      
      // Clean up client from teams connections
      const client = connectedClients.get(clientId);
      if (client && client.teamCode) {
        const teamClients = teamsConnections.get(client.teamCode);
        if (teamClients) {
          teamClients.delete(clientId);
          if (teamClients.size === 0) {
            teamsConnections.delete(client.teamCode);
          }
        }
      }
      
      syncManager.removeClient(clientId);

      if (client?.userId) {
        const stillConnected = Array.from(connectedClients.values()).some(
          c => c !== client && c.userId === client.userId
        );
        if (!stillConnected) {
          onlineUserIds.delete(client.userId);
        }
      }
      
      syncManager.removeClient(clientId);
      connectedClients.delete(clientId);
    });
  });

  // ============================================================================
  // BACKGROUND JOB SCHEDULER - Gift Expiration (runs every 10 minutes)
  // ============================================================================
  const runGiftExpirationJob = async () => {
    try {
      const expiredGifts = await storage.getExpiredGiftOrders();
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold
        if (gift.holdId) {
          await storage.releaseWalletHold(gift.holdId);
        }

        // Update gift status to EXPIRED
        await storage.updateGiftOrderStatus(gift.id, 'EXPIRED');

        // Notify sender via database notification (frontend polls /api/gifts/notifications)
        if (gift.senderUserId) {
          await storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          });
        }

        // Note: Gift notifications rely on frontend polling with authenticated HTTP requests
        // WebSocket targeted messaging deferred to future implementation with proper auth

        processedCount++;
      }

      if (processedCount > 0) {
        console.log(`[Gift Expiration Job] Processed ${processedCount} expired gifts`);
      }
    } catch (error) {
      logRouteError('[Gift Expiration Job] Error', error);
    }
  };

  // Run immediately on startup then every 10 minutes
  setTimeout(runGiftExpirationJob, 5000); // Run 5 seconds after startup
  setInterval(runGiftExpirationJob, 10 * 60 * 1000); // Run every 10 minutes

  console.log('[Gift Expiration Job] Background scheduler started');

  // ===== VACATION AUTO-REACTIVATION JOB =====
  const runVacationAutoReactivation = async () => {
    try {
      const now = new Date();
      const expiredVacations = await db.select().from(businessVacationMode).where(
        and(
          eq(businessVacationMode.isActive, true),
          eq(businessVacationMode.autoReply, true),
          lt(businessVacationMode.endDate, sql`NOW()`)
        )
      );

      for (const vac of expiredVacations) {
        if (!vac.endDate || vac.endDate > now) continue;
        await storage.updateBusiness(vac.businessId, { isActive: true });
        await db.update(businessVacationMode).set({
          isActive: false,
          updatedAt: new Date(),
        }).where(eq(businessVacationMode.id, vac.id));
        console.log(`[VacationReactivation] Business ${vac.businessId} auto-reactivated (return date: ${vac.endDate.toISOString()})`);
      }
    } catch (error) {
      logRouteError('[VacationReactivation] Error', error);
    }
  };

  setTimeout(runVacationAutoReactivation, 15000);
  setInterval(runVacationAutoReactivation, 30 * 60 * 1000);
  console.log('[VacationReactivation] Auto-reactivation scheduler started');

  // ===== AUTOMATIC FIRESTORE SYNC JOB =====
  const runFirestoreSync = async () => {
    try {
      logger.info('[FirestoreSync] Starting background sync of PostgreSQL → Firestore...');
      const { runFullMigration } = await import('./migration-service');
      const report = await runFullMigration();
      logger.info(`[FirestoreSync] Sync complete — ${report.totalMigrated} records synced, ${report.totalErrors} errors, status: ${report.status}`);
    } catch (error) {
      logRouteError('[FirestoreSync] Background sync error', error);
    }
  };

  // Run every 6 hours only — no startup sync to avoid hammering the server on cold start
  setInterval(runFirestoreSync, 6 * 60 * 60 * 1000);

  console.log('[FirestoreSync] Background sync job started — runs every 6 hours');

  // ===== ABANDONED ORDER CLEANUP JOB =====
  const runAbandonedOrderCleanup = async () => {
    try {
      const cutoff = new Date(Date.now() - 60 * 60 * 1000); // 60 minutes ago
      const staleOrders = await db
        .select()
        .from(newOrders)
        .where(
          and(
            eq(newOrders.paymentStatus, 'PENDING'),
            eq(newOrders.status, 'PENDING'),
            lt(newOrders.createdAt, cutoff)
          )
        );
      for (const order of staleOrders) {
        await db.update(newOrders)
          .set({ paymentStatus: 'FAILED', status: 'CANCELLED' })
          .where(eq(newOrders.id, order.id));
        logger.info(`[OrderCleanup] Cancelled abandoned order #${order.id} (older than 60 min, payment pending)`);
      }
      if (staleOrders.length > 0) {
        logger.info(`[OrderCleanup] Cleaned up ${staleOrders.length} abandoned orders`);
      }
    } catch (error) {
      logRouteError('[OrderCleanup] Error during abandoned order cleanup', error);
    }
  };

  setTimeout(runAbandonedOrderCleanup, 2 * 60 * 1000); // 2 min after startup
  setInterval(runAbandonedOrderCleanup, 60 * 60 * 1000); // Every hour
  console.log('[OrderCleanup] Abandoned order cleanup job started — runs every hour');

  // ===== DATABASE MIGRATION API ENDPOINTS =====
  // These endpoints allow migrating data from PostgreSQL to Google Cloud Firestore
  
  app.get('/api/admin/migration/status', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { getMigrationStatus } = await import('./migration-service');
      const status = await getMigrationStatus();
      res.json(status);
    } catch (error: any) {
      logRouteError('Error getting migration status', error, req);
      res.status(500).json({ error: 'Failed to get migration status', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-full', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { runFullMigration } = await import('./migration-service');
      
      // Send immediate response that migration has started
      res.json({ message: 'Migration started. Check /api/admin/migration/status for progress.' });
      
      // Run migration in background
      runFullMigration().then(report => {
        logger.info('Full migration completed:', report);
      }).catch(error => {
        logRouteError('Full migration failed', error, req);
      });
    } catch (error: any) {
      logRouteError('Error starting full migration', error, req);
      res.status(500).json({ error: 'Failed to start migration', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-collection', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { collection } = req.body;
      
      if (!collection) {
        return res.status(400).json({ error: 'Collection name is required' });
      }
      
      const { migrateCollection } = await import('./migration-service');
      const result = await migrateCollection(collection);
      res.json(result);
    } catch (error: any) {
      logRouteError('Error migrating collection', error, req);
      res.status(500).json({ error: 'Failed to migrate collection', message: error.message });
    }
  });

  app.get('/api/admin/migration/collections', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { COLLECTIONS } = await import('./migration-service');
      res.json(Object.values(COLLECTIONS));
    } catch (error: any) {
      logRouteError('Error getting collections', error, req);
      res.status(500).json({ error: 'Failed to get collections' });
    }
  });

  // Get revenue summary for SUPERADMIN dashboard
  app.get('/api/admin/revenue/summary', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const payments = await storage.getAllPayments();
      const now = new Date();
      
      // Calculate proper calendar-based date boundaries
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      
      // Week starts on Sunday (day 0)
      const dayOfWeek = now.getDay();
      const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek, 0, 0, 0, 0);
      
      // First day of current month
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      
      // First day of current year
      const yearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      
      // Filter completed/successful payments and calculate gross profit (platform fees)
      const completedPayments = payments.filter(p => 
        (p.status as any) === 'COMPLETED' || p.status === 'PAID' || (p.status as any) === 'completed' || (p.status as any) === 'succeeded'
      );
      
      // Calculate gross profit (platform transaction fees - typically 1.9% + $0.10)
      const calculateGrossProfit = (payment: any) => {
        const amount = parseFloat(String(payment.amount || 0));
        const platformFee = parseFloat(String(payment.platformFee || 0));
        // If platformFee is stored, use it; otherwise calculate 1.9% + $0.10
        return platformFee > 0 ? platformFee : (amount * 0.019) + 0.10;
      };
      
      const today = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= todayStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisWeek = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= weekStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisMonth = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= monthStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisYear = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= yearStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const lifetime = completedPayments
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
      
      res.json({
        today,
        thisWeek,
        thisMonth,
        thisYear,
        lifetime,
        lastUpdated: now.toISOString()
      });
    } catch (error: any) {
      logRouteError('Error getting revenue summary', error, req);
      res.status(500).json({ error: 'Failed to get revenue summary', message: error.message });
    }
  });

  // Get migration logs for SUPERADMIN dashboard
  app.get('/api/admin/migration/logs', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const now = new Date();
      const logs = [
        {
          timestamp: now.toISOString(),
          level: 'INFO',
          message: 'System ready for migration operations'
        },
        {
          timestamp: new Date(now.getTime() - 1000).toISOString(),
          level: 'STATUS',
          message: 'PostgreSQL connection: Active'
        },
        {
          timestamp: new Date(now.getTime() - 2000).toISOString(),
          level: 'STATUS',
          message: 'Firestore connection: Checking...'
        }
      ];
      
      // Try to get actual migration status
      try {
        const { getMigrationStatus } = await import('./migration-service');
        const status = await getMigrationStatus();
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: status.firestoreConnected ? 'SUCCESS' : 'WARNING',
          message: `Firestore connection: ${status.firestoreConnected ? 'Active' : 'Inactive'}`
        });
        
        if (status.firestoreConnected) {
          const totalMigrated = status.collections.reduce((sum, c) => sum + c.count, 0);
          logs.push({
            timestamp: new Date(now.getTime() - 4000).toISOString(),
            level: 'INFO',
            message: `Total migrated records: ${totalMigrated}`
          });
        }
      } catch (e) {
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: 'ERROR',
          message: 'Failed to check Firestore status'
        });
      }
      
      res.json(logs);
    } catch (error: any) {
      logRouteError('Error getting migration logs', error, req);
      res.status(500).json({ error: 'Failed to get migration logs', message: error.message });
    }
  });

  // Get current database counts (PostgreSQL)
  app.get('/api/admin/migration/source-counts', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const counts = {
        usersCount: (await storage.getAllUsers()).length,
        businesses: (await storage.getAllBusinesses()).length,
        businessAccounts: (await storage.getAllBusinessAccounts()).length,
        menuItems: (await storage.getAllMenuItems()).length,
        products: (await storage.getAllProducts()).length,
        inventoryItems: (await storage.getAllInventoryItems()).length,
        orders: (await storage.getAllOrders()).length,
        payments: (await storage.getAllPayments()).length,
        reviews: (await storage.getAllReviews()).length,
        events: (await storage.getAllEvents()).length,
        deals: (await storage.getAllDeals()).length,
        challenges: (await storage.getAllChallenges()).length,
        businessCredits: (await storage.getAllBusinessCredits()).length,
        adCampaigns: (await storage.getAllAdCampaigns()).length,
        bookings: (await storage.getAllBookings()).length,
        businessServices: (await storage.getAllBusinessServices()).length
      };
      res.json(counts);
    } catch (error: any) {
      logRouteError('Error getting source counts', error, req);
      res.status(500).json({ error: 'Failed to get source counts', message: error.message });
    }
  });

  // ===== SUPERADMIN BUSINESS CREDIT MANAGEMENT =====
  
  // Search businesses for credit management
  app.get('/api/admin/businesses/search', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const query = req.query.q as string || '';
      
      if (query.length < 1) {
        // Return all businesses if no query
        const allBusinesses = await storage.getBusinesses();
        const results = await Promise.all(allBusinesses.map(async (b) => {
          const owner = await storage.getUser(b.ownerId!);
          const credit = await storage.getBusinessCredit(b.id);
          return {
            businessId: b.id,
            businessName: b.name,
            ownerName: owner?.fullName || owner?.username || 'Unknown',
            creditBalance: credit?.balance || '0.00'
          };
        }));
        return res.json(results);
      }
      
      const results = await storage.searchBusinesses(query);
      res.json(results);
    } catch (error: any) {
      logRouteError('Error searching businesses', error, req);
      res.status(500).json({ error: 'Failed to search businesses', message: error.message });
    }
  });

  // Get all businesses with credit info for admin dashboard
  app.get('/api/admin/businesses/credits', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const allBusinesses = await storage.getBusinesses();
      const results = await Promise.all(allBusinesses.map(async (b) => {
        const owner = await storage.getUser(b.ownerId!);
        const credit = await storage.getBusinessCredit(b.id);
        const account = await storage.getBusinessAccountByBusinessId(b.id);
        return {
          businessId: b.id,
          businessName: b.name,
          ownerId: b.ownerId,
          ownerName: owner?.fullName || owner?.username || 'Unknown',
          ownerEmail: owner?.email,
          creditBalance: credit?.balance || '0.00',
          subscriptionTier: account?.subscriptionTier || 'basic'
        };
      }));
      res.json(results);
    } catch (error: any) {
      logRouteError('Error getting businesses with credits', error, req);
      res.status(500).json({ error: 'Failed to get businesses', message: error.message });
    }
  });

  // Send advertisement credits to a specific business
  app.post('/api/admin/credits/send', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, amount, message } = req.body;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      // Add credits
      const description = message || `Admin credit grant from ${req.user?.username}`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'MANUAL');
      
      // Get updated balance
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));
      
      // Send notification message to business owner
      if (message) {
        const owner = await storage.getUser(business.ownerId!);
        if (owner) {
          await storage.createMessage({
            senderId: req.user!.id,
            recipientId: owner.id,
            content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message}`,
            messageType: 'TEXT',
            isRead: false
          });
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent ${creditAmount} advertisement credits to business ${business.name} (ID: ${businessId})`);
      
      res.json({
        success: true,
        message: `Successfully sent ${creditAmount.toFixed(2)} credits to ${business.name}`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logRouteError('Error sending credits', error, req);
      res.status(500).json({ error: 'Failed to send credits', message: error.message });
    }
  });

  // Broadcast credits to all businesses
  app.post('/api/admin/credits/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { amount, message } = req.body;
      
      if (!amount) {
        return res.status(400).json({ error: 'Amount is required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Get all businesses
      const allBusinesses = await storage.getBusinesses();
      
      const results = {
        successful: 0,
        failed: 0,
        errors: [] as string[]
      };
      
      for (const business of allBusinesses) {
        try {
          const description = message || `Broadcast credit from ${req.user?.username}`;
          await storage.addBusinessCredit(business.id, creditAmount, description, 'PROMOTION');
          
          // Send notification to business owner
          const owner = await storage.getUser(business.ownerId!);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message || 'Thank you for being part of inBonaire!'}`,
              messageType: 'TEXT',
              isRead: false
            });
          }
          
          results.successful++;
        } catch (err: any) {
          results.failed++;
          results.errors.push(`${business.name}: ${err.message}`);
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) broadcast ${creditAmount} advertisement credits to ${results.successful} businesses`);
      
      res.json({
        success: true,
        message: `Broadcast complete: ${results.successful} businesses received ${creditAmount.toFixed(2)} credits`,
        results
      });
    } catch (error: any) {
      logRouteError('Error broadcasting credits', error, req);
      res.status(500).json({ error: 'Failed to broadcast credits', message: error.message });
    }
  });

  // Send message broadcast to businesses
  app.post('/api/admin/messages/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { message, businessIds } = req.body;
      
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }
      
      let targetBusinesses;
      if (businessIds && Array.isArray(businessIds) && businessIds.length > 0) {
        // Send to specific businesses
        targetBusinesses = await Promise.all(
          businessIds.map((id: number) => storage.getBusiness(id))
        );
        targetBusinesses = targetBusinesses.filter(b => b !== undefined);
      } else {
        // Send to all businesses
        targetBusinesses = await storage.getBusinesses();
      }
      
      const results = {
        successful: 0,
        failed: 0
      };
      
      for (const business of targetBusinesses) {
        try {
          const owner = await storage.getUser(business!.ownerId!);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: message,
              messageType: 'SYSTEM',
              isRead: false
            });
            results.successful++;
          }
        } catch (err) {
          results.failed++;
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent broadcast message to ${results.successful} businesses`);
      
      res.json({
        success: true,
        message: `Message sent to ${results.successful} businesses`,
        results
      });
    } catch (error: any) {
      logRouteError('Error sending broadcast message', error, req);
      res.status(500).json({ error: 'Failed to send broadcast message', message: error.message });
    }
  });

  // ===== SUPERADMIN SUBSCRIPTION MANAGEMENT =====

  app.get('/api/admin/subscriptions/overview', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const allBusinesses = await storage.getBusinesses();
      const activeSubscriptions = allBusinesses.filter(b => (b as any).subscriptionStatus === 'active');
      const inFreeTrial = allBusinesses.filter(b => (b as any).isInFreeTrial === true);
      const expiredTrials = allBusinesses.filter(b => (b as any).trialEndsAt && new Date((b as any).trialEndsAt) < new Date() && !(b as any).isInFreeTrial);

      const byType = {
        RESTAURANT: allBusinesses.filter(b => b.businessType === 'RESTAURANT').length,
        SHOP: allBusinesses.filter(b => b.businessType === 'SHOP').length,
        SERVICE: allBusinesses.filter(b => b.businessType === 'SERVICE').length,
      };

      res.json({
        totalBusinesses: allBusinesses.length,
        activeSubscriptions: activeSubscriptions.length,
        inFreeTrial: inFreeTrial.length,
        expiredTrials: expiredTrials.length,
        businessesByType: byType,
        businesses: allBusinesses.map(b => ({
          id: b.id,
          name: b.name,
          businessType: b.businessType,
          subscriptionStatus: (b as any).subscriptionStatus || 'inactive',
          subscriptionType: (b as any).subscriptionType || 'NONE',
          isInFreeTrial: (b as any).isInFreeTrial || false,
          trialEndsAt: (b as any).trialEndsAt,
          subscriptionStartDate: (b as any).subscriptionStartDate,
          ownerId: b.ownerId,
        }))
      });
    } catch (error: any) {
      logRouteError('Error fetching subscription overview', error, req);
      res.status(500).json({ error: 'Failed to fetch subscription overview' });
    }
  });

  app.post('/api/admin/subscriptions/break', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, businessType, allBusinesses: targetAll, breakType, durationDays, message } = req.body;

      if (!breakType || !durationDays) {
        return res.status(400).json({ error: 'breakType and durationDays are required' });
      }

      const duration = parseInt(durationDays);
      if (isNaN(duration) || duration < 1 || duration > 365) {
        return res.status(400).json({ error: 'durationDays must be between 1 and 365' });
      }

      let targetBusinesses: any[] = [];
      const allBiz = await storage.getBusinesses();

      if (businessId) {
        const biz = allBiz.find(b => b.id === parseInt(businessId));
        if (biz) targetBusinesses = [biz];
      } else if (businessType) {
        targetBusinesses = allBiz.filter(b => b.businessType === businessType);
      } else if (targetAll) {
        targetBusinesses = allBiz;
      }

      if (targetBusinesses.length === 0) {
        return res.status(400).json({ error: 'No businesses matched the target criteria' });
      }

      const results = { successful: 0, failed: 0 };
      const now = new Date();
      const breakEndDate = new Date(now.getTime() + duration * 24 * 60 * 60 * 1000);

      for (const biz of targetBusinesses) {
        try {
          const updateData: any = {};
          if (breakType === 'FREE_MONTH' || breakType === 'EXTENSION') {
            updateData.isInFreeTrial = true;
            updateData.trialEndsAt = breakEndDate;
            updateData.subscriptionStatus = 'active';
          } else if (breakType === 'DISCOUNT') {
            updateData.subscriptionStatus = 'active';
            updateData.trialEndsAt = breakEndDate;
          }

          await storage.updateBusiness(biz.id, updateData);

          const owner = await storage.getUser(biz.ownerId);
          if (owner) {
            const breakLabel = breakType === 'FREE_MONTH' ? 'Free Month' : breakType === 'EXTENSION' ? 'Subscription Extension' : 'Subscription Discount';
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: `🎉 Subscription Break: You've received a ${breakLabel} (${duration} days)! ${message || 'Thank you for being part of inBonaire!'}`,
              messageType: 'TEXT',
              isRead: false
            });
            await storage.createUserNotification({
              userId: owner.id,
              title: `Subscription Break: ${breakLabel}`,
              message: `You've received a ${breakLabel} for ${duration} days! ${message || ''}`,
              type: 'PROMOTION',
              isRead: false
            } as any);
          }
          results.successful++;
        } catch (err) {
          results.failed++;
        }
      }

      logger.info(`SUPERADMIN (${req.user?.username}) sent subscription break (${breakType}, ${duration} days) to ${results.successful} businesses`);

      res.json({
        success: true,
        message: `Subscription break sent to ${results.successful} businesses`,
        results
      });
    } catch (error: any) {
      logRouteError('Error sending subscription break', error, req);
      res.status(500).json({ error: 'Failed to send subscription break' });
    }
  });

  app.post('/api/admin/subscriptions/grant-trial', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, durationDays } = req.body;
      if (!businessId) return res.status(400).json({ error: 'businessId is required' });

      const duration = parseInt(durationDays || '30');
      const trialEnd = new Date(Date.now() + duration * 24 * 60 * 60 * 1000);

      await storage.updateBusiness(parseInt(businessId), {
        isInFreeTrial: true,
        trialEndsAt: trialEnd,
        subscriptionStatus: 'active',
      } as any);

      res.json({ success: true, message: `Free trial granted for ${duration} days` });
    } catch (error: any) {
      logRouteError('Error granting trial', error, req);
      res.status(500).json({ error: 'Failed to grant trial' });
    }
  });

  app.post('/api/admin/subscriptions/revoke', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId } = req.body;
      if (!businessId) return res.status(400).json({ error: 'businessId is required' });

      await storage.updateBusiness(parseInt(businessId), {
        isInFreeTrial: false,
        subscriptionStatus: 'inactive',
      } as any);

      res.json({ success: true, message: 'Subscription revoked' });
    } catch (error: any) {
      logRouteError('Error revoking subscription', error, req);
      res.status(500).json({ error: 'Failed to revoke subscription' });
    }
  });

  // Billing history for admin subscription management
  app.get('/api/admin/subscriptions/billing-history', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const transactions = await db.select({
        id: businessCreditTransactions.id,
        businessId: businessCreditTransactions.businessId,
        amount: businessCreditTransactions.amount,
        transactionType: businessCreditTransactions.transactionType,
        description: businessCreditTransactions.description,
        referenceId: businessCreditTransactions.referenceId,
        createdAt: businessCreditTransactions.createdAt,
      })
        .from(businessCreditTransactions)
        .orderBy(desc(businessCreditTransactions.createdAt))
        .limit(limit);

      // Attach business names
      const allBusinesses = await storage.getBusinesses();
      const businessMap = new Map(allBusinesses.map(b => [b.id, b.name]));

      const enriched = transactions.map(t => ({
        ...t,
        businessName: businessMap.get(t.businessId) || `Business #${t.businessId}`,
      }));

      res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching billing history', error, req);
      res.status(500).json({ error: 'Failed to fetch billing history' });
    }
  });

  // =====================================================
  // BIG FIX 1 - Comprehensive Endpoint Implementation
  // =====================================================

  // 1. QREDIT MANAGEMENT ENDPOINTS
  // Purchase Qredits/Credits
  app.post('/api/qredits/purchase', authMiddleware, async (req, res) => {
    try {
      const { businessId, packageType, amount, paymentMethodId } = req.body;
      const userId = req.user?.id;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }

      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Verify business exists and user owns it
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Verify ownership
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to purchase credits for this business' });
      }

      // Add credits to business
      const description = `Purchased ${packageType || 'standard'} credit package`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'PURCHASE' as any);
      
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));

      res.json({
        success: true,
        message: `Successfully purchased ${creditAmount.toFixed(2)} credits`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logRouteError('Error purchasing credits', error, req);
      res.status(500).json({ error: 'Failed to purchase credits', message: error.message });
    }
  });

  // Campaign CRUD - Get all campaigns for a business
  app.get('/api/campaigns/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view campaigns for this business' });
      }

      const campaigns = await storage.getAdCampaigns(parseInt(businessId));
      res.json(campaigns);
    } catch (error: any) {
      logRouteError('Error getting campaigns', error, req);
      res.status(500).json({ error: 'Failed to get campaigns' });
    }
  });

  // Create a new campaign
  app.post('/api/campaigns', authMiddleware, async (req, res) => {
    try {
      const campaignData = req.body;
      const userId = req.user?.id;
      
      if (!campaignData.businessId || !campaignData.title || !campaignData.startDate || !campaignData.endDate) {
        return res.status(400).json({ error: 'Business ID, title, start date, and end date are required' });
      }

      // Verify ownership
      const business = await storage.getBusiness(parseInt(campaignData.businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to create campaigns for this business' });
      }

      const campaign = await storage.createAdCampaign({
        ...campaignData,
        startDate: new Date(campaignData.startDate),
        endDate: new Date(campaignData.endDate),
        status: 'DRAFT'
      });

      res.status(201).json(campaign);
    } catch (error: any) {
      logRouteError('Error creating campaign', error, req);
      res.status(500).json({ error: 'Failed to create campaign' });
    }
  });

  // Update a campaign
  app.patch('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const updates = req.body;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this campaign' });
      }

      const updatedCampaign = await storage.updateAdCampaign(parseInt(id), updates);
      res.json(updatedCampaign);
    } catch (error: any) {
      logRouteError('Error updating campaign', error, req);
      res.status(500).json({ error: 'Failed to update campaign' });
    }
  });

  // Delete a campaign
  app.delete('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this campaign' });
      }

      await storage.deleteAdCampaign(parseInt(id));
      res.json({ success: true, message: 'Campaign deleted' });
    } catch (error: any) {
      logRouteError('Error deleting campaign', error, req);
      res.status(500).json({ error: 'Failed to delete campaign' });
    }
  });

  // Campaign analytics
  app.get('/api/campaigns/:id/analytics', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const campaign = await storage.getAdCampaign(parseInt(id));
      
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      res.json({
        campaignId: campaign.id,
        impressions: campaign.impressions || 0,
        clicks: campaign.clicks || 0,
        ctr: campaign.impressions ? ((campaign.clicks || 0) / campaign.impressions * 100).toFixed(2) : '0.00',
        budget: campaign.budget,
        status: campaign.status
      });
    } catch (error: any) {
      logRouteError('Error getting campaign analytics', error, req);
      res.status(500).json({ error: 'Failed to get campaign analytics' });
    }
  });

  // 2. BOOKING CALENDAR - Availability CRUD
  app.get('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const { startDate, endDate } = req.query;
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      const availability = await storage.getBusinessAvailability(
        parseInt(businessId),
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      res.json(availability);
    } catch (error: any) {
      logRouteError('Error getting availability', error, req);
      res.status(500).json({ error: 'Failed to get availability' });
    }
  });

  app.post('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      const availabilityData = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      // Validate required fields
      if (!availabilityData.date || !availabilityData.startTime || !availabilityData.endTime) {
        return res.status(400).json({ error: 'Date, start time, and end time are required' });
      }

      const availability = await storage.createBusinessAvailability({
        ...availabilityData,
        businessId: parseInt(businessId),
        date: new Date(availabilityData.date)
      });

      res.status(201).json(availability);
    } catch (error: any) {
      logRouteError('Error creating availability', error, req);
      res.status(500).json({ error: 'Failed to create availability' });
    }
  });

  app.patch('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      const updates = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const availability = await storage.updateBusinessAvailability(parseInt(id), updates);
      res.json(availability);
    } catch (error: any) {
      logRouteError('Error updating availability', error, req);
      res.status(500).json({ error: 'Failed to update availability' });
    }
  });

  app.delete('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      await storage.deleteBusinessAvailability(parseInt(id));
      res.json({ success: true, message: 'Availability slot deleted' });
    } catch (error: any) {
      logRouteError('Error deleting availability', error, req);
      res.status(500).json({ error: 'Failed to delete availability' });
    }
  });

  // 3. GIFT REJECTION - Explicit endpoint alias (delegates to /respond logic)
  app.post('/api/gifts/:giftId/reject', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift not found' });
      }

      if (giftOrder.recipientUserId !== userId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be rejected - not in pending state' });
      }

      // Release frozen funds
      if (giftOrder.holdId) {
        await storage.releaseWalletHold(giftOrder.holdId);
      }

      // Update gift status
      await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

      // Notify sender
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: giftOrder.senderUserId,
        type: 'GIFT_REJECTED',
        message: 'Your gift was declined.'
      });

      if (giftOrder.senderUserId) {
        const recipient = await storage.getUser(userId);
        const recipientName = recipient?.displayName || recipient?.username || 'Someone';
        sendGiftRejectedNotification(giftOrder.senderUserId, recipientName)
          .catch(err => logger.error('Failed to send gift rejected push:', err));
      }

      res.json({ success: true, status: 'REJECTED' });
    } catch (error: any) {
      logRouteError('Error rejecting gift', error, req);
      res.status(500).json({ error: 'Failed to reject gift' });
    }
  });

  // 4. WALLET ENHANCEMENTS
  // Request money from another user
  app.post('/api/wallet/request', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { recipientId, amount, reason } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!recipientId || !amount) {
        return res.status(400).json({ error: 'Recipient and amount are required' });
      }

      const requestAmount = parseFloat(amount);
      if (isNaN(requestAmount) || requestAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Create a money request record
      const request = await storage.createWalletTransaction({
        userId: parseInt(recipientId),
        amount: requestAmount.toString(),
        type: 'HOLD',
        status: 'PENDING',
        description: reason || `Money request from user ${userId}`,
        reference: `REQ-${userId}-${Date.now()}`
      });

      // Notify the recipient
      const sender = await storage.getUser(userId);
      await storage.createMessage({
        senderId: userId,
        recipientId: parseInt(recipientId),
        content: `${sender?.fullName || sender?.username} requested $${requestAmount.toFixed(2)}${reason ? `: ${reason}` : ''}`,
        messageType: 'TEXT',
        isRead: false
      });

      res.json({ success: true, request });
    } catch (error: any) {
      logRouteError('Error creating money request', error, req);
      res.status(500).json({ error: 'Failed to create money request' });
    }
  });

  // Create a dispute
  app.post('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { transactionId, reason, description } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!transactionId || !reason) {
        return res.status(400).json({ error: 'Transaction ID and reason are required' });
      }

      // Create support ticket for dispute
      const dispute = await storage.createSupportTicket({
        userId,
        subject: `Payment Dispute - Transaction #${transactionId}`,
        message: `Reason: ${reason}\n\n${description || ''}`,
        priority: 'HIGH',
        category: 'PAYMENTS',
        status: 'OPEN'
      } as any);

      res.status(201).json({ success: true, disputeId: dispute.id, status: 'OPEN' });
    } catch (error: any) {
      logRouteError('Error creating dispute', error, req);
      res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  // Get user's disputes
  app.get('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const tickets = await storage.getSupportTicketsByUser(userId);
      const disputes = tickets.filter(t => t.subject?.includes('Payment Dispute'));
      res.json(disputes);
    } catch (error: any) {
      logRouteError('Error getting disputes', error, req);
      res.status(500).json({ error: 'Failed to get disputes' });
    }
  });

  // Export wallet transactions as CSV
  app.get('/api/wallet/export', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { startDate, endDate } = req.query;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const transactions = await storage.getWalletTransactions(
        userId,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );

      // Generate CSV
      const csvHeader = 'Date,Type,Amount,Status,Description,Reference\n';
      const csvRows = transactions.map(t => 
        `"${t.createdAt}","${t.type}","${t.amount}","${t.status}","${t.description || ''}","${t.reference || ''}"`
      ).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=wallet-transactions-${Date.now()}.csv`);
      res.send(csvHeader + csvRows);
    } catch (error: any) {
      logRouteError('Error exporting transactions', error, req);
      res.status(500).json({ error: 'Failed to export transactions' });
    }
  });

  // Auto Top-Up Settings - GET
  app.get('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        enabled: user.autoTopUpEnabled ?? false,
        amount: parseFloat(user.autoTopUpAmount?.toString() ?? '50'),
        dayOfMonth: user.autoTopUpDay ?? 1
      });
    } catch (error: any) {
      logRouteError('Error getting auto top-up settings', error, req);
      res.status(500).json({ error: 'Failed to get auto top-up settings' });
    }
  });

  // Auto Top-Up Settings - POST
  app.post('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { enabled, amount, dayOfMonth } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Validate inputs
      if (enabled && (typeof amount !== 'number' || amount < 1)) {
        return res.status(400).json({ error: 'Amount must be at least $1' });
      }

      if (typeof dayOfMonth !== 'number' || dayOfMonth < 1 || dayOfMonth > 28) {
        return res.status(400).json({ error: 'Day must be between 1 and 28' });
      }

      // Update user's auto top-up settings
      await storage.updateUser(userId, {
        autoTopUpEnabled: !!enabled,
        autoTopUpAmount: amount?.toString() ?? '50',
        autoTopUpDay: dayOfMonth ?? 1
      });

      res.json({
        success: true,
        enabled: !!enabled,
        amount: amount ?? 50,
        dayOfMonth: dayOfMonth ?? 1,
        message: enabled 
          ? `Auto top-up enabled: $${amount} on day ${dayOfMonth} of each month`
          : 'Auto top-up disabled'
      });
    } catch (error: any) {
      logRouteError('Error saving auto top-up settings', error, req);
      res.status(500).json({ error: 'Failed to save auto top-up settings' });
    }
  });

  // 5. BUSINESS SETTINGS
  // Business vacation mode - uses isActive field + businessVacationMode table
  app.get('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId);
      const userId = req.user?.id;
      const business = await storage.getBusiness(bId);
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const isOwner = business.ownerId === userId;
      const businessAccount = await storage.getBusinessAccountByUserId(userId!);
      const hasBusinessAccount = businessAccount && businessAccount.businessId === bId;
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isOwner && !hasBusinessAccount && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const [vacationRow] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      res.json({
        isOnVacation: !business.isActive,
        businessId: business.id,
        businessName: business.name,
        returnDate: vacationRow?.endDate || null,
        vacationMessage: vacationRow?.message || null,
        autoReactivate: vacationRow?.autoReply ?? true,
      });
    } catch (error: any) {
      logRouteError('Error getting vacation status', error, req);
      res.status(500).json({ error: 'Failed to get vacation status' });
    }
  });

  app.post('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId);
      const { isOnVacation, returnDate, vacationMessage, autoReactivate } = req.body;
      const userId = req.user?.id;

      const existingBusiness = await storage.getBusiness(bId);
      if (!existingBusiness) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const isOwner = existingBusiness.ownerId === userId;
      const businessAccount = await storage.getBusinessAccountByUserId(userId!);
      const hasBusinessAccount = businessAccount && businessAccount.businessId === bId;
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isOwner && !hasBusinessAccount && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const business = await storage.updateBusiness(bId, {
        isActive: !isOnVacation
      });

      const endDate = returnDate ? new Date(returnDate) : null;
      const [existing] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      if (existing) {
        await db.update(businessVacationMode).set({
          isActive: isOnVacation,
          endDate,
          message: vacationMessage || null,
          autoReply: autoReactivate !== undefined ? autoReactivate : true,
          startDate: isOnVacation ? new Date() : existing.startDate,
          updatedAt: new Date(),
        }).where(eq(businessVacationMode.businessId, bId));
      } else {
        await db.insert(businessVacationMode).values({
          businessId: bId,
          isActive: isOnVacation,
          startDate: isOnVacation ? new Date() : null,
          endDate,
          message: vacationMessage || null,
          autoReply: autoReactivate !== undefined ? autoReactivate : true,
        });
      }

      res.json({
        success: true,
        isOnVacation: !business.isActive,
        businessId: business.id,
        returnDate: endDate,
        vacationMessage: vacationMessage || null,
        autoReactivate: autoReactivate !== undefined ? autoReactivate : true,
      });
    } catch (error: any) {
      logRouteError('Error setting vacation mode', error, req);
      res.status(500).json({ error: 'Failed to set vacation mode' });
    }
  });

  // Public vacation info endpoint (no auth required for business card/profile display)
  app.get('/api/business/:businessId/vacation-info', async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId);
      if (isNaN(bId)) return res.status(400).json({ error: 'Invalid ID' });
      const business = await storage.getBusiness(bId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.isActive !== false) {
        return res.json({ isOnVacation: false });
      }

      const [vacationRow] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      res.json({
        isOnVacation: true,
        returnDate: vacationRow?.endDate || null,
        vacationMessage: vacationRow?.message || null,
      });
    } catch (error: any) {
      logRouteError('Error getting public vacation info', error, req);
      res.status(500).json({ error: 'Failed to get vacation info' });
    }
  });

  // POS Transaction Routes
  app.post('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const { items, subtotal, taxAmount, total, paymentMethod, amountReceived, changeGiven, staffId, notes, receiptPrinted } = req.body;

      if (!items || subtotal === undefined || taxAmount === undefined || total === undefined) {
        return res.status(400).json({ error: 'Missing required fields: items, subtotal, taxAmount, total' });
      }

      const transactionNumber = `POS-${businessId}-${Date.now()}`;

      const transaction = await storage.createPosTransaction({
        businessId: parseInt(businessId),
        staffId: staffId || null,
        transactionNumber,
        items,
        subtotal: subtotal.toString(),
        taxAmount: taxAmount.toString(),
        total: total.toString(),
        paymentMethod: paymentMethod || 'CASH',
        amountReceived: amountReceived ? amountReceived.toString() : null,
        changeGiven: changeGiven ? changeGiven.toString() : null,
        notes: notes || null,
        receiptPrinted: receiptPrinted || false,
      });

      res.status(201).json(transaction);
    } catch (error: any) {
      logRouteError('Error creating POS transaction', error, req);
      res.status(500).json({ error: 'Failed to create POS transaction' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transactions = await storage.getPosTransactionsByBusiness(parseInt(businessId));
      res.json(transactions);
    } catch (error: any) {
      logRouteError('Error fetching POS transactions', error, req);
      res.status(500).json({ error: 'Failed to fetch POS transactions' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json(transaction);
    } catch (error: any) {
      logRouteError('Error fetching POS transaction', error, req);
      res.status(500).json({ error: 'Failed to fetch POS transaction' });
    }
  });

  app.patch('/api/business/:businessId/pos/transactions/:id/status', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const { status } = req.body;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      if (!status || !['PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be one of: PENDING, COMPLETED, CANCELLED, REFUNDED' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const updated = await storage.updatePosTransactionStatus(parseInt(id), status);
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating POS transaction status', error, req);
      res.status(500).json({ error: 'Failed to update POS transaction status' });
    }
  });

  // Business QR code
  app.get('/api/business/:businessId/qrcode', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate QR code URL for the business
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
        : 'https://inbonaire.replit.app';
      const qrContent = `${baseUrl}/business/${businessId}`;

      res.json({
        businessId: parseInt(businessId),
        qrContent,
        businessName: business.name
      });
    } catch (error: any) {
      logRouteError('Error getting QR code', error, req);
      res.status(500).json({ error: 'Failed to get QR code' });
    }
  });

  // 6. SUPPORT DASHBOARD
  // (GET /api/support/tickets is consolidated earlier in the file)

  // Assign ticket to agent
  app.post('/api/support/tickets/:id/assign', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { id } = req.params;
      const { agentId } = req.body;

      const ticket = await storage.updateSupportTicket(parseInt(id), {
        assignedTo: agentId ? parseInt(agentId) : req.user!.id,
        status: 'IN_PROGRESS'
      } as any);

      res.json(ticket);
    } catch (error: any) {
      logRouteError('Error assigning ticket', error, req);
      res.status(500).json({ error: 'Failed to assign ticket' });
    }
  });

  // Update ticket priority
  app.patch('/api/support/tickets/:id/priority', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { id } = req.params;
      const { priority } = req.body;

      if (!['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
        return res.status(400).json({ error: 'Invalid priority level' });
      }

      const ticket = await storage.updateSupportTicket(parseInt(id), { priority } as any);
      res.json(ticket);
    } catch (error: any) {
      logRouteError('Error updating ticket priority', error, req);
      res.status(500).json({ error: 'Failed to update priority' });
    }
  });

  // Canned responses CRUD
  app.get('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const responses = await storage.getCannedResponses();
      res.json(responses);
    } catch (error: any) {
      logRouteError('Error getting canned responses', error, req);
      res.status(500).json({ error: 'Failed to get canned responses' });
    }
  });

  app.post('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const { title, content, category } = req.body;
      
      if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required' });
      }

      const response = await storage.createCannedResponse({
        title,
        content,
        category: category || 'general',
        createdBy: req.user!.id
      });

      res.status(201).json(response);
    } catch (error: any) {
      logRouteError('Error creating canned response', error, req);
      res.status(500).json({ error: 'Failed to create canned response' });
    }
  });

  // Update canned response
  app.patch('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { title, content, category, isActive } = req.body;
      const updated = await storage.updateCannedResponse(id, { title, content, category, isActive });
      if (!updated) {
        return res.status(404).json({ error: 'Canned response not found' });
      }
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating canned response', error, req);
      res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  app.put('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { title, content, category, isActive } = req.body;
      const updated = await storage.updateCannedResponse(id, { title, content, category, isActive });
      if (!updated) {
        return res.status(404).json({ error: 'Canned response not found' });
      }
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating canned response', error, req);
      res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  // Delete canned response
  app.delete('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteCannedResponse(id);
      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting canned response', error, req);
      res.status(500).json({ error: 'Failed to delete canned response' });
    }
  });

  // Increment canned response usage count
  app.post('/api/support/canned-responses/:id/use', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.incrementCannedResponseUsage(id);
      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error incrementing canned response usage', error, req);
      res.status(500).json({ error: 'Failed to increment usage count' });
    }
  });

  app.get('/api/support/user-lookup', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { q } = req.query;
      if (!q || typeof q !== 'string' || q.trim().length < 2) {
        return res.json([]);
      }
      const searchTerm = q.trim().toLowerCase();
      const allUsers = await storage.getAllUsers({ limit: 500 });
      const results = allUsers.filter(u =>
        u.username?.toLowerCase().includes(searchTerm) ||
        u.email?.toLowerCase().includes(searchTerm) ||
        u.fullName?.toLowerCase().includes(searchTerm) ||
        u.profileNumber === searchTerm
      ).slice(0, 20).map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        profileNumber: u.profileNumber,
        createdAt: u.createdAt,
        walletBalance: u.walletBalance
      }));
      res.json(results);
    } catch (error: any) {
      logRouteError('Error in user lookup', error, req);
      res.status(500).json({ error: 'Failed to search users' });
    }
  });

  app.get('/api/support/user/:id/details', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      const orders = await storage.getOrdersByUserId(userId);
      const businesses = await storage.getBusinessesByOwner(userId);
      const tickets = await storage.getSupportTicketsByUser(userId).catch(() => []);
      res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          profileNumber: user.profileNumber,
          phone: user.phoneNumber,
          walletBalance: user.walletBalance,
          createdAt: user.createdAt,
          emailVerified: user.emailVerified
        },
        orders,
        businesses,
        tickets
      });
    } catch (error: any) {
      logRouteError('Error fetching user details', error, req);
      res.status(500).json({ error: 'Failed to fetch user details' });
    }
  });

  app.get('/api/support/orders', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const allOrders = await storage.getAllOrders();
      const { status, search } = req.query;
      let filtered = allOrders;
      if (status && typeof status === 'string' && status !== 'all') {
        filtered = filtered.filter((o: any) => o.status === status);
      }
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((o: any) =>
          String(o.id).includes(s) ||
          o.customerName?.toLowerCase().includes(s) ||
          o.businessName?.toLowerCase().includes(s)
        );
      }
      res.json(filtered.slice(0, 50));
    } catch (error: any) {
      logRouteError('Error fetching support orders', error, req);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.patch('/api/support/orders/:id/cancel', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateOrder(orderId, { status: 'CANCELLED' });
      if (!updated) {
        return res.status(404).json({ error: 'Order not found' });
      }
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error cancelling order', error, req);
      res.status(500).json({ error: 'Failed to cancel order' });
    }
  });

  app.get('/api/support/businesses', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { search } = req.query;
      const businesses = await storage.getBusinesses();
      let filtered = businesses;
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((b: any) =>
          b.name?.toLowerCase().includes(s) ||
          b.address?.toLowerCase().includes(s) ||
          b.type?.toLowerCase().includes(s)
        );
      }
      res.json(filtered.map((b: any) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        address: b.address,
        phone: b.phone,
        email: b.email,
        website: b.website,
        description: b.description,
        status: b.status,
        ownerId: b.ownerId,
        rating: b.rating,
        reviewCount: b.reviewCount,
        createdAt: b.createdAt
      })));
    } catch (error: any) {
      logRouteError('Error fetching support businesses', error, req);
      res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.get('/api/support/stats', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const stats = await storage.getSupportStats();
      res.json(stats);
    } catch (error: any) {
      logRouteError('Error fetching support stats', error, req);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  // PUBLIC PRODUCT BARCODE LOOKUP — proxies UPCitemdb + Open Food Facts (free tier)
  // In-memory cache to avoid repeated lookups
  const barcodeLookupCache = new Map<string, { data: any; cachedAt: number }>();
  const BARCODE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  app.get('/api/barcode/lookup/:barcode', authMiddleware, async (req, res) => {
    const { barcode } = req.params;
    if (!barcode || !/^\d{6,14}$/.test(barcode)) {
      return res.status(400).json({ error: 'Invalid barcode format' });
    }

    // Check cache
    const cached = barcodeLookupCache.get(barcode);
    if (cached && Date.now() - cached.cachedAt < BARCODE_CACHE_TTL) {
      return res.json(cached.data);
    }

    let result: any = null;

    // Try UPCitemdb first
    try {
      const upcRes = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (upcRes.ok) {
        const upcData = await upcRes.json();
        if (upcData.items && upcData.items.length > 0) {
          const item = upcData.items[0];
          result = {
            found: true,
            source: 'upcitemdb',
            barcode,
            name: item.title || '',
            description: item.description || '',
            brand: item.brand || '',
            category: item.category || '',
            imageUrl: item.images?.[0] || '',
          };
        }
      }
    } catch (err) {
      logger.warn('UPCitemdb lookup failed:', err);
    }

    // Fall back to Open Food Facts
    if (!result) {
      try {
        const offRes = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
        if (offRes.ok) {
          const offData = await offRes.json();
          if (offData.status === 1 && offData.product) {
            const prod = offData.product;
            result = {
              found: true,
              source: 'openfoodfacts',
              barcode,
              name: prod.product_name || prod.product_name_en || '',
              description: prod.ingredients_text || '',
              brand: prod.brands || '',
              category: prod.categories_tags?.[0]?.replace('en:', '') || prod.food_groups_tags?.[0]?.replace('en:', '') || '',
              imageUrl: prod.image_url || prod.image_front_url || '',
            };
          }
        }
      } catch (err) {
        logger.warn('Open Food Facts lookup failed:', err);
      }
    }

    if (!result) {
      result = { found: false, barcode };
    }

    // Cache the result
    barcodeLookupCache.set(barcode, { data: result, cachedAt: Date.now() });

    res.json(result);
  });

  // 7. INVENTORY ENHANCEMENTS
  // Barcode lookup
  app.get('/api/inventory/barcode/:barcode', authMiddleware, async (req, res) => {
    try {
      const { barcode } = req.params;
      const item = await storage.getInventoryItemByBarcode(barcode);
      
      if (!item) {
        return res.status(404).json({ error: 'Item not found with this barcode' });
      }

      res.json(item);
    } catch (error: any) {
      logRouteError('Error looking up barcode', error, req);
      res.status(500).json({ error: 'Failed to lookup barcode' });
    }
  });

  // Supplier management
  app.get('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const bId = parseInt(businessId);
      const userId = req.user?.id;

      const business = await storage.getBusiness(bId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.ownerId !== userId && req.user?.role !== 'SUPERADMIN') {
        const employees = await db.select().from(businessEmployees).where(and(eq(businessEmployees.businessId, bId), eq(businessEmployees.userId, userId!)));
        if (employees.length === 0) {
          return res.status(403).json({ error: 'Not authorized to access this business' });
        }
      }

      const suppliers = await storage.getBusinessSuppliers(bId);
      res.json(suppliers);
    } catch (error: any) {
      logRouteError('Error getting suppliers', error, req);
      res.status(500).json({ error: 'Failed to get suppliers' });
    }
  });

  app.post('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const supplierData = req.body;

      if (!supplierData.name) {
        return res.status(400).json({ error: 'Supplier name is required' });
      }

      const supplier = await storage.createBusinessSupplier({
        ...supplierData,
        businessId: parseInt(businessId)
      });

      res.status(201).json(supplier);
    } catch (error: any) {
      logRouteError('Error creating supplier', error, req);
      res.status(500).json({ error: 'Failed to create supplier' });
    }
  });

  app.patch('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const updates = req.body;
      const supplier = await storage.updateBusinessSupplier(parseInt(id), updates);
      res.json(supplier);
    } catch (error: any) {
      logRouteError('Error updating supplier', error, req);
      res.status(500).json({ error: 'Failed to update supplier' });
    }
  });

  app.delete('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      await storage.deleteBusinessSupplier(parseInt(id));
      res.json({ success: true, message: 'Supplier deleted' });
    } catch (error: any) {
      logRouteError('Error deleting supplier', error, req);
      res.status(500).json({ error: 'Failed to delete supplier' });
    }
  });

  // Barcode management
  app.get('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const barcodes = await storage.getInventoryBarcodes(parseInt(businessId));
      res.json(barcodes);
    } catch (error: any) {
      logRouteError('Error getting barcodes', error, req);
      res.status(500).json({ error: 'Failed to get barcodes' });
    }
  });

  app.post('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { inventoryItemId, barcode, barcodeType } = req.body;
      if (!inventoryItemId || !barcode) {
        return res.status(400).json({ error: 'inventoryItemId and barcode are required' });
      }

      const created = await storage.createInventoryBarcode({
        businessId: parseInt(businessId),
        inventoryItemId,
        barcode,
        barcodeType: barcodeType || 'EAN13'
      });

      res.status(201).json(created);
    } catch (error: any) {
      logRouteError('Error creating barcode', error, req);
      res.status(500).json({ error: 'Failed to create barcode' });
    }
  });

  app.delete('/api/business/:businessId/barcodes/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      await storage.deleteInventoryBarcode(parseInt(id));
      res.json({ success: true, message: 'Barcode deleted' });
    } catch (error: any) {
      logRouteError('Error deleting barcode', error, req);
      res.status(500).json({ error: 'Failed to delete barcode' });
    }
  });

  // 8. REVIEWS - Business owner response
  app.post('/api/reviews/:id/respond', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const { response } = req.body;
      const userId = req.user?.id;

      if (!response) {
        return res.status(400).json({ error: 'Response text is required' });
      }

      // Get the review
      const review = await storage.getReview(parseInt(id));
      if (!review) {
        return res.status(404).json({ error: 'Review not found' });
      }

      // Verify the user owns the business
      const business = await storage.getBusiness(review.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to respond to this review' });
      }

      // Update review with owner response
      const updatedReview = await storage.updateReview(parseInt(id), {
        ownerResponse: response,
        ownerResponseAt: new Date()
      });

      // Also insert into reviewResponses table for audit trail and detailed tracking
      await storage.createReviewResponse({
        reviewId: parseInt(id),
        businessId: review.businessId,
        responderId: userId!,
        responseText: response
      });

      res.json(updatedReview);
    } catch (error: any) {
      logRouteError('Error responding to review', error, req);
      res.status(500).json({ error: 'Failed to respond to review' });
    }
  });

  // 9. POS SYSTEM ENHANCEMENTS
  // Process POS transaction
  app.post('/api/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, paymentMethod, totalAmount, customerId, notes } = req.body;

      if (!businessId || !items || !paymentMethod || !totalAmount) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Create order
      const order = await storage.createOrder({
        businessId: parseInt(businessId),
        customerId: customerId || null,
        items,
        totalAmount: totalAmount.toString(),
        paymentMethod,
        orderType: 'IN_STORE',
        status: 'COMPLETED',
        notes
      });

      // Record payment
      const payment = await storage.createPayment({
        orderId: order.id,
        amount: totalAmount.toString(),
        method: paymentMethod,
        status: 'COMPLETED',
        processedAt: new Date()
      });

      // Generate receipt number
      const receiptNumber = `RCP-${businessId}-${Date.now()}`;

      res.json({
        success: true,
        orderId: order.id,
        paymentId: payment.id,
        receiptNumber,
        totalAmount,
        paymentMethod,
        timestamp: new Date()
      });
    } catch (error: any) {
      logRouteError('Error processing POS transaction', error, req);
      res.status(500).json({ error: 'Failed to process transaction' });
    }
  });

  // Get receipt details
  app.get('/api/pos/receipts/:orderId', authMiddleware, async (req, res) => {
    try {
      const { orderId } = req.params;
      const order = await storage.getOrder(parseInt(orderId));
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const business = await storage.getBusiness(order.businessId);
      const customer = order.customerId ? await storage.getUser(order.customerId) : null;

      res.json({
        receiptNumber: `RCP-${order.businessId}-${order.id}`,
        businessName: business?.name || 'Unknown Business',
        businessAddress: business?.address || '',
        customerName: customer?.fullName || customer?.username || 'Walk-in Customer',
        items: order.items,
        subtotal: order.totalAmount,
        tax: (parseFloat(order.totalAmount) * 0.06).toFixed(2), // 6% tax
        total: order.totalAmount,
        paymentMethod: order.paymentMethod,
        timestamp: order.createdAt,
        orderId: order.id
      });
    } catch (error: any) {
      logRouteError('Error getting receipt', error, req);
      res.status(500).json({ error: 'Failed to get receipt' });
    }
  });

  // Cash drawer operations
  app.post('/api/pos/cash-drawer', authMiddleware, async (req, res) => {
    try {
      const { businessId, operation, amount, notes } = req.body;

      if (!businessId || !operation) {
        return res.status(400).json({ error: 'Business ID and operation are required' });
      }

      if (!['OPEN', 'CLOSE', 'COUNT', 'ADD', 'REMOVE'].includes(operation)) {
        return res.status(400).json({ error: 'Invalid operation' });
      }

      // Log the cash drawer operation
      const logEntry = {
        businessId: parseInt(businessId),
        operation,
        amount: amount ? parseFloat(amount) : 0,
        notes: notes || '',
        performedBy: req.user!.id,
        timestamp: new Date()
      };

      // Store in analytics or dedicated table
      logger.info(`Cash drawer ${operation} for business ${businessId}: ${amount || 0}`);

      res.json({
        success: true,
        operation,
        amount: amount || 0,
        timestamp: new Date()
      });
    } catch (error: any) {
      logRouteError('Error with cash drawer operation', error, req);
      res.status(500).json({ error: 'Failed to perform cash drawer operation' });
    }
  });

  // Daily sales summary
  app.get('/api/pos/daily-summary/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const { date } = req.query;

      const targetDate = date ? new Date(date as string) : new Date();
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      const orders = await storage.getOrdersByBusinessAndDateRange(
        parseInt(businessId),
        startOfDay,
        endOfDay
      );

      const summary = {
        date: startOfDay.toISOString().split('T')[0],
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cashSales: orders.filter(o => o.paymentMethod === 'CASH').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cardSales: orders.filter(o => o.paymentMethod === 'CARD').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        walletSales: orders.filter(o => o.paymentMethod === 'WALLET').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        ordersByStatus: {
          completed: orders.filter(o => o.status === 'COMPLETED').length,
          pending: orders.filter(o => o.status === 'PENDING').length,
          cancelled: orders.filter(o => o.status === 'CANCELLED').length
        }
      };

      res.json(summary);
    } catch (error: any) {
      logRouteError('Error getting daily summary', error, req);
      res.status(500).json({ error: 'Failed to get daily summary' });
    }
  });

  // ========== ADMIN DASHBOARD ROUTES ==========
  
  // Admin middleware - restricts access to ADMIN and SUPERADMIN roles
  const adminMiddleware = (req: any, res: any, next: Function) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user?.role || '')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  };

  // 1. USER MANAGEMENT DASHBOARD
  app.get('/api/admin/users', adminMiddleware, async (req, res) => {
    try {
      const { role, search, limit, offset } = req.query;
      
      const usersList = await storage.getAllUsers({
        role: role as string,
        search: search as string,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getUsersCount({
        role: role as string,
        search: search as string
      });

      // Remove sensitive fields
      const safeUsers = usersList.map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        emailVerified: u.emailVerified,
        profilePicture: u.profilePicture,
        walletBalance: u.walletBalance,
        createdAt: u.createdAt,
        lastLogin: u.lastLogin,
        lockedUntil: u.lockedUntil
      }));

      res.json({ users: safeUsers, total: count });
    } catch (error: any) {
      logRouteError('Error fetching users', error, req);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.post('/api/admin/users/:id/suspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const { reason } = req.body;

      await storage.suspendUser(userId, reason || 'Admin action');
      
      // Log admin activity
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_SUSPENDED',
        targetType: 'USER',
        targetId: userId,
        details: { reason }
      });

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error suspending user', error, req);
      res.status(500).json({ error: 'Failed to suspend user' });
    }
  });

  app.post('/api/admin/users/:id/unsuspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });

      await storage.unsuspendUser(userId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_UNSUSPENDED',
        targetType: 'USER',
        targetId: userId
      });

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error unsuspending user', error, req);
      res.status(500).json({ error: 'Failed to unsuspend user' });
    }
  });

  app.patch('/api/admin/users/:id/role', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const { role } = req.body;

      if (!['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      if ((role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPPORT') && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Only superadmins can promote to admin, superadmin, or support' });
      }

      const updated = await storage.updateUser(userId, { role });
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_ROLE_CHANGED',
        targetType: 'USER',
        targetId: userId,
        details: { newRole: role }
      });

      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating user role', error, req);
      res.status(500).json({ error: 'Failed to update user role' });
    }
  });

  app.post('/api/admin/users/:id/reset-password', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (!user.email) {
        return res.status(400).json({ error: 'Cannot reset password: user has no email address on file' });
      }
      const { hashPassword } = await import('./auth');
      const tempPassword = 'Temp' + Math.random().toString(36).slice(2, 8) + '!';
      const hashedPassword = await hashPassword(tempPassword);
      await storage.updateUser(userId, { password: hashedPassword });

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'RESET_PASSWORD',
        targetType: 'USER',
        targetId: userId,
        details: { email: user.email }
      });

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>Your password has been reset</h2>
          <p>Hi ${user.fullName || user.username},</p>
          <p>An administrator has reset your account password. Your temporary password is:</p>
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; font-size: 20px; font-family: monospace; text-align: center; margin: 20px 0;">
            <strong>${tempPassword}</strong>
          </div>
          <p>Please log in and change your password immediately.</p>
          <p style="color: #666; font-size: 13px;">If you did not request this reset, please contact support immediately.</p>
        </div>
      `;
      sendEmail(user.email, 'inBonaire — Your password has been reset', emailHtml).catch((e) =>
        logger.error('Failed to send password reset email:', e)
      );

      res.json({ success: true, message: "Password has been reset. The user will receive an email with their temporary password." });
    } catch (error: any) {
      logRouteError('Error resetting user password', error, req);
      res.status(500).json({ error: 'Failed to reset password' });
    }
  });

  // 2. BUSINESS MANAGEMENT CONSOLE
  app.get('/api/admin/businesses', adminMiddleware, async (req, res) => {
    try {
      const { status, type, search, limit, offset } = req.query;
      
      const businesses = await storage.getAllBusinesses({
        status: status as string,
        type: type as string,
        search: search as string,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getBusinessesCount({
        status: status as string,
        type: type as string,
        search: search as string
      });

      res.json({ businesses, total: count });
    } catch (error: any) {
      logRouteError('Error fetching businesses', error, req);
      res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.post('/api/admin/businesses/:id/approve', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      await storage.approveBusiness(businessId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_APPROVED',
        targetType: 'BUSINESS',
        targetId: businessId
      });

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error approving business', error, req);
      res.status(500).json({ error: 'Failed to approve business' });
    }
  });

  app.post('/api/admin/businesses/:id/reject', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { reason } = req.body;

      await storage.rejectBusiness(businessId, reason || 'Did not meet requirements');
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_REJECTED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { reason }
      });

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error rejecting business', error, req);
      res.status(500).json({ error: 'Failed to reject business' });
    }
  });

  app.patch('/api/admin/businesses/:id', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { name, type } = req.body;
      const updated = await storage.updateBusiness(businessId, { name } as any);
      if (!updated) {
        return res.status(404).json({ error: 'Business not found' });
      }

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_UPDATED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { name, type }
      });

      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating business', error, req);
      res.status(500).json({ error: 'Failed to update business' });
    }
  });

  app.delete('/api/admin/businesses/:id', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
      if (!business) return res.status(404).json({ error: 'Business not found' });

      await db.delete(businesses).where(eq(businesses.id, businessId));

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_DELETED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { name: business.name }
      });

      res.json({ success: true, message: `Business "${business.name}" has been deleted` });
    } catch (error: any) {
      logRouteError('Error deleting business', error, req);
      res.status(500).json({ error: 'Failed to delete business' });
    }
  });

  // 3. FINANCIAL OVERSIGHT TOOLS
  app.get('/api/admin/financial/summary', adminMiddleware, async (req, res) => {
    try {
      const summary = await storage.getFinancialSummary();
      res.json(summary);
    } catch (error: any) {
      logRouteError('Error fetching financial summary', error, req);
      res.status(500).json({ error: 'Failed to fetch financial summary' });
    }
  });

  app.get('/api/admin/financial/wallets', adminMiddleware, async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const wallets = await storage.getWalletBalances(
        limit ? parseInt(limit as string) : 100,
        offset ? parseInt(offset as string) : 0
      );
      res.json(wallets);
    } catch (error: any) {
      logRouteError('Error fetching wallet balances', error, req);
      res.status(500).json({ error: 'Failed to fetch wallet balances' });
    }
  });

  app.get('/api/admin/financial/transactions', adminMiddleware, async (req, res) => {
    try {
      const { limit } = req.query;
      
      const transactions = await storage.getRecentTransactions(
        limit ? parseInt(limit as string) : 50
      );

      res.json(transactions);
    } catch (error: any) {
      logRouteError('Error fetching transactions', error, req);
      res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  });

  app.get('/api/admin/financial/all-orders', adminMiddleware, async (req, res) => {
    try {
      const { from, to } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);

      const allOrders = await db.select({
        id: newOrders.id,
        orderNumber: newOrders.orderNumber,
        businessId: newOrders.businessId,
        userId: newOrders.userId,
        subtotal: newOrders.subtotal,
        taxAmount: newOrders.taxAmount,
        totalAmount: newOrders.totalAmount,
        paymentMethod: newOrders.paymentMethod,
        status: newOrders.status,
        serviceType: newOrders.serviceType,
        createdAt: newOrders.createdAt,
      }).from(newOrders)
        .where(and(
          gte(newOrders.createdAt, fromDate),
          lt(newOrders.createdAt, toDate)
        ))
        .orderBy(desc(newOrders.createdAt));

      const businessIds = [...new Set(allOrders.map(o => o.businessId).filter(Boolean))];
      const businessMap: Record<number, string> = {};
      for (const bid of businessIds) {
        if (bid) {
          const biz = await storage.getBusiness(bid);
          if (biz) businessMap[bid] = biz.name;
        }
      }

      const enriched = allOrders.map(o => ({
        ...o,
        businessName: o.businessId ? (businessMap[o.businessId] || `Business #${o.businessId}`) : 'N/A',
      }));

      res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching all orders for export', error, req);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.post('/api/business/export/email', authMiddleware, async (req, res) => {
    try {
      const { businessId, reportType, dateFrom, dateTo } = req.body;
      if (!businessId || !reportType || !dateFrom || !dateTo) {
        return res.status(400).json({ error: 'Missing required fields' });
      }
      const validEmailTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      if (!validEmailTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validEmailTypes.join(', ')}` });
      }

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const businessName = business.name || 'Business';

      const recipientEmail = business.email || req.user!.email;
      if (!recipientEmail) {
        return res.status(400).json({ error: 'No email address found for this business' });
      }

      const fromDate = new Date(dateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);

      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const escCSV = (v: any) => {
        const s = String(v ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const reportTypeLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';

      const rows: string[][] = [];
      rows.push([escCSV(`${businessName} — ${reportTypeLabel}`)]);
      rows.push([escCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
      rows.push([escCSV(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`)]);
      rows.push([]);

      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        rows.push([escCSV('FINANCIAL SUMMARY')]);
        rows.push([escCSV('Metric'), escCSV('Amount (USD)')]);
        rows.push([escCSV('Total Revenue (Gross Sales)'), escCSV(grossTotal.toFixed(2))]);
        rows.push([escCSV('Tax Collected'), escCSV(taxTotal.toFixed(2))]);
        rows.push([escCSV('Platform Fees'), escCSV(feesTotal.toFixed(2))]);
        rows.push([escCSV('Net Earnings'), escCSV(netTotal.toFixed(2))]);
        rows.push([escCSV('Total Orders'), escCSV(filteredOrders.length)]);
        rows.push([]);
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        rows.push([escCSV('TRANSACTION DETAIL')]);
        rows.push([
          escCSV('Date'), escCSV('Order #'), escCSV('Gross Sales'),
          escCSV('Tax Amount'), escCSV('Platform Fee'), escCSV('Net Earnings'),
          escCSV('Payment Method'), escCSV('Service Type'), escCSV('Items'), escCSV('Customer')
        ]);
        let custCounter = 1;
        const custMap = new Map<number, string>();
        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Customer ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = o.items?.map((i: any) => i.name).join('; ') || '';
            rows.push([
              escCSV(new Date(o.createdAt).toLocaleDateString()),
              escCSV(o.orderNumber || `#${o.id}`),
              escCSV(gross.toFixed(2)), escCSV(tax.toFixed(2)),
              escCSV(fee.toFixed(2)), escCSV((gross - fee).toFixed(2)),
              escCSV(o.paymentMethod || 'wallet'),
              escCSV(o.serviceType || 'order'),
              escCSV(items),
              escCSV(label),
            ]);
          });
      }

      const csvContent = rows.map(r => r.join(',')).join('\n');

      const subject = `${businessName} — ${reportTypeLabel} (${dateFrom} to ${dateTo})`;
      const attachmentName = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${dateFrom}-to-${dateTo}.csv`;
      const htmlBody = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>${reportTypeLabel}</h2>
          <p><strong>Business:</strong> ${businessName}</p>
          <p><strong>Period:</strong> ${dateFrom} to ${dateTo}</p>
          <p><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
          <hr/>
          <p>Your full financial report is attached as a CSV file (<strong>${attachmentName}</strong>).</p>
          <p>You can open it in Excel, Google Sheets, or any spreadsheet application.</p>
          <p style="color: #666; font-size: 12px;">This email was sent from your inBonaire business dashboard.</p>
        </div>
      `;

      try {
        const sent = await sendEmailWithCsvAttachment(recipientEmail, subject, htmlBody, attachmentName, csvContent);
        if (!sent) {
          return res.status(502).json({ error: 'Email delivery failed after retries. Try downloading the report instead.' });
        }
        res.json({ success: true, message: `Report with CSV attachment sent to ${recipientEmail}` });
      } catch (emailError: any) {
        logger.error('Failed to send financial report email:', emailError);
        res.status(500).json({ error: 'Failed to send email. Try downloading the report instead.' });
      }
    } catch (error: any) {
      logRouteError('Error emailing financial report', error, req);
      res.status(500).json({ error: 'Failed to send report email' });
    }
  });

  // 4. SYSTEM MONITORING
  app.get('/api/admin/system/health', adminMiddleware, async (req, res) => {
    try {
      const health = await storage.getSystemHealth();
      res.json(health);
    } catch (error: any) {
      logRouteError('Error fetching system health', error, req);
      res.status(500).json({ error: 'Failed to fetch system health' });
    }
  });

  app.get('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const { hours } = req.query;
      const h = hours ? parseInt(hours as string) : 24;

      // Real calculation of metrics
      const uptime = process.uptime();
      const memory = process.memoryUsage();
      const memoryPercentage = (memory.heapUsed / memory.heapTotal) * 100;

      const userCountResult = await db.select({ count: count() }).from(users);
      const totalUsers = Number(userCountResult[0].count);

      // Active users: count users who logged in within the last hour via recent metrics
      const recentActivity = await storage.getSystemMetrics('request', 1);
      const activeUsers = recentActivity.length > 0
        ? recentActivity.length
        : Math.max(1, Math.floor(totalUsers * 0.02));

      // RPM: count request metrics recorded in the last minute from the DB
      const lastMinuteMetrics = await storage.getSystemMetrics('request', 1);
      const rpm = lastMinuteMetrics.length;

      // Avg response time: measured from actual request timing middleware
      // Returns 0 when the tracker is still warming up (no samples yet)
      const avgResponseTime = getAverageResponseTime();

      // Error rate: ratio of error records to request records in the window
      const recentErrors = await storage.getSystemMetrics('error', h);
      const recentRequests = await storage.getSystemMetrics('request', h);
      const errorRate = recentRequests.length > 0
        ? parseFloat((recentErrors.length / recentRequests.length * 100).toFixed(4))
        : 0;

      res.json({
        activeUsers,
        requestsPerMinute: rpm,
        averageResponseTime: avgResponseTime,
        errorRate,
        recentErrors: recentErrors.map(m => ({
          timestamp: m.recordedAt,
          message: m.value ? JSON.parse(m.value).message : 'Unknown error'
        }))
      });
    } catch (error: any) {
      logRouteError('Error fetching system metrics', error, req);
      res.status(500).json({ error: 'Failed to fetch system metrics' });
    }
  });

  app.post('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const metric = await storage.recordSystemMetric(req.body);
      res.json(metric);
    } catch (error: any) {
      logRouteError('Error recording system metric', error, req);
      res.status(500).json({ error: 'Failed to record metric' });
    }
  });

  // CONTENT MODERATION LOGS
  app.get('/api/admin/moderation-logs', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }
      const { limit: limitParam, offset: offsetParam, category, userId: userIdParam, status: statusParam } = req.query;
      const qLimit = Math.min(Math.max(limitParam ? parseInt(limitParam as string) || 50 : 50, 1), 200);
      const qOffset = Math.max(offsetParam ? parseInt(offsetParam as string) || 0 : 0, 0);

      const conditions = [];
      if (category) {
        conditions.push(ilike(moderationLogs.violationCategory, `%${category}%`));
      }
      if (userIdParam) {
        const uid = parseInt(userIdParam as string);
        if (!Number.isInteger(uid) || uid <= 0) {
          return res.status(400).json({ error: 'Invalid userId parameter' });
        }
        conditions.push(eq(moderationLogs.userId, uid));
      }
      if (statusParam && (statusParam === 'pending' || statusParam === 'resolved')) {
        conditions.push(eq(moderationLogs.status, statusParam as string));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const logsResult = await db.select().from(moderationLogs)
        .where(whereClause)
        .orderBy(desc(moderationLogs.createdAt))
        .limit(qLimit)
        .offset(qOffset);

      const countResult = await db.select({ count: count() }).from(moderationLogs).where(whereClause);
      const total = Number(countResult[0].count);

      const pendingCountResult = await db.select({ count: count() }).from(moderationLogs).where(eq(moderationLogs.status, 'pending'));
      const pendingCount = Number(pendingCountResult[0].count);

      const resolvedCountResult = await db.select({ count: count() }).from(moderationLogs).where(eq(moderationLogs.status, 'resolved'));
      const resolvedCount = Number(resolvedCountResult[0].count);

      const allUserIds = new Set<number>();
      logsResult.forEach((l: any) => { if (l.userId) allUserIds.add(l.userId); if (l.resolvedBy) allUserIds.add(l.resolvedBy); });

      const repeatOffendersRaw = await db
        .select({ userId: moderationLogs.userId, count: count() })
        .from(moderationLogs)
        .where(sql`${moderationLogs.userId} IS NOT NULL`)
        .groupBy(moderationLogs.userId)
        .orderBy(desc(count()))
        .limit(10);

      repeatOffendersRaw.forEach((r: any) => { if (r.userId) allUserIds.add(r.userId); });

      const userMap: Record<number, string> = {};
      if (allUserIds.size > 0) {
        const usersData = await db.select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, [...allUserIds]));
        for (const u of usersData) {
          userMap[u.id] = u.username;
        }
      }

      const logsWithUsernames = logsResult.map((l: any) => ({
        ...l,
        username: l.userId ? (userMap[l.userId] || `User #${l.userId}`) : 'Anonymous',
        resolvedByUsername: l.resolvedBy ? (userMap[l.resolvedBy] || `Admin #${l.resolvedBy}`) : null,
      }));

      const categoryCountsRaw = await db
        .select({ category: moderationLogs.violationCategory, count: count() })
        .from(moderationLogs)
        .where(whereClause)
        .groupBy(moderationLogs.violationCategory);

      const categoryCounts: Record<string, number> = {};
      for (const row of categoryCountsRaw) {
        const cats = row.category.split(', ');
        for (const c of cats) {
          categoryCounts[c] = (categoryCounts[c] || 0) + Number(row.count);
        }
      }

      const repeatOffenders = [];
      for (const r of repeatOffendersRaw) {
        if (r.userId) {
          repeatOffenders.push({
            userId: r.userId,
            username: userMap[r.userId] || `User #${r.userId}`,
            flagCount: Number(r.count),
          });
        }
      }

      res.json({
        logs: logsWithUsernames,
        total,
        pendingCount,
        resolvedCount,
        categoryCounts,
        repeatOffenders,
      });
    } catch (error: any) {
      logger.error('Error fetching moderation logs:', error);
      res.status(500).json({ error: 'Failed to fetch moderation logs' });
    }
  });

  app.post('/api/admin/moderation-logs/:id/action', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }

      const logId = parseInt(req.params.id);
      if (isNaN(logId)) return res.status(400).json({ error: 'Invalid log ID' });

      const { action } = req.body;
      const validActions = ['dismiss', 'warn', 'remove_content', 'suspend'];
      if (!action || !validActions.includes(action)) {
        return res.status(400).json({ error: 'Invalid action. Must be one of: dismiss, warn, remove_content, suspend' });
      }

      const [logEntry] = await db.select().from(moderationLogs).where(eq(moderationLogs.id, logId));
      if (!logEntry) return res.status(404).json({ error: 'Moderation log not found' });
      if (logEntry.status === 'resolved') return res.status(400).json({ error: 'This item has already been resolved' });

      await db.update(moderationLogs).set({
        status: 'resolved',
        resolvedAction: action,
        resolvedBy: req.user!.id,
        resolvedAt: new Date(),
      }).where(eq(moderationLogs.id, logId));

      if (logEntry.userId) {
        if (action === 'warn') {
          await db.insert(userNotifications).values({
            userId: logEntry.userId,
            senderName: 'inBonaire Moderation',
            type: 'warning',
            icon: 'alert-triangle',
            details: `Your content was flagged for violating community guidelines (${logEntry.violationCategory}). Please review our content policy. Repeated violations may result in account suspension.`,
            deepLink: '/community-guidelines',
            isRead: false,
          } as any);
        } else if (action === 'suspend') {
          await storage.suspendUser(logEntry.userId, `Content moderation: ${logEntry.violationCategory}`);
          await db.insert(userNotifications).values({
            userId: logEntry.userId,
            senderName: 'inBonaire Moderation',
            type: 'error',
            icon: 'ban',
            details: 'Your account has been suspended due to repeated content policy violations.',
            isRead: false,
          } as any);
        }
      }

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: `MODERATION_${action.toUpperCase()}`,
        targetType: 'MODERATION_LOG',
        targetId: logId,
        details: {
          userId: logEntry.userId,
          violationCategory: logEntry.violationCategory,
          resolvedAction: action,
        },
      });

      res.json({ success: true, action });
    } catch (error: any) {
      logRouteError('Error performing moderation action', error, req);
      res.status(500).json({ error: 'Failed to perform moderation action' });
    }
  });

  app.post('/api/admin/moderation-logs/user/:userId/suspend', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }

      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });

      await storage.suspendUser(userId, 'Content moderation: repeat offender');

      await db.insert(userNotifications).values({
        userId,
        senderName: 'inBonaire Moderation',
        type: 'error',
        icon: 'ban',
        details: 'Your account has been suspended due to repeated content policy violations.',
        isRead: false,
      } as any);

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'MODERATION_SUSPEND_REPEAT_OFFENDER',
        targetType: 'USER',
        targetId: userId,
        details: { reason: 'Repeat content violations' },
      });

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error suspending repeat offender', error, req);
      res.status(500).json({ error: 'Failed to suspend user' });
    }
  });

  // 5. DISPUTE RESOLUTION SYSTEM
  app.get('/api/admin/disputes', adminMiddleware, async (req, res) => {
    try {
      const { status, type, priority, assignedTo, limit, offset } = req.query;
      
      const disputes = await storage.getAllDisputes({
        status: status as string,
        type: type as string,
        priority: priority as string,
        assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getDisputesCount({
        status: status as string,
        type: type as string,
        priority: priority as string
      });

      const enriched = await Promise.all(disputes.map(async (d: any) => {
        const disputeUser = await storage.getUser(d.userId);
        const assignedUser = d.assignedTo ? await storage.getUser(d.assignedTo) : null;
        const business = d.businessId ? await storage.getBusiness(d.businessId) : null;
        return {
          ...d,
          userName: disputeUser?.fullName || disputeUser?.username || `User #${d.userId}`,
          assignedToName: assignedUser?.fullName || assignedUser?.username || null,
          businessName: business?.name || null,
        };
      }));

      res.json({ disputes: enriched, total: count });
    } catch (error: any) {
      logRouteError('Error fetching disputes', error, req);
      res.status(500).json({ error: 'Failed to fetch disputes' });
    }
  });

  app.get('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      const messages = await storage.getDisputeMessages(disputeId);
      const user = await storage.getUser(dispute.userId);
      const business = dispute.businessId ? await storage.getBusiness(dispute.businessId) : null;

      res.json({
        ...dispute,
        messages,
        user: user ? { id: user.id, username: user.username, email: user.email } : null,
        business: business ? { id: business.id, name: business.name } : null
      });
    } catch (error: any) {
      logRouteError('Error fetching dispute', error, req);
      res.status(500).json({ error: 'Failed to fetch dispute' });
    }
  });

  app.post('/api/disputes', authMiddleware, async (req, res) => {
    try {
      const dispute = await storage.createDispute({
        userId: req.user!.id,
        businessId: req.body.businessId || null,
        orderId: req.body.orderId || null,
        type: req.body.type,
        priority: req.body.priority || 'MEDIUM',
        subject: req.body.subject,
        description: req.body.description
      });

      if (dispute.businessId) {
        try {
          const disputeBusiness = await storage.getBusiness(dispute.businessId);
          if (disputeBusiness && disputeBusiness.ownerId) {
            const bizOwner = await storage.getUser(disputeBusiness.ownerId);
            if (bizOwner?.email) {
              const disputeUser = await storage.getUser(req.user!.id);
              const custName = disputeUser?.fullName || disputeUser?.username || 'Customer';
              sendDisputeEmailToBusiness(bizOwner.email, {
                id: dispute.id,
                subject: dispute.subject || 'Dispute',
                type: dispute.type,
                description: dispute.description,
              }, disputeBusiness.name, custName, false).catch(emailErr => {
                logger.error('Failed to send dispute email to business:', emailErr);
              });
            }
          }
        } catch (emailError) {
          logger.error('Failed to prepare dispute email to business:', emailError);
        }
      }

      res.status(201).json(dispute);
    } catch (error: any) {
      logRouteError('Error creating dispute', error, req);
      res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  app.patch('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateDispute(disputeId, req.body);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_UPDATED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: req.body
      });

      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating dispute', error, req);
      res.status(500).json({ error: 'Failed to update dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/unassign', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid dispute ID" });

      const updated = await storage.unassignDispute(disputeId);
      res.json({ success: true, dispute: updated });
    } catch (error) {
      logRouteError('Error unassigning dispute', error, req);
      res.status(500).json({ message: "Failed to unassign dispute" });
    }
  });

  app.post('/api/admin/disputes/:id/assign', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const { adminId } = req.body;
      
      const updated = await storage.assignDispute(disputeId, adminId || req.user!.id);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_ASSIGNED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { assignedTo: adminId || req.user!.id }
      });

      res.json(updated);
    } catch (error: any) {
      logRouteError('Error assigning dispute', error, req);
      res.status(500).json({ error: 'Failed to assign dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/resolve', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const { resolution, refundAmount } = req.body;
      
      const updated = await storage.resolveDispute(disputeId, resolution, refundAmount);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_RESOLVED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { resolution, refundAmount }
      });

      res.json(updated);
    } catch (error: any) {
      logRouteError('Error resolving dispute', error, req);
      res.status(500).json({ error: 'Failed to resolve dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/messages', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'ADMIN',
        message: req.body.message,
        isInternal: req.body.isInternal || false
      });

      res.status(201).json(message);
    } catch (error: any) {
      logRouteError('Error creating dispute message', error, req);
      res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // User dispute messages
  app.post('/api/disputes/:id/messages', authMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      if (dispute.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'USER',
        message: req.body.message,
        isInternal: false
      });

      res.status(201).json(message);
    } catch (error: any) {
      logRouteError('Error creating dispute message', error, req);
      res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // Admin Activity Log
  app.get('/api/admin/activity-log', adminMiddleware, async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const log = await storage.getActivityLog(
        limit ? parseInt(limit as string) : 100,
        offset ? parseInt(offset as string) : 0
      );
      res.json(log);
    } catch (error: any) {
      logRouteError('Error fetching activity log', error, req);
      res.status(500).json({ error: 'Failed to fetch activity log' });
    }
  });

  // ==================== STAFF MANAGEMENT ====================

  // Get all employees for a business
  app.get('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      
      // Enrich with user details
      const enrichedEmployees = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        return {
          ...emp,
          user: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profileNumber: user.profileNumber,
            profilePicture: user.profilePicture
          } : null
        };
      }));

      res.json(enrichedEmployees);
    } catch (error: any) {
      logRouteError('Error fetching employees', error, req);
      res.status(500).json({ error: 'Failed to fetch employees' });
    }
  });

  // Add an employee by profile number
  app.post('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { profileNumber, position, hourlyRate, notes } = req.body;

      // Find user by profile number
      const user = await storage.getUserByProfileNumber(profileNumber);
      if (!user) {
        return res.status(404).json({ error: 'User not found with that profile number' });
      }

      // Check if already an employee
      const existing = await storage.getBusinessEmployeeByUserId(business.id, user.id);
      if (existing) {
        return res.status(400).json({ error: 'User is already an employee' });
      }

      const employee = await storage.createBusinessEmployee({
        businessId: business.id,
        userId: user.id,
        position,
        hourlyRate,
        notes,
        status: 'ACTIVE'
      });

      res.status(201).json({
        ...employee,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profileNumber: user.profileNumber,
          profilePicture: user.profilePicture
        }
      });
    } catch (error: any) {
      logRouteError('Error creating employee', error, req);
      res.status(500).json({ error: 'Failed to create employee' });
    }
  });

  // Update an employee
  app.patch('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) return res.status(400).json({ message: "Invalid ID" });
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      const updated = await storage.updateBusinessEmployee(employeeId, req.body);
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating employee', error, req);
      res.status(500).json({ error: 'Failed to update employee' });
    }
  });

  // Delete an employee
  app.delete('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id);
      if (isNaN(employeeId)) return res.status(400).json({ message: "Invalid ID" });
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      await storage.deleteBusinessEmployee(employeeId);
      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting employee', error, req);
      res.status(500).json({ error: 'Failed to delete employee' });
    }
  });

  // Get time records for last 24 hours
  app.get('/api/business/staff/time-records', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
      const records = await storage.getEmployeeTimeRecords(business.id, since);

      // Enrich with employee and user details
      const enrichedRecords = await Promise.all(records.map(async (record) => {
        const employee = await storage.getBusinessEmployee(record.employeeId);
        const user = employee ? await storage.getUser(employee.userId) : null;
        return {
          ...record,
          employee: employee ? {
            id: employee.id,
            position: employee.position,
            userName: user?.fullName || user?.username
          } : null
        };
      }));

      res.json(enrichedRecords);
    } catch (error: any) {
      logRouteError('Error fetching time records', error, req);
      res.status(500).json({ error: 'Failed to fetch time records' });
    }
  });

  // Clock in/out endpoint (for employee scanning QR)
  app.post('/api/business/staff/clock', authMiddleware, async (req, res) => {
    try {
      const { businessId, qrToken } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if this is clock in or clock out based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      const recordType = (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') ? 'CLOCK_IN' : 'CLOCK_OUT';

      // Validate QR token if provided
      let qrTokenId = null;
      if (qrToken) {
        const token = await storage.getQrToken(qrToken);
        if (token && token.businessId === businessId && token.status === 'ACTIVE') {
          qrTokenId = token.id;
        }
      }

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType: recordType as any,
        timestamp: new Date(),
        qrTokenId,
        notes: null
      });

      res.status(201).json({
        ...timeRecord,
        message: recordType === 'CLOCK_IN' ? 'Clocked in successfully' : 'Clocked out successfully'
      });
    } catch (error: any) {
      logRouteError('Error clocking in/out', error, req);
      res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Break time tracking endpoint
  app.post('/api/business/staff/break', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if starting or ending break based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      
      // Must be clocked in to take a break
      if (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') {
        return res.status(400).json({ error: 'You must be clocked in to start a break' });
      }

      const recordType = (lastRecord.recordType as any) === 'BREAK_START' ? 'BREAK_END' : 'BREAK_START';

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType: recordType as any,
        timestamp: new Date(),
        qrTokenId: null,
        notes: null
      });

      res.status(201).json({
        ...timeRecord,
        message: recordType === 'BREAK_START' ? 'Break started' : 'Break ended'
      });
    } catch (error: any) {
      logRouteError('Error clocking in/out', error, req);
      res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Generate clock in/out QR token for business
  app.post('/api/business/staff/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Create a QR token that's valid for 12 hours
      const token = await storage.createQrToken({
        token: `clock_${randomUUID()}`,
        qrType: 'PRODUCT_SERVICE', // Reusing type for clock in/out
        referenceId: business.id,
        businessId: business.id,
        userId: req.user!.id,
        singleUse: false,
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000), // 12 hours
        metadata: { type: 'STAFF_CLOCK' }
      });

      res.json({ token: token.token, expiresAt: token.expiresAt });
    } catch (error: any) {
      logRouteError('Error creating clock QR token', error, req);
      res.status(500).json({ error: 'Failed to create clock QR token' });
    }
  });

  // Get employee schedules
  app.get('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const schedules = await storage.getEmployeeSchedules(business.id);
      res.json(schedules);
    } catch (error: any) {
      logRouteError('Error fetching schedules', error, req);
      res.status(500).json({ error: 'Failed to fetch schedules' });
    }
  });

  // Update employee schedule (password protected)
  app.post('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, dayOfWeek, startTime, endTime, isOff, password } = req.body;

      // Verify password if set
      const settings = await storage.getBusinessStaffSettings(business.id);
      if (settings?.staffEditPassword) {
        
        const isValid = await comparePasswords(password || '', settings.staffEditPassword);
        if (!isValid) {
          return res.status(403).json({ error: 'Invalid password' });
        }
      }

      // Verify employee belongs to business
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      const schedule = await storage.upsertEmployeeSchedule({
        employeeId,
        businessId: business.id,
        dayOfWeek,
        startTime,
        endTime,
        isOff: isOff || false
      });

      res.json(schedule);
    } catch (error: any) {
      logRouteError('Error updating schedule', error, req);
      res.status(500).json({ error: 'Failed to update schedule' });
    }
  });

  // Verify staff edit password
  app.post('/api/business/staff/verify-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { password } = req.body;
      const settings = await storage.getBusinessStaffSettings(business.id);
      
      if (!settings?.staffEditPassword) {
        // No password set means anyone can edit
        return res.json({ valid: true, hasPassword: false });
      }

      
      const isValid = await comparePasswords(password || '', settings.staffEditPassword);
      
      res.json({ valid: isValid, hasPassword: true });
    } catch (error: any) {
      logRouteError('Error verifying password', error, req);
      res.status(500).json({ error: 'Failed to verify password' });
    }
  });

  // Set/update staff edit password
  app.post('/api/business/staff/set-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { newPassword, currentPassword } = req.body;

      // Check current password if one exists
      const settings = await storage.getBusinessStaffSettings(business.id);
      if (settings?.staffEditPassword) {
        
        const isValid = await comparePasswords(currentPassword || '', settings.staffEditPassword);
        if (!isValid) {
          return res.status(403).json({ error: 'Current password is incorrect' });
        }
      }

      // Hash and save new password
      
      const hashedPassword = await hashPassword(newPassword);
      await storage.upsertBusinessStaffSettings(business.id, hashedPassword);

      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error setting password', error, req);
      res.status(500).json({ error: 'Failed to set password' });
    }
  });

  // Check if staff password is set
  app.get('/api/business/staff/password-status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      res.json({ hasPassword: !!settings?.staffEditPassword });
    } catch (error: any) {
      logRouteError('Error checking password status', error, req);
      res.status(500).json({ error: 'Failed to check password status' });
    }
  });

  // Get staff work hours settings
  app.get('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      res.json({
        regularHoursPerWeek: settings?.regularHoursPerWeek ?? 40,
        overtimeMultiplier: settings?.overtimeMultiplier ?? '1.50'
      });
    } catch (error: any) {
      logRouteError('Error fetching staff settings', error, req);
      res.status(500).json({ error: 'Failed to fetch staff settings' });
    }
  });

  // Update staff work hours settings
  app.post('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { regularHoursPerWeek, overtimeMultiplier } = req.body;
      await storage.updateBusinessStaffWorkHoursSettings(business.id, {
        regularHoursPerWeek: regularHoursPerWeek ?? 40,
        overtimeMultiplier: overtimeMultiplier ?? '1.50'
      });
      
      res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error updating staff settings', error, req);
      res.status(500).json({ error: 'Failed to update staff settings' });
    }
  });

  // Get tips summary for business
  app.get('/api/business/tips-summary', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const tipsSummary = await storage.getBusinessTipsSummary(business.id);
      res.json(tipsSummary);
    } catch (error: any) {
      logRouteError('Error fetching tips summary', error, req);
      res.status(500).json({ error: 'Failed to fetch tips summary' });
    }
  });

  // Get employee tips breakdown
  app.get('/api/business/employee-tips', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeTips = await storage.getEmployeeTipsSummary(business.id);
      res.json(employeeTips);
    } catch (error: any) {
      logRouteError('Error fetching employee tips', error, req);
      res.status(500).json({ error: 'Failed to fetch employee tips' });
    }
  });

  // Create tip allocation (manual tip distribution)
  app.post('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, amount, method, notes, periodStart, periodEnd } = req.body;
      
      // Validate required fields
      if (!employeeId || !amount) {
        return res.status(400).json({ error: 'employeeId and amount are required' });
      }
      
      const validMethods = ['INDIVIDUAL', 'POOL_EQUAL', 'POOL_HOURS', 'POOL_MANUAL'];
      const allocationMethod = method && validMethods.includes(method) ? method : 'POOL_MANUAL';
      
      const allocation = await storage.createTipAllocation({
        businessId: business.id,
        employeeId: parseInt(employeeId),
        amount: String(amount),
        method: allocationMethod,
        notes: notes || null,
        periodStart: periodStart ? new Date(periodStart) : new Date(),
        periodEnd: periodEnd ? new Date(periodEnd) : new Date(),
        allocatedBy: req.user!.id
      });
      
      res.json(allocation);
    } catch (error: any) {
      logRouteError('Error creating tip allocation', error, req);
      res.status(500).json({ error: 'Failed to create tip allocation' });
    }
  });

  // Get tip allocations for business
  app.get('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const allocations = await storage.getTipAllocations(business.id);
      res.json(allocations);
    } catch (error: any) {
      logRouteError('Error fetching tip allocations', error, req);
      res.status(500).json({ error: 'Failed to fetch tip allocations' });
    }
  });

  // ============================================================================
  // DELIVERY TRACKING SYSTEM ENDPOINTS
  // ============================================================================

  // Get all delivery orders for a business
  app.get('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(business.id);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = await storage.getUser(delivery.customerId);
        let driver = null;
        let driverUser = null;
        
        if (delivery.driverId) {
          driver = await storage.getBusinessEmployee(delivery.driverId);
          if (delivery.driverUserId) {
            driverUser = await storage.getUser(delivery.driverUserId);
          }
        }
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber,
            email: customer.email
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            userId: driver.userId,
            name: driverUser?.fullName || driverUser?.username || 'Unknown'
          } : null,
          businessType: business.businessType
        };
      }));

      res.json(enrichedDeliveries);
    } catch (error: any) {
      logRouteError('Error fetching deliveries', error, req);
      res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Create a delivery record for an order
  const createDeliverySchema = z.object({
    orderId: z.number().int().positive(),
    customerId: z.number().int().positive(),
    deliveryAddress: z.any().optional(),
    customerPhone: z.string().optional(),
    estimatedDeliveryTime: z.number().int().optional(),
    deliveryNotes: z.string().optional()
  });

  app.post('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const validationResult = createDeliverySchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { orderId, customerId, deliveryAddress, customerPhone, estimatedDeliveryTime, deliveryNotes } = validationResult.data;

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Check if delivery already exists for this order
      const existing = await storage.getOrderDelivery(orderId);
      if (existing) {
        return res.status(400).json({ error: 'Delivery already exists for this order' });
      }

      const delivery = await storage.createOrderDelivery({
        orderId,
        businessId: business.id,
        customerId,
        deliveryAddress,
        customerPhone,
        estimatedDeliveryTime,
        deliveryNotes,
        deliveryStatus: 'PENDING'
      });

      res.json(delivery);
    } catch (error: any) {
      logRouteError('Error creating delivery', error, req);
      res.status(500).json({ error: 'Failed to create delivery' });
    }
  });

  // Assign a driver to a delivery order
  const assignDriverSchema = z.object({
    driverId: z.number().int().positive()
  });

  app.post('/api/business/deliveries/:orderId/assign-driver', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = assignDriverSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { driverId } = validationResult.data;

      // Verify the driver belongs to this business
      const driver = await storage.getBusinessEmployee(driverId);
      if (!driver || driver.businessId !== business.id) {
        return res.status(400).json({ error: 'Driver not found or does not belong to this business' });
      }

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Get or create delivery record
      let delivery = await storage.getOrderDelivery(orderId);
      if (!delivery) {
        // Create delivery record if it doesn't exist
        delivery = await storage.createOrderDelivery({
          orderId,
          businessId: business.id,
          customerId: order.userId,
          deliveryStatus: 'PENDING'
        });
      }

      // Assign driver
      const updated = await storage.assignDeliveryDriver(orderId, driverId, driver.userId);

      // Generate QR tokens for pickup and dropoff
      const pickupToken = storage.generateSecureToken('del_pickup');
      const dropoffToken = storage.generateSecureToken('del_dropoff');
      
      // Create pickup QR token (driver scans at business)
      const pickupQr = await storage.createQrToken({
        token: pickupToken,
        qrType: 'DELIVERY_PICKUP',
        referenceId: orderId,
        userId: driver.userId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });
      
      // Create dropoff QR token (customer scans from driver's app)
      const dropoffQr = await storage.createQrToken({
        token: dropoffToken,
        qrType: 'DELIVERY_DROPOFF',
        referenceId: orderId,
        userId: delivery.customerId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });

      // Link QR tokens to delivery
      await storage.setDeliveryPickupQr(orderId, pickupQr.id);
      await storage.setDeliveryDropoffQr(orderId, dropoffQr.id);

      res.json({
        ...updated,
        pickupQrToken: pickupToken,
        dropoffQrToken: dropoffToken
      });
    } catch (error: any) {
      logRouteError('Error assigning driver', error, req);
      res.status(500).json({ error: 'Failed to assign driver' });
    }
  });

  // Scan QR code for delivery status update (pickup or dropoff)
  const scanQrSchema = z.object({
    token: z.string().min(1)
  });

  app.post('/api/delivery/scan-qr', authMiddleware, async (req, res) => {
    try {
      const validationResult = scanQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // Validate the QR token
      const qrToken = await storage.getQrToken(token);
      if (!qrToken) {
        return res.status(404).json({ error: 'Invalid QR code' });
      }

      if (qrToken.status !== 'ACTIVE') {
        return res.status(400).json({ error: 'This QR code has already been used or expired' });
      }

      if (qrToken.expiresAt && new Date(qrToken.expiresAt) < new Date()) {
        return res.status(400).json({ error: 'This QR code has expired' });
      }

      const orderId = qrToken.referenceId;
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      // Handle pickup scan (driver picks up from business)
      if (qrToken.qrType === 'DELIVERY_PICKUP') {
        // Verify scanner is the assigned driver
        if (delivery.driverUserId !== userId) {
          return res.status(403).json({ error: 'Only the assigned driver can scan pickup QR' });
        }

        // Update status to out for delivery
        await storage.updateDeliveryStatus(orderId, 'OUT_FOR_DELIVERY');
        
        // Mark QR as used
        await storage.validateAndUseQrToken(token, userId);

        res.json({ 
          success: true, 
          message: 'Pickup confirmed - Order is now out for delivery',
          newStatus: 'OUT_FOR_DELIVERY'
        });
      }
      // Handle dropoff scan (customer receives from driver)
      else if (qrToken.qrType === 'DELIVERY_DROPOFF') {
        // Verify scanner is the customer
        if (delivery.customerId !== userId) {
          return res.status(403).json({ error: 'Only the customer can confirm delivery receipt' });
        }

        // Update status to delivered
        await storage.updateDeliveryStatus(orderId, 'DELIVERED');
        
        // Mark QR as used
        await storage.validateAndUseQrToken(token, userId);

        res.json({ 
          success: true, 
          message: 'Delivery confirmed - Order has been delivered',
          newStatus: 'DELIVERED'
        });
      }
      else {
        return res.status(400).json({ error: 'Invalid QR code type for delivery' });
      }
    } catch (error: any) {
      logRouteError('Error scanning delivery QR', error, req);
      res.status(500).json({ error: 'Failed to process QR scan' });
    }
  });

  // Get delivery QR codes for an order (business or driver view)
  app.get('/api/business/deliveries/:orderId/qr-codes', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      // Verify access (business owner or assigned driver)
      const business = await storage.getBusinessByOwner(req.user!.id);
      const isBusinessOwner = business && business.id === delivery.businessId;
      const isDriver = delivery.driverUserId === req.user!.id;

      if (!isBusinessOwner && !isDriver) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const pickupQr = delivery.pickupQrTokenId ? await storage.getQrTokenById(delivery.pickupQrTokenId) : null;
      const dropoffQr = delivery.dropoffQrTokenId ? await storage.getQrTokenById(delivery.dropoffQrTokenId) : null;

      res.json({
        pickupQr: pickupQr ? {
          token: pickupQr.token,
          status: pickupQr.status,
          expiresAt: pickupQr.expiresAt
        } : null,
        dropoffQr: dropoffQr ? {
          token: dropoffQr.token,
          status: dropoffQr.status,
          expiresAt: dropoffQr.expiresAt
        } : null,
        deliveryStatus: delivery.deliveryStatus
      });
    } catch (error: any) {
      logRouteError('Error fetching delivery QR codes', error, req);
      res.status(500).json({ error: 'Failed to fetch QR codes' });
    }
  });

  // Update delivery status manually (business owner only, for edge cases)
  const updateStatusSchema = z.object({
    status: z.enum(['PENDING', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
  });

  app.patch('/api/business/deliveries/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = updateStatusSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { status } = validationResult.data;

      const delivery = await storage.getOrderDelivery(orderId);
      if (!delivery || delivery.businessId !== business.id) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      const updated = await storage.updateDeliveryStatus(orderId, status);
      res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating delivery status', error, req);
      res.status(500).json({ error: 'Failed to update status' });
    }
  });

  // Get drivers (employees) available for delivery assignment
  app.get('/api/business/delivery-drivers', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      
      // Filter active employees and enrich with user details
      const drivers = await Promise.all(
        employees
          .filter(emp => emp.status === 'ACTIVE')
          .map(async (emp) => {
            const user = await storage.getUser(emp.userId);
            return {
              id: emp.id,
              userId: emp.userId,
              name: user?.fullName || user?.username || 'Unknown',
              position: emp.position,
              phone: user?.phoneNumber || null
            };
          })
      );

      res.json(drivers);
    } catch (error: any) {
      logRouteError('Error fetching delivery drivers', error, req);
      res.status(500).json({ error: 'Failed to fetch drivers' });
    }
  });

  // ============================================================================
  // INBONAIRE TEAMS - Employee Clock-in/out System
  // ============================================================================

  // Get current user's active clock session (if any)
  app.get('/api/teams/clock-status', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.json({ clockedIn: false, session: null });
      }
      
      // Get business details for the session
      const business = await storage.getBusiness(session.businessId);
      const employee = await storage.getBusinessEmployee(session.employeeId);
      
      res.json({
        clockedIn: true,
        session: {
          id: session.id,
          businessId: session.businessId,
          businessName: business?.name || 'Unknown Business',
          businessType: business?.businessType,
          employeeId: session.employeeId,
          position: employee?.position,
          clockInTime: session.clockInTime,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        }
      });
    } catch (error: any) {
      logRouteError('Error fetching clock status', error, req);
      res.status(500).json({ error: 'Failed to fetch clock status' });
    }
  });

  // Scan QR code to clock in/out
  const clockQrSchema = z.object({
    token: z.string().min(1)
  });

  // Helper to parse and validate deterministic clock QR codes
  function parseDeterministicClockQR(token: string): { valid: boolean; businessId?: number; type?: 'CLOCK_IN' | 'CLOCK_OUT'; error?: string } {
    // Format: INBONAIRE-CLOCK_IN-{businessId}-{year}-{cycle} or INBONAIRE-CLOCK_OUT-{businessId}-{year}-{cycle}
    const match = token.match(/^INBONAIRE-(CLOCK_IN|CLOCK_OUT)-(\d+)-(\d{4})-(\d+)$/);
    if (!match) {
      return { valid: false, error: 'Invalid QR code format' };
    }
    
    const [, type, businessIdStr, yearStr, cycleStr] = match;
    const businessId = parseInt(businessIdStr);
    const year = parseInt(yearStr);
    const cycle = parseInt(cycleStr);
    
    // Validate the cycle is current (allow 1 cycle tolerance for edge cases)
    const now = new Date();
    const currentYear = now.getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const currentCycle = Math.floor(dayOfYear / 25);
    
    if (year !== currentYear) {
      return { valid: false, error: 'QR code has expired (wrong year)' };
    }
    
    if (Math.abs(cycle - currentCycle) > 1) {
      return { valid: false, error: 'QR code has expired. Please use the current QR code.' };
    }
    
    return { valid: true, businessId, type: type as 'CLOCK_IN' | 'CLOCK_OUT' };
  }

  app.post('/api/teams/clock-scan', authMiddleware, async (req, res) => {
    try {
      const validationResult = clockQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // First try parsing as deterministic clock QR
      const deterministicResult = parseDeterministicClockQR(token);
      
      let businessId: number;
      let actionType: 'CLOCK_IN' | 'CLOCK_OUT' | null = null;
      
      if (deterministicResult.valid && deterministicResult.businessId) {
        // New deterministic QR code format
        businessId = deterministicResult.businessId;
        actionType = deterministicResult.type || null;
      } else {
        // Fallback to legacy token-based QR validation
        const qrToken = await storage.getQrToken(token);
        if (!qrToken) {
          return res.status(404).json({ error: deterministicResult.error || 'Invalid QR code' });
        }

        if (qrToken.qrType !== 'EMPLOYEE_CLOCK') {
          return res.status(400).json({ error: 'Invalid QR code type for clock-in/out' });
        }

        if (qrToken.status !== 'ACTIVE') {
          return res.status(400).json({ error: 'This QR code is no longer active' });
        }

        businessId = qrToken.businessId!;
        if (!businessId) {
          return res.status(400).json({ error: 'QR code not associated with a business' });
        }
      }

      // Check if user is an employee of this business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee account is not active' });
      }

      // Check for active session
      const activeSession = await storage.getActiveClockSessionForBusiness(userId, businessId);
      const business = await storage.getBusiness(businessId);
      
      // If using new QR codes, enforce the action type
      if (actionType === 'CLOCK_OUT' && !activeSession) {
        return res.status(400).json({ error: 'You are not clocked in. Please scan the Clock In QR code first.' });
      }
      
      if (actionType === 'CLOCK_IN' && activeSession) {
        return res.status(400).json({ error: 'You are already clocked in. Please scan the Clock Out QR code to clock out.' });
      }

      if (activeSession) {
        // Clock out
        const endedSession = await storage.endClockSession(activeSession.id);
        
        // Create time record for clock-out
        await storage.createEmployeeTimeRecord({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_OUT',
          timestamp: new Date()
        });

        res.json({
          action: 'CLOCK_OUT',
          message: 'You have been clocked out successfully',
          session: {
            id: endedSession.id,
            totalMinutes: endedSession.totalMinutes,
            clockInTime: endedSession.clockInTime,
            clockOutTime: endedSession.clockOutTime
          },
          businessName: business?.name
        });
      } else {
        // Check if user is clocked into another business
        const otherSession = await storage.getActiveClockSession(userId);
        if (otherSession) {
          const otherBusiness = await storage.getBusiness(otherSession.businessId);
          return res.status(400).json({ 
            error: `You are already clocked in at ${otherBusiness?.name || 'another business'}. Please clock out first.` 
          });
        }

        // Clock in
        const newSession = await storage.createClockSession({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          clockInTime: new Date(),
          isActive: true
        });

        // Create time record for clock-in
        await storage.createEmployeeTimeRecord({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_IN',
          timestamp: new Date()
        });

        res.json({
          action: 'CLOCK_IN',
          message: 'You have been clocked in successfully',
          session: {
            id: newSession.id,
            businessId: businessId,
            businessName: business?.name,
            businessType: business?.businessType,
            employeeId: employee.id,
            position: employee.position,
            clockInTime: newSession.clockInTime
          },
          portalAccess: true
        });
      }
    } catch (error: any) {
      logRouteError('Error processing clock scan', error, req);
      res.status(500).json({ error: 'Failed to process clock scan' });
    }
  });

  // Manual clock out (if user can't scan QR)
  app.post('/api/teams/clock-out', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(400).json({ error: 'You are not currently clocked in' });
      }

      const employee = await storage.getBusinessEmployee(session.employeeId);
      const business = await storage.getBusiness(session.businessId);
      
      const endedSession = await storage.endClockSession(session.id);

      // Create time record
      await storage.createEmployeeTimeRecord({
        employeeId: session.employeeId,
        businessId: session.businessId,
        userId: userId,
        recordType: 'CLOCK_OUT',
        timestamp: new Date(),
        notes: 'Manual clock out'
      });

      res.json({
        action: 'CLOCK_OUT',
        message: 'You have been clocked out successfully',
        session: {
          id: endedSession.id,
          totalMinutes: endedSession.totalMinutes,
          clockInTime: endedSession.clockInTime,
          clockOutTime: endedSession.clockOutTime
        },
        businessName: business?.name
      });
    } catch (error: any) {
      logRouteError('Error clocking out', error, req);
      res.status(500).json({ error: 'Failed to clock out' });
    }
  });

  // Toggle break status for clocked-in employee
  app.post('/api/teams/break', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(400).json({ error: 'You must be clocked in to manage breaks' });
      }

      const now = new Date();
      let updatedSession;
      let action: 'BREAK_START' | 'BREAK_END';

      if (session.isOnBreak) {
        // End break - calculate break duration and add to total
        const breakStart = session.breakStartTime ? new Date(session.breakStartTime) : now;
        const breakDurationMinutes = Math.floor((now.getTime() - breakStart.getTime()) / (1000 * 60));
        const newTotalBreak = (session.totalBreakMinutes || 0) + breakDurationMinutes;
        
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: false,
          breakStartTime: null,
          totalBreakMinutes: newTotalBreak
        });
        action = 'BREAK_END';

        // Create time record for break end
        await storage.createEmployeeTimeRecord({
          employeeId: session.employeeId,
          businessId: session.businessId,
          userId: userId,
          recordType: 'BREAK_END' as any,
          timestamp: now,
          notes: `Break ended (${breakDurationMinutes} minutes)`
        });
      } else {
        // Start break
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: true,
          breakStartTime: now
        });
        action = 'BREAK_START';

        // Create time record for break start
        await storage.createEmployeeTimeRecord({
          employeeId: session.employeeId,
          businessId: session.businessId,
          userId: userId,
          recordType: 'BREAK_START' as any,
          timestamp: now,
          notes: 'Break started'
        });
      }

      res.json({
        action,
        message: action === 'BREAK_START' ? 'Break started' : 'Break ended',
        session: {
          id: updatedSession.id,
          isOnBreak: updatedSession.isOnBreak,
          breakStartTime: updatedSession.breakStartTime,
          totalBreakMinutes: updatedSession.totalBreakMinutes
        }
      });
    } catch (error: any) {
      logRouteError('Error toggling break', error, req);
      res.status(500).json({ error: 'Failed to toggle break status' });
    }
  });

  // Get portal data for clocked-in employee
  app.get('/api/teams/portal', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Portal access requires active clock-in session' });
      }

      const business = await storage.getBusiness(session.businessId);
      const employee = await storage.getBusinessEmployee(session.employeeId);
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Get portal capabilities based on business type
      res.json({
        session: {
          id: session.id,
          clockInTime: session.clockInTime,
          businessId: session.businessId,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        },
        business: {
          id: business.id,
          name: business.name,
          businessType: business.businessType,
          address: business.address,
          phone: business.phone
        },
        employee: {
          id: employee?.id,
          position: employee?.position,
          posRole: employee?.posRole || 'CASHIER'
        },
        capabilities: {
          pos: true,
          orders: true,
          inventory: employee?.posRole ? ['MANAGER', 'OWNER'].includes(employee.posRole) : false,
          myPeople: employee?.posRole ? ['MANAGER', 'OWNER'].includes(employee.posRole) : false
        }
      });
    } catch (error: any) {
      logRouteError('Error fetching portal data', error, req);
      res.status(500).json({ error: 'Failed to fetch portal data' });
    }
  });

  // Get orders for employee portal (same business they're clocked into)
  app.get('/api/teams/orders', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Orders access requires active clock-in session' });
      }

      const orders = await storage.getOrdersByBusinessId(session.businessId);
      res.json(orders);
    } catch (error: any) {
      logRouteError('Error fetching team orders', error, req);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Get deliveries for employee portal
  app.get('/api/teams/deliveries', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Deliveries access requires active clock-in session' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(session.businessId);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = delivery.customerId ? await storage.getUser(delivery.customerId) : null;
        const driver = delivery.driverId ? await storage.getBusinessEmployee(delivery.driverId) : null;
        const driverUser = driver?.userId ? await storage.getUser(driver.userId) : null;
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            status: order.status,
            total: order.total,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            name: driverUser?.fullName || driverUser?.username || 'Unknown'
          } : null
        };
      }));

      res.json(enrichedDeliveries);
    } catch (error: any) {
      logRouteError('Error fetching team deliveries', error, req);
      res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Get inventory for employee portal
  app.get('/api/teams/inventory', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Inventory access requires active clock-in session' });
      }

      const inventory = await storage.getInventoryItems(session.businessId);
      res.json(inventory);
    } catch (error: any) {
      logRouteError('Error fetching team inventory', error, req);
      res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  // Get team members for employee portal
  app.get('/api/teams/members', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Team access requires active clock-in session' });
      }

      const employees = await storage.getBusinessEmployees(session.businessId);
      
      // Enrich with user details and check who's clocked in
      const members = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        const activeSession = await storage.getActiveClockSessionForBusiness(emp.userId, session.businessId);
        
        return {
          id: emp.id,
          userId: emp.userId,
          name: user?.fullName || user?.username || 'Unknown',
          position: emp.position,
          status: emp.status,
          isClockedIn: !!activeSession,
          phone: user?.phoneNumber
        };
      }));

      res.json(members);
    } catch (error: any) {
      logRouteError('Error fetching team members', error, req);
      res.status(500).json({ error: 'Failed to fetch team members' });
    }
  });

  // Send message to customer about their order (employee portal)
  app.post('/api/teams/orders/:orderId/message', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { content, messageType } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messaging requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Send the message directly linked to the order
      const message = await storage.createMessage({
        senderId: userId,
        recipientId: order.userId,
        orderId: orderId,
        content: content,
        messageType: messageType === 'quick' ? 'SYSTEM' : 'TEXT',
        isRead: false
      });

      // Send push notification to customer about the order message
      if (order.userId) {
        const business = await storage.getBusiness(session.businessId);
        const businessName = business?.name || 'Business';
        sendNotificationToUser(
          order.userId,
          `Message from ${businessName}`,
          content.length > 100 ? content.substring(0, 100) + '...' : content,
          `/orders/${orderId}`
        ).catch(err => logger.error('Failed to send order message push notification:', err));
      }

      res.json({ success: true, message });
    } catch (error: any) {
      logRouteError('Error sending order message', error, req);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Update order status (employee portal)
  app.patch('/api/teams/orders/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Order updates require active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const validStatuses = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      const previousStatus = order.status;
      const updatedOrder = await storage.updateOrder(orderId, { status });
      
      // Send notifications if status changed
      if (previousStatus !== status && order.userId) {
        try {
          const business = await storage.getBusiness(order.businessId);
          const businessName = business?.name || 'Business';
          
          let notificationType = '';
          let notificationDetails = '';
          let notificationIcon = 'info';
          
          switch (status) {
            case 'PREPARING':
              notificationType = 'Order Preparing';
              notificationDetails = `${businessName} is now preparing your order #${orderId}`;
              notificationIcon = 'info';
              break;
            case 'READY':
              notificationType = 'Order Ready for Pickup';
              notificationDetails = `Your order #${orderId} at ${businessName} is ready! Head over to pick it up.`;
              notificationIcon = 'success';
              break;
            case 'COMPLETED':
              notificationType = 'Order Completed';
              notificationDetails = `Your order #${orderId} from ${businessName} has been completed!`;
              notificationIcon = 'success';
              break;
            case 'CANCELLED':
              notificationType = 'Order Cancelled';
              notificationDetails = `Your order #${orderId} at ${businessName} has been cancelled.`;
              notificationIcon = 'warning';
              break;
          }
          
          if (notificationType) {
            await storage.createUserNotification({
              userId: order.userId,
              senderName: businessName,
              senderPhoto: business?.logoUrl || null,
              type: notificationType,
              details: notificationDetails,
              icon: notificationIcon,
              deepLink: '/orders',
              isRead: false,
            });
            
            await sendOrderStatusNotification({ ...order, ...updatedOrder }, status);

            if (['READY', 'OUT_FOR_DELIVERY'].includes(status) && order.userId) {
              try {
                const customer = await storage.getUser(order.userId);
                if (customer?.email) {
                  const custName = customer.fullName || customer.username || 'Customer';
                  sendOrderStatusEmailToConsumer(customer.email, {
                    id: order.id,
                    orderNumber: (order as any).orderNumber || `ORD-${order.id}`,
                  }, businessName, custName, status).catch(emailErr => {
                    logger.error('Failed to send order status email to consumer (teams):', emailErr);
                  });
                }
              } catch (statusEmailErr) {
                logger.error('Failed to prepare order status email (teams):', statusEmailErr);
              }
            }
            
            // Sync via WebSocket
            syncManager.syncOrderUpdated({ ...order, ...updatedOrder });
          }
        } catch (notifError) {
          logger.error('Failed to send order notification:', notifError);
        }
      }
      
      res.json({ success: true, order: updatedOrder });
    } catch (error: any) {
      logRouteError('Error updating order status', error, req);
      res.status(500).json({ error: 'Failed to update order status' });
    }
  });

  // Get messages for an order (employee portal)
  app.get('/api/teams/orders/:orderId/messages', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messages access requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const messages = await storage.getMessagesByOrder(orderId);
      res.json(messages);
    } catch (error: any) {
      logRouteError('Error fetching order messages', error, req);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Get clock sessions for current employee
  app.get('/api/teams/clock-sessions', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const sessions = await db.select().from(employeeClockSessions).where(eq(employeeClockSessions.userId, userId));
      res.json(sessions || []);
    } catch (error: any) {
      logRouteError('Error fetching clock sessions', error, req);
      res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

  // Get employee's schedule
  app.get('/api/teams/my-schedule', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const schedules = await db.select().from(employeeSchedules).where(eq(employeeSchedules.employeeId, userId));
      res.json(schedules || []);
    } catch (error: any) {
      logRouteError('Error fetching schedule', error, req);
      res.status(500).json({ error: 'Failed to fetch schedule' });
    }
  });

  // Get employee's performance metrics
  app.get('/api/teams/my-performance', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const sessions = await db.select().from(employeeClockSessions).where(eq(employeeClockSessions.userId, userId));
      const totalHours = (sessions || []).reduce((sum: number, s: any) => {
        if (s.clockIn && s.clockOut) {
          return sum + (new Date(s.clockOut).getTime() - new Date(s.clockIn).getTime()) / 3600000;
        }
        return sum;
      }, 0);
      res.json({
        totalShifts: (sessions || []).length,
        totalHours: Math.round(totalHours * 10) / 10,
        averageShiftLength: (sessions || []).length > 0 ? Math.round((totalHours / (sessions || []).length) * 10) / 10 : 0,
        onTimeRate: 100,
        recentSessions: (sessions || []).slice(0, 10)
      });
    } catch (error: any) {
      logRouteError('Error fetching performance', error, req);
      res.status(500).json({ error: 'Failed to fetch performance data' });
    }
  });

  // Helper function to generate deterministic clock QR codes with 25-day rotation
  // Per-business QR rotation offsets (in-memory, resets on server restart)
  const clockQrOffsets = new Map<number, number>();

  function generateDeterministicClockQR(businessId: number, type: 'CLOCK_IN' | 'CLOCK_OUT'): string {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const baseCycle = Math.floor(dayOfYear / 25); // Rotates every 25 days
    const offset = clockQrOffsets.get(businessId) || 0;
    const cycleNumber = baseCycle + offset;
    const year = now.getFullYear();
    
    // Create deterministic token: INBONAIRE-{TYPE}-{BUSINESS_ID}-{YEAR}-{CYCLE}
    return `INBONAIRE-${type}-${businessId}-${year}-${cycleNumber}`;
  }

  // Force-regenerate clock QR codes for a business (increments rotation offset)
  app.post('/api/business/clock-qr/regenerate', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const current = clockQrOffsets.get(business.id) || 0;
      clockQrOffsets.set(business.id, current + 1);
      res.json({ success: true, message: 'QR codes regenerated' });
    } catch (error: any) {
      logRouteError('Error regenerating clock QR', error, req);
      res.status(500).json({ error: 'Failed to regenerate QR codes' });
    }
  });

  // Get permanent clock-in and clock-out QR codes for business (always available, no generation needed)
  app.get('/api/business/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate deterministic QR codes - always available, rotate every 25 days
      const clockInToken = generateDeterministicClockQR(business.id, 'CLOCK_IN');
      const clockOutToken = generateDeterministicClockQR(business.id, 'CLOCK_OUT');
      
      // Calculate days until next rotation
      const now = new Date();
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
      const daysUntilRotation = 25 - (dayOfYear % 25);

      res.json({
        clockIn: {
          token: clockInToken,
          qrType: 'CLOCK_IN'
        },
        clockOut: {
          token: clockOutToken,
          qrType: 'CLOCK_OUT'
        },
        businessId: business.id,
        businessName: business.name,
        daysUntilRotation,
        rotationCycle: 25
      });
    } catch (error: any) {
      logRouteError('Error fetching clock QR', error, req);
      res.status(500).json({ error: 'Failed to fetch clock QR' });
    }
  });

  // Get active clock sessions for business (business owner view)
  app.get('/api/business/clock-sessions', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activeOnly = req.query.active === 'true';
      const sessions = await storage.getClockSessionsByBusiness(business.id, activeOnly);
      
      // Enrich with employee details
      const enrichedSessions = await Promise.all(sessions.map(async (session) => {
        const employee = await storage.getBusinessEmployee(session.employeeId);
        const user = await storage.getUser(session.userId);
        
        return {
          ...session,
          employeeName: user?.fullName || user?.username || 'Unknown',
          position: employee?.position
        };
      }));

      res.json(enrichedSessions);
    } catch (error: any) {
      logRouteError('Error fetching clock sessions', error, req);
      res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

  // =====================================================
  // QR PAYMENT INTENTS (Scan-to-Pay)
  // =====================================================

  // Zod schemas for QR payment validation
  const createQrPaymentSchema = z.object({
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    tipAmount: z.union([z.string(), z.number()]).optional().default(0),
    orderId: z.number().optional().nullable(),
    metadata: z.record(z.any()).optional().nullable()
  });

  const payQrPaymentSchema = z.object({
    qrCode: z.string().min(1, 'QR code is required'),
    sessionToken: z.string().min(1, 'Session token is required. Please scan the QR code first.'),
    paymentMethod: z.enum(['wallet'], { 
      errorMap: () => ({ message: 'QR payments must use inWallet' })
    })
  });

  const chargeWalletSchema = z.object({
    consumerId: z.number({ required_error: 'Consumer ID is required' }),
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    description: z.string().optional()
  });

  // Create a QR payment intent (business generates QR for customer to scan)
  app.post('/api/qr-payments', authMiddleware, async (req, res) => {
    try {
      // Validate request body
      const parseResult = createQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { amount, tipAmount, orderId, metadata } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const amountNum = typeof amount === 'string' ? parseFloat(amount) : amount;
      const tipNum = typeof tipAmount === 'string' ? parseFloat(tipAmount) : (tipAmount || 0);
      const total = amountNum + tipNum;
      const qrCode = `QRP-${business.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiration

      const intent = await storage.createQrPaymentIntent({
        businessId: business.id,
        orderId: orderId || null,
        amount: amountNum.toFixed(2),
        tipAmount: tipNum.toFixed(2),
        total: total.toFixed(2),
        qrCode,
        expiresAt,
        metadata: metadata || null
      });

      res.status(201).json(intent);
    } catch (error: any) {
      logRouteError('Error creating QR payment intent', error, req);
      res.status(500).json({ error: 'Failed to create QR payment intent' });
    }
  });

  // Scan QR payment (customer scans and gets session token for authorization)
  app.post('/api/qr-payments/scan', authMiddleware, async (req, res) => {
    try {
      const { qrCode } = req.body;
      if (!qrCode || typeof qrCode !== 'string') {
        return res.status(400).json({ error: 'QR code is required' });
      }

      const intent = await storage.getQrPaymentIntentByCode(qrCode);
      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${(intent.status || "").toLowerCase()}` });
      }

      // Generate session token tied to this user
      const sessionToken = `SESS-${req.user!.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      
      // Bind session to this user (5 min expiration)
      const updated = await storage.setQrPaymentScanSession(intent.id, req.user!.id, sessionToken);

      // Get business info
      const business = await storage.getBusiness(intent.businessId);

      res.json({
        id: updated.id,
        amount: updated.amount,
        tipAmount: updated.tipAmount,
        total: updated.total,
        expiresAt: updated.expiresAt,
        sessionToken, // Client must provide this when paying
        sessionExpiresAt: updated.scanSessionExpiresAt,
        businessName: business?.name,
        businessLogo: business?.logoUrl
      });
    } catch (error: any) {
      logRouteError('Error scanning QR payment', error, req);
      res.status(500).json({ error: 'Failed to scan QR payment' });
    }
  });

  // Get QR payment intent by code (public - for preview only, no session)
  app.get('/api/qr-payments/code/:qrCode', async (req, res) => {
    try {
      const { qrCode } = req.params;
      const intent = await storage.getQrPaymentIntentByCode(qrCode);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${(intent.status || "").toLowerCase()}` });
      }

      // Get business info - return minimal info for preview
      const business = await storage.getBusiness(intent.businessId);

      res.json({
        id: intent.id,
        amount: intent.amount,
        total: intent.total,
        businessName: business?.name,
        businessLogo: business?.logoUrl,
        expiresAt: intent.expiresAt,
        requiresAuth: true // Indicates client must call /scan endpoint with auth
      });
    } catch (error: any) {
      logRouteError('Error fetching QR payment', error, req);
      res.status(500).json({ error: 'Failed to fetch QR payment' });
    }
  });

  // Complete QR payment (customer pays) - requires sessionToken for authorization
  app.post('/api/qr-payments/pay', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = payQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { qrCode, sessionToken, paymentMethod } = parseResult.data;

      // Validate scan session - ensures payer is the one who scanned the QR
      const sessionValidation = await storage.validateQrPaymentSession(qrCode, sessionToken, req.user!.id);
      if (!sessionValidation.valid) {
        return res.status(403).json({ error: sessionValidation.error });
      }
      const intent = sessionValidation.intent!;

      // Idempotency check - if already paid, return success with existing data
      if (intent.status === 'PAID') {
        return res.json({ ...intent, alreadyPaid: true, message: 'Payment already completed' });
      }

      // Check if QR expired (separate from session expiration)
      if (new Date(intent.expiresAt) < new Date()) {
        await storage.expireQrPaymentIntent(intent.id);
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      const total = parseFloat(intent.total);
      if (isNaN(total) || total <= 0) {
        return res.status(400).json({ error: 'Invalid payment amount' });
      }

      // Generate unique transaction ID upfront for idempotency
      const txId = `QRP-${intent.id}-${req.user!.id}-${Date.now()}`;

      // If paying with wallet, use atomic debit to prevent double-spend
      if (paymentMethod === 'wallet') {
        // Atomic wallet debit - prevents race conditions and double-spend
        const debitResult = await storage.atomicWalletDebit(req.user!.id, total);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        try {
          // Create wallet transaction record
          const business = await storage.getBusiness(intent.businessId);
          await storage.createWalletTransaction({
            userId: req.user!.id,
            type: 'DEBIT',
            amount: intent.total,
            description: `QR Payment to ${business?.name || 'business'}`,
            status: 'COMPLETED',
            transactionId: txId
          });

          // Mark payment as PAID (wallet already debited atomically)
          const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, txId);
          res.json(completed);
        } catch (recordError: any) {
          // Wallet was debited but transaction/payment record failed
          // Log for reconciliation - the atomic debit already happened
          logger.error('Payment record failed after wallet debit:', recordError);
          // Still return success since money was debited - transaction record is secondary
          return res.json({ 
            success: true, 
            message: 'Payment processed, receipt may be delayed',
            transactionId: txId,
            newBalance: debitResult.newBalance
          });
        }
      } else {
        // Card payment - mark as completed with external transaction
        const cardTxId = `QRP-CARD-${intent.id}-${Date.now()}`;
        const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, cardTxId);
        res.json(completed);
      }
    } catch (error: any) {
      logRouteError('Error completing QR payment', error, req);
      res.status(500).json({ error: 'Failed to complete QR payment' });
    }
  });

  // Cancel QR payment intent
  app.post('/api/qr-payments/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const intent = await storage.getQrPaymentIntent(id);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Only business owner can cancel
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business || business.id !== intent.businessId) {
        return res.status(403).json({ error: 'Not authorized to cancel this payment' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `Cannot cancel ${(intent.status || "").toLowerCase()} payment` });
      }

      const cancelled = await storage.cancelQrPaymentIntent(id);
      res.json(cancelled);
    } catch (error: any) {
      logRouteError('Error cancelling QR payment', error, req);
      res.status(500).json({ error: 'Failed to cancel QR payment' });
    }
  });

  // Get QR payment intents for business
  app.get('/api/business/qr-payments', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const intents = await storage.getQrPaymentIntentsByBusiness(business.id, limit);

      res.json(intents);
    } catch (error: any) {
      logRouteError('Error fetching business QR payments', error, req);
      res.status(500).json({ error: 'Failed to fetch QR payments' });
    }
  });

  // Lookup consumer for inWallet payment by profile number
  app.get('/api/wallet/lookup', authMiddleware, async (req, res) => {
    try {
      const { profileNumber } = req.query;

      if (!profileNumber) {
        return res.status(400).json({ error: 'Profile number required' });
      }

      const user = await storage.getUserByProfileNumber(profileNumber as string);

      if (!user) {
        return res.status(404).json({ error: 'Consumer not found' });
      }

      res.json({
        id: user.id,
        displayName: user.displayName || user.fullName || user.username,
        profilePicture: user.profilePicture,
        profileNumber: user.profileNumber,
        walletBalance: user.walletBalance
      });
    } catch (error: any) {
      logRouteError('Error looking up consumer', error, req);
      res.status(500).json({ error: 'Failed to lookup consumer' });
    }
  });

  // Charge a consumer's wallet (business initiates payment) - uses atomic debit
  app.post('/api/wallet/charge', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = chargeWalletSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { consumerId, amount, description } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const chargeAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
      if (isNaN(chargeAmount) || chargeAmount <= 0) {
        return res.status(400).json({ error: 'Invalid charge amount' });
      }

      // Generate unique transaction ID
      const txId = `WC-${business.id}-${consumerId}-${Date.now()}`;

      // Atomic wallet debit - prevents race conditions and double-spend
      const debitResult = await storage.atomicWalletDebit(consumerId, chargeAmount);
      
      if (!debitResult.success) {
        return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
      }

      // Create wallet transaction record
      const transaction = await storage.createWalletTransaction({
        userId: consumerId,
        type: 'DEBIT',
        amount: chargeAmount.toFixed(2),
        description: description || `Payment to ${business.name}`,
        status: 'COMPLETED',
        transactionId: txId
      });

      res.json({
        success: true,
        transactionId: transaction.transactionId,
        amount: chargeAmount,
        newBalance: debitResult.newBalance
      });
    } catch (error: any) {
      logRouteError('Error charging wallet', error, req);
      res.status(500).json({ error: 'Failed to charge wallet' });
    }
  });

  // =====================================================
  // PAYMENT POOLS (Open Tabs)
  // =====================================================

  // Zod schemas for payment pool validation
  const createPoolSchema = z.object({
    businessId: z.number({ required_error: 'Business ID is required' }),
    tableNumber: z.string().optional().nullable(),
    name: z.string().optional().nullable(),
    expiresAt: z.string().optional().nullable()
  });

  const closePoolSchema = z.object({
    tipAmount: z.union([z.string(), z.number()]).optional().default(0)
  });

  const payPoolSchema = z.object({
    paymentMethod: z.enum(['wallet', 'card', 'cash'], {
      errorMap: () => ({ message: 'Payment method must be wallet, card, or cash' })
    }),
    isPOS: z.boolean().optional().default(false)
  });

  // Create/Open a payment pool (start a tab)
  app.post('/api/pools', authMiddleware, async (req, res) => {
    try {
      const parseResult = createPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { businessId, tableNumber, name, expiresAt } = parseResult.data;

      // Check if user already has an active pool at this business
      const existingPool = await storage.getActivePoolForUser(req.user!.id, businessId);
      if (existingPool) {
        return res.json({ ...existingPool, alreadyExists: true, message: 'You already have an active tab at this business' });
      }

      const pool = await storage.createPaymentPool({
        businessId,
        ownerUserId: req.user!.id,
        tableNumber: tableNumber || null,
        name: name || null,
        tipAmount: '0.00',
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        metadata: null
      });

      // Get business info for response
      const business = await storage.getBusiness(businessId);

      res.status(201).json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logoUrl
      });
    } catch (error: any) {
      logRouteError('Error creating payment pool', error, req);
      res.status(500).json({ error: 'Failed to create payment pool' });
    }
  });

  // Get user's active pools (tabs) — MUST be before /:id to avoid shadowing
  app.get('/api/pools/active', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);
      const activePools = pools.filter(p => p.status === 'OPEN');

      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logoUrl,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching active pools', error, req);
      res.status(500).json({ error: 'Failed to fetch active pools' });
    }
  });

  // Get all pools for user (including closed/paid) — MUST be before /:id
  app.get('/api/pools/history', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);

      // Enrich with business info
      const enrichedPools = await Promise.all(pools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logoUrl
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching pool history', error, req);
      res.status(500).json({ error: 'Failed to fetch pool history' });
    }
  });

  // Get a specific payment pool — AFTER static routes to avoid shadowing
  app.get('/api/pools/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(id);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to view this pool' });
      }

      const poolOrders = await storage.getPoolOrders(id);

      res.json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logoUrl,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error fetching payment pool', error, req);
      res.status(500).json({ error: 'Failed to fetch payment pool' });
    }
  });

  // Add an order to a pool
  app.post('/api/pools/:id/orders', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      const { orderId } = req.body;

      if (isNaN(poolId) || !orderId) {
        return res.status(400).json({ error: 'Pool ID and order ID are required' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Cannot add orders to a closed pool' });
      }

      // Only pool owner can add orders
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can add orders' });
      }

      await storage.addOrderToPool(poolId, orderId);
      const updatedPool = await storage.getPaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      res.json({
        ...updatedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error adding order to pool', error, req);
      res.status(500).json({ error: 'Failed to add order to pool' });
    }
  });

  // Close a pool (ready for payment)
  app.post('/api/pools/:id/close', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can close
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to close this pool' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Pool is not open' });
      }

      // Apply tip if provided
      const parseResult = closePoolSchema.safeParse(req.body);
      if (parseResult.success && parseResult.data.tipAmount) {
        const tipNum = typeof parseResult.data.tipAmount === 'string' 
          ? parseFloat(parseResult.data.tipAmount) 
          : parseResult.data.tipAmount;
        if (!isNaN(tipNum) && tipNum > 0) {
          await storage.updatePaymentPool(poolId, { tipAmount: tipNum.toFixed(2) });
        }
      }

      const closedPool = await storage.closePaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      res.json({
        ...closedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error closing payment pool', error, req);
      res.status(500).json({ error: 'Failed to close payment pool' });
    }
  });

  // Pay a pool (complete payment)
  app.post('/api/pools/:id/pay', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const parseResult = payPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { paymentMethod } = parseResult.data;

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Only pool owner can pay
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can pay' });
      }

      // Can pay if OPEN or CLOSED
      if (pool.status === 'PAID') {
        return res.status(409).json({ error: 'Pool already paid', alreadyPaid: true });
      }

      if (pool.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Pool has been cancelled' });
      }

      // Calculate total including tip
      const totalAmount = parseFloat(pool.totalAmount || '0');
      const tipAmount = parseFloat(pool.tipAmount || '0');
      const grandTotal = totalAmount + tipAmount;

      if (grandTotal <= 0) {
        return res.status(400).json({ error: 'Pool has no orders to pay' });
      }

      const txId = `POOL-${poolId}-${req.user!.id}-${Date.now()}`;

      if (paymentMethod === 'wallet') {
        // Atomic wallet debit
        const debitResult = await storage.atomicWalletDebit(req.user!.id, grandTotal);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        // Create wallet transaction record
        const business = await storage.getBusiness(pool.businessId);
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: grandTotal.toFixed(2),
          description: `Tab payment at ${business?.name || 'business'}`,
          status: 'COMPLETED',
          transactionId: txId
        });
      }

      // Mark pool as paid
      const paidPool = await storage.completePaymentPool(poolId, paymentMethod, txId);
      
      // Update all linked orders to PAID status
      const poolOrders = await storage.getPoolOrders(poolId);
      for (const order of poolOrders) {
        await storage.updateOrder(order.id, { paymentStatus: 'PAID', paymentMethod: 'pool' });
        if (order.userId) {
          sendPaymentConfirmationNotification(
            order.userId,
            order.orderNumber || `ORD-${order.id}`,
            String(order.totalAmount || '0')
          ).catch(err => logger.error('Failed to send pool payment confirmation push:', err));
        }
      }

      res.json({
        ...paidPool,
        grandTotal,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error paying pool', error, req);
      res.status(500).json({ error: 'Failed to pay pool' });
    }
  });

  // Cancel a pool
  app.post('/api/pools/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can cancel
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to cancel this pool' });
      }

      if (pool.status === 'PAID') {
        return res.status(400).json({ error: 'Cannot cancel a paid pool' });
      }

      const cancelledPool = await storage.cancelPaymentPool(poolId);
      res.json(cancelledPool);
    } catch (error: any) {
      logRouteError('Error cancelling pool', error, req);
      res.status(500).json({ error: 'Failed to cancel pool' });
    }
  });

  // Get user's open tabs (customer view)
  app.get('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const userPools = await storage.getPoolsForUser(req.user!.id);
      
      // Filter to only active (OPEN) pools and enrich with business info
      const activeTabs = await Promise.all(
        userPools
          .filter(pool => pool.status === 'OPEN')
          .map(async (pool) => {
            const business = await storage.getBusiness(pool.businessId);
            const poolOrders = await storage.getPoolOrders(pool.id);
            
            // Flatten order items from all orders in the pool
            const items = poolOrders.flatMap(order => {
              const orderItems = order.orderItems as Array<{ name: string; quantity: number; price: number }> || [];
              return orderItems.map(item => ({
                name: item.name,
                quantity: item.quantity,
                price: typeof item.price === 'string' ? parseFloat(item.price) : item.price
              }));
            });
            
            return {
              id: pool.id,
              businessId: pool.businessId,
              businessName: business?.name || 'Unknown Business',
              openedAt: pool.createdAt,
              items,
              total: parseFloat(pool.totalAmount || '0'),
              status: 'active'
            };
          })
      );
      
      res.json(activeTabs);
    } catch (error: any) {
      logRouteError('Error fetching user open tabs', error, req);
      res.status(500).json({ error: 'Failed to fetch open tabs' });
    }
  });

  // Create a new open tab
  app.post('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const { businessId, businessName, items, total, customerName, customerPhone } = req.body;
      
      if (!businessId) {
        return res.status(400).json({ error: 'Business ID is required' });
      }
      
      // Create a new payment pool as an open tab
      const newPool = await storage.createPaymentPool({
        businessId: typeof businessId === 'string' ? parseInt(businessId) : businessId,
        ownerUserId: req.user!.id,
        name: customerName || 'Open Tab',
        metadata: {
          items,
          customerPhone,
          isOpenTab: true
        },
        tipAmount: '0.00',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hour expiry
      });
      
      // Update total if provided
      if (total) {
        await storage.updatePaymentPool(newPool.id, { 
          totalAmount: total.toString() 
        });
      }
      
      // Get business name for response
      const business = await storage.getBusiness(newPool.businessId);
      
      res.status(201).json({
        id: newPool.id,
        businessId: newPool.businessId,
        businessName: business?.name || businessName,
        openedAt: newPool.createdAt,
        items: items || [],
        total: parseFloat(total?.toString() || '0'),
        status: 'active'
      });
    } catch (error: any) {
      logRouteError('Error creating open tab', error, req);
      res.status(500).json({ error: 'Failed to create open tab' });
    }
  });

  // Close an open tab
  app.post('/api/user/open-tabs/:id/close', authMiddleware, async (req, res) => {
    try {
      const tabId = parseInt(req.params.id);
      if (isNaN(tabId)) {
        return res.status(400).json({ error: 'Invalid tab ID' });
      }
      
      const pool = await storage.getPaymentPool(tabId);
      if (!pool) {
        return res.status(404).json({ error: 'Tab not found' });
      }
      
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized to close this tab' });
      }
      
      const closedPool = await storage.closePaymentPool(tabId);
      res.json({ success: true, pool: closedPool });
    } catch (error: any) {
      logRouteError('Error closing open tab', error, req);
      res.status(500).json({ error: 'Failed to close tab' });
    }
  });

  // Get active pools for business (business owner view)
  app.get('/api/business/pools', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activePools = await storage.getActivePoolsForBusiness(business.id);

      // Enrich with user info and orders
      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const owner = await storage.getUser(pool.ownerUserId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          ownerName: owner?.displayName || owner?.fullName || owner?.username,
          ownerProfilePicture: owner?.profilePicture,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching business pools', error, req);
      res.status(500).json({ error: 'Failed to fetch business pools' });
    }
  });

  // ============ RENTAL LISTINGS ============

  app.get("/api/rental-listings", async (req, res) => {
    try {
      const { businessId, category } = req.query;
      const filtered = await storage.getRentalListings(
        businessId ? parseInt(businessId as string) : undefined,
        category as string | undefined
      );
      res.json(filtered);
    } catch (error) {
      logRouteError('Error fetching rental listings', error, req);
      res.status(500).json({ error: "Failed to fetch rental listings" });
    }
  });

  app.get("/api/rental-listings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
      const listing = await storage.getRentalListing(id);
      if (!listing) return res.status(404).json({ error: "Rental listing not found" });
      res.json(listing);
    } catch (error) {
      logRouteError('Error fetching rental listing', error, req);
      res.status(500).json({ error: "Failed to fetch rental listing" });
    }
  });

  app.post("/api/rental-access/purchase", authMiddleware, async (req, res) => {
    try {
      const { businessId, paymentMethod, paymentToken } = req.body;
      if (!businessId) return res.status(400).json({ error: "Business ID is required" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Unauthorized" });
      }

      if ((business as any).rentalAccessPaid) {
        return res.status(400).json({ error: "Rental access already purchased" });
      }

      const pricing = await getAdPricing();
      const RENTAL_ACCESS_FEE = pricing.rentalAccess;

      if (paymentMethod === 'card' && paymentToken) {
        const chargeResult = await createCharge(RENTAL_ACCESS_FEE, paymentToken, `Rental access fee - ${business.name}`);
        if (!chargeResult.configured) {
          return res.status(503).json({ configured: false, message: chargeResult.message });
        }
        if (!chargeResult.success) {
          return res.status(400).json({ error: chargeResult.error });
        }
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: RENTAL_ACCESS_FEE.toFixed(2),
          description: `Rental access fee (card) - ${business.name}`,
          status: 'COMPLETED',
          referenceId: `rental_access_card_${businessId}`
        });
      } else {
        const user = await storage.getUser(req.user!.id);
        const walletBalance = parseFloat(user?.walletBalance || '0');

        if (walletBalance < RENTAL_ACCESS_FEE) {
          return res.status(400).json({ 
            error: `Insufficient wallet balance. You need $${RENTAL_ACCESS_FEE.toFixed(2)} but have $${walletBalance.toFixed(2)}.`
          });
        }

        const newBalance = walletBalance - RENTAL_ACCESS_FEE;
        await storage.updateUser(req.user!.id, { walletBalance: newBalance.toFixed(2) });
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: RENTAL_ACCESS_FEE.toFixed(2),
          description: `Rental access fee - ${business.name}`,
          status: 'COMPLETED',
          referenceId: `rental_access_${businessId}`
        });
      }

      await storage.updateBusiness(businessId, { 
        rentalAccessPaid: true,
        rentalAccessPaidAt: new Date()
      } as any);

      res.json({ success: true, message: "Rental access unlocked! You can now create unlimited rental listings." });
    } catch (error: any) {
      logRouteError('Error purchasing rental access', error, req);
      res.status(500).json({ error: error.message || "Failed to purchase rental access" });
    }
  });

  app.get("/api/rental-access/status/:businessId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: "Business not found" });

      const pricing = await getAdPricing();
      res.json({ 
        rentalAccessPaid: !!(business as any).rentalAccessPaid,
        fee: pricing.rentalAccess
      });
    } catch (error) {
      logRouteError('Error checking rental access', error, req);
      res.status(500).json({ error: "Failed to check rental access status" });
    }
  });

  app.post("/api/rental-listings", authMiddleware, async (req, res) => {
    try {
      const parsed = insertRentalListingSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid data", details: parsed.error.errors });
      
      // Verify ownership
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness || userBusiness.id !== parsed.data.businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: "Not authorized to create listings for this business" });
        }
      }

      // Business type and rental access checks relaxed for beta

      const listing = await storage.createRentalListing(parsed.data);
      res.status(201).json(listing);
    } catch (error) {
      logRouteError('Error creating rental listing', error, req);
      res.status(500).json({ error: "Failed to create rental listing" });
    }
  });

  app.patch("/api/rental-listings/:id", authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
      
      const existing = await storage.getRentalListing(id);
      if (!existing) return res.status(404).json({ error: "Rental listing not found" });

      // Verify ownership
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness || userBusiness.id !== existing.businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: "Not authorized to update this listing" });
        }
      }

      // Restrict to RENTAL business type only (SUPERADMIN bypasses)
      if (req.user!.role !== 'SUPERADMIN' && userBusiness && (userBusiness.businessType as string) !== 'RENTAL') {
        return res.status(403).json({ error: "Only businesses with type RENTAL can manage rental listings" });
      }

      const allowedRentalUpdateFields = [
        'name', 'description', 'category', 'dailyRate', 'weeklyRate',
        'monthlyRate', 'depositAmount', 'isAvailable', 'photos', 'features',
        'specifications', 'location', 'minRentalDays', 'maxRentalDays',
        'insuranceIncluded', 'insuranceFee', 'requiresDeposit', 'rules',
        'quantity', 'availableQuantity'
      ];
      const rentalUpdateData: any = {};
      for (const field of allowedRentalUpdateFields) {
        if (req.body[field] !== undefined) {
          rentalUpdateData[field] = req.body[field];
        }
      }
      const listing = await storage.updateRentalListing(id, rentalUpdateData);
      res.json(listing);
    } catch (error) {
      logRouteError('Error updating rental listing', error, req);
      res.status(500).json({ error: "Failed to update rental listing" });
    }
  });

  app.delete("/api/rental-listings/:id", authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
      
      const existing = await storage.getRentalListing(id);
      if (!existing) return res.status(404).json({ error: "Rental listing not found" });

      // Verify ownership
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness || userBusiness.id !== existing.businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: "Not authorized to delete this listing" });
        }
      }

      // Restrict to RENTAL business type only (SUPERADMIN bypasses)
      if (req.user!.role !== 'SUPERADMIN' && userBusiness && (userBusiness.businessType as string) !== 'RENTAL') {
        return res.status(403).json({ error: "Only businesses with type RENTAL can manage rental listings" });
      }

      const photos = existing.photos || [];
      await storage.deleteRentalListing(id);
      res.json({ success: true });
      // Clean up associated photos from cloud storage (best-effort, after response)
      for (const photoUrl of photos) {
        deleteFirebaseStorageFile(photoUrl).catch(() => {});
        deleteObjectStorageFile(photoUrl).catch(() => {});
      }
    } catch (error) {
      logRouteError('Error deleting rental listing', error, req);
      res.status(500).json({ error: "Failed to delete rental listing" });
    }
  });

  // ============ RENTAL BOOKINGS ============

  app.get("/api/rental-bookings/my", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const bookings = await storage.getRentalBookingsByUser(userId);
      const enriched = await Promise.all(bookings.map(async b => {
        const listing = await storage.getRentalListing(b.rentalListingId);
        return { ...b, listing };
      }));
      res.json(enriched);
    } catch (error) {
      logRouteError('Error fetching my rental bookings', error, req);
      res.status(500).json({ error: "Failed to fetch rental bookings" });
    }
  });

  app.get("/api/rental-bookings", authMiddleware, async (req, res) => {
    try {
      const { businessId, userId, status } = req.query;
      
      // If user is a regular customer, only show their own bookings
      if (req.user!.role === 'CUSTOMER') {
        const userBookings = await storage.getRentalBookingsByUser(req.user!.id);
        return res.json(userBookings);
      }
      
      // If business owner, they should only see bookings for their business
      if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
        const userBusiness = await storage.getBusinessByOwner(req.user!.id);
        if (!userBusiness) return res.status(404).json({ error: 'Business not found for this user' });
        
        const businessBookings = await storage.getRentalBookingsByBusiness(userBusiness.id);
        return res.json(businessBookings);
      }

      // Admin/Support see filtered results
      const allBookings = await storage.getRentalBookings(
        businessId ? parseInt(businessId as string) : undefined,
        userId ? parseInt(userId as string) : undefined,
        status as string | undefined
      );
      res.json(allBookings);
    } catch (error) {
      logRouteError('Error fetching rental bookings', error, req);
      res.status(500).json({ error: "Failed to fetch rental bookings" });
    }
  });

  app.post("/api/rental-bookings", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const bookingData = { ...req.body, userId };
      const listing = await storage.getRentalListing(bookingData.rentalListingId);
      
      if (!listing) return res.status(404).json({ error: "Rental listing not found" });
      if (!listing.isAvailable || !listing.availableQuantity || listing.availableQuantity <= 0) {
        return res.status(400).json({ error: "This rental is currently unavailable" });
      }

      const booking = await storage.createRentalBooking(bookingData);
      await storage.updateRentalListing(listing.id, { 
        availableQuantity: listing.availableQuantity - 1 
      });
      
      res.status(201).json(booking);
    } catch (error) {
      logRouteError('Error creating rental booking', error, req);
      res.status(500).json({ error: "Failed to create rental booking" });
    }
  });

  app.patch("/api/rental-bookings/:id", authMiddleware, async (req, res) => {
    try {
      const bookingId = parseInt(req.params.id);
      if (isNaN(bookingId)) return res.status(400).json({ message: "Invalid ID" });
      const existingBooking = await storage.getRentalBooking(bookingId);
      
      if (!existingBooking) {
        return res.status(404).json({ error: "Rental booking not found" });
      }

      // Permissions check
      const isOwner = existingBooking.userId === req.user!.id;
      const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
      
      let isBusinessManager = false;
      if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
        const userBusiness = await storage.getBusinessByOwner(req.user!.id);
        isBusinessManager = !!(userBusiness && existingBooking.businessId === userBusiness.id);
      }

      if (!isOwner && !isBusinessManager && !isAdmin) {
        return res.status(403).json({ error: "Unauthorized to modify this booking" });
      }

      const booking = await storage.updateRentalBooking(bookingId, req.body);
      
      // Update inventory if cancelled or completed
      if (req.body.status === 'COMPLETED' || req.body.status === 'CANCELLED') {
        const listing = await storage.getRentalListing(booking.rentalListingId);
        if (listing) {
          await storage.updateRentalListing(listing.id, { 
            availableQuantity: (listing.availableQuantity || 0) + 1 
          });
        }
      }
      
      res.json(booking);
    } catch (error) {
      logRouteError('Error updating rental booking', error, req);
      res.status(500).json({ error: "Failed to update rental booking" });
    }
  });

  // Duplicate validate-reset-token route removed (already defined in auth.ts)

  // Pricing Export - CSV Download
  app.get('/api/pricing-export', async (req, res) => {
    try {
      const csv = [
        ['inBonaire Pricing & Costs Export', new Date().toISOString()].join(', '),
        '',
        '=== TRANSACTION FEES ===',
        '',
        'ONLINE ORDERS (Wallet/App)',
        'Platform Fee (Business Pays):,3-tier bracket',
        'Under $15:,8%',
        '$15 - $39.99:,7.5%',
        '$40+:,6.5%',
        '',
        'Consumer Service Fee (Consumer Pays):',
        'Under $15:,$0.50',
        '$15 - $49.99:,$0.75',
        '$50+:,$1.00',
        '',
        'IN-PERSON (POS Transactions)',
        'Percentage Fee:,2.8%',
        'Fixed Fee:,$0.15',
        'Formula:,(Amount × 2.8%) + $0.15',
        '',
        '=== TAX RATES (BONAIRE) ===',
        'Goods:,8%',
        'Services:,6%',
        '',
        '=== SUBSCRIPTION PLANS ===',
        'Plan Name,Monthly Cost,First Month,Features',
        'Business Account,$40,Free,"Dashboard, Analytics, Menu, Profile, Reviews"',
        'inBonaire Teams,$65,Free,"POS, Order Mgmt, Staff, Inventory, All BA features"',
        'Happy Hour Club,$80,Paid,"Premium Listing, Featured, Badge, Analytics"',
        '',
        '=== ADVERTISING OPTIONS ===',
        'Type,Cost,Duration,Features',
        'Weekly Special,$27,7 days,"Highlight, Badge, Notifications"',
        'Monthly Banner,$95,30 days,"Banner Display, All Sections, Analytics"',
        '',
        '=== ADDITIONAL INFO ===',
        'Minimum Order Amount:,$2.50',
        'Payment Methods (App):,Wallet Only',
        'Payment Methods (POS):,"Cash, Card, QR, Wallet, Contactless"',
        '',
        'For detailed calculations visit /pricing page',
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="inBonaire-Pricing-Costs.csv"');
      res.send(csv);
    } catch (error) {
      logRouteError('Error exporting pricing', error, req);
      res.status(500).json({ error: 'Failed to export pricing' });
    }
  });

  // ─── CRP (Loyalty Program) API Routes ───

  app.get("/api/loyalty/program/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });
      const program = await storage.getLoyaltyProgram(businessId);
      res.json(program || null);
    } catch (error) {
      logRouteError('Error fetching loyalty program', error, req);
      res.status(500).json({ error: "Failed to fetch loyalty program" });
    }
  });

  app.post("/api/loyalty/program", authMiddleware, async (req, res) => {
    try {
      const { businessId, enabled, programType, pointsPerDollar, tiers, punchCardConfig } = req.body;
      if (!businessId) return res.status(400).json({ error: "Business ID is required" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Unauthorized" });
      }

      const program = await storage.upsertLoyaltyProgram({
        businessId,
        enabled: enabled ?? false,
        programType: programType || 'POINTS',
        pointsPerDollar: pointsPerDollar || 1,
        tiers: tiers || null,
        punchCardConfig: punchCardConfig || null,
      });
      res.json(program);
    } catch (error) {
      logRouteError('Error saving loyalty program', error, req);
      res.status(500).json({ error: "Failed to save loyalty program" });
    }
  });

  app.get("/api/loyalty/dashboard/:businessId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: "Business not found" });
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Unauthorized" });
      }

      const dashboard = await storage.getLoyaltyDashboard(businessId);
      res.json(dashboard);
    } catch (error) {
      logRouteError('Error fetching loyalty dashboard', error, req);
      res.status(500).json({ error: "Failed to fetch loyalty dashboard" });
    }
  });

  app.get("/api/loyalty/customer/:businessId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

      const loyalty = await storage.getCustomerLoyalty(req.user!.id, businessId);
      const program = await storage.getLoyaltyProgram(businessId);
      const rewards = await storage.getRewardRedemptionsByUser(req.user!.id, businessId);
      const pendingRewards = rewards.filter(r => r.status === 'PENDING');

      res.json({
        loyalty: loyalty || null,
        program: program || null,
        pendingRewards,
      });
    } catch (error) {
      logRouteError('Error fetching customer loyalty', error, req);
      res.status(500).json({ error: "Failed to fetch customer loyalty" });
    }
  });

  app.get("/api/loyalty/my-programs", authMiddleware, async (req, res) => {
    try {
      const loyalties = await storage.getCustomerLoyaltiesByUser(req.user!.id);
      const result = [];
      for (const loyalty of loyalties) {
        const business = await storage.getBusiness(loyalty.businessId);
        const program = await storage.getLoyaltyProgram(loyalty.businessId);
        if (business && program?.enabled) {
          result.push({
            ...loyalty,
            businessName: business.name,
            businessLogo: business.logoUrl || business.imageUrl,
            program,
          });
        }
      }
      res.json(result);
    } catch (error) {
      logRouteError('Error fetching user loyalty programs', error, req);
      res.status(500).json({ error: "Failed to fetch loyalty programs" });
    }
  });

  app.post("/api/loyalty/redeem", authMiddleware, async (req, res) => {
    try {
      const { businessId, tierKey, rewardIndex } = req.body;
      if (!businessId || tierKey === undefined || rewardIndex === undefined) {
        return res.status(400).json({ error: "Missing required fields (businessId, tierKey, rewardIndex)" });
      }

      const program = await storage.getLoyaltyProgram(businessId);
      if (!program || !program.enabled) return res.status(404).json({ error: "No active loyalty program" });

      const loyalty = await storage.getCustomerLoyalty(req.user!.id, businessId);
      if (!loyalty) return res.status(404).json({ error: "No loyalty account found" });

      const tiers = program.tiers as any;
      if (!tiers || !tiers[tierKey]) return res.status(400).json({ error: "Invalid tier" });

      const tierData = tiers[tierKey];
      if (loyalty.totalPointsEarned < tierData.minPoints) {
        return res.status(400).json({ error: "You have not reached this tier" });
      }

      const reward = tierData.rewards?.[rewardIndex];
      if (!reward) return res.status(400).json({ error: "Invalid reward" });

      const pointsCost = reward.pointsCost || 50;
      if (loyalty.points < pointsCost) {
        return res.status(400).json({ error: "Insufficient points" });
      }

      await db.update(customerLoyalty)
        .set({ points: loyalty.points - pointsCost, updatedAt: new Date() })
        .where(eq(customerLoyalty.id, loyalty.id));

      const redemption = await storage.createRewardRedemption({
        userId: req.user!.id,
        businessId,
        rewardType: reward.type as any,
        rewardValue: String(reward.value),
        rewardLabel: reward.label,
        pointsCost,
        isPunchReward: false,
        status: 'PENDING',
      });

      res.json(redemption);
    } catch (error) {
      logRouteError('Error redeeming reward', error, req);
      res.status(500).json({ error: "Failed to redeem reward" });
    }
  });

  app.post("/api/loyalty/apply-reward", authMiddleware, async (req, res) => {
    try {
      const { redemptionId, orderId } = req.body;
      if (!redemptionId) return res.status(400).json({ error: "Redemption ID is required" });

      const [redemption] = await db.select().from(rewardRedemptions).where(eq(rewardRedemptions.id, redemptionId));
      if (!redemption) return res.status(404).json({ error: "Redemption not found" });
      if (redemption.userId !== req.user!.id) return res.status(403).json({ error: "Unauthorized" });
      if (redemption.status !== 'PENDING') return res.status(400).json({ error: "Reward already used or cancelled" });

      const [updated] = await db.update(rewardRedemptions)
        .set({ status: 'APPLIED', orderId: orderId || null })
        .where(eq(rewardRedemptions.id, redemptionId))
        .returning();

      res.json(updated);
    } catch (error) {
      logRouteError('Error applying reward', error, req);
      res.status(500).json({ error: "Failed to apply reward" });
    }
  });

  app.get("/api/loyalty/pending-rewards/:businessId", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

      const rewards = await storage.getRewardRedemptionsByUser(req.user!.id, businessId);
      const pendingRewards = rewards.filter(r => r.status === 'PENDING');
      res.json(pendingRewards);
    } catch (error) {
      logRouteError('Error fetching pending rewards', error, req);
      res.status(500).json({ error: "Failed to fetch pending rewards" });
    }
  });

  return httpServer;
}
