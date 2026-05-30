import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError, getAdPricing } from "./shared";
import { db } from "../db";
import {
  businesses, advertisements, deals, happyHourListings,
  events, rentalListings, businessCreditTransactions, platformConfig,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, sum } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { z } from "zod";

export function registerAdminContentRoutes(app: Express): void {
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
      return res.json([...activeBannerAds, ...activeDeals]);
    } catch (error) {
      logRouteError('Error fetching admin ads', error, req);
      return res.status(500).json({ message: "Error fetching advertisements" });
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

      const bannerTotal = parseFloat(String(bannerRevenue[0]?.total ?? '0'));
      const dealTotal = parseFloat(String(dealRevenue[0]?.total ?? '0'));
      const tourTotal = parseFloat(String(tourListingRevenue.rows?.[0]?.total ?? '0'));
      const totalAdRevenue = bannerTotal + dealTotal + rentalAccessRevenue + tourTotal;

      return res.json({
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
      return res.status(500).json({ message: "Error fetching advertisement statistics" });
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
      return res.json({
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
      return res.status(500).json({ message: "Error fetching pricing configuration" });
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

      return res.json({ success: true, message: "Pricing configuration updated" });
    } catch (error) {
      logRouteError('Error updating pricing config', error, req);
      return res.status(500).json({ message: "Error updating pricing configuration" });
    }
  });

  // Admin: platform tax defaults (used when seeding new businesses)
  app.get("/api/admin/tax-defaults", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const [rateRow, labelRow, enabledRow, inclusiveRow] = await Promise.all([
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_rate')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_label')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_enabled')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_inclusive')).limit(1),
      ]);
      return res.json({
        taxDefaultRate: rateRow[0] ? parseFloat(rateRow[0].value) : 0.06,
        taxDefaultLabel: labelRow[0]?.value || 'ABB',
        taxDefaultEnabled: enabledRow[0] ? enabledRow[0].value === 'true' : true,
        taxDefaultInclusive: inclusiveRow[0] ? inclusiveRow[0].value === 'true' : false,
      });
    } catch (error) {
      logRouteError('Error fetching tax defaults', error, req);
      return res.status(500).json({ message: "Error fetching tax defaults" });
    }
  });

  app.put("/api/admin/tax-defaults", authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const schema = z.object({
        taxDefaultRate: z.number().min(0).max(1),
        taxDefaultLabel: z.string().max(32),
        taxDefaultEnabled: z.boolean(),
        taxDefaultInclusive: z.boolean(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid tax defaults" });
      const { taxDefaultRate, taxDefaultLabel, taxDefaultEnabled, taxDefaultInclusive } = parsed.data;
      const upsert = async (key: string, value: string) => {
        const existing = await db.select().from(platformConfig).where(eq(platformConfig.key, key)).limit(1);
        if (existing.length > 0) {
          await db.update(platformConfig).set({ value, updatedAt: new Date() }).where(eq(platformConfig.key, key));
        } else {
          await db.insert(platformConfig).values({ key, value });
        }
      };
      await Promise.all([
        upsert('tax_default_rate', String(taxDefaultRate)),
        upsert('tax_default_label', taxDefaultLabel),
        upsert('tax_default_enabled', String(taxDefaultEnabled)),
        upsert('tax_default_inclusive', String(taxDefaultInclusive)),
      ]);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error updating tax defaults', error, req);
      return res.status(500).json({ message: "Error updating tax defaults" });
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
      return res.json(accounts);
    } catch (error) {
      logRouteError('Error fetching rental access accounts', error, req);
      return res.status(500).json({ message: "Error fetching rental access accounts" });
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
      return res.json(allDeals);
    } catch (error) {
      logRouteError('Error fetching admin deals', error, req);
      return res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  app.delete("/api/admin/deals/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const dealId = parseInt(req.params.id as string);
      if (isNaN(dealId)) return res.status(400).json({ message: "Invalid deal ID" });
      await db.delete(deals).where(eq(deals.id, dealId));
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting deal', error, req);
      return res.status(500).json({ message: "Failed to delete deal" });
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
      return res.json(allHH);
    } catch (error) {
      logRouteError('Error fetching admin happy hours', error, req);
      return res.status(500).json({ message: "Failed to fetch happy hours" });
    }
  });

  app.delete("/api/admin/happy-hours/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const hhId = parseInt(req.params.id as string);
      if (isNaN(hhId)) return res.status(400).json({ message: "Invalid happy hour ID" });
      await db.delete(happyHourListings).where(eq(happyHourListings.id, hhId));
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting happy hour', error, req);
      return res.status(500).json({ message: "Failed to delete happy hour" });
    }
  });

  // Admin: all events platform-wide
  app.get("/api/admin/events", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const allEvents = await storage.getEvents();
      return res.json(allEvents);
    } catch (error) {
      logRouteError('Error fetching admin events', error, req);
      return res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.delete("/api/admin/events/:id", authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const eventId = parseInt(req.params.id as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      await storage.deleteEvent(eventId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting event', error, req);
      return res.status(500).json({ message: "Failed to delete event" });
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
      return res.status(201).json(ad);
    } catch (error) {
      logRouteError('Error creating admin banner ad', error, req);
      return res.status(500).json({ message: "Failed to create banner ad" });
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
      return res.json(allRentals);
    } catch (error) {
      logRouteError('Error fetching admin rental listings', error, req);
      return res.status(500).json({ message: "Failed to fetch rental listings" });
    }
  });
}
