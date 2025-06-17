import { db } from "./db";
import { businesses } from "@shared/schema";
import { eq, and, lte, gte } from "drizzle-orm";

// Simple in-memory cache for active ad campaigns
const activeCampaigns = new Map<number, boolean>();

// Mock ad campaign data for demonstration
const mockActiveCampaigns = [
  { businessId: 1, isActive: true, startDate: new Date('2024-01-01'), endDate: new Date('2025-12-31') },
  { businessId: 3, isActive: true, startDate: new Date('2024-06-01'), endDate: new Date('2025-06-30') },
  { businessId: 5, isActive: true, startDate: new Date('2024-12-01'), endDate: new Date('2025-03-31') },
];

// Initialize cache with mock data
export function initializeAdCampaigns() {
  mockActiveCampaigns.forEach(campaign => {
    const now = new Date();
    const isCurrentlyActive = campaign.isActive && 
      campaign.startDate <= now && 
      campaign.endDate >= now;
    
    activeCampaigns.set(campaign.businessId, isCurrentlyActive);
  });
}

// Check if business has active premium campaign
export function hasActiveCampaign(businessId: number): boolean {
  return activeCampaigns.get(businessId) || false;
}

// Activate ad campaign for business
export function activateAdCampaign(businessId: number): void {
  activeCampaigns.set(businessId, true);
}

// Deactivate ad campaign for business
export function deactivateAdCampaign(businessId: number): void {
  activeCampaigns.set(businessId, false);
}

// Get all businesses with premium status
export async function getBusinessesWithPremiumStatus() {
  const allBusinesses = await db.select().from(businesses);
  
  return allBusinesses.map(business => ({
    ...business,
    isPremium: hasActiveCampaign(business.id)
  }));
}

// Check if campaign is expiring soon (within 24 hours)
export function isCampaignExpiringSoon(businessId: number): boolean {
  const campaign = mockActiveCampaigns.find(c => c.businessId === businessId);
  if (!campaign || !hasActiveCampaign(businessId)) return false;
  
  const now = new Date();
  const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  
  return campaign.endDate <= twentyFourHoursFromNow;
}

// Get premium status for specific business
export function getPremiumStatus(businessId: number) {
  const isActive = hasActiveCampaign(businessId);
  const isExpiringSoon = isCampaignExpiringSoon(businessId);
  
  return {
    isPremium: isActive,
    isExpiring: isExpiringSoon,
    status: isExpiringSoon ? 'expiring' : (isActive ? 'active' : 'inactive')
  };
}