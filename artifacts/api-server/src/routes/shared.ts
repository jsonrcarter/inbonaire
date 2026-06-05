import type { Request, Response, NextFunction } from "express";
import { logger } from "../logger";
import { safeErrorMessage } from "../utils/errors";
import { db } from "../db";
import { storage } from "../storage";
import { platformConfig } from "@workspace/db";
import { eq } from "drizzle-orm";

export function logRouteError(context: string, error: unknown, req?: Request): void {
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

export async function getPricingValue(key: string, fallback: string): Promise<number> {
  try {
    const row = await db.select().from(platformConfig).where(eq(platformConfig.key, key));
    if (row.length > 0) return parseFloat(row[0].value);
  } catch {}
  return parseFloat(fallback);
}

export const verificationCodes = new Map<number, { code: string; action: string; expires: Date }>();

const _activePaymentOps = new Set<string>();
export function acquirePaymentLock(key: string): boolean {
  if (_activePaymentOps.has(key)) return false;
  _activePaymentOps.add(key);
  return true;
}
export function releasePaymentLock(key: string): void {
  _activePaymentOps.delete(key);
}

/**
 * Returns true when a business has an active superadmin-granted free subscription.
 * The free grant is active if isFreeSubscription is true AND freeSubscriptionUntil
 * is either null (no expiry) or in the future.
 */
export function isFreeSubscriptionActive(business: any): boolean {
  if (!business?.isFreeSubscription) return false;
  const until = business.freeSubscriptionUntil;
  return !until || new Date() < new Date(until);
}

export function requireSubscriptionTier(minTier: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS') {
  return async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user && ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user.role)) {
        return next();
      }
      let businessId: number | null = null;
      if (req.params.businessId as string) {
        businessId = parseInt(req.params.businessId as string);
        if (!isNaN(businessId)) {
          const ownedBiz = await storage.getBusinessByOwnerId(req.user!.id);
          const isOwner = ownedBiz?.id === businessId;
          if (!isOwner) {
            const emp = await storage.getEmployeeByUserId(req.user!.id);
            const isEmployee = emp?.businessId === businessId;
            if (!isEmployee) {
              return res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have access to this business.' });
            }
          }
        }
      } else if (req.path.startsWith('/api/teams/')) {
        const session = await storage.getActiveClockSession(req.user!.id);
        if (session) { businessId = session.businessId; }
        else {
          // Use plural (ACTIVE-only filtered) to find the correct employer
          const emps = await storage.getEmployeesByUserId(req.user!.id);
          if (emps.length > 0) businessId = emps[0].businessId;
        }
        if (!businessId) {
          const ownedBiz = await storage.getBusinessByOwnerId(req.user!.id);
          if (ownedBiz) businessId = ownedBiz.id;
        }
      }
      if (!businessId || isNaN(businessId)) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'No business context found.' });
      }
      const biz = await storage.getBusinessById(businessId);
      if (!biz) return res.status(404).json({ error: 'Business not found' });
      const rawTier = (biz as any).subscriptionType || 'NONE';
      const tier = rawTier === 'NONE' ? 'BASIC' : rawTier;
      const tiers = ['BASIC', 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'];
      const TIER_LABELS: Record<string, string> = {
        INBONAIRE_TEAMS: 'inBonaire Business Pro',
        BUSINESS_ACCOUNT: 'inBonaire Business',
      };
      const minIdx = tiers.indexOf(minTier);
      const curIdx = tiers.indexOf(tier);
      if (curIdx < minIdx) {
        // Active free subscription grant: treat as the granted tier even if billing
        // reset subscriptionType. The effective tier for a free grant is the higher of
        // the current subscriptionType or BUSINESS_ACCOUNT (the minimum grantable tier).
        // This does NOT allow BUSINESS_ACCOUNT grants to reach INBONAIRE_TEAMS routes.
        if (isFreeSubscriptionActive(biz)) {
          const effectiveIdx = Math.max(curIdx, tiers.indexOf('BUSINESS_ACCOUNT'));
          if (effectiveIdx >= minIdx) return next();
        }
        const label = TIER_LABELS[minTier] || minTier;
        return res.status(403).json({ error: 'SUBSCRIPTION_REQUIRED', message: `This feature requires ${label} or higher.`, requiredTier: minTier, businessId });
      }
      return next();
    } catch (err) {
      logger.error('requireSubscriptionTier error', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export function isBusinessActive(business: any): boolean {
  if (!business) return false;
  if (business.isActive === false) return false;
  if (
    business.isInFreeTrial &&
    business.trialEndsAt &&
    new Date() < new Date(business.trialEndsAt)
  ) {
    return true;
  }
  if (isFreeSubscriptionActive(business)) return true;
  if (
    business.subscriptionGracePeriodEnd &&
    new Date() < new Date(business.subscriptionGracePeriodEnd)
  ) {
    return true;
  }
  return business.subscriptionStatus === 'active';
}

export async function getAdPricing() {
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

// Lightweight in-memory rolling response time tracker (shared with sub-modules)
const _rts: number[] = [];
const _RTS_WINDOW = 200;
export function recordResponseTime(ms: number): void {
  _rts.push(ms);
  if (_rts.length > _RTS_WINDOW) _rts.shift();
}
export function getAverageResponseTime(): number | null {
  if (_rts.length === 0) return null;
  return Math.round(_rts.reduce((a, b) => a + b, 0) / _rts.length);
}

export const onlineUserIds = new Set<number>();

export function isBusinessOpen(hours: any[]): boolean {
  if (!hours || hours.length === 0) return false;
  const now = new Date();
  const currentDay = now.getDay();
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const todayHours = hours.find((h: any) => h.dayOfWeek === currentDay);
  if (!todayHours || todayHours.isClosed) return false;
  const [openHour, openMin] = todayHours.openTime.split(':').map(Number);
  const [closeHour, closeMin] = todayHours.closeTime.split(':').map(Number);
  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;
  return currentTime >= openTime && currentTime <= closeTime;
}
