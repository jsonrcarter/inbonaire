import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware } from "../rbac";
import { rewardRedemptions, customerLoyalty } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { logRouteError } from "./shared";

export function registerLoyaltyRoutes(app: Express): void {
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
      'inBonaire Business,$40,Free,"Dashboard, Analytics, Menu, Profile, Reviews"',
      'inBonaire Business Pro,$65,Free,"POS, Order Mgmt, Staff, Inventory, All inBonaire Business features"',
      'Happy Hour Club,$80,Paid,"Premium Listing, Featured, Badge, Analytics"',
      '',
      '=== ADVERTISING OPTIONS ===',
      'Type,Cost,Duration,Features',
      'Weekly Special,$27,7 days,"Highlight, Badge, Notifications"',
      'Monthly Banner,$95,30 days,"Banner Display, All Sections, Analytics"',
      '',
      '=== EVENTS ===',
      'Fee Type,Amount,Applies To',
      'Event Ticket Platform Fee,$0.65/ticket,Paid tickets only (free tickets exempt)',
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
    return res.send(csv);
  } catch (error) {
    logRouteError('Error exporting pricing', error, req);
    return res.status(500).json({ error: 'Failed to export pricing' });
  }
});

// ─── CRP (Loyalty Program) API Routes ───

app.get("/api/loyalty/program/:businessId", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });
    const program = await storage.getLoyaltyProgram(businessId);
    return res.json(program || null);
  } catch (error) {
    logRouteError('Error fetching loyalty program', error, req);
    return res.status(500).json({ error: "Failed to fetch loyalty program" });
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

    if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_LOYALTY_PROGRAM_EDIT', {
        enabled,
        programType,
        pointsPerDollar,
      }).catch(() => {});
    }

    return res.json(program);
  } catch (error) {
    logRouteError('Error saving loyalty program', error, req);
    return res.status(500).json({ error: "Failed to save loyalty program" });
  }
});

app.get("/api/loyalty/dashboard/:businessId", authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ error: "Business not found" });
    if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const dashboard = await storage.getLoyaltyDashboard(businessId);
    return res.json(dashboard);
  } catch (error) {
    logRouteError('Error fetching loyalty dashboard', error, req);
    return res.status(500).json({ error: "Failed to fetch loyalty dashboard" });
  }
});

app.get("/api/loyalty/customer/:businessId", authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

    const loyalty = await storage.getCustomerLoyalty(req.user!.id, businessId);
    const program = await storage.getLoyaltyProgram(businessId);
    const rewards = await storage.getRewardRedemptionsByUser(req.user!.id, businessId);
    const pendingRewards = rewards.filter(r => r.status === 'PENDING');

    return res.json({
      loyalty: loyalty || null,
      program: program || null,
      pendingRewards,
    });
  } catch (error) {
    logRouteError('Error fetching customer loyalty', error, req);
    return res.status(500).json({ error: "Failed to fetch customer loyalty" });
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
    return res.json(result);
  } catch (error) {
    logRouteError('Error fetching user loyalty programs', error, req);
    return res.status(500).json({ error: "Failed to fetch loyalty programs" });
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

    const tierData = (tiers as any)[tierKey];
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
      rewardType: reward.type,
      rewardValue: String(reward.value),
      rewardLabel: reward.label,
      pointsCost,
      isPunchReward: false,
      status: 'PENDING',
    });

    return res.json(redemption);
  } catch (error) {
    logRouteError('Error redeeming reward', error, req);
    return res.status(500).json({ error: "Failed to redeem reward" });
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

    return res.json(updated);
  } catch (error) {
    logRouteError('Error applying reward', error, req);
    return res.status(500).json({ error: "Failed to apply reward" });
  }
});

app.get("/api/loyalty/pending-rewards/:businessId", authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

    const rewards = await storage.getRewardRedemptionsByUser(req.user!.id, businessId);
    const pendingRewards = rewards.filter(r => r.status === 'PENDING');
    return res.json(pendingRewards);
  } catch (error) {
    logRouteError('Error fetching pending rewards', error, req);
    return res.status(500).json({ error: "Failed to fetch pending rewards" });
  }
});

// Cancel (revert) a loyalty reward redemption back to PENDING
app.post("/api/loyalty/cancel-redemption", authMiddleware, async (req, res) => {
  try {
    const { redemptionId } = req.body;
    if (!redemptionId) return res.status(400).json({ error: "Redemption ID is required" });

    const [redemption] = await db.select().from(rewardRedemptions).where(eq(rewardRedemptions.id, redemptionId));
    if (!redemption) return res.status(404).json({ error: "Redemption not found" });
    if (redemption.userId !== req.user!.id) return res.status(403).json({ error: "Unauthorized" });
    if (redemption.status !== 'APPLIED') return res.status(400).json({ error: "Redemption is not in APPLIED state" });

    const [updated] = await db.update(rewardRedemptions)
      .set({ status: 'PENDING', orderId: null })
      .where(eq(rewardRedemptions.id, redemptionId))
      .returning();

    return res.json(updated);
  } catch (error) {
    logRouteError('Error cancelling redemption', error, req);
    return res.status(500).json({ error: "Failed to cancel redemption" });
  }
});

}
