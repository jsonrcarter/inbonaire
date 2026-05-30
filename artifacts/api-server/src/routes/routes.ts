import type { Express, Request } from "express";
import { uploadLimiter } from '../rate-limit';
import { processUploadedImage } from '../image-processing';
import { createServer, type Server } from "http";
import { execFile } from "child_process";
import { promisify } from "util";
import * as os from "os";
import * as path from "path";
import * as fs from "fs";
import { storage, BookingCapacityError } from "../storage";
import { setupAuth, hashPassword, comparePasswords } from "../auth";
import { contentModerationMiddleware, checkContent } from "../content-moderation";
import { format, addDays, subDays, addHours } from "date-fns";
import { z } from "zod";
import type { User as SchemaUser, PoolParticipant } from "@workspace/db";
import { safeErrorMessage, safeErrorStack } from "../utils/errors";

// Rate limit tracking for authenticated /api/verify-email/resend — keyed by user ID.
// Stores an array of send timestamps within the rolling 1-hour window.
const verifyEmailResendHistory = new Map<number, number[]>();
const VERIFY_EMAIL_RESEND_MAX_PER_HOUR = 3;
const VERIFY_EMAIL_RESEND_WINDOW_MS = 60 * 60 * 1000; // 1 hour rolling window
const VERIFY_EMAIL_RESEND_MIN_INTERVAL_MS = 60_000;   // min 60s between attempts

const activePaymentOps = new Set<string>();
function acquirePaymentLock(key: string): boolean {
  if (activePaymentOps.has(key)) return false;
  activePaymentOps.add(key);
  return true;
}
function releasePaymentLock(key: string): void {
  activePaymentOps.delete(key);
}

const execFileAsync = promisify(execFile);

let _ffprobePath: string | null | undefined = undefined;
function getFfprobePath(): string {
  if (_ffprobePath !== undefined) return _ffprobePath ?? 'ffprobe';
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ffprobeStatic = require('ffprobe-static') as { path: string };
    _ffprobePath = ffprobeStatic.path;
  } catch {
    _ffprobePath = null;
  }
  return process.env.FFPROBE_PATH || _ffprobePath || 'ffprobe';
}

