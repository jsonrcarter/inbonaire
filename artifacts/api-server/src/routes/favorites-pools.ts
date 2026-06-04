import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, favorites, poolInvites, userNotifications,
  paymentPools, poolShares, newOrders, walletTransactions,
  qrTokens, eventAttendees, friendships, events, deals, happyHourListings,
} from "@workspace/db";
import type { PoolParticipant } from "@workspace/db";
import { eq, and, or, count, inArray, desc, gte, lt, sql, asc, isNull, ne, gt } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser } from "../push-notifications";
import { broadcastToUser, getGlobalWss } from "./realtime";
import { z } from "zod";
import WebSocket from "ws";

function broadcastPoolUpdate(poolId: number, poolCode: string | null, eventType: string, data: unknown) {
  const wss = getGlobalWss();
  if (!wss) return;
  const message = JSON.stringify({ type: 'POOL_UPDATE', poolId, poolCode, eventType, data });
  wss.clients.forEach((client: WebSocket) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

export function registerFavoritesPoolsRoutes(app: Express): void {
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

      return res.json(enhancedFavorites);
    } catch (error) {
      logRouteError('Error fetching favorites', error, req);
      return res.status(500).json({ message: "Failed to fetch favorites" });
    }
  });

  // Events for the user's favorited businesses — applies the same 30-day end-date guard as /api/events
  app.get("/api/favorites/events", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view favorite events" });
    }
    try {
      const favoriteBusinesses = await storage.getFavoriteBusinessesByUser(req.user!.id);
      if (!favoriteBusinesses.length) return res.json([]);
      const favBusinessIds = new Set(favoriteBusinesses.map(b => b.id));

      // getEvents already excludes events with end_date > 30 days in the past
      const allEvents = await storage.getEvents();
      const now = new Date();
      const upcomingFavEvents = allEvents.filter(e =>
        e.businessId != null &&
        favBusinessIds.has(e.businessId) &&
        (!e.endDate || new Date(e.endDate) >= now)
      );

      if (!upcomingFavEvents.length) return res.json([]);
      const eventIds = upcomingFavEvents.map(e => e.id);
      const attendeeCounts = await db.select({ eventId: eventAttendees.eventId, count: count() })
        .from(eventAttendees)
        .where(inArray(eventAttendees.eventId, eventIds))
        .groupBy(eventAttendees.eventId);
      const countMap = new Map(attendeeCounts.map(r => [r.eventId, Number(r.count)]));

      return res.json(upcomingFavEvents.map(e => ({ ...e, attendeeCount: countMap.get(e.id) ?? 0 })));
    } catch (error) {
      logRouteError('Error fetching favorite events', error, req);
      return res.status(500).json({ message: "Failed to fetch favorite events" });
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

      return res.status(201).json({ success: true, favorite: newFavorite });
    } catch (error) {
      logRouteError('Error adding favorite', error, req);
      return res.status(500).json({ message: "Failed to add favorite" });
    }
  });

  app.delete("/api/favorites/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove favorites" });
    }

    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      await storage.deleteFavorite(req.user!.id, businessId);

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing favorite', error, req);
      return res.status(500).json({ message: "Failed to remove favorite" });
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
      return res.json(reels);
    } catch (error) {
      logRouteError('Error fetching favorite reels', error, req);
      return res.status(500).json({ message: "Failed to fetch favorite reels" });
    }
  });

  // Wishlist routes
  app.get("/api/wishlists", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view wishlist" });
    }

    try {
      const items = await storage.getWishlistsByUser(req.user!.id);
      const now = new Date();
      const expiredIds: number[] = [];

      // Batch check expiry for each type
      const eventItems = items.filter((i: any) => i.itemType === 'event');
      const dealItems = items.filter((i: any) => i.itemType === 'deal');
      const happyHourItems = items.filter((i: any) => i.itemType === 'happy_hour');

      if (eventItems.length > 0) {
        const eventIds = eventItems.map((i: any) => i.itemId as number);
        const eventRows = await db
          .select({ id: events.id, endDate: events.endDate })
          .from(events)
          .where(inArray(events.id, eventIds));
        const eventMap = new Map(eventRows.map((e) => [e.id, e.endDate]));
        for (const item of eventItems) {
          const endDate = eventMap.get(item.itemId as number);
          if (!endDate || new Date(endDate) < now) {
            expiredIds.push(item.id);
          }
        }
      }

      if (dealItems.length > 0) {
        const dealIds = dealItems.map((i: any) => i.itemId as number);
        const dealRows = await db
          .select({ id: deals.id, validUntil: deals.validUntil, isActive: deals.isActive })
          .from(deals)
          .where(inArray(deals.id, dealIds));
        const dealMap = new Map(dealRows.map((d) => [d.id, { validUntil: d.validUntil, isActive: d.isActive }]));
        for (const item of dealItems) {
          const deal = dealMap.get(item.itemId as number);
          if (!deal || deal.isActive === false) {
            expiredIds.push(item.id);
          } else if (deal.validUntil && new Date(deal.validUntil) < now) {
            expiredIds.push(item.id);
          }
        }
      }

      if (happyHourItems.length > 0) {
        const hhIds = happyHourItems.map((i: any) => i.itemId as number);
        const hhRows = await db
          .select({ id: happyHourListings.id, validUntil: happyHourListings.validUntil, status: happyHourListings.status })
          .from(happyHourListings)
          .where(inArray(happyHourListings.id, hhIds));
        const hhMap = new Map(hhRows.map((h) => [h.id, { validUntil: h.validUntil, status: h.status }]));
        for (const item of happyHourItems) {
          const hh = hhMap.get(item.itemId as number);
          if (!hh || hh.status === 'expired') {
            expiredIds.push(item.id);
          } else if (hh.validUntil && new Date(hh.validUntil) < now) {
            expiredIds.push(item.id);
          }
        }
      }

      // Delete expired items from wishlist
      if (expiredIds.length > 0) {
        await Promise.all(expiredIds.map((id) => storage.deleteWishlistItem(id, req.user!.id)));
      }

      // Filter them from the returned list
      const activeItems = items.filter((item: any) => !expiredIds.includes(item.id));

      // Enrich with business name and logo via a single batch lookup
      const businessIds = [...new Set(
        activeItems.filter((i: any) => i.businessId != null).map((i: any) => i.businessId as number)
      )];
      let businessMap: Record<number, { name: string; logoUrl: string | null }> = {};
      if (businessIds.length > 0) {
        const bizRows = await db
          .select({ id: businesses.id, name: businesses.name, logoUrl: businesses.logoUrl })
          .from(businesses)
          .where(inArray(businesses.id, businessIds));
        bizRows.forEach((b) => { businessMap[b.id] = { name: b.name, logoUrl: b.logoUrl }; });
      }

      const enriched = activeItems.map((item: any) => ({
        ...item,
        businessName: item.businessId ? (businessMap[item.businessId]?.name ?? null) : null,
        businessLogoUrl: item.businessId ? (businessMap[item.businessId]?.logoUrl ?? null) : null,
      }));

      return res.json(enriched);
    } catch (error) {
      logRouteError('Error fetching wishlist', error, req);
      return res.status(500).json({ message: "Failed to fetch wishlist" });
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

      const now = new Date();

      // Prevent adding expired events
      if (itemType === 'event') {
        const [event] = await db.select({ endDate: events.endDate }).from(events).where(eq(events.id, itemId)).limit(1);
        if (!event || !event.endDate || new Date(event.endDate) < now) {
          return res.status(400).json({ message: "This event has already passed and cannot be added to your wishlist" });
        }
      }

      // Prevent adding expired deals
      if (itemType === 'deal') {
        const [deal] = await db.select({ validUntil: deals.validUntil, isActive: deals.isActive }).from(deals).where(eq(deals.id, itemId)).limit(1);
        if (!deal || deal.isActive === false) {
          return res.status(400).json({ message: "This deal is no longer active and cannot be added to your wishlist" });
        }
        if (deal.validUntil && new Date(deal.validUntil) < now) {
          return res.status(400).json({ message: "This deal has expired and cannot be added to your wishlist" });
        }
      }

      // Prevent adding expired happy hours
      if (itemType === 'happy_hour') {
        const [hh] = await db.select({ validUntil: happyHourListings.validUntil, status: happyHourListings.status }).from(happyHourListings).where(eq(happyHourListings.id, itemId)).limit(1);
        if (!hh || hh.status === 'expired') {
          return res.status(400).json({ message: "This happy hour is no longer active and cannot be added to your wishlist" });
        }
        if (hh.validUntil && new Date(hh.validUntil) < now) {
          return res.status(400).json({ message: "This happy hour has expired and cannot be added to your wishlist" });
        }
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

      return res.status(201).json(newItem);
    } catch (error) {
      logRouteError('Error adding to wishlist', error, req);
      return res.status(500).json({ message: "Failed to add to wishlist" });
    }
  });

  app.patch("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update wishlist" });
    }

    try {
      const id = parseInt(req.params.id as string);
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
      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating wishlist item', error, req);
      return res.status(500).json({ message: "Failed to update wishlist item" });
    }
  });

  app.delete("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove from wishlist" });
    }

    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteWishlistItem(id, req.user!.id);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing from wishlist', error, req);
      return res.status(500).json({ message: "Failed to remove from wishlist" });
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

      const { id: userIdParam } = req.query;
      
      if (!userIdParam || typeof userIdParam !== 'string') {
        return res.status(400).json({ error: "User ID is required" });
      }

      const consumerId = parseInt(userIdParam.trim(), 10);
      if (isNaN(consumerId)) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      const consumer = await storage.getUser(consumerId);
      
      if (!consumer) {
        return res.status(404).json({ error: "No consumer found with this ID" });
      }

      if (consumer.id === req.user!.id) {
        return res.status(400).json({ error: "Cannot add yourself to the pool" });
      }

      return res.json({
        id: consumer.id,
        displayName: consumer.displayName || consumer.fullName || consumer.username,
        profilePhoto: consumer.profilePicture || null,
        hasWallet: parseFloat(consumer.walletBalance?.toString() || '0') > 0
      });
    } catch (error) {
      logRouteError('Error looking up consumer', error, req);
      return res.status(500).json({ error: "Failed to lookup consumer" });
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
            displayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
            profilePhoto: user?.profilePicture || null
          };
        }));

        // Enrich items with who added them and item images
        const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
          const user = await storage.getUser(item.addedByUserId);
          let itemImageUrl = item.itemImageUrl || null;
          if (!itemImageUrl && item.menuItemId) {
            const menuItem = await storage.getMenuItem(item.menuItemId);
            itemImageUrl = menuItem?.imageUrl || null;
          }
          return {
            ...item,
            addedAt: item.createdAt,
            addedByDisplayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
            addedByProfilePhoto: user?.profilePicture || null,
            itemImageUrl,
            size: item.size || null,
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
      
      return res.json(enrichedPools);
    } catch (error) {
      logRouteError('Error fetching pool shares', error, req);
      return res.status(500).json({ message: "Failed to fetch pool shares" });
    }
  });

  app.get("/api/pool-shares/history", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const allPools = await storage.getPoolSharesByUser(userId);
      const historyPools = allPools
        .filter(pool => pool.status === 'SETTLED' || pool.status === 'CLOSED' || pool.status === 'CANCELLED' || pool.status === 'ORDERING')
        .sort((a, b) => (b.updatedAt ? new Date(b.updatedAt).getTime() : 0) - (a.updatedAt ? new Date(a.updatedAt).getTime() : 0))
        .slice(0, 50);

      const enrichedPools = await Promise.all(historyPools.map(async (pool) => {
        const [business, participants, items] = await Promise.all([
          storage.getBusiness(pool.businessId),
          storage.getPoolParticipants(pool.id),
          storage.getPoolItems(pool.id)
        ]);

        const participantsWithUsers = await Promise.all(participants.map(async (p) => {
          const user = await storage.getUser(p.userId);
          return {
            ...p,
            displayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
            profilePhoto: user?.profilePicture || null
          };
        }));

        const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
          const user = await storage.getUser(item.addedByUserId);
          let itemImageUrl = item.itemImageUrl || null;
          if (!itemImageUrl && item.menuItemId) {
            const menuItem = await storage.getMenuItem(item.menuItemId);
            itemImageUrl = menuItem?.imageUrl || null;
          }
          return {
            ...item,
            addedAt: item.createdAt,
            addedByDisplayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
            addedByProfilePhoto: user?.profilePicture || null,
            itemImageUrl,
            size: item.size || null,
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

      return res.json(enrichedPools);
    } catch (error) {
      logRouteError('Error fetching pool share history', error, req);
      return res.status(500).json({ message: "Failed to fetch pool share history" });
    }
  });

  app.get("/api/pool-shares/by-code/:code", async (req, res) => {
    try {
      const poolCode = req.params.code as string;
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
        let itemImageUrl = item.itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: item.size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      return res.json({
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
      return res.status(500).json({ message: "Failed to fetch pool" });
    }
  });

  app.post("/api/pool-shares/:id/settle", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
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
        status: 'SETTLED',
      });

      broadcastPoolUpdate(poolId, pool.poolCode, 'SETTLED', {
        settledBy: settledBy || 'POS',
        settledAt: new Date().toISOString(),
        amount: amount || pool.totalAmount
      });

      return res.json({ success: true, message: "Pool share settled successfully", poolId, status: 'SETTLED' });
    } catch (error) {
      logRouteError('Error settling pool share', error, req);
      return res.status(500).json({ message: "Failed to settle pool share" });
    }
  });

  app.patch("/api/pool-shares/:id/name", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });

      const userId = req.user!.id;

      const isCreator = pool.creatorId === userId;
      const isParticipant = await storage.getPoolParticipant(poolId, userId);

      if (!isCreator && !isParticipant) {
        return res.status(403).json({ message: "Only pool participants can rename the pool" });
      }

      const { customName } = req.body;
      if (typeof customName !== 'string') {
        return res.status(400).json({ message: "customName must be a string" });
      }
      const trimmed = customName.trim().slice(0, 100);

      await storage.updatePoolShare(poolId, { customName: trimmed || null });

      broadcastPoolUpdate(poolId, pool.poolCode, 'NAME_CHANGED', { customName: trimmed || null });

      return res.json({ success: true, customName: trimmed || null });
    } catch (error) {
      logRouteError('Error renaming pool share', error, req);
      return res.status(500).json({ message: "Failed to rename pool share" });
    }
  });

  app.post("/api/pool-shares/:id/close", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });

      if (pool.status === 'SETTLED' || pool.status === 'CLOSED' || pool.status === 'COMPLETED' || pool.status === 'CANCELLED') {
        return res.status(400).json({ message: "Pool share is already closed" });
      }

      const userId = req.user!.id;

      if (pool.creatorId !== userId) {
        return res.status(403).json({ message: "Only the pool creator can close this pool" });
      }

      const totalAmount = parseFloat(pool.totalAmount ?? '0');
      const collectedAmount = parseFloat(pool.collectedAmount ?? '0');
      const remaining = totalAmount - collectedAmount;

      if (remaining > 0) {
        return res.status(400).json({ message: "Pool must be fully paid before it can be closed" });
      }

      await storage.updatePoolShare(poolId, {
        status: 'CLOSED',
      });

      broadcastPoolUpdate(poolId, pool.poolCode, 'CLOSED', {
        closedBy: userId,
        closedAt: new Date().toISOString(),
      });

      return res.json({ success: true, message: "Pool share closed successfully", poolId, status: 'CLOSED' });
    } catch (error) {
      logRouteError('Error closing pool share', error, req);
      return res.status(500).json({ message: "Failed to close pool share" });
    }
  });

  app.post("/api/pool-shares/:id/start", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });

      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ message: "Pool share cannot be started from its current status" });
      }

      const userId = req.user!.id;
      if (pool.creatorId !== userId) {
        return res.status(403).json({ message: "Only the pool creator can start the order" });
      }

      await storage.updatePoolShare(poolId, {
        status: 'ORDERING',
      });

      broadcastPoolUpdate(poolId, pool.poolCode, 'ORDERING', {
        startedBy: userId,
        startedAt: new Date().toISOString(),
        businessId: pool.businessId,
      });

      // Push notification to business owner and employees
      try {
        const business = await storage.getBusiness(pool.businessId);
        if (business) {
          const notifTitle = 'Pool Order Ready';
          const notifBody = `Pool ${pool.poolCode} — guests have locked in their order and it\'s ready to be sent to the kitchen.`;
          const notifLink = '/business-dashboard';

          // Notify owner
          sendNotificationToUser(business.ownerId!, notifTitle, notifBody, notifLink).catch(() => {});

          // Notify active employees
          const employees = await storage.getBusinessEmployees(pool.businessId);
          for (const emp of employees) {
            if (emp.userId && emp.userId !== business.ownerId) {
              sendNotificationToUser(emp.userId!, notifTitle, notifBody, notifLink).catch(() => {});
            }
          }
        }
      } catch (notifErr) {
        logger.warn('Failed to send pool ORDERING push notification', { poolId, error: String(notifErr) });
      }

      return res.json({ success: true, message: "Pool share order started", poolId, status: 'ORDERING' });
    } catch (error) {
      logRouteError('Error starting pool share order', error, req);
      return res.status(500).json({ message: "Failed to start pool share order" });
    }
  });

  app.post("/api/pool-shares/:id/cancel", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });

      if (pool.status === 'SETTLED' || pool.status === 'CLOSED' || pool.status === 'ORDERING') {
        return res.status(400).json({ message: "Pool share cannot be cancelled from its current status" });
      }

      const userId = req.user!.id;
      const isCreator = pool.creatorId === userId;

      let isBusinessOrStaff = false;
      if (!isCreator) {
        const userRole = req.user!.role;
        if (userRole === 'SUPERADMIN') {
          isBusinessOrStaff = true;
        } else if (pool.businessId) {
          const business = await storage.getBusiness(pool.businessId);
          if (business && business.ownerId === userId) {
            isBusinessOrStaff = true;
          } else {
            const employee = await storage.getBusinessEmployeeByUserId(pool.businessId, userId);
            if (employee) isBusinessOrStaff = true;
          }
        }
      }

      if (!isCreator && !isBusinessOrStaff) {
        return res.status(403).json({ message: "Only the pool creator or business staff can cancel this pool" });
      }

      await storage.updatePoolShare(poolId, {
        status: 'CANCELLED',
      });

      broadcastPoolUpdate(poolId, pool.poolCode, 'CANCELLED', {
        cancelledBy: userId,
        cancelledAt: new Date().toISOString(),
      });

      return res.json({ success: true, message: "Pool share cancelled", poolId, status: 'CANCELLED' });
    } catch (error) {
      logRouteError('Error cancelling pool share', error, req);
      return res.status(500).json({ message: "Failed to cancel pool share" });
    }
  });

  app.delete("/api/admin/pool-shares/by-code/:code", authMiddleware, async (req, res) => {
    if (req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "SUPERADMIN access required" });
    }
    try {
      const pool = await storage.getPoolShareByCode(req.params.code as string);
      if (!pool) return res.status(404).json({ message: "Pool share not found" });
      await storage.deletePoolShare(pool.id);
      logger.info("Pool share deleted by SUPERADMIN", { poolCode: req.params.code as string, poolId: pool.id });
      return res.json({ success: true, message: `Pool share ${req.params.code as string} deleted` });
    } catch (error) {
      logRouteError('Error deleting pool share', error, req);
      return res.status(500).json({ message: "Failed to delete pool share" });
    }
  });

  app.get("/api/pool-shares/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool share" });
    }

    try {
      const poolId = parseInt(req.params.id as string);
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
          displayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
          profilePhoto: user?.profilePicture || null
        };
      }));

      // Enrich items with who added them and item images
      const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
        const user = await storage.getUser(item.addedByUserId);
        let itemImageUrl = item.itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: user?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: item.size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      return res.json({
        ...pool,
        business,
        creatorRole,
        participants: participantsWithUsers,
        items: itemsWithAddedBy,
        invites
      });
    } catch (error) {
      logRouteError('Error fetching pool share', error, req);
      return res.status(500).json({ message: "Failed to fetch pool share" });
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

      return res.status(201).json({
        ...pool,
        business,
        participants: participantsWithUsers,
        items: poolItems
      });
    } catch (error) {
      logRouteError('Error creating pool share', error, req);
      return res.status(500).json({ message: "Failed to create pool share" });
    }
  });

  app.post("/api/pool-shares/:id/contribute", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to contribute to pool" });
    }

    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });

      // paymentMethod: 'wallet' (default) | 'card' | 'cash' | 'qr'
      // targetParticipantId: optional — privileged users can record payment on behalf of any member
      const { amount, paymentMethod: rawMethod, targetParticipantId } = req.body;

      // Validate paymentMethod strictly
      const ALLOWED_METHODS = ['wallet', 'card', 'cash', 'qr'] as const;
      type AllowedMethod = typeof ALLOWED_METHODS[number];
      const paymentMethod: AllowedMethod = ALLOWED_METHODS.includes(rawMethod) ? rawMethod : 'wallet';

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // canUseAllMethods: role-based — SUPERADMIN/BUSINESS/MANAGER/ADMIN can use card/cash/qr
      const PRIVILEGED_ROLES = ['SUPERADMIN', 'BUSINESS', 'MANAGER', 'ADMIN'] as const;
      const isSuperadmin = req.user!.role === 'SUPERADMIN';
      const canUseAllMethods = PRIVILEGED_ROLES.includes(req.user!.role as typeof PRIVILEGED_ROLES[number]);

      // canDelegate: role + pool-scope — required for targetParticipantId
      // Caller must be SUPERADMIN, or a participant/creator/staff of this pool's business
      let canDelegate = false;
      if (targetParticipantId && canUseAllMethods) {
        if (isSuperadmin) {
          canDelegate = true;
        } else {
          const callerParticipant = await storage.getPoolParticipant(poolId, req.user!.id);
          const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
          canDelegate = !!callerParticipant
            || pool.creatorId === req.user!.id
            || (!!businessAccount && businessAccount.businessId === pool.businessId);
        }
      }

      // Consumers may only use wallet
      if (!canUseAllMethods && paymentMethod !== 'wallet') {
        return res.status(403).json({ message: "Consumer accounts may only pay using inWallet. Please use your inWallet balance." });
      }

      // Delegated payment requires role + pool-scope
      if (targetParticipantId) {
        if (!canUseAllMethods) {
          return res.status(403).json({ message: "Only business accounts or employees may record payment for other participants." });
        }
        if (!canDelegate) {
          return res.status(403).json({ message: "You must be a participant in or staff of this pool to record payment for other members." });
        }
      }

      // Resolve participant to credit
      let participant: PoolParticipant | undefined;
      let isDelegated = false;
      if (targetParticipantId && canDelegate) {
        const all = await storage.getPoolParticipants(poolId);
        participant = all.find((p) => p.id === Number(targetParticipantId));
        if (!participant) {
          return res.status(404).json({ message: "Target participant not found in this pool" });
        }
        isDelegated = true;
      } else {
        participant = await storage.getPoolParticipant(poolId, req.user!.id);
        if (!participant) {
          return res.status(403).json({ message: "You must join the pool first" });
        }
      }

      const actorUser = await storage.getUser(req.user!.id);
      const contributionAmount = parseFloat(amount);
      if (isNaN(contributionAmount) || contributionAmount <= 0) {
        return res.status(400).json({ message: "Invalid contribution amount" });
      }

      // Wallet deduction only when paymentMethod is 'wallet'
      if (paymentMethod === 'wallet') {
        if (isDelegated) {
          // Delegated wallet payment: deduct from the TARGET participant's wallet
          const targetUser = await storage.getUser(participant.userId);
          const targetAvailable = await storage.getUserAvailableBalance(participant.userId);
          const targetWalletBalance = parseFloat(targetUser?.walletBalance?.toString() || '0');
          if (targetAvailable < contributionAmount) {
            return res.status(400).json({ message: "Target participant has insufficient wallet balance" });
          }
          await storage.updateUser(participant.userId, {
            walletBalance: (targetWalletBalance - contributionAmount).toFixed(2)
          });
        } else {
          // Self wallet payment: deduct from caller's own wallet
          const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
          const walletBalance = parseFloat(actorUser?.walletBalance?.toString() || '0');
          if (availableBalance < contributionAmount) {
            return res.status(400).json({ message: "Insufficient wallet balance" });
          }
          await storage.updateUser(req.user!.id, {
            walletBalance: (walletBalance - contributionAmount).toFixed(2)
          });
        }
      }
      // For card / cash / qr: physical payment — no wallet deduction regardless of delegation

      // Update participant contribution
      const newContribution = parseFloat(participant.amountContributed?.toString() || '0') + contributionAmount;
      await storage.updatePoolParticipant(participant.id, {
        amountContributed: newContribution.toFixed(2),
        isPaid: true,
        paidAt: new Date()
      });

      // Update pool collected amount
      const newCollected = parseFloat(pool.collectedAmount?.toString() || '0') + contributionAmount;
      const totalAmount = parseFloat(pool.totalAmount?.toString() || '0');
      const isFullyPaid = totalAmount > 0 && newCollected >= totalAmount;

      await storage.updatePoolShare(poolId, {
        collectedAmount: newCollected.toFixed(2),
        ...(isFullyPaid ? { status: 'SETTLED' } : {})
      } as any);

      // Broadcast pool update to connected clients
      broadcastPoolUpdate(poolId, pool.poolCode, 'CONTRIBUTION', {
        userId: req.user!.id,
        userName: actorUser?.displayName || 'Someone',
        amount: contributionAmount,
        paymentMethod,
        newTotal: newCollected
      });

      // Auto-settle: broadcast SETTLED if fully paid
      if (isFullyPaid) {
        broadcastPoolUpdate(poolId, pool.poolCode, 'SETTLED', {
          settledBy: 'AUTO',
          settledAt: new Date().toISOString(),
          amount: newCollected
        });
      }

      return res.json({ success: true, message: "Contribution successful", paymentMethod });
    } catch (error) {
      logRouteError('Error contributing to pool', error, req);
      return res.status(500).json({ message: "Failed to contribute to pool" });
    }
  });

  // Intentionally open to any authenticated user — no friendship check required.
  // The explicit invite flow (POST /api/pool-shares/:id/invite) is the friend-only path.
  app.post("/api/pool-shares/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a pool" });
    }

    try {
      const poolId = parseInt(req.params.id as string);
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

      return res.status(201).json(participant);
    } catch (error) {
      logRouteError('Error joining pool', error, req);
      return res.status(500).json({ message: "Failed to join pool" });
    }
  });

  // Invite a friend to a pool
  app.post("/api/pool-shares/:id/invite", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const { inviteeId } = req.body;
      if (!inviteeId || isNaN(parseInt(inviteeId))) {
        return res.status(400).json({ message: "inviteeId is required" });
      }
      const inviteeIdNum = parseInt(inviteeId);

      const pool = await storage.getPoolShare(poolId);
      if (!pool) return res.status(404).json({ message: "Pool not found" });
      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ message: "Pool is not accepting invitations" });
      }

      // Requester must be a participant
      const requesterParticipant = await storage.getPoolParticipant(poolId, req.user!.id);
      if (!requesterParticipant) {
        return res.status(403).json({ message: "You must be in the pool to invite others" });
      }

      // Invitee must be a friend
      const [friendship] = await db.select().from(friendships).where(
        and(
          or(
            and(eq(friendships.requesterId, req.user!.id), eq(friendships.addresseeId, inviteeIdNum)),
            and(eq(friendships.requesterId, inviteeIdNum), eq(friendships.addresseeId, req.user!.id))
          ),
          eq(friendships.status, 'ACCEPTED')
        )
      );
      if (!friendship) {
        return res.status(400).json({ message: "You can only invite friends" });
      }

      // Invitee must not already be a participant
      const existingParticipant = await storage.getPoolParticipant(poolId, inviteeIdNum);
      if (existingParticipant) {
        return res.status(400).json({ message: "This person is already in the pool" });
      }

      // No duplicate pending invite
      const [existingInvite] = await db.select().from(poolInvites).where(
        and(
          eq(poolInvites.poolId, poolId),
          eq(poolInvites.inviteeId, inviteeIdNum),
          eq(poolInvites.status, 'PENDING')
        )
      );
      if (existingInvite) {
        return res.status(400).json({ message: "An invitation has already been sent to this person" });
      }

      // Check pool capacity
      const participants = await storage.getPoolParticipants(poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ message: "Pool is full" });
      }

      // Create invite record
      const [invite] = await db.insert(poolInvites).values({
        poolId,
        inviterId: req.user!.id,
        inviteeId: inviteeIdNum,
        status: 'PENDING',
      }).returning();

      // Create notification for invitee
      const inviter = await storage.getUser(req.user!.id);
      const inviterName = inviter?.displayName || inviter?.fullName || inviter?.username || 'Someone';
      await db.insert(userNotifications).values({
        userId: inviteeIdNum,
        senderName: inviterName,
        senderPhoto: inviter?.profilePicture || null,
        type: 'pool_invite',
        details: `invited you to join their Pool Share (${pool.poolCode})!`,
        icon: 'payment',
        deepLink: `/pool-invite/${invite.id}`,
        isRead: false,
      });

      // Real-time push to invitee if connected
      broadcastToUser(inviteeIdNum, {
        type: 'POOL_INVITE',
        inviteId: invite.id,
        poolId,
        poolCode: pool.poolCode,
        inviterName,
      });

      return res.json({ success: true, inviteId: invite.id });
    } catch (error) {
      logRouteError('Error inviting to pool', error, req);
      return res.status(500).json({ message: "Failed to send invitation" });
    }
  });

  // Accept a pool invite — validated against both the poolInvites record and the pending notification
  app.post("/api/pool-invites/:inviteId/accept", authMiddleware, async (req, res) => {
    try {
      const inviteId = parseInt(req.params.inviteId as string);
      if (isNaN(inviteId)) return res.status(400).json({ message: "Invalid invite ID" });

      // Verify the invite record is PENDING and belongs to this user
      const [invite] = await db.select().from(poolInvites).where(
        and(
          eq(poolInvites.id, inviteId),
          eq(poolInvites.inviteeId, req.user!.id),
          eq(poolInvites.status, 'PENDING')
        )
      );
      if (!invite) {
        return res.status(404).json({ message: "Invitation not found or already responded" });
      }

      // Also require that a matching unread POOL_INVITE notification exists for this user
      const [notif] = await db.select().from(userNotifications).where(
        and(
          eq(userNotifications.userId, req.user!.id),
          eq(userNotifications.type, 'pool_invite'),
          eq(userNotifications.deepLink, `/pool-invite/${inviteId}`),
          eq(userNotifications.isRead, false)
        )
      );
      if (!notif) {
        return res.status(404).json({ message: "Invitation notification not found or already actioned" });
      }

      const pool = await storage.getPoolShare(invite.poolId);
      if (!pool) return res.status(404).json({ message: "Pool not found" });
      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ message: "Pool is no longer accepting participants" });
      }

      // Already a participant — just mark accepted and close notification
      const existing = await storage.getPoolParticipant(invite.poolId, req.user!.id);
      if (existing) {
        await db.update(poolInvites).set({ status: 'ACCEPTED', respondedAt: new Date() }).where(eq(poolInvites.id, inviteId));
        await db.update(userNotifications).set({ isRead: true }).where(eq(userNotifications.id, notif.id));
        return res.json({ success: true, message: "Already in pool" });
      }

      // Check participation limit
      const activePoolCount = await storage.countActivePoolParticipation(req.user!.id);
      if (activePoolCount >= 2) {
        return res.status(400).json({
          message: "You can only be in up to 2 pools at a time. Complete or leave a pool to join a new one.",
          code: "POOL_PARTICIPATION_LIMIT_REACHED",
        });
      }

      // Check max participants
      const participants = await storage.getPoolParticipants(invite.poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ message: "Pool is full" });
      }

      const participant = await storage.addPoolParticipant({
        poolId: invite.poolId,
        userId: req.user!.id,
        amountContributed: '0',
        isPaid: false,
      });

      await db.update(poolInvites).set({ status: 'ACCEPTED', respondedAt: new Date() }).where(eq(poolInvites.id, inviteId));
      await db.update(userNotifications).set({ isRead: true }).where(eq(userNotifications.id, notif.id));

      const joinUser = await storage.getUser(req.user!.id);
      broadcastPoolUpdate(invite.poolId, pool.poolCode, 'PARTICIPANT_JOINED', {
        userId: req.user!.id,
        userName: joinUser?.displayName || joinUser?.fullName || 'Someone',
        participantCount: participants.length + 1,
      });

      return res.json({ success: true, participant });
    } catch (error) {
      logRouteError('Error accepting pool invite', error, req);
      return res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  // Decline a pool invite — validated against both the poolInvites record and the pending notification
  app.post("/api/pool-invites/:inviteId/decline", authMiddleware, async (req, res) => {
    try {
      const inviteId = parseInt(req.params.inviteId as string);
      if (isNaN(inviteId)) return res.status(400).json({ message: "Invalid invite ID" });

      // Verify the invite record is PENDING and belongs to this user
      const [invite] = await db.select().from(poolInvites).where(
        and(
          eq(poolInvites.id, inviteId),
          eq(poolInvites.inviteeId, req.user!.id),
          eq(poolInvites.status, 'PENDING')
        )
      );
      if (!invite) {
        return res.status(404).json({ message: "Invitation not found or already responded" });
      }

      // Also require that a matching unread POOL_INVITE notification exists for this user
      const [notif] = await db.select().from(userNotifications).where(
        and(
          eq(userNotifications.userId, req.user!.id),
          eq(userNotifications.type, 'pool_invite'),
          eq(userNotifications.deepLink, `/pool-invite/${inviteId}`),
          eq(userNotifications.isRead, false)
        )
      );
      if (!notif) {
        return res.status(404).json({ message: "Invitation notification not found or already actioned" });
      }

      await db.update(poolInvites).set({ status: 'DECLINED', respondedAt: new Date() }).where(eq(poolInvites.id, inviteId));
      await db.update(userNotifications).set({ isRead: true }).where(eq(userNotifications.id, notif.id));

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error declining pool invite', error, req);
      return res.status(500).json({ message: "Failed to decline invitation" });
    }
  });

  app.post("/api/pool-shares/:id/add-by-account", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const { userId: memberUserId, guestName } = req.body;
      
      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ error: "Pool not found" });
      }

      // Only pool creator can add members by user ID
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

      if (memberUserId != null) {
        const parsedId = typeof memberUserId === 'number' ? memberUserId : parseInt(memberUserId, 10);
        const consumer = !isNaN(parsedId) ? await storage.getUser(parsedId) : null;
        if (consumer) {
          // Check if already a participant
          const existing = await storage.getPoolParticipant(poolId, consumer.id);
          if (existing) {
            return res.status(400).json({ error: "This user is already in the pool" });
          }
          userId = consumer.id;
          displayName = consumer.displayName || consumer.fullName || consumer.username || displayName;
        }
      }

      if (userId == null) {
        return res.status(400).json({ error: "No valid consumer found with this user ID. Please check the ID and try again." });
      }

      const participant = await storage.addPoolParticipant({
        poolId,
        userId,
        amountContributed: '0',
        isPaid: false
      });

      return res.status(201).json({
        ...participant,
        displayName,
        isLinked: true,
        hasWallet: true
      });
    } catch (error) {
      logRouteError('Error adding participant by account', error, req);
      return res.status(500).json({ error: "Failed to add participant" });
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
          inviterName: inviter?.displayName || inviter?.fullName || inviter?.username
        };
      }));
      
      return res.json(enrichedInvites);
    } catch (error) {
      logRouteError('Error fetching pool invites', error, req);
      return res.status(500).json({ message: "Failed to fetch pool invites" });
    }
  });

  app.post("/api/pool-invites/:id/respond", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to respond to invite" });
    }

    try {
      const inviteId = parseInt(req.params.id as string);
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

      return res.json({ success: true, status: accept ? 'ACCEPTED' : 'DECLINED' });
    } catch (error) {
      logRouteError('Error responding to pool invite', error, req);
      return res.status(500).json({ message: "Failed to respond to invite" });
    }
  });

  // Event invite routes
  app.post("/api/events/:eventId/invite", authMiddleware, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      const { friendIds } = req.body;

      if (!Array.isArray(friendIds) || friendIds.length === 0) {
        return res.status(400).json({ message: "friendIds must be a non-empty array" });
      }

      const inviterId = req.user!.id;

      // Prevent self-invite
      if (friendIds.includes(inviterId)) {
        return res.status(400).json({ message: "You cannot invite yourself" });
      }

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const existingInvites = await storage.getEventInvitesForEvent(eventId);
      const results: any[] = [];

      for (const friendId of friendIds) {
        // Enforce that the invitee is actually a friend
        const isFriend = await storage.areFriends(inviterId, friendId);
        if (!isFriend) {
          results.push({ friendId, status: 'not_friend' });
          continue;
        }

        const alreadyInvited = existingInvites.find(
          i => i.inviteeId === friendId && i.inviterId === inviterId && i.status === 'PENDING'
        );
        if (alreadyInvited) {
          results.push({ friendId, status: 'already_invited' });
          continue;
        }
        const invite = await storage.createEventInvite({
          eventId,
          inviterId,
          inviteeId: friendId,
          status: 'PENDING',
        });
        results.push({ friendId, inviteId: invite.id, status: 'invited' });
      }

      return res.status(201).json({ results });
    } catch (error) {
      logRouteError('Error inviting to event', error, req);
      return res.status(500).json({ message: "Failed to send event invites" });
    }
  });

  app.get("/api/event-invites", authMiddleware, async (req, res) => {
    try {
      const invites = await storage.getPendingEventInvitesForUser(req.user!.id);

      const enrichedInvites = await Promise.all(invites.map(async (invite) => {
        const [event, inviter] = await Promise.all([
          storage.getEvent(invite.eventId),
          storage.getUser(invite.inviterId),
        ]);
        return {
          ...invite,
          event,
          inviterName: inviter?.displayName || inviter?.fullName || inviter?.username,
        };
      }));

      return res.json(enrichedInvites);
    } catch (error) {
      logRouteError('Error fetching event invites', error, req);
      return res.status(500).json({ message: "Failed to fetch event invites" });
    }
  });

  app.post("/api/event-invites/:id/respond", authMiddleware, async (req, res) => {
    try {
      const inviteId = parseInt(req.params.id as string);
      if (isNaN(inviteId)) return res.status(400).json({ message: "Invalid ID" });
      const { accept } = req.body;

      const invites = await storage.getPendingEventInvitesForUser(req.user!.id);
      const invite = invites.find(i => i.id === inviteId);
      if (!invite) return res.status(404).json({ message: "Invite not found" });

      const [event, responder] = await Promise.all([
        storage.getEvent(invite.eventId),
        storage.getUser(req.user!.id),
      ]);
      const responderName = responder?.displayName || responder?.fullName || responder?.username || 'Someone';
      const eventTitle = event?.title || 'an event';

      if (accept) {
        // Add user as an attendee if not already registered
        const existing = await db
          .select()
          .from(eventAttendees)
          .where(and(eq(eventAttendees.eventId, invite.eventId), eq(eventAttendees.userId, req.user!.id)))
          .limit(1);

        if (existing.length === 0) {
          await db.insert(eventAttendees).values({
            eventId: invite.eventId,
            userId: req.user!.id,
            status: 'GOING',
            registeredAt: new Date(),
          } as any);
        }
        await storage.updateEventInviteStatus(inviteId, 'ACCEPTED');

        // Notify the inviter that their friend accepted
        await storage.createUserNotification({
          userId: invite.inviterId,
          senderName: responderName,
          senderPhoto: responder?.profilePicture || null,
          type: 'event_invite_accepted',
          details: `${responderName} is coming to ${eventTitle}!`,
          icon: 'calendar-check',
          deepLink: `/events`,
          isRead: false,
        });
      } else {
        await storage.updateEventInviteStatus(inviteId, 'DECLINED');

        // Notify the inviter that their friend declined
        await storage.createUserNotification({
          userId: invite.inviterId,
          senderName: responderName,
          senderPhoto: responder?.profilePicture || null,
          type: 'event_invite_declined',
          details: `${responderName} declined your invite to ${eventTitle}.`,
          icon: 'calendar-x',
          deepLink: `/events`,
          isRead: false,
        });
      }

      return res.json({ success: true, status: accept ? 'ACCEPTED' : 'DECLINED' });
    } catch (error) {
      logRouteError('Error responding to event invite', error, req);
      return res.status(500).json({ message: "Failed to respond to event invite" });
    }
  });

  app.post("/api/pool-shares/:id/items", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add items" });
    }

    try {
      const poolId = parseInt(req.params.id as string);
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
          if (getGlobalWss()) {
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
            getGlobalWss()?.clients.forEach((client: WebSocket) => {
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
      return res.status(201).json({
        ...item,
        addedAt: item.createdAt,
        addedByDisplayName: addingUser?.fullName || addingUser?.username || 'Unknown',
        addedByProfilePhoto: addingUser?.profilePicture || null,
      });
    } catch (error) {
      logRouteError('Error adding pool item', error, req);
      return res.status(500).json({ message: "Failed to add item to pool" });
    }
  });

  app.delete("/api/pool-shares/:poolId/items/:itemId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove items" });
    }

    try {
      const poolId = parseInt(req.params.poolId as string);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid ID" });
      const itemId = parseInt(req.params.itemId as string);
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
      
      // Enforce 4-minute cancellation window for consumers (non-business users)
      if (!isBusinessOrEmployee && isItemOwner && !isPoolCreator) {
        const addedAt = new Date(item.createdAt || Date.now());
        const fourMinutesAgo = new Date(Date.now() - 4 * 60 * 1000);
        if (addedAt <= fourMinutesAgo) {
          return res.status(403).json({ 
            message: "Cancellation window expired. Items can only be cancelled within 4 minutes of adding them." 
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
          if (getGlobalWss()) {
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
            getGlobalWss()?.clients.forEach((client: WebSocket) => {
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

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error removing pool item', error, req);
      return res.status(500).json({ message: "Failed to remove item from pool" });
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

      return res.json(result);
    } catch (error) {
      logRouteError('Error validating QR code', error, req);
      return res.status(500).json({ message: "Failed to validate QR code" });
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

      return res.status(201).json(qrToken);
    } catch (error) {
      logRouteError('Error creating QR token', error, req);
      return res.status(500).json({ message: "Failed to create QR token" });
    }
  });

  // Peek at an event ticket QR — returns event info WITHOUT marking the ticket as used.
  // Used by consumer-facing scanners so they can be directed to the event page.
  app.post("/api/qr/events/peek", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ valid: false, error: "You must be logged in" });
    }
    try {
      const { token } = req.body;
      if (!token) return res.status(400).json({ valid: false, error: "Token is required" });

      // Try direct ticket lookup via the qrCode field on the ticket
      const ticket = await storage.getTicketByQRCode(token);
      if (ticket) {
        const event = await storage.getEvent(ticket.eventId);
        return res.json({
          valid: true,
          eventId: ticket.eventId,
          eventTitle: event?.title || 'Event',
          ticketType: ticket.ticketType,
          ticketNumber: ticket.ticketNumber,
        });
      }

      // Fallback: look up via qrTokens table
      const qrToken = await storage.getQrToken(token);
      if (qrToken && qrToken.qrType === 'EVENT_TICKET') {
        const ticketFromToken = await storage.getTicket(qrToken.referenceId);
        if (ticketFromToken) {
          const event = await storage.getEvent(ticketFromToken.eventId);
          return res.json({
            valid: true,
            eventId: ticketFromToken.eventId,
            eventTitle: event?.title || 'Event',
            ticketType: ticketFromToken.ticketType,
            ticketNumber: ticketFromToken.ticketNumber,
          });
        }
      }

      return res.json({ valid: false, error: "Event ticket not found for this QR code" });
    } catch (error) {
      logRouteError('Error peeking event ticket QR', error, req);
      return res.status(500).json({ valid: false, error: "Failed to look up QR code" });
    }
  });

  // Validate and use a secure QR token
  app.post("/api/qr/tokens/validate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate QR codes" });
    }

    try {
      const { token, peek } = req.body;

      if (!token) {
        return res.status(400).json({ message: "Token is required" });
      }

      // USER_PROFILE tokens are not stored in the qrTokens table; resolve via user record
      if (typeof token === 'string' && token.startsWith('INBONAIRE-USER-')) {
        const userIdStr = token.replace('INBONAIRE-USER-', '');
        const targetUserId = parseInt(userIdStr, 10);
        if (isNaN(targetUserId) || targetUserId <= 0) {
          return res.status(400).json({ valid: false, error: 'Invalid user token' });
        }
        const targetUser = await storage.getUser(targetUserId);
        if (!targetUser) return res.status(404).json({ valid: false, error: 'User not found' });
        return res.json({
          valid: true,
          qrType: 'USER_PROFILE',
          userId: targetUserId,
          isSelf: req.user!.id === targetUserId,
        });
      }

      // CLOCK_IN_OUT tokens are handled by /api/teams/clock-scan; just acknowledge the type
      if (typeof token === 'string' && (token.startsWith('INBONAIRE-CLOCK_IN-') || token.startsWith('INBONAIRE-CLOCK_OUT-'))) {
        return res.json({
          valid: true,
          qrType: 'CLOCK_IN_OUT',
          token,
        });
      }

      const preCheckToken = await storage.getQrToken(token);
      if (preCheckToken && (preCheckToken.qrType === 'DELIVERY_PICKUP' || preCheckToken.qrType === 'DELIVERY_DROPOFF')) {
        const preDelivery = await storage.getOrderDelivery(preCheckToken.referenceId);
        if (!preDelivery) {
          return res.status(404).json({ valid: false, error: 'Delivery not found' });
        }
        const isPickupType = preCheckToken.qrType === 'DELIVERY_PICKUP';
        if (isPickupType && preDelivery.driverUserId !== req.user!.id) {
          return res.status(403).json({ valid: false, error: 'Only the assigned driver can scan pickup QR' });
        }
        if (!isPickupType && preDelivery.customerId !== req.user!.id) {
          return res.status(403).json({ valid: false, error: 'Only the customer can confirm delivery receipt' });
        }
      }

      const result = await storage.validateAndUseQrToken(token, req.user!.id);

      if (!result.valid) {
        return res.status(400).json({ valid: false, error: result.error });
      }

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
              referenceId: ticket.eventId,
              attendeeName: ticketOwner?.fullName || ticketOwner?.username || 'Guest'
            };
            // Only mark ticket as used when this is a door check-in scan (not consumer peek)
            if (!peek && ticket.status !== 'USED') {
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

        case 'DELIVERY_PICKUP':
        case 'DELIVERY_DROPOFF': {
          const deliveryOrder = await storage.getOrderDelivery(qrToken.referenceId);
          if (!deliveryOrder) {
            contextData = { orderId: qrToken.referenceId, error: 'Delivery not found' };
            break;
          }
          const deliveryBiz = await storage.getBusiness(deliveryOrder.businessId);
          const isPickup = qrToken.qrType === 'DELIVERY_PICKUP';
          if (isPickup && deliveryOrder.driverUserId !== req.user!.id) {
            return res.status(403).json({ valid: false, error: 'Only the assigned driver can scan pickup QR' });
          }
          if (!isPickup && deliveryOrder.customerId !== req.user!.id) {
            return res.status(403).json({ valid: false, error: 'Only the customer can confirm delivery receipt' });
          }
          if (isPickup) {
            await storage.updateDeliveryStatus(qrToken.referenceId, 'OUT_FOR_DELIVERY');
            await storage.updateOrderStatus(qrToken.referenceId, 'OUT_FOR_DELIVERY');
            contextData = { orderId: qrToken.referenceId, newStatus: 'OUT_FOR_DELIVERY', message: 'Pickup confirmed - Order is now out for delivery', businessName: deliveryBiz?.name };
          } else {
            await storage.updateDeliveryStatus(qrToken.referenceId, 'DELIVERED');
            await storage.updateOrderStatus(qrToken.referenceId, 'COMPLETED');
            contextData = { orderId: qrToken.referenceId, newStatus: 'DELIVERED', message: 'Delivery confirmed - Order has been delivered', businessName: deliveryBiz?.name };
          }
          break;
        }

        default:
          contextData = { referenceId: qrToken.referenceId };
      }

      return res.json({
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
      return res.status(500).json({ message: "Failed to validate QR token" });
    }
  });

  // Get a QR token by its secure token string
  app.get("/api/qr/tokens/:token", async (req, res) => {
    try {
      const qrToken = await storage.getQrToken(req.params.token as string);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Don't expose sensitive data
      return res.json({
        token: qrToken.token,
        qrType: qrToken.qrType,
        status: qrToken.status,
        singleUse: qrToken.singleUse,
        expiresAt: qrToken.expiresAt
      });
    } catch (error) {
      logRouteError('Error fetching QR token', error, req);
      return res.status(500).json({ message: "Failed to fetch QR token" });
    }
  });

  // Revoke a QR token
  app.post("/api/qr/tokens/:token/revoke", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to revoke QR tokens" });
    }

    try {
      const qrToken = await storage.getQrToken(req.params.token as string);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Only owner or admin can revoke
      if (qrToken.userId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to revoke this QR token" });
      }

      await storage.revokeQrToken(req.params.token as string);
      return res.json({ success: true, message: "QR token revoked" });
    } catch (error) {
      logRouteError('Error revoking QR token', error, req);
      return res.status(500).json({ message: "Failed to revoke QR token" });
    }
  });

  app.post("/api/pool-shares/sync", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = req.user!.id;
      const shares = await storage.getPoolSharesByUser(userId);
      const pendingShares = shares.filter((s: any) => s.status === 'PENDING');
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
}
