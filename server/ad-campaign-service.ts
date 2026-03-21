import { db } from "./db";
import { businesses, advertisements } from "@shared/schema";
import { eq, and, lte, gte } from "drizzle-orm";

const activeCampaigns = new Map<number, boolean>();
const campaignEndDates = new Map<number, Date>();

const CACHE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

async function refreshCampaignCache() {
  const now = new Date();
  const activeAds = await db
    .select()
    .from(advertisements)
    .where(
      and(
        eq(advertisements.isActive, true),
        lte(advertisements.startDate, now),
        gte(advertisements.endDate, now)
      )
    );

  activeCampaigns.clear();
  campaignEndDates.clear();

  for (const ad of activeAds) {
    activeCampaigns.set(ad.businessId, true);
    const existingEnd = campaignEndDates.get(ad.businessId);
    if (!existingEnd || ad.endDate > existingEnd) {
      campaignEndDates.set(ad.businessId, ad.endDate);
    }
  }
}

export async function initializeAdCampaigns() {
  await refreshCampaignCache();

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    refreshCampaignCache().catch(err => {
      console.error("[AdCampaigns] Cache refresh failed:", err);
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
    isPremium: hasActiveCampaign(business.id)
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
  const isActive = hasActiveCampaign(businessId);
  const isExpiringSoon = isCampaignExpiringSoon(businessId);

  return {
    isPremium: isActive,
    isExpiring: isExpiringSoon,
    status: isExpiringSoon ? 'expiring' : (isActive ? 'active' : 'inactive')
  };
}