async function getVideoDurationSeconds(buffer: Buffer): Promise<number | null> {
  const ffprobePath = getFfprobePath();
  const tmpPath = path.join(os.tmpdir(), `vibes-dur-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    const { stdout } = await execFileAsync(ffprobePath, [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_streams',
      '-show_format',
      '-select_streams', 'v:0',
      tmpPath,
    ]);
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{ duration?: string; tags?: { DURATION?: string } }>;
      format?: { duration?: string };
    };
    const stream = parsed?.streams?.[0];
    // Check stream-level duration (skip "N/A" which parses as NaN)
    if (stream?.duration && stream.duration !== 'N/A') {
      const d = parseFloat(stream.duration);
      if (!isNaN(d)) return d;
    }
    // Fall back to format/container-level duration (reliable for WebM from MediaRecorder)
    if (parsed?.format?.duration && parsed.format.duration !== 'N/A') {
      const d = parseFloat(parsed.format.duration);
      if (!isNaN(d)) return d;
    }
    // Last resort: DURATION tag (HH:MM:SS.mmm)
    if (stream?.tags?.DURATION) {
      const parts = stream.tags.DURATION.split(':');
      if (parts.length === 3) {
        const d = parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
        if (!isNaN(d)) return d;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    try { fs.unlinkSync(tmpPath); } catch { }
  }
}

function logRouteError(context: string, error: unknown, req?: Request): void {
  try {
    const meta: Record<string, unknown> = { context };
    if (req) {
      meta.method = req.method;
      meta.path = req.originalUrl || req.path;
      meta.userId = req.user?.id ?? req.session?.userId;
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
    logger.error(`[Route] ${context}`, { error: String(error) });
  }
}

declare global {
  namespace Express {
    interface User extends SchemaUser {}
  }
}

import { users, BusinessCategory, InsertBusinessCategory, InsertReview, insertUserFeedbackSchema, insertSupportTicketSchema, insertDealSchema, insertCommunityChallengeSchema, floorPlanTables, menuItems, products as productsTable, happyHourListings, businesses, insertHappyHourListingSchema, insertEventSchema, eventPhotos, insertEventPhotoSchema, rentalListings, rentalBookings, insertRentalListingSchema, insertRentalBookingSchema, userNotifications, communityChallenges, challengeParticipations, challengeSteps, userChallengeProgress, challengePrizeClaims, employeeClockSessions, employeeSchedules, insertPhotoFlagSchema, photoFlags, posterGenerationUsage, newOrders, advertisements, deals, menuItemDietaryTags, businessCredits, businessCreditTransactions, bookings, eventAttendees, platformConfig, walletTransactions, payments, walletHolds, moderationLogs, businessEmployees, inventoryItems, inventoryTransactions, posReturns, storeCredits, type InsertPromoCode, businessLocations, insertBusinessLocationSchema, loyaltyPrograms, customerLoyalty, rewardRedemptions, tickets, qrTokens, eventTicketTypes, events, eventRatings, eventWaitlist, businessVacationMode, menuCategories, tourListings, friendGifts, giftOrders, giftCards, giftCardRedemptions, promoCodes, reviews, friendships, tipAllocations as tipAllocationsTable, businessStaffSettings, teamChatMessages, timeOffRequests, challengeComments, challengeLikes, challengeLeaderboards, conversations, messages, tradingItems, posShifts, drivers, orderDeliveries, platformFeeTransactions, securityAuditLogs, reviewEditHistory, commentEditHistory, photoLikes, poolInvites, poolShares, poolParticipants, poolItems as poolItemsTable, payouts, supportTickets, userFeedback, knowledgeBaseArticles } from "@workspace/db";
import { db } from "../db";
import { eq, and, count, sum, inArray, lt, gt, gte, lte, or, ilike, desc, sql, ne, isNull } from "drizzle-orm";
import { deleteObjectStorageFile } from '../cloud-storage';
import { getVapidPublicKey, sendNewDealNotification, sendNewEventNotification, sendOrderStatusNotification, sendNotificationToUser, sendPaymentConfirmationNotification, sendRefundCompletionNotification, sendGiftReceivedNotification, sendGiftAcceptedNotification, sendGiftRejectedNotification, sendNewMessageNotification, initializeVapid } from "../push-notifications";
import { sendEmail, sendEmailWithCsvAttachment, sendPasswordResetEmail, sendOrderReceiptEmail, sendVerificationEmail, sendBusinessNewReviewEmail, sendNewOrderEmailToBusiness, sendOrderStatusEmailToConsumer, sendDisputeEmailToBusiness, sendBookingConfirmationEmail, sendPayoutSettlementEmail } from "../gmail";
import { initializePermissions, authMiddleware, rbacMiddleware } from "../rbac";
import { initializeFirebase, verifyFirebaseToken, deleteFirebaseStorageFile, uploadToFirebaseStorage, isFirebaseStorageAvailable, probeFirebaseStorage } from "../firebase";
import { logger, logSystemHealth, logSecurityEvent } from "../logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import * as inventoryController from '../controllers/inventory-controller';
import * as productController from '../controllers/product-controller';
import { initializeAdCampaigns, getBusinessesWithPremiumStatus, activateAdCampaign, deactivateAdCampaign, getPremiumStatus } from "../ad-campaign-service";

// Lightweight in-memory rolling request response time tracker
const responseTimeSamples: number[] = [];
const RESPONSE_TIME_WINDOW = 200; // keep last 200 samples

function recordResponseTime(ms: number) {
  responseTimeSamples.push(ms);
  if (responseTimeSamples.length > RESPONSE_TIME_WINDOW) {
    responseTimeSamples.shift();
  }
}

function getAverageResponseTime(): number | null {
  if (responseTimeSamples.length === 0) return null;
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
import { syncManager } from '../sync-manager';
import { logSuperadminBusinessEdit } from '../lib/audit';
import { randomUUID, createHash } from 'crypto';
import { createCharge, createCustomerVault, chargeVault, ensureDollarAmount, verifyCxpayWebhookSignature } from '../cxpayClient';
import { createTransaction as createSentooTransaction, getTransactionStatus as getSentooTransactionStatus, verifyWebhookSignature as verifySentooSignature } from '../sentooClient';
import { SubscriptionService } from '../subscription-service';
import { TRANSACTION_FEES, PRICING, calculateOnlineOrderFees, calculatePlatformFee, calculateConsumerServiceFee, calculateInPersonFee, getPlatformFeePercent, calculateEventTicketFee } from '../shared/pricing';
import { verificationCodes, onlineUserIds } from './shared';
import { EVENT_CATEGORIES, normalizeEventCategory } from '../shared/constants';

import { registerTourRoutes } from "./tours";
import { registerBookingRoutes } from "./bookings";
import { registerDineInRoutes } from "./dine-in";
import { registerServicesStaffRoutes } from "./services-staff";
import { registerSupportRoutes } from "./support";
import { registerChallengeRoutes } from "./challenge";
import { registerUploadRoutes } from "./uploads";
import { registerInventoryRoutes } from "./inventory";
import { registerPosStaffRoutes } from "./pos-staff";
import { registerProductRoutes } from "./products";
import { registerTradingRoutes } from "./trading";
import { registerGiftCardRoutes } from "./gift-cards";
import { registerRentalRoutes } from "./rentals";
import { registerLoyaltyRoutes } from "./loyalty";
import { registerInBonaireProfileRoutes } from "./inbonaire-profile";
import { registerDriverRoutes } from "./driver";
import { registerAdminMiscRoutes } from "./admin-misc";
import { registerMiscEndpointsRoutes } from "./misc-endpoints";
import { registerSupportMiscRoutes } from "./support-misc";
import { registerPaymentTailRoutes } from "./payment-tail";
import { registerAdminUserMgmtRoutes } from "./admin-user-mgmt";
import { registerAdminContentRoutes } from "./admin-content";
import { registerUserProfileRoutes } from "./user-profile";
import { registerBudgetSystemRoutes } from "./budget-system";
import { registerBusinessCreditsRoutes } from "./business-credits";
import { registerAdsDealsRoutes } from "./ads-deals";
import { registerKnowledgeMessagesRoutes } from "./knowledge-messages";
import { registerAnalyticsRoutes } from "./analytics";
import { registerMenuRoutes } from "./menu";
import { registerFavoritesPoolsRoutes } from "./favorites-pools";
import { registerOrderRoutes } from "./orders";
import { registerEventsRoutes } from "./events";
import { registerAdminDashboardRoutes } from "./admin-dashboard";
import { registerTeamsRoutes } from "./teams";
import { registerUserCommerceRoutes } from "./user-commerce";
import { registerGiftsRoutes } from "./gifts";
import { registerCronJobRoutes } from "./cron-jobs";
import { registerAdminSuperadminRoutes } from "./admin-superadmin";
import { registerObjectStorageRoutes } from '../replit_integrations/object_storage';
import { translateText, detectLanguage, getTranslationCacheStats, clearTranslationCache, SUPPORTED_LANGUAGES } from '../translation';
import { globalUserSockets, broadcastToUser, registerUserSocket, unregisterUserSocket, setGlobalWss } from './realtime';

// Module-level WebSocket server reference for broadcasting from route handlers
let globalWss: WebSocketServer | null = null;
// Module-level user presence set (userId → online)
// onlineUserIds moved to shared.ts
// Per-user socket registry + broadcastToUser helpers are in ./realtime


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
    const existingSuperadmin = await storage.getUserByUsername("J-son.C") || await storage.getUserByUsername("MasterJ-son");
    const existingSuperadminByEmail = await storage.getUserByEmail("j-soncarter@hotmail.com");
    if (existingSuperadmin || existingSuperadminByEmail) {
      logger.info("Database already seeded, skipping...");
      return;
    }
    
    const jsonPassword = await hashPassword("Bonaireishome01");
    await storage.createUserWithId(0, {
      username: "J-son.C",
      email: "j-soncarter@hotmail.com",
      password: jsonPassword,
      role: "SUPERADMIN",
      emailVerified: true,
    });

    const platformPassword = await hashPassword("Bonaireishome1134");
    await storage.createUserWithId(1, {
      username: "inBonaire",
      email: "info@inbonaire.com",
      password: platformPassword,
      role: "SUPERADMIN",
      emailVerified: true,
    });

    const supportPassword = await hashPassword("IloveBonaire123");
    await storage.createUserWithId(2, {
      username: "inBonaire_Support",
      email: "support@inbonaire.com",
      password: supportPassword,
      role: "SUPPORT",
      emailVerified: true,
    });

    await storage.resetUserIdSequence(3);

    logger.info("Database seeded with superadmin and support accounts.");
  } catch (error) {
    logRouteError('Error seeding database', error);
  }
}

async function ensureInBonaireAccounts() {
  try {
    const existingPlatform = await storage.getUserByEmail("info@inbonaire.com");
    if (!existingPlatform) {
      const platformPassword = await hashPassword("Bonaireishome1134");
      const [newUser] = await db.insert(users).values({
        username: "inBonaire",
        email: "info@inbonaire.com",
        password: platformPassword,
        role: "SUPERADMIN",
        emailVerified: true,
      }).returning();

      await db.insert(businesses).values({
        name: "inBonaire",
        description: "Your official Bonaire local marketplace and community platform.",
        businessType: "SERVICE",
        ownerId: newUser.id,
        email: "info@inbonaire.com",
        subscriptionType: "INBONAIRE_TEAMS",
        isPremium: true,
        verificationStatus: "VERIFIED",
        isActive: true,
      });

      logger.info(`Created inBonaire platform account (user ID ${newUser.id}) with SERVICE business profile`);
    } else {
      const existingBiz = await storage.getBusinessByOwner(existingPlatform.id);
      if (!existingBiz) {
        await db.insert(businesses).values({
          name: "inBonaire",
          description: "Your official Bonaire local marketplace and community platform.",
          businessType: "SERVICE",
          ownerId: existingPlatform.id,
          email: "info@inbonaire.com",
          subscriptionType: "INBONAIRE_TEAMS",
          isPremium: true,
          verificationStatus: "VERIFIED",
          isActive: true,
        });
        logger.info("Created missing business profile for existing inBonaire platform account");
      }
    }
  } catch (error) {
    logRouteError("Error in ensureInBonaireAccounts", error);
  }
}

const TIER_LEVEL: Record<string, number> = {
  NONE: 0,
  BUSINESS_ACCOUNT: 1,
  INBONAIRE_TEAMS: 2,
};

function requireSubscriptionTier(minTier: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS') {
  return async (req: any, res: any, next: any) => {
    try {
      if (req.user && ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user.role)) {
        return next();
      }

      let businessId: number | null = null;

      if (req.params.businessId as string) {
        businessId = parseInt(req.params.businessId as string);
        if (!isNaN(businessId)) {
          // Verify the caller is the owner or an employee of this specific business
          const ownedBiz = await storage.getBusinessByOwnerId(req.user!.id);
          const isOwner = ownedBiz?.id === businessId;
          if (!isOwner) {
            const emp = await storage.getEmployeeByUserId(req.user!.id);
            const isEmployee = emp?.businessId === businessId;
            if (!isEmployee) {
              return res.status(403).json({
                error: 'FORBIDDEN',
                message: 'You do not have access to this business.',
              });
            }
          }
        }
      } else if (req.path.startsWith('/api/teams/')) {
        const session = await storage.getActiveClockSession(req.user!.id);
        if (session) {
          businessId = session!.businessId;
        } else {
          const emp = await storage.getEmployeeByUserId(req.user!.id);
          if (emp) businessId = emp.businessId;
        }
        // Third fallback: user is a business owner (not an employee)
        if (!businessId) {
          const ownedBiz = await storage.getBusinessByOwnerId(req.user!.id);
          if (ownedBiz) businessId = ownedBiz.id;
        }
      }

      if (!businessId || isNaN(businessId)) {
        return res.status(403).json({
          error: 'UPGRADE_REQUIRED',
          message: `This feature requires an ${minTier === 'INBONAIRE_TEAMS' ? 'inBonaire Business Pro' : 'inBonaire Business'} subscription.`,
          requiredTier: minTier,
          currentTier: null,
        });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(403).json({
          error: 'UPGRADE_REQUIRED',
          message: `This feature requires an ${minTier === 'INBONAIRE_TEAMS' ? 'inBonaire Business Pro' : 'inBonaire Business'} subscription.`,
          requiredTier: minTier,
          currentTier: null,
          businessId,
        });
      }

      if (business.isInFreeTrial && business.trialEndsAt && new Date() < new Date(business.trialEndsAt)) {
        return next();
      }

      if (business.isFreeSubscription) {
        const freeUntil = business.freeSubscriptionUntil;
        if (!freeUntil || new Date() < new Date(freeUntil)) {
          // Free grant is valid — still enforce minimum tier level
          const freeCurrentTier = (business.subscriptionType as string) || 'NONE';
          const freeCurrentLevel = TIER_LEVEL[freeCurrentTier] ?? 0;
          const freeRequiredLevel = TIER_LEVEL[minTier] ?? 0;
          if (freeCurrentLevel >= freeRequiredLevel) {
            return next();
          }
        }
      }

      if (business.subscriptionGracePeriodEnd && new Date() < new Date(business.subscriptionGracePeriodEnd)) {
        return next();
      }

      const currentTier = (business.subscriptionType as string) || 'NONE';
      const currentLevel = TIER_LEVEL[currentTier] ?? 0;
      const requiredLevel = TIER_LEVEL[minTier] ?? 0;

      if (business.subscriptionStatus !== 'active' || currentLevel < requiredLevel) {
        return res.status(403).json({
          error: 'UPGRADE_REQUIRED',
          message: `This feature requires an ${minTier === 'INBONAIRE_TEAMS' ? 'inBonaire Business Pro' : 'inBonaire Business'} subscription.`,
          requiredTier: minTier,
          currentTier: currentTier === 'NONE' ? null : currentTier,
          businessId,
        });
      }

      return next();
    } catch (error) {
      logRouteError('Feature gate middleware error', error, req);
      return res.status(500).json({ error: 'FEATURE_GATE_ERROR', message: 'Unable to verify subscription status' });
    }
  };
}

/**
 * Centralised active-business check (Area 3c).
 * Returns true when the business should be visible to consumers.
 */
function isBusinessActive(business: any): boolean {
  if (!business) return false;
  if (business.isActive === false) return false;
  if (
    business.isInFreeTrial &&
    business.trialEndsAt &&
    new Date() < new Date(business.trialEndsAt)
  ) {
    return true;
  }
  if (business.isFreeSubscription) {
    const freeUntil = business.freeSubscriptionUntil;
    if (!freeUntil || new Date() < new Date(freeUntil)) {
      if (business.subscriptionStatus === 'active') return true;
    }
  }
  if (
    business.subscriptionGracePeriodEnd &&
    new Date() < new Date(business.subscriptionGracePeriodEnd)
  ) {
    return true;
  }
  return business.subscriptionStatus === 'active';
}

/**
 * Inserts a single row into inventory_transactions inside the caller-supplied
 * Drizzle transaction.  quantity is positive for restock/adjustment-up and
 * negative for consumption/deduction.
 * transactionType: RESTOCK | CONSUMPTION | ADJUSTMENT | WASTE
 */
async function recordStockChange(
  tx: any,
  params: {
    itemId: number;
    businessId: number;
    quantity: number;
    transactionType: string;
    performedBy?: number | null;
    notes?: string;
    reference?: string;
  },
): Promise<void> {
  await tx.insert(inventoryTransactions).values({
    itemId: params.itemId,
    businessId: params.businessId,
    quantity: params.quantity,
    transactionType: params.transactionType,
    performedBy: params.performedBy ?? null,
    notes: params.notes ?? null,
    reference: params.reference ?? null,
    transactionDate: new Date(),
  });
}

/**
 * Restores inventory_items.currentStock and menu_items.availableQuantity for
 * every line item in an order that is being cancelled after COMPLETED status.
 *
 * Must be called INSIDE a caller-supplied Drizzle transaction (tx) so the stock
 * updates and the order status change commit or roll back together.  Errors are
 * NOT caught here — they propagate and roll back the transaction.
 *
 * inStock is derived from the restored quantity (restored > 0), not forced to true.
 * Also writes an inventory_transactions row (RESTOCK) for each inventory-tracked item.
 */
/**
 * Restores only menu_items.availableQuantity for orders that were NOT in COMPLETED
 * status when cancelled. inventory_items.currentStock is intentionally skipped because
 * stock is only deducted from the inventory table when an order reaches COMPLETED, so
 * there is nothing to undo for PENDING/CONFIRMED/PREPARING/READY cancellations.
 */
/**
 * Atomically validates and deducts menu_items.availableQuantity for all menu-item-backed
 * line items in the order. Must be called inside a db.transaction().
 * Inventory-item-backed items (item.inventoryItemId set) are skipped — their stock is
 * deducted at order completion time, not at creation time.
 * Throws an enriched Error (stockError: true) on first insufficient/out-of-stock item.
 */
async function deductMenuStockInTx(tx: any, items: any[]): Promise<void> {
  for (const item of items) {
    // Skip inventory-backed items (deducted at completion) and product-backed
    // items (item.itemId without item.id signals a products table ID, not a menu item ID).
    if (item.inventoryItemId) continue;
    if (item.itemId && !item.id) continue;
    const menuItemId: number | undefined = item.id ?? item.itemId;
    if (!menuItemId) continue;
    const [menuRow] = await tx
      .select({ availableQuantity: menuItems.availableQuantity, inStock: menuItems.inStock, name: menuItems.name, quantityMode: menuItems.quantityMode })
      .from(menuItems)
      .where(eq(menuItems.id, menuItemId))
      .for('update');
    if (!menuRow) continue;
    if (menuRow.inStock === false) {
      throw Object.assign(
        new Error(`"${menuRow.name}" is currently out of stock.`),
        { stockError: true, code: 'OUT_OF_STOCK', itemId: menuItemId }
      );
    }
    // For MANUAL quantity mode: treat null/0 availableQuantity as out of stock
    const isManualQty = menuRow.quantityMode === 'MANUAL';
    if (isManualQty && (menuRow.availableQuantity === null || menuRow.availableQuantity === undefined || menuRow.availableQuantity <= 0)) {
      throw Object.assign(
        new Error(`"${menuRow.name}" is currently out of stock.`),
        { stockError: true, code: 'OUT_OF_STOCK', itemId: menuItemId }
      );
    }
    // Skip items with no quantity tracking (NEUTRAL/INFINITE modes with no availableQuantity set)
    if (menuRow.availableQuantity === null || menuRow.availableQuantity === undefined) continue;
    if (menuRow.availableQuantity < item.quantity) {
      throw Object.assign(
        new Error(`Insufficient stock for "${menuRow.name}". Only ${menuRow.availableQuantity} available.`),
        { stockError: true, code: 'INSUFFICIENT_STOCK', itemId: menuItemId, available: menuRow.availableQuantity, requested: item.quantity }
      );
    }
    const newStockQuantity = Math.max(0, menuRow.availableQuantity - item.quantity);
    await tx
      .update(menuItems)
      .set({ availableQuantity: newStockQuantity, inStock: newStockQuantity > 0 })
      .where(eq(menuItems.id, menuItemId));
  }
}

async function restoreMenuStockForOrder(tx: any, order: any): Promise<void> {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  for (const item of items) {
    // Orders persist menu item ID under different keys depending on creation path
    const menuItemId: number | undefined = item.id ?? item.itemId ?? item.menuItemId;
    if (!menuItemId) continue;
    const [menuRow] = await tx
      .select({ availableQuantity: menuItems.availableQuantity })
      .from(menuItems)
      .where(eq(menuItems.id, menuItemId));
    if (menuRow && menuRow.availableQuantity !== null && menuRow.availableQuantity !== undefined) {
      const qty = item.quantity || 1;
      const restored = (menuRow.availableQuantity || 0) + qty;
      await tx
        .update(menuItems)
        .set({ availableQuantity: restored, inStock: restored > 0 })
        .where(eq(menuItems.id, menuItemId));
    }
  }
}

async function restoreCompletedOrderStock(tx: any, order: any, performedBy?: number | null): Promise<void> {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const businessId: number = order.businessId;
  const orderRef = `Order #${order.orderNumber || order.id}`;
  for (const item of items) {
    // inventory_items.currentStock
    if (item.inventoryItemId) {
      const [invRow] = await tx
        .select({ currentStock: inventoryItems.currentStock })
        .from(inventoryItems)
        .where(eq(inventoryItems.id, item.inventoryItemId));
      if (invRow && invRow.currentStock !== null && invRow.currentStock !== undefined) {
        const qty = item.quantity || 1;
        const restored = (invRow.currentStock || 0) + qty;
        await tx
          .update(inventoryItems)
          .set({ currentStock: restored })
          .where(eq(inventoryItems.id, item.inventoryItemId));
        // Propagate restored stock to any menu items linked to this inventory item
        await tx
          .update(menuItems)
          .set({ availableQuantity: restored, inStock: restored > 0, updatedAt: new Date() })
          .where(eq(menuItems.inventoryItemId, item.inventoryItemId));
        if (businessId) {
          await recordStockChange(tx, {
            itemId: item.inventoryItemId,
            businessId,
            quantity: qty,
            transactionType: 'CANCEL',
            performedBy: performedBy ?? null,
            notes: 'Cancellation restore',
            reference: orderRef,
          });
        }
      }
    }
    // menu_items.availableQuantity — skip when inventoryItemId is present because the
    // inventory sync block above already propagated the correct stock to menu items.
    const menuItemId: number | undefined = item.id ?? item.itemId ?? item.menuItemId;
    if (menuItemId && !item.inventoryItemId) {
      const [menuRow] = await tx
        .select({ availableQuantity: menuItems.availableQuantity, businessId: menuItems.businessId })
        .from(menuItems)
        .where(eq(menuItems.id, menuItemId));
      if (menuRow && menuRow.availableQuantity !== null && menuRow.availableQuantity !== undefined) {
        const qty = item.quantity || 1;
        const restored = (menuRow.availableQuantity || 0) + qty;
        await tx
          .update(menuItems)
          .set({ availableQuantity: restored, inStock: restored > 0 })
          .where(eq(menuItems.id, menuItemId));
      }
    }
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
    return next();
  });

  // Global forced-password-change gate — runs before every route handler, covers
  // routes that use req.isAuthenticated() directly without going through authMiddleware.
  const FORCED_CHANGE_ALLOWED = new Set([
    '/api/user/forced-change-password',
    '/api/logout',
    '/api/user',
  ]);
  app.use('/api', (req: any, res: any, next: any) => {
    if (req.user && req.user.passwordResetRequired) {
      const fullPath = `/api${req.path}`;
      if (!FORCED_CHANGE_ALLOWED.has(fullPath)) {
        return res.status(403).json({ error: 'PASSWORD_CHANGE_REQUIRED', message: 'Please change your password before continuing.' });
      }
    }
    return next();
  });

  // Setup authentication routes
  setupAuth(app);

  // View-mode middleware — reads X-View-Mode header sent by superadmin in consumer mode
  app.use((req, _res, next) => {
    const viewModeHeader = req.headers['x-view-mode'];
    (req as Express.Request & { viewMode?: string }).viewMode = viewModeHeader === 'consumer' ? 'consumer' : 'admin';
    return next();
  });

  // Content moderation middleware (after auth so req.user is populated)
  app.use(contentModerationMiddleware);

  registerObjectStorageRoutes(app);

  // Duplicate check-username route removed (already defined in auth.ts)

  // Duplicate check-email route removed (already defined in auth.ts)

  // Record the authenticated user's acceptance of Terms of Service and Privacy Policy.
  // The accepted version is always the server-side constant — client input is ignored
  // to prevent arbitrary version strings from being written.
  const CURRENT_LEGAL_VERSION = "2025-01";
  app.post("/api/users/me/accept-terms", authMiddleware, async (req, res) => {
    try {
      const now = new Date();
      const updated = await storage.updateUser(req.user!.id, {
        termsAcceptedAt: now,
        termsVersionAccepted: CURRENT_LEGAL_VERSION,
        privacyAcceptedAt: now,
      });
      return res.json({ ok: true, termsAcceptedAt: updated.termsAcceptedAt, privacyAcceptedAt: updated.privacyAcceptedAt, termsVersionAccepted: updated.termsVersionAccepted });
    } catch (error) {
      logRouteError('Error recording terms acceptance', error, req);
      return res.status(500).json({ error: 'Failed to record terms acceptance' });
    }
  });

  // GDPR data export — returns a JSON snapshot of all personal data for the authenticated user
  app.get("/api/users/me/data-export", authMiddleware, async (req, res) => {
    try {
      const user = req.user!;
      const userId = user.id;

      const [
        profile,
        orders,
        wishlists,
        reviews,
        notifications,
        poolShares,
        bookings,
        messages,
        walletTxs,
      ] = await Promise.all([
        storage.getUser(userId),
        storage.getOrdersByUserId(userId).catch(() => []),
        storage.getWishlistsByUser(userId).catch(() => []),
        storage.getReviewsByUser(userId).catch(() => []),
        storage.getUserNotifications(userId).catch(() => []),
        storage.getPoolSharesByUser(userId).catch(() => []),
        storage.getBookingsByCustomer(userId).catch(() => []),
        storage.getMessagesByRecipient(userId, 200).catch(() => []),
        storage.getWalletTransactionsByUser(userId).catch(() => []),
      ]);

      const exportData = {
        exportedAt: new Date().toISOString(),
        profile: profile ? {
          id: profile.id,
          username: profile.username,
          email: profile.email,
          fullName: profile.fullName,
          phone: profile.phoneNumber,
          role: profile.role,
          createdAt: profile.createdAt,
          termsAcceptedAt: profile.termsAcceptedAt,
          termsVersionAccepted: profile.termsVersionAccepted,
        } : null,
        orders: orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status,
          totalAmount: o.totalAmount,
          createdAt: o.createdAt,
        })),
        bookings: bookings.map((b) => ({
          id: b.id,
          serviceType: (b as any).serviceType,
          status: b.status,
          scheduledDate: (b as any).scheduledDate,
          createdAt: b.createdAt,
        })),
        messages: messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          message: (m as any).message ? (m as any).message.slice(0, 200) : null,
          timestamp: m.createdAt || m.timestamp,
        })),
        walletTransactions: walletTxs.map((w) => ({
          id: w.id,
          type: w.type,
          amount: w.amount,
          description: w.description,
          createdAt: w.createdAt,
        })),
        wishlists: wishlists.map((w) => ({ id: w.id, productId: (w as any).productId, createdAt: w.createdAt })),
        reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt })),
        notifications: notifications.map((n) => ({ id: n.id, message: (n as any).message, createdAt: n.createdAt })),
        poolShares: poolShares.map((p) => ({ id: p.id, status: p.status, createdAt: p.createdAt })),
      };

      logSecurityEvent('gdpr.data_export', {
        event: 'GDPR_DATA_EXPORT',
        userId,
        ip: req.ip,
      });

      res.setHeader('Content-Disposition', `attachment; filename="inbonaire-data-export-${userId}-${Date.now()}.json"`);
      res.setHeader('Content-Type', 'application/json');
      return res.json(exportData);
    } catch (error) {
      logRouteError('Error generating GDPR data export', error, req);
      return res.status(500).json({ error: 'Failed to generate data export' });
    }
  });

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
      return res.json({ synced: true, message: `Synced ${pendingShares.length} pool shares`, pendingCount: pendingShares.length });
    } catch (error: any) {
      logRouteError('Error syncing pool shares', error, req);
      return res.status(500).json({ synced: false, message: "Failed to sync pool shares", error: error.message });
    }
  });

  app.get("/api/config/tour-listing-fee", async (req, res) => {
    const pricing = await getAdPricing();
    return res.json({ fee: pricing.tourListing, costPerDay: 0 });
  });

  app.get("/api/config/ad-pricing", async (req, res) => {
    const pricing = await getAdPricing();
    return res.json(pricing);
  });

  // Public endpoint — returns current tax rates and consumer fee structure
  // sourced from platform config (falls back to compiled-in PRICING constants)
  app.get("/api/config/tax-rates", async (req, res) => {
    try {
      const [goodsRow, servicesRow, consumerFeeRow] = await Promise.all([
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_rate_goods')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_rate_services')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'consumer_service_fee_pct')).limit(1),
      ]);
      return res.json({
        goods: goodsRow[0] ? parseFloat(goodsRow[0].value) : PRICING.TAX_RATES.GOODS,
        services: servicesRow[0] ? parseFloat(servicesRow[0].value) : PRICING.TAX_RATES.SERVICES,
        consumerServiceFee: consumerFeeRow[0] ? parseFloat(consumerFeeRow[0].value) : PRICING.CONSUMER_SERVICE_FEE,
      });
    } catch {
      // Always return something usable
      return res.json({
        goods: PRICING.TAX_RATES.GOODS,
        services: PRICING.TAX_RATES.SERVICES,
        consumerServiceFee: PRICING.CONSUMER_SERVICE_FEE,
      });
    }
  });

  app.get("/api/config/tip-percentages", async (_req, res) => {
    try {
      const [r1, r2, r3] = await Promise.all([
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_1')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_2')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_3')).limit(1),
      ]);
      return res.json({
        percentages: [
          r1[0] ? parseInt(r1[0].value, 10) : 10,
          r2[0] ? parseInt(r2[0].value, 10) : 15,
          r3[0] ? parseInt(r3[0].value, 10) : 20,
        ]
      });
    } catch {
      return res.json({ percentages: [10, 15, 20] });
    }
  });

  app.get("/api/business/:id/quick-messages", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      
      const messages = business.quickMessages || [];
      
      return res.json(messages);
    } catch (error) {
      return res.status(500).json({ message: "Failed to fetch quick messages" });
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
      } else if (paymentMethod === 'wallet' || paymentMethod === 'credits') {
        const credit = await storage.getBusinessCredit(businessId);
        const creditBalance = parseFloat(credit?.balance || '0');
        if (creditBalance < plan.price) {
          return res.status(400).json({ message: `Insufficient ad credits. You need $${plan.price.toFixed(2)} but have $${creditBalance.toFixed(2)}.` });
        }
        await storage.deductBusinessCredit(
          businessId, 
          plan.price, 
          `Banner Ad: ${planId} plan for ${category}`,
          undefined,
          'AD_CAMPAIGN'
        );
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
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_BANNER_AD_CREATE', {
          planId,
          category,
          durationDays: plan.duration,
          totalCost: plan.price,
        }).catch(() => {});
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

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_AD_CREDITS_PURCHASE', {
          amount: numAmount,
        }).catch(() => {});
      }

      return res.json(transaction);
    } catch (error: any) {
      logRouteError('Error purchasing credits', error, req);
      return res.status(500).json({ message: error.message || "Failed to purchase credits" });
    }
  });




  // ── Tours / Bookings / Dine-in / Services / Support sub-modules ──────────
  registerTourRoutes(app);
  registerBookingRoutes(app);
  registerDineInRoutes(app);
  registerServicesStaffRoutes(app);
  registerSupportRoutes(app);



  // ── Challenge / Uploads / Inventory / POS / Products ────────────────────
  registerChallengeRoutes(app);
  registerUploadRoutes(app);
  registerInventoryRoutes(app);
  registerPosStaffRoutes(app);
  registerProductRoutes(app);


  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  setGlobalWss(wss);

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
    logger.debug('Client connected to WebSocket');
    const clientId = Math.random().toString(36).substring(7);
    const authenticatedUserId = await getSessionUserId(req);
    connectedClients.set(clientId, { ws, teamCode: null, userId: authenticatedUserId });
    if (authenticatedUserId) registerUserSocket(authenticatedUserId, ws);

    // Send a welcome message
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'connected', message: 'Connected to inBonaire WebSocket server' }));
    }

    // Handle messages from client
    ws.on('message', async (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        logger.debug('Received WebSocket message:', data.type);

        // NOTE: User-scoped WebSocket messaging removed for security
        // Gift notifications now use authenticated HTTP polling (/api/gifts/notifications)

        // Track user presence for delivery indicators
        if (data.type === 'USER_IDENTIFY' && typeof data.userId === 'number') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.userId = data.userId;
            onlineUserIds.add(data.userId);
            registerUserSocket(data.userId, ws);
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
            
            logger.debug(`Client ${clientId} connected to team ${data.teamCode}`);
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
            logger.debug(`Client ${clientId} disconnected from teams`);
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

        // Relay typing indicators to the recipient
        if (data.type === 'TYPING_START' || data.type === 'TYPING_STOP') {
          const recipientId = data.data?.recipientId;
          const senderId = data.data?.senderId ?? authenticatedUserId;
          if (typeof recipientId === 'number') {
            broadcastToUser(recipientId, {
              type: data.type,
              data: {
                senderId,
                senderName: data.data?.senderName ?? 'Someone',
              },
            });
          }
        }

        // Pool item removal window expired — notify the business owner (client hint only; server scheduler is authoritative)
        if (data.type === 'POOL_ITEM_REMOVAL_EXPIRED') {
          const businessId: number | undefined = typeof data.businessId === 'number' ? data.businessId : undefined;
          const poolId: number | undefined = typeof data.poolId === 'number' ? data.poolId : undefined;
          if (typeof businessId === 'number' && typeof poolId === 'number') {
            try {
              // Authorization: verify the pool exists with this businessId AND sender is a participant/creator
              const poolRow = await db
                .select({ creatorId: poolShares.creatorId, businessId: poolShares.businessId })
                .from(poolShares)
                .where(and(eq(poolShares.id, poolId), eq(poolShares.businessId, businessId)))
                .limit(1);
              if (!poolRow[0]) return; // Pool not found or businessId mismatch — reject spoofed messages

              const isCreator = poolRow[0].creatorId === authenticatedUserId;
              const participantRow = await db
                .select({ id: poolParticipants.id })
                .from(poolParticipants)
                .where(and(eq(poolParticipants.poolId, poolId), eq(poolParticipants.userId, authenticatedUserId as number)))
                .limit(1);
              if (!isCreator && !participantRow[0]) return; // Sender is not in this pool

              const bizRows = await db
                .select({ ownerId: businesses.ownerId })
                .from(businesses)
                .where(eq(businesses.id, businessId))
                .limit(1);
              if (bizRows[0]) {
                broadcastToUser(bizRows[0].ownerId!, {
                  type: 'POOL_ITEM_REMOVAL_EXPIRED',
                  poolId,
                  businessId,
                  data: data.data,
                });
              }
            } catch (e) {
              logger.warn('Failed to relay pool expiry hint:', e);
            }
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
        logger.warn(`WebSocket error for client ${clientId}: ${safeErrorMessage(err)}`);
      } catch { /* prevent crash */ }
    });

    ws.on('close', () => {
      logger.debug(`Client ${clientId} disconnected from WebSocket`);
      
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
        unregisterUserSocket(client.userId, ws);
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




  // ── Feature sub-modules ───────────────────────────────────────────────────
  registerAdminUserMgmtRoutes(app);
  registerAdminContentRoutes(app);
  registerUserProfileRoutes(app);
  registerBudgetSystemRoutes(app);
  registerBusinessCreditsRoutes(app);
  registerAdsDealsRoutes(app);
  registerKnowledgeMessagesRoutes(app);
  registerAnalyticsRoutes(app);
  registerMenuRoutes(app);
  registerFavoritesPoolsRoutes(app);
  registerOrderRoutes(app);
  registerEventsRoutes(app);
  registerAdminDashboardRoutes(app);
  registerTeamsRoutes(app);
  registerUserCommerceRoutes(app);
  registerGiftsRoutes(app);
  registerCronJobRoutes(app);
  registerAdminSuperadminRoutes(app);
  registerRentalRoutes(app);
  registerLoyaltyRoutes(app);
  registerInBonaireProfileRoutes(app);
  registerDriverRoutes(app);
  registerAdminMiscRoutes(app);
  registerMiscEndpointsRoutes(app);
  registerSupportMiscRoutes(app);
  registerPaymentTailRoutes(app);

  return httpServer;
}
