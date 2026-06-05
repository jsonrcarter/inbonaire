import { db } from "./db";
import { businesses, advertisements, userNotifications, type InsertUserNotification } from "@workspace/db";
import { eq, and, lte, gte } from "drizzle-orm";
import { logger } from "./logger";

const activeCampaigns = new Map<number, boolean>();
const campaignEndDates = new Map<number, Date>();

// Business IDs with an active superadmin-granted free subscription
const freeSubscriptionIds = new Set<number>();

function isFreeSubscriptionActive(business: { isFreeSubscription?: boolean | null; freeSubscriptionUntil?: Date | null }): boolean {
  if (!business.isFreeSubscription) return false;
  const until = business.freeSubscriptionUntil;
  return !until || new Date() < until;
}

const CACHE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

async function refreshCampaignCache() {
  const now = new Date();
  const [activeAds, freeSubBusinesses] = await Promise.all([
    db
      .select()
      .from(advertisements)
      .where(
        and(
          eq(advertisements.isActive, true),
          lte(advertisements.startDate, now),
          gte(advertisements.endDate, now)
        )
      ),
    db
      .select({ id: businesses.id, isFreeSubscription: businesses.isFreeSubscription, freeSubscriptionUntil: businesses.freeSubscriptionUntil })
      .from(businesses)
      .where(eq(businesses.isFreeSubscription, true)),
  ]);

  activeCampaigns.clear();
  campaignEndDates.clear();
  freeSubscriptionIds.clear();

  for (const biz of freeSubBusinesses) {
    if (isFreeSubscriptionActive(biz)) {
      freeSubscriptionIds.add(biz.id);
    }
  }

  const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  for (const ad of activeAds) {
    activeCampaigns.set(ad.businessId, true);
    const existingEnd = campaignEndDates.get(ad.businessId);
    if (!existingEnd || ad.endDate > existingEnd) {
      campaignEndDates.set(ad.businessId, ad.endDate);
    }

    if (ad.endDate <= twentyFourHoursFromNow) {
      sendExpiryNotification(ad).catch(err => {
        logger.error("[AdCampaigns] Failed to send expiry notification:", err);
      });
    }
  }
}

async function sendExpiryNotification(ad: { id: number; businessId: number; title: string; endDate: Date }) {
  try {
    const business = await db.select().from(businesses).where(eq(businesses.id, ad.businessId));
    if (!business[0] || !business[0].ownerId) return;

    const ownerId = business[0].ownerId;
    const expiryDeepLink = `/business-dashboard?tab=ads&adExpiry=${ad.id}`;

    const existing = await db
      .select({ id: userNotifications.id })
      .from(userNotifications)
      .where(
        and(
          eq(userNotifications.userId, ownerId),
          eq(userNotifications.deepLink, expiryDeepLink)
        )
      );

    if (existing.length > 0) return;

    const hoursLeft = Math.max(0, Math.round((ad.endDate.getTime() - Date.now()) / (1000 * 60 * 60)));

    const notification: InsertUserNotification = {
      userId: ownerId,
      senderName: 'inBonaire Ads',
      type: 'alert',
      icon: 'alert',
      details: `Your ad campaign "${ad.title}" expires in ${hoursLeft} hour${hoursLeft !== 1 ? 's' : ''}. Renew now to keep your business visible!`,
      deepLink: expiryDeepLink,
      isRead: false,
    };

    await db.insert(userNotifications).values(notification);
  } catch (err) {
    logger.error("[AdCampaigns] Error inserting expiry notification:", err);
  }
}

export async function initializeAdCampaigns() {
  await refreshCampaignCache();

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    refreshCampaignCache().catch(err => {
      logger.error("[AdCampaigns] Cache refresh failed:", err);
    });
  }, CACHE_REFRESH_INTERVAL_MS);
}

export function hasActiveCampaign(businessId: number): boolean {
  return activeCampaigns.get(businessId) || false;
}

export function activateAdCampaign(businessId: number): void {
  activeCampaigns.set(businessId, true);
}

export function deactivateAdCampaign(businessId: number): void {
  activeCampaigns.set(businessId, false);
}

export async function getBusinessesWithPremiumStatus() {
  const allBusinesses = await db.select().from(businesses);

  return allBusinesses.map(business => ({
    ...business,
    isPremium: hasActiveCampaign(business.id) || isFreeSubscriptionActive(business)
  }));
}

export function isCampaignExpiringSoon(businessId: number): boolean {
  if (!hasActiveCampaign(businessId)) return false;
  const endDate = campaignEndDates.get(businessId);
  if (!endDate) return false;

  const now = new Date();
  const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  return endDate <= twentyFourHoursFromNow;
}

export function getPremiumStatus(businessId: number) {
  const hasCampaign = hasActiveCampaign(businessId);
  const hasFreeGrant = freeSubscriptionIds.has(businessId);
  const isActive = hasCampaign || hasFreeGrant;
  const isExpiringSoon = isCampaignExpiringSoon(businessId);

  return {
    isPremium: isActive,
    isExpiring: isExpiringSoon,
    isFreeGrant: hasFreeGrant && !hasCampaign,
    status: isExpiringSoon ? 'expiring' : (isActive ? 'active' : 'inactive')
  };
}
