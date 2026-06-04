import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError, requireSubscriptionTier } from "./shared";
import { db } from "../db";
import {
  events, tickets, eventTicketTypes, eventRatings, happyHourListings,
  eventPhotos, photoLikes, eventWaitlist, reviewReports,
  reviews, reviewEditHistory, reviewMedia, users, businesses,
  walletTransactions, payments, userNotifications, eventInvites,
  eventAttendees, photoFlags, commentEditHistory, savedEvents,
  insertEventTicketTypeSchema, insertPhotoFlagSchema,
  insertSupportTicketSchema, supportTickets,
  qrTokens as qrTokenTable,
  businessCredits, businessCreditTransactions, platformFeeTransactions,
} from "@workspace/db";
import type { InsertReview } from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, isNotNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser, sendNewEventNotification } from "../push-notifications";
import { sendEmail, sendBusinessNewReviewEmail } from "../gmail";
import { v4 as uuidv4 } from "uuid";
import { randomUUID, createHash } from "crypto";
import { z } from "zod";
import { calculateEventTicketFee, PRICING, getPlatformFeePercent } from "../shared/pricing";
import { EVENT_CATEGORIES, normalizeEventCategory } from "../shared/constants";
import { uploadToFirebaseStorage, probeFirebaseStorage } from "../firebase";
import { checkContent } from "../content-moderation";
import { uploadLimiter } from "../rate-limit";
import { getVideoDurationSeconds } from "./uploads";

export function registerEventsRoutes(app: Express): void {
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
        const matchesCategory = !category || normalizeEventCategory(event.category) === normalizeEventCategory(category);
        return matchesQuery && matchesCategory;
      });

      return res.json(filteredEvents);
    } catch (error) {
      logRouteError('Error searching events', error, req);
      return res.status(500).json({ message: "Failed to search events" });
    }
  });

  app.get("/api/events", async (req, res) => {
    try {
      const category = req.query.category as string;
      const createdByParam = req.query.createdBy ? parseInt(req.query.createdBy as string) : undefined;
      const events = await storage.getEvents();

      let filteredEvents = category
        ? events.filter(event => normalizeEventCategory(event.category) === normalizeEventCategory(category))
        : events;

      if (createdByParam && !isNaN(createdByParam)) {
        filteredEvents = filteredEvents.filter(event => event.createdBy === createdByParam);
      }

      const userId = req.user?.id ?? req.session?.userId;
      if (userId != null) {
        const attendeeRows = await db.select().from(eventAttendees).where(eq(eventAttendees.userId, userId));
        const attendingIds = new Set(attendeeRows.map(a => a.eventId));
        const ticketRows = await db.select().from(tickets).where(
          and(eq(tickets.userId, userId), inArray(tickets.status, ['ACTIVE', 'USED']))
        );
        for (const t of ticketRows) {
          attendingIds.add(t.eventId);
        }
        const eventIds = filteredEvents.map(e => e.id);
        const [attendeeCounts, ratingAggsAuth] = await Promise.all([
          eventIds.length > 0
            ? db.select({ eventId: eventAttendees.eventId, count: count() })
                .from(eventAttendees)
                .where(inArray(eventAttendees.eventId, eventIds))
                .groupBy(eventAttendees.eventId)
            : Promise.resolve([]),
          eventIds.length > 0
            ? db.select({
                eventId: eventRatings.eventId,
                avg: sql<number>`coalesce(avg(${eventRatings.rating}), 0)`,
                cnt: count()
              }).from(eventRatings)
                .where(inArray(eventRatings.eventId, eventIds))
                .groupBy(eventRatings.eventId)
            : Promise.resolve([]),
        ]);
        const attendeeCountMap = new Map(attendeeCounts.map(r => [r.eventId, Number(r.count)]));
        const ratingMapAuth = new Map(ratingAggsAuth.map(r => [r.eventId, { averageRating: Number(r.avg) || 0, ratingCount: Number(r.cnt) || 0 }]));
        const eventsWithAttendance = filteredEvents.map(e => ({
          ...e,
          isAttending: attendingIds.has(e.id),
          attendeeCount: attendeeCountMap.get(e.id) ?? 0,
          ...(ratingMapAuth.get(e.id) ?? { averageRating: 0, ratingCount: 0 }),
        }));
        return res.json(eventsWithAttendance);
      }

      const eventIds = filteredEvents.map(e => e.id);
      const [attendeeCounts, ratingAggs] = await Promise.all([
        eventIds.length > 0
          ? db.select({ eventId: eventAttendees.eventId, count: count() })
              .from(eventAttendees)
              .where(inArray(eventAttendees.eventId, eventIds))
              .groupBy(eventAttendees.eventId)
          : Promise.resolve([]),
        eventIds.length > 0
          ? db.select({
              eventId: eventRatings.eventId,
              avg: sql<number>`coalesce(avg(${eventRatings.rating}), 0)`,
              cnt: count()
            }).from(eventRatings)
              .where(inArray(eventRatings.eventId, eventIds))
              .groupBy(eventRatings.eventId)
          : Promise.resolve([]),
      ]);
      const attendeeCountMap = new Map(attendeeCounts.map(r => [r.eventId, Number(r.count)]));
      const ratingMap = new Map(ratingAggs.map(r => [r.eventId, { averageRating: Number(r.avg) || 0, ratingCount: Number(r.cnt) || 0 }]));
      return res.json(filteredEvents.map(e => ({ ...e, attendeeCount: attendeeCountMap.get(e.id) ?? 0, ...(ratingMap.get(e.id) ?? { averageRating: 0, ratingCount: 0 }) })));
    } catch (error) {
      logRouteError('Error fetching events', error, req);
      return res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  // Get events by business ID
  app.get("/api/events/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const eventsList = await storage.getEventsByBusiness(businessId);
      return res.json(eventsList);
    } catch (error) {
      logRouteError('Error fetching events by business', error, req);
      return res.status(500).json({ message: "Failed to fetch events" });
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
  // Accepts optional ticketTiers array; if provided, event + tiers are saved atomically.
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
        'ticketLink', 'price', 'ticketsAvailable', 'businessId', 'status', 'refundsEnabled', 'capacity'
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
      if (eventData.endDate && eventData.startDate && new Date(eventData.endDate) <= new Date(eventData.startDate)) {
        return res.status(400).json({ message: "End date must be after start date" });
      }
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (bizAccount) {
          eventData.businessId = bizAccount.businessId;
        }
      }

      // Validate ticket tiers if provided
      const validTicketTypes = ['EARLY_BIRD', 'GENERAL', 'VIP'];
      const rawTiers: any[] = Array.isArray(req.body.ticketTiers) ? req.body.ticketTiers : [];
      if (rawTiers.length > 0) {
        const tierErrors: Record<number, string> = {};
        for (let i = 0; i < rawTiers.length; i++) {
          const tier = rawTiers[i];
          const label = tier.ticketType || `Tier ${i + 1}`;
          if (!tier.ticketType || !validTicketTypes.includes(tier.ticketType)) {
            tierErrors[i] = `${label}: ticket type must be EARLY_BIRD, GENERAL, or VIP`;
          } else if (tier.price === undefined || tier.price === null || tier.price === '' || isNaN(parseFloat(tier.price)) || parseFloat(tier.price) < 0) {
            tierErrors[i] = `${label}: price must be a non-negative number`;
          } else if (!tier.totalAvailable || isNaN(parseInt(tier.totalAvailable)) || parseInt(tier.totalAvailable) < 1) {
            tierErrors[i] = `${label}: total available must be at least 1`;
          }
        }
        if (Object.keys(tierErrors).length > 0) {
          return res.status(422).json({
            message: "One or more ticket tiers have validation errors",
            tierErrors,
          });
        }
      }

      // Ghost-event guard for creation: a paid event with no tiers cannot be publicly visible.
      // Auto-downgrade status to 'draft' instead of blocking, so the creator can add tiers later.
      // Treat missing status as 'active' (the DB column default) when evaluating.
      const CREATE_PUBLIC_STATUSES = ['active', 'published'];
      const effectiveCreateStatus = eventData.status || 'active';
      if (rawTiers.length === 0 && CREATE_PUBLIC_STATUSES.includes(effectiveCreateStatus)) {
        const creationPrice = eventData.price !== undefined ? eventData.price : '0';
        const creationTicketsAvailable = eventData.ticketsAvailable !== false;
        const isPaidEvent = parseFloat(String(creationPrice)) > 0 && creationTicketsAvailable;
        if (isPaidEvent) {
          eventData.status = 'draft';
        }
      }

      // Save event + tiers atomically when tiers are provided
      let newEvent: any;
      if (rawTiers.length > 0) {
        await db.transaction(async (tx) => {
          const [insertedEvent] = await tx.insert(events).values({
            ...eventData,
            createdAt: new Date(),
            updatedAt: new Date(),
          }).returning();
          newEvent = insertedEvent;
          for (const tier of rawTiers) {
            await tx.insert(eventTicketTypes).values({
              eventId: insertedEvent.id,
              ticketType: tier.ticketType,
              price: String(tier.price),
              totalAvailable: parseInt(tier.totalAvailable),
              maxPerUser: tier.maxPerUser ? parseInt(tier.maxPerUser) : 10,
              description: tier.description || null,
              soldCount: 0,
              createdAt: new Date(),
            });
          }
        });
      } else {
        newEvent = await storage.createEvent(eventData);
      }

      sendNewEventNotification(newEvent.id).catch(err =>
        logger.error('Failed to send new event push notifications:', err)
      );

      return res.status(201).json(newEvent);
    } catch (error) {
      logRouteError('Error creating event', error, req);
      return res.status(500).json({ message: "Failed to create event" });
    }
  });

  // Update event (auth required, owner or SUPERADMIN/ADMIN)
  app.patch("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id as string);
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
        'ticketLink', 'price', 'ticketsAvailable', 'status', 'refundsEnabled', 'capacity'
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
      if (updateData.endDate && updateData.startDate && new Date(updateData.endDate) <= new Date(updateData.startDate)) {
        return res.status(400).json({ message: "End date must be after start date" });
      }
      if (updateData.endDate && !updateData.startDate) {
        const existingEvent = await storage.getEvent(id);
        if (existingEvent && existingEvent.startDate && new Date(updateData.endDate) <= new Date(existingEvent.startDate)) {
          return res.status(400).json({ message: "End date must be after start date" });
        }
      }
      if (updateData.startDate && !updateData.endDate) {
        const existingEvent = await storage.getEvent(id);
        if (existingEvent && existingEvent.endDate && new Date(existingEvent.endDate) <= new Date(updateData.startDate)) {
          return res.status(400).json({ message: "End date must be after start date" });
        }
      }

      // Ghost event guard: prevent the effective post-write state from being public+paid+no tiers.
      // This covers: (a) status transitions to active/published, and (b) price changes on already-public events.
      {
        const UPDATE_PUBLIC_STATUSES = ['active', 'published'];
        const existingEvent = await storage.getEvent(id);
        if (existingEvent) {
          const effectiveStatus = updateData.status || existingEvent.status || 'draft';
          const effectivePrice = updateData.price !== undefined ? updateData.price : existingEvent.price;
          const effectiveTicketsAvailable = updateData.ticketsAvailable !== undefined ? updateData.ticketsAvailable : existingEvent.ticketsAvailable;
          const wouldBePublic = UPDATE_PUBLIC_STATUSES.includes(effectiveStatus);
          const isFreeOrRsvp = !effectivePrice || parseFloat(String(effectivePrice)) === 0 || effectiveTicketsAvailable === false;
          if (wouldBePublic && !isFreeOrRsvp) {
            const existingTiers = await storage.getEventTicketTypes(id);
            if (existingTiers.length === 0) {
              return res.status(422).json({
                message: "Cannot save a paid public event with no ticket tiers. Add at least one ticket tier first.",
                code: 'NO_TICKET_TIERS',
              });
            }
          }
        }
      }

      const updated = await storage.updateEvent(id, updateData);
      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating event', error, req);
      return res.status(500).json({ message: "Failed to update event" });
    }
  });

  // Delete event (auth required, owner or SUPERADMIN/ADMIN)
  app.delete("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id as string);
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
      return res.json({ message: "Event deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting event', error, req);
      return res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Get current user's rating for a specific event
  app.get("/api/events/:eventId/my-rating", authMiddleware, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      const [existing] = await db
        .select({ rating: eventRatings.rating })
        .from(eventRatings)
        .where(and(eq(eventRatings.eventId, eventId), eq(eventRatings.userId, req.user!.id)))
        .limit(1);
      return res.json({ rating: existing?.rating ?? null });
    } catch (error) {
      logRouteError('Error fetching my event rating', error, req);
      return res.status(500).json({ message: "Failed to fetch rating" });
    }
  });

  // Submit or update a star rating for an event (1–5)
  app.post("/api/events/:eventId/rate", authMiddleware, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const ratingVal = parseInt(req.body.rating);
      if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
        return res.status(400).json({ message: "Rating must be between 1 and 5" });
      }

      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      const user = req.user!;
      const isAdminOrSupport = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(user.role ?? '');

      // Hosts and business owners cannot rate their own events
      if (!isAdminOrSupport) {
        if (event.createdBy === user.id) {
          return res.status(403).json({ message: "You cannot rate your own event" });
        }
        if (event.businessId) {
          const biz = await storage.getBusiness(event.businessId);
          if (biz && biz.ownerId === user.id) {
            return res.status(403).json({ message: "You cannot rate your own event" });
          }
        }
      }

      // Event must have ended
      const endDate = event.endDate ? new Date(event.endDate) : null;
      if (endDate && endDate > new Date()) {
        return res.status(400).json({ message: "You can only rate events after they have ended" });
      }

      // User must have a confirmed ticket or be an attendee
      const [ticket] = await db.select({ id: tickets.id })
        .from(tickets)
        .where(and(eq(tickets.userId, user.id), eq(tickets.eventId, eventId), inArray(tickets.status, ['ACTIVE', 'USED'])))
        .limit(1);
      const [attendee] = await db.select({ userId: eventAttendees.userId })
        .from(eventAttendees)
        .where(and(eq(eventAttendees.userId, user.id), eq(eventAttendees.eventId, eventId)))
        .limit(1);

      if (!ticket && !attendee && !isAdminOrSupport) {
        return res.status(403).json({ message: "You must have attended this event to rate it" });
      }

      // Upsert: one rating per user per event
      await db.insert(eventRatings)
        .values({ eventId, userId: user.id, rating: ratingVal })
        .onConflictDoUpdate({
          target: [eventRatings.eventId, eventRatings.userId],
          set: { rating: ratingVal }
        });

      // Recompute aggregate
      const [agg] = await db.select({
        avg: sql<number>`coalesce(avg(${eventRatings.rating}), 0)`,
        cnt: count()
      }).from(eventRatings).where(eq(eventRatings.eventId, eventId));

      return res.json({
        rating: ratingVal,
        averageRating: Number(agg.avg) || 0,
        ratingCount: Number(agg.cnt) || 0
      });
    } catch (error) {
      logRouteError('Error rating event', error, req);
      return res.status(500).json({ message: "Failed to submit rating" });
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
        .where(and(
          eq(happyHourListings.status, 'active'),
          or(isNull(happyHourListings.validUntil), gte(happyHourListings.validUntil, new Date()))
        ));
      return res.json(listings);
    } catch (error) {
      logRouteError('Error fetching happy hour listings', error, req);
      return res.status(500).json({ message: "Failed to fetch happy hour listings" });
    }
  });

  // Get happy hour listings by business (joined with business info)
  app.get("/api/happy-hour/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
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
      return res.json(listings);
    } catch (error) {
      logRouteError('Error fetching happy hour listings for business', error, req);
      return res.status(500).json({ message: "Failed to fetch happy hour listings" });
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
      return res.json(listings);
    } catch (error) {
      logRouteError('Error fetching user happy hour listings', error, req);
      return res.status(500).json({ message: "Failed to fetch listings" });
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
      return res.json(allBiz);
    } catch (error) {
      logRouteError('Error fetching restaurant businesses', error, req);
      return res.status(500).json({ message: "Failed to fetch restaurants" });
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
      return res.status(201).json(newListing);
    } catch (error) {
      logRouteError('Error creating happy hour listing', error, req);
      return res.status(500).json({ message: "Failed to create happy hour listing" });
    }
  });

  // Update happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.patch("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id as string);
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
      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating happy hour listing', error, req);
      return res.status(500).json({ message: "Failed to update happy hour listing" });
    }
  });

  // Delete happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.delete("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id as string);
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
      return res.json({ message: "Happy hour listing deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting happy hour listing', error, req);
      return res.status(500).json({ message: "Failed to delete happy hour listing" });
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
    return res.json([
      { id: "all", name: "All Events", icon: "🎉" },
      ...EVENT_CATEGORIES,
    ]);
  });

  app.get("/api/events/ticket-types-batch", async (req, res) => {
    try {
      const eventIdsParam = req.query.eventIds as string;
      if (!eventIdsParam) return res.json([]);
      const eventIds = eventIdsParam.split(',').map(Number).filter(id => !isNaN(id));
      if (eventIds.length === 0) return res.json([]);
      const ticketTypes = await db.select().from(eventTicketTypes).where(inArray(eventTicketTypes.eventId, eventIds));
      return res.json(ticketTypes);
    } catch (error) {
      logRouteError('Error fetching batch ticket types', error, req);
      return res.status(500).json({ message: "Failed to fetch ticket types" });
    }
  });

  app.get("/api/events/:eventId/ticket-types", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId as string);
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

      return res.json(ticketTypesWithAvailability);
    } catch (error) {
      logRouteError('Error fetching ticket types', error, req);
      return res.status(500).json({ message: "Failed to fetch ticket types" });
    }
  });

  app.post("/api/events/:eventId/ticket-types", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId as string);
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
      return res.status(201).json(newTicketType);
    } catch (error) {
      logRouteError('Error creating ticket type', error, req);
      return res.status(500).json({ message: "Failed to create ticket type" });
    }
  });

  app.patch("/api/events/:eventId/ticket-types/:ticketTypeId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId as string);
      const ticketTypeId = parseInt(req.params.ticketTypeId as string);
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
      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating ticket type', error, req);
      return res.status(500).json({ message: "Failed to update ticket type" });
    }
  });

  app.delete("/api/events/:eventId/ticket-types/:ticketTypeId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
    try {
      const eventId = parseInt(req.params.eventId as string);
      const ticketTypeId = parseInt(req.params.ticketTypeId as string);
      if (isNaN(eventId) || isNaN(ticketTypeId)) return res.status(400).json({ message: "Invalid ID" });
      const event = await storage.getEvent(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin && event.createdBy !== user.id) return res.status(403).json({ message: "Not authorized" });
      await storage.deleteEventTicketType(ticketTypeId);
      return res.json({ message: "Ticket type deleted" });
    } catch (error) {
      logRouteError('Error deleting ticket type', error, req);
      return res.status(500).json({ message: "Failed to delete ticket type" });
    }
  });

  // Join free event
  app.post("/api/events/:eventId/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join events" });
    }

    try {
      const eventId = parseInt(req.params.eventId as string);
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

          await tx.insert(qrTokenTable).values({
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

      return res.json({ 
        message: "Successfully joined event",
        eventId,
        status: "GOING"
      });
    } catch (error) {
      logRouteError('Error joining event', error, req);
      return res.status(500).json({ message: "Failed to join event" });
    }
  });

  app.delete("/api/events/:eventId/join", authMiddleware, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId as string);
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
          const qrToken = await db.select().from(qrTokenTable)
            .where(and(eq(qrTokenTable.qrType, 'EVENT_TICKET'), eq(qrTokenTable.referenceId, freeTicket.id)))
            .limit(1);
          if (qrToken.length > 0) {
            await db.update(qrTokenTable).set({ status: 'REVOKED', updatedAt: new Date() }).where(eq(qrTokenTable.id, qrToken[0].id));
          }
        }
      } catch (ticketErr) {
        logger.error("Failed to cancel free ticket on event leave:", ticketErr);
      }

      return res.json({ message: "Successfully left event", eventId });
    } catch (error) {
      logRouteError('Error leaving event', error, req);
      return res.status(500).json({ message: "Failed to leave event" });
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

      const ticketUnitPrice = parseFloat(ticketType.price as string) || 0;
      const platformFee = calculateEventTicketFee(ticketUnitPrice, quantity);

      // InWallet: verify sufficient balance before opening transaction
      if (paymentMethod === 'InWallet') {
        const buyer = await storage.getUser(req.user!.id);
        const walletBalance = parseFloat(buyer?.walletBalance || '0');
        const totalCost = ticketUnitPrice * quantity;
        if (walletBalance < totalCost) {
          return res.status(402).json({
            message: `Insufficient wallet balance. Required: $${totalCost.toFixed(2)}, Available: $${walletBalance.toFixed(2)}`
          });
        }
      }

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

          await tx.insert(qrTokenTable).values({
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

        // Record platform fee as a durable audit entry when tickets are paid
        if (platformFee > 0 && event?.businessId) {
          const bId = event.businessId;
          const [existingCredit] = await tx
            .select()
            .from(businessCredits)
            .where(eq(businessCredits.businessId, bId))
            .limit(1);

          let creditId: number;
          if (existingCredit) {
            creditId = existingCredit.id;
          } else {
            const [newCredit] = await tx
              .insert(businessCredits)
              .values({ businessId: bId, balance: '0', creditType: 'AD_ONLY' })
              .returning();
            creditId = newCredit.id;
          }

          await tx.insert(businessCreditTransactions).values({
            businessCreditId: creditId,
            businessId: bId,
            amount: platformFee.toFixed(2),
            transactionType: 'DEBIT',
            origin: 'MANUAL',
            description: `Event ticket platform fee: ${quantity} ticket(s) at $${PRICING.EVENTS.TICKET_FEE.toFixed(2)}/ticket (event #${eventId})`,
            referenceId: eventId,
            referenceType: 'EVENT_TICKET_FEE',
          });

          await tx.insert(platformFeeTransactions).values({
            eventId,
            ticketTypeId,
            businessId: bId,
            purchaserId: req.user!.id,
            quantity,
            feePerTicket: PRICING.EVENTS.TICKET_FEE.toFixed(2),
            feeTotal: platformFee.toFixed(2),
          });
        }

        // Deduct wallet balance for InWallet payment
        if (paymentMethod === 'InWallet') {
          const totalCost = ticketUnitPrice * quantity;
          const [buyer] = await tx.select().from(users).where(eq(users.id, req.user!.id));
          const currentBalance = parseFloat(buyer?.walletBalance || '0');
          const newBalance = (currentBalance - totalCost).toFixed(2);
          await tx.update(users).set({ walletBalance: newBalance }).where(eq(users.id, req.user!.id));
          await tx.insert(walletTransactions).values({
            userId: req.user!.id,
            type: 'DEBIT',
            amount: totalCost.toFixed(2),
            balanceBefore: currentBalance.toFixed(2),
            balanceAfter: newBalance,
            description: `Event ticket purchase: ${quantity}x ${ticketType.ticketType} for event #${eventId}`,
            createdAt: new Date()
          });
        }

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

      return res.status(201).json({ tickets: createdTickets });
    } catch (error) {
      logRouteError('Error purchasing tickets', error, req);
      return res.status(500).json({ message: "Failed to purchase tickets" });
    }
  });

  // Get current user's tickets
  app.get("/api/tickets/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view tickets" });
    }

    try {
      const tickets = await storage.getUserTickets(req.user!.id);

      // Enhance tickets with event information + business info + attendee count + sender info
      const enhancedTickets = await Promise.all(tickets.map(async (ticket) => {
        const event = await storage.getEvent(ticket.eventId);
        let businessName: string | null = null;
        let businessLogoUrl: string | null = null;
        let attendeeCount = 0;
        let senderName: string | null = null;
        let senderPhotoUrl: string | null = null;
        if (event?.businessId) {
          const business = await storage.getBusiness(event.businessId);
          businessName = business?.name ?? null;
          businessLogoUrl = business?.logoUrl ?? null;
        }
        const [{ value: attendeeCountRaw }] = await db
          .select({ value: count() })
          .from(eventAttendees)
          .where(eq(eventAttendees.eventId, ticket.eventId));
        attendeeCount = Number(attendeeCountRaw ?? 0);
        if (ticket.senderId) {
          const [sender] = await db
            .select({ displayName: users.displayName, fullName: users.fullName, username: users.username, profilePicture: users.profilePicture })
            .from(users)
            .where(eq(users.id, ticket.senderId));
          senderName = sender?.displayName || sender?.fullName || sender?.username || null;
          senderPhotoUrl = sender?.profilePicture || null;
        }
        return {
          ...ticket,
          event: event ? { ...event, businessName, businessLogoUrl, attendeeCount } : null,
          senderName,
          senderPhotoUrl
        };
      }));

      return res.json(enhancedTickets);
    } catch (error) {
      logRouteError('Error fetching user tickets', error, req);
      return res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get ticket details
  app.get("/api/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view ticket details" });
    }

    try {
      const ticketId = parseInt(req.params.id as string);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Verify ownership or admin access
      if (ticket.userId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Access denied" });
      }

      // Enhance with event information + sender info
      const event = await storage.getEvent(ticket.eventId);
      let senderName: string | null = null;
      let senderPhotoUrl: string | null = null;
      if (ticket.senderId) {
        const [sender] = await db
          .select({ displayName: users.displayName, fullName: users.fullName, username: users.username, profilePicture: users.profilePicture })
          .from(users)
          .where(eq(users.id, ticket.senderId));
        senderName = sender?.displayName || sender?.fullName || sender?.username || null;
        senderPhotoUrl = sender?.profilePicture || null;
      }

      return res.json({
        ...ticket,
        event: event || null,
        senderName,
        senderPhotoUrl
      });
    } catch (error) {
      logRouteError('Error fetching ticket', error, req);
      return res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Gift a ticket
  app.post("/api/tickets/:id/gift", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to gift tickets" });
    }

    try {
      const ticketId = parseInt(req.params.id as string);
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

        const [existingQrToken] = await tx.select().from(qrTokenTable)
          .where(and(
            sql`${qrTokenTable.qrType} = 'EVENT_TICKET'`,
            eq(qrTokenTable.referenceId, ticketId)
          ))
          .limit(1);

        const newSecureToken = storage.generateSecureToken('eve');
        const [event] = updatedTicket.eventId
          ? await tx.select().from(events).where(eq(events.id, updatedTicket.eventId)).limit(1)
          : [undefined];

        if (existingQrToken) {
          await tx.update(qrTokenTable).set({
            token: newSecureToken,
            userId: receiverId,
            status: 'ACTIVE',
            usedAt: null,
            usedByUserId: null,
            updatedAt: new Date()
          }).where(eq(qrTokenTable.id, existingQrToken.id));
        } else {
          await tx.insert(qrTokenTable).values({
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

      return res.json(giftedTicket);
    } catch (error) {
      logRouteError('Error gifting ticket', error, req);
      return res.status(500).json({ message: "Failed to gift ticket" });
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

      return res.json({
        valid: true,
        ticket: {
          ...ticket,
          event: event || null
        }
      });
    } catch (error) {
      logRouteError('Error validating QR code', error, req);
      return res.status(500).json({ message: "Failed to validate QR code" });
    }
  });

  app.get("/api/events/:id/door-scanner-stats", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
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

      const tickets = await storage.getEventTickets(eventId);
      const totalSold = tickets.length;
      const scannedIn = tickets.filter(t => t.status === 'USED').length;
      const nonScannable = tickets.filter(t => t.status === 'CANCELLED' || t.status === 'REFUNDED' || t.status === 'REFUND_REQUESTED').length;
      const remaining = totalSold - scannedIn - nonScannable;

      return res.json({
        eventId,
        eventTitle: event.title,
        totalSold,
        scannedIn,
        remaining,
      });
    } catch (error) {
      logRouteError('Error fetching door scanner stats', error, req);
      return res.status(500).json({ message: "Failed to fetch scanner stats" });
    }
  });

  app.post("/api/events/:id/scan-ticket", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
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
        ? buyer.fullName || buyer.username
        : 'Unknown';

      return res.json({
        valid: true,
        ticketId: usedTicket.id,
        ticketNumber: usedTicket.ticketNumber,
        ticketType: usedTicket.ticketType,
        holderName,
        scannedAt: usedTicket.usedAt,
      });
    } catch (error) {
      logRouteError('Error scanning ticket', error, req);
      return res.status(500).json({ message: "Failed to scan ticket" });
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
      const ticketId = parseInt(req.params.id as string);
      if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Ticket has already been used" });
      }

      const usedTicket = await storage.markTicketAsUsed(ticketId);

      return res.json(usedTicket);
    } catch (error) {
      logRouteError('Error marking ticket as used', error, req);
      return res.status(500).json({ message: "Failed to mark ticket as used" });
    }
  });

  // ========== TICKET REFUND ROUTES ==========

  app.post("/api/tickets/:id/request-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id as string);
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
      return res.json({ message: "Refund request submitted", ticketId });
    } catch (error) {
      logRouteError('Error requesting ticket refund', error, req);
      return res.status(500).json({ message: "Failed to request refund" });
    }
  });

  app.post("/api/tickets/:id/approve-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id as string);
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

      return res.json({ message: "Refund approved", ticketId, refundAmount });
    } catch (error: any) {
      if (error?.message === 'TICKET_STATUS_CHANGED') return res.status(409).json({ message: "Ticket status already changed" });
      logRouteError('Error approving ticket refund', error, req);
      return res.status(500).json({ message: "Failed to approve refund" });
    }
  });

  app.post("/api/tickets/:id/deny-refund", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const ticketId = parseInt(req.params.id as string);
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

      return res.json({ message: "Refund denied", ticketId });
    } catch (error) {
      logRouteError('Error denying ticket refund', error, req);
      return res.status(500).json({ message: "Failed to deny refund" });
    }
  });

  app.get("/api/events/:id/refund-requests", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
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
        return { ...t, buyer: user ? { id: user.id, username: user.username, firstName: user.fullName?.split(' ')[0], lastName: user.fullName?.split(' ').slice(1).join(' '), profileImageUrl: user.profilePicture } : null };
      }));

      return res.json(enhanced);
    } catch (error) {
      logRouteError('Error fetching refund requests', error, req);
      return res.status(500).json({ message: "Failed to fetch refund requests" });
    }
  });

  // ========== WAITLIST ROUTES ==========

  app.post("/api/events/:id/waitlist", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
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

      return res.status(201).json(entry);
    } catch (error: any) {
      if (error?.message === 'ALREADY_ON_WAITLIST') return res.status(400).json({ message: "Already on waitlist" });
      logRouteError('Error joining waitlist', error, req);
      return res.status(500).json({ message: "Failed to join waitlist" });
    }
  });

  app.delete("/api/events/:id/waitlist", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      await db.delete(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), eq(eventWaitlist.status, 'WAITING')));

      return res.json({ message: "Removed from waitlist" });
    } catch (error) {
      logRouteError('Error leaving waitlist', error, req);
      return res.status(500).json({ message: "Failed to leave waitlist" });
    }
  });

  app.get("/api/events/:id/attendee-count", async (req, res) => {
    try {
      const eventId = parseInt(req.params.id as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });
      const [{ value }] = await db
        .select({ value: count() })
        .from(eventAttendees)
        .where(eq(eventAttendees.eventId, eventId));
      return res.json({ count: Number(value ?? 0) });
    } catch (error) {
      logRouteError('Error fetching attendee count', error, req);
      return res.status(500).json({ message: "Failed to fetch attendee count" });
    }
  });

  app.get("/api/events/:id/waitlist/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const eventId = parseInt(req.params.id as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid event ID" });

      const [entry] = await db.select().from(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.userId, req.user!.id), or(eq(eventWaitlist.status, 'WAITING'), eq(eventWaitlist.status, 'NOTIFIED'))));

      if (!entry) return res.json({ onWaitlist: false });

      const aheadCount = await db.select({ count: count() }).from(eventWaitlist)
        .where(and(eq(eventWaitlist.eventId, eventId), eq(eventWaitlist.status, 'WAITING'), lt(eventWaitlist.position, entry.position)));

      return res.json({ onWaitlist: true, position: (aheadCount[0]?.count || 0) + 1, status: entry.status, entryId: entry.id });
    } catch (error) {
      logRouteError('Error checking waitlist status', error, req);
      return res.status(500).json({ message: "Failed to check waitlist status" });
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

      return res.json(enhanced);
    } catch (error) {
      logRouteError('Error fetching user waitlist', error, req);
      return res.status(500).json({ message: "Failed to fetch waitlist" });
    }
  });

  const MAX_PHOTOS_PER_USER = 3;
  const MAX_PHOTOS_HOST_BUSINESS = 20;
  // Vibes routes (Event Photo Albums)
  app.get("/api/vibes", async (req, res) => {
    try {
      const albums = await storage.listEventAlbums();
      return res.json(albums);
    } catch (error) {
      logRouteError('Error fetching Vibes albums', error, req);
      return res.status(500).json({ message: "Failed to fetch Vibes albums" });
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
      return res.json({ ...latest, photos: photos || [] });
    } catch (error) {
      logRouteError('Error fetching latest vibes', error, req);
      return res.status(500).json({ message: "Failed to fetch latest vibes" });
    }
  });

  app.get("/api/vibes/photos", async (req, res) => {
    try {
      const albumId = req.query.albumId ? parseInt(req.query.albumId as string) : null;
      if (albumId && !isNaN(albumId)) {
        const photos = await storage.listEventPhotos(albumId);
        return res.json(photos || []);
      }
      return res.json([]);
    } catch (error) {
      logRouteError('Error fetching vibes photos', error, req);
      return res.status(500).json({ message: "Failed to fetch vibes photos" });
    }
  });

  app.get("/api/vibes/:albumId", async (req, res) => {
    try {
      const albumId = parseInt(req.params.albumId as string);
      if (isNaN(albumId)) return res.status(400).json({ message: "Invalid ID" });
      const album = await storage.getEventAlbum(albumId);
      
      if (!album) {
        return res.status(404).json({ message: "Vibes album not found" });
      }

      const event = await storage.getEvent(album.eventId);
      
      // Compute average rating and count from eventRatings
      let averageRating = 0;
      let ratingCount = 0;
      let organizerImageUrl: string | null = null;
      try {
        const [ratingRow] = await db
          .select({
            avg: sql<number>`coalesce(avg(${eventRatings.rating}), 0)`,
            cnt: sql<number>`count(*)`
          })
          .from(eventRatings)
          .where(eq(eventRatings.eventId, album.eventId));
        if (ratingRow) {
          averageRating = Number(ratingRow.avg) || 0;
          ratingCount = Number(ratingRow.cnt) || 0;
        }
      } catch { /* non-fatal */ }

      // Fetch organizer business logo
      if (event?.businessId) {
        try {
          const business = await storage.getBusiness(event.businessId);
          organizerImageUrl = business?.logoUrl || business?.imageUrl || null;
        } catch { /* non-fatal */ }
      }

      const photos = await storage.listEventPhotos(albumId);

      // Build a set of photo IDs the current user has liked (single query, avoids N+1)
      let likedPhotoIds: Set<number> = new Set();
      if (req.isAuthenticated() && (photos || []).length > 0) {
        try {
          const photoIds = (photos || []).map((p: any) => p.id);
          const likedRows = await db
            .select({ photoId: photoLikes.photoId })
            .from(photoLikes)
            .where(and(inArray(photoLikes.photoId, photoIds), eq(photoLikes.userId, req.user!.id)));
          likedPhotoIds = new Set(likedRows.map(r => r.photoId));
        } catch { /* non-fatal */ }
      }
      
      const photosWithUploader = await Promise.all(
        (photos || []).map(async (photo: any) => {
          try {
            const user = await storage.getUser(photo.userId);
            return {
              ...photo,
              liked: likedPhotoIds.has(photo.id),
              uploader: user ? {
                id: user.id,
                username: user.username,
                fullName: user.fullName,
                profilePhotoUrl: user.profilePicture || null,
              } : null,
            };
          } catch {
            return { ...photo, liked: likedPhotoIds.has(photo.id), uploader: null };
          }
        })
      );
      
      return res.json({
        ...album,
        event: event || null,
        photos: photosWithUploader,
        averageRating,
        ratingCount,
        organizerImageUrl,
      });
    } catch (error) {
      logRouteError('Error fetching Vibes album', error, req);
      return res.status(500).json({ message: "Failed to fetch Vibes album" });
    }
  });

  app.get("/api/vibes/:albumId/my-photo-count", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const albumId = parseInt(req.params.albumId as string);
      if (isNaN(albumId)) return res.status(400).json({ message: "Invalid ID" });
      const [result] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user!.id)));
      const isSuperAdmin = req.user!.role === 'SUPERADMIN';

      let isHostBusiness = false;
      let isAttendee = false;
      const album = await storage.getEventAlbum(albumId);

      if (album) {
        if (!isSuperAdmin) {
          const event = await storage.getEvent(album.eventId);
          if (event?.businessId) {
            const business = await storage.getBusiness(event.businessId);
            if (business && business.ownerId === req.user!.id) {
              isHostBusiness = true;
            }
          }
        }

        if (!isSuperAdmin && !isHostBusiness) {
          const [attendeeRecord] = await db.select().from(eventAttendees)
            .where(and(eq(eventAttendees.eventId, album.eventId), eq(eventAttendees.userId, req.user!.id), eq(eventAttendees.status, 'GOING')))
            .limit(1);
          if (attendeeRecord) {
            isAttendee = true;
          } else {
            const [ticketRecord] = await db.select().from(tickets)
              .where(and(eq(tickets.eventId, album.eventId), eq(tickets.userId, req.user!.id), inArray(tickets.status, ['ACTIVE', 'USED', 'GIFTED'])))
              .limit(1);
            if (ticketRecord) {
              isAttendee = true;
            }
          }
        }
      }

      const canUpload = isSuperAdmin || isHostBusiness || isAttendee;
      const maxPhotos = isSuperAdmin ? 999999 : isHostBusiness ? MAX_PHOTOS_HOST_BUSINESS : MAX_PHOTOS_PER_USER;
      return res.json({ count: result.count, max: maxPhotos, isHostBusiness, isAttendee, canUpload });
    } catch (error) {
      logRouteError('Error fetching photo count', error, req);
      return res.status(500).json({ message: "Failed to fetch photo count" });
    }
  });

  app.post("/api/vibes/:albumId/photos", uploadLimiter, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload photos" });
    }
    try {
      const albumId = parseInt(req.params.albumId as string);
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

      if (!isSuperAdmin && !isHostBusiness) {
        const [attendeeRecord] = await db.select().from(eventAttendees)
          .where(and(eq(eventAttendees.eventId, album.eventId), eq(eventAttendees.userId, req.user!.id), eq(eventAttendees.status, 'GOING')))
          .limit(1);
        if (!attendeeRecord) {
          const [ticketRecord] = await db.select().from(tickets)
            .where(and(eq(tickets.eventId, album.eventId), eq(tickets.userId, req.user!.id), inArray(tickets.status, ['ACTIVE', 'USED', 'GIFTED'])))
            .limit(1);
          if (!ticketRecord) {
            return res.status(403).json({ message: "Only event attendees and ticket holders can upload photos to this album" });
          }
        }
      }

      const effectiveMax = isSuperAdmin ? 999999 : isHostBusiness ? MAX_PHOTOS_HOST_BUSINESS : MAX_PHOTOS_PER_USER;
      const [userCount] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user!.id)));

      if (!isSuperAdmin && userCount.count >= effectiveMax) {
        return res.status(403).json({ message: `You can only upload ${effectiveMax} files per album` });
      }

      if (!req.files || !(req.files as any).photo) {
        return res.status(400).json({ message: "No file provided" });
      }

      const photoInput = (req.files as any).photo;
      const photoFiles = Array.isArray(photoInput) ? photoInput : [photoInput];

      if (!isSuperAdmin) {
        const remainingSlots = effectiveMax - userCount.count;
        if (photoFiles.length > remainingSlots) {
          return res.status(403).json({ message: `You can only upload ${remainingSlots} more file(s) to this album` });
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
          const isVideoFile = photoFile.mimetype.startsWith('video/');
          const isImageFile = photoFile.mimetype.startsWith('image/');
          if (!isImageFile && !isVideoFile) {
            results.push({ success: false, error: "Only image and video files are allowed", fileName: photoFile.name });
            continue;
          }
          const maxFileSize = isVideoFile ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
          if (photoFile.size > maxFileSize) {
            results.push({ success: false, error: `File too large. Maximum size is ${isVideoFile ? '50MB' : '10MB'}.`, fileName: photoFile.name });
            continue;
          }

          const moderationCheck = checkContent(photoFile.name);
          if (moderationCheck.flagged) {
            results.push({ success: false, error: "File name contains prohibited content", fileName: photoFile.name });
            continue;
          }

          if (isVideoFile) {
            const durationSeconds = await getVideoDurationSeconds(photoFile.data);
            if (durationSeconds === null) {
              logger.warn(`[vibes upload] Could not determine duration for "${photoFile.name}" — allowing upload (client-side validation already applied).`);
            } else if (durationSeconds > 15) {
              results.push({ success: false, error: `Video must be 15 seconds or less (this clip is ${Math.round(durationSeconds)}s). Please trim it before uploading.`, fileName: photoFile.name });
              continue;
            }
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
            isVideo: isVideoFile,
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
      return res.status(statusCode).json({ results });
    } catch (error) {
      logRouteError('Error uploading photo', error, req);
      return res.status(500).json({ message: "Failed to upload photo" });
    }
  });

  // Photo like toggle
  app.post("/api/vibes/photos/:photoId/like", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to like photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId as string);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const result = await storage.togglePhotoLike(photoId, req.user!.id);
      return res.json(result);
    } catch (error) {
      logRouteError('Error toggling photo like', error, req);
      return res.status(500).json({ message: "Failed to toggle like" });
    }
  });

  // Edit vibes photo caption (uploader only)
  app.put("/api/vibes/photos/:photoId/caption", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const photoId = parseInt(req.params.photoId as string);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const caption: string = req.body.caption ?? '';
      if (caption.length > 100) return res.status(400).json({ message: "Caption must be 100 characters or less" });
      const [photo] = await db.select().from(eventPhotos).where(eq(eventPhotos.id, photoId));
      if (!photo) return res.status(404).json({ message: "Photo not found" });
      if (photo.userId !== req.user!.id) return res.status(403).json({ message: "You can only edit your own photos" });

      // Snapshot old caption into comment_edit_history (source = vybs)
      await db.insert(commentEditHistory).values({
        commentId: photoId,
        source: 'vybs',
        previousText: photo.caption ?? null,
        editedAt: new Date(),
      });

      const [updated] = await db.update(eventPhotos)
        .set({ caption: caption.trim() || null, isEdited: true, lastEditedAt: new Date() })
        .where(eq(eventPhotos.id, photoId))
        .returning();
      return res.json(updated);
    } catch (error) {
      logRouteError('Error updating photo caption', error, req);
      return res.status(500).json({ message: "Failed to update caption" });
    }
  });

  // Get edit history for a vibes photo caption (uploader only)
  app.get("/api/vibes/photos/:photoId/edit-history", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const photoId = parseInt(req.params.photoId as string);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const [photo] = await db.select().from(eventPhotos).where(eq(eventPhotos.id, photoId));
      if (!photo) return res.status(404).json({ message: "Photo not found" });
      if (photo.userId !== req.user!.id) return res.status(403).json({ message: "Not authorized" });
      const history = await db.select().from(commentEditHistory)
        .where(and(eq(commentEditHistory.commentId, photoId), eq(commentEditHistory.source, 'vybs')))
        .orderBy(desc(commentEditHistory.editedAt));
      return res.json(history);
    } catch (error) {
      logRouteError('Error fetching photo caption edit history', error, req);
      return res.status(500).json({ message: "Failed to fetch edit history" });
    }
  });

  // Photo flag
  app.post("/api/vibes/photos/:photoId/flag", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to flag photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId as string);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      const reason: string = req.body.reason || 'INAPPROPRIATE';
      // Accept either reasonText (old) or description (new ReportCommentDialog)
      const reasonText: string | undefined = req.body.reasonText || req.body.description || undefined;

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

      return res.status(201).json(flag);
    } catch (error) {
      logRouteError('Error flagging photo', error, req);
      return res.status(500).json({ message: "Failed to flag photo" });
    }
  });

  // Photo delete
  app.delete("/api/vibes/photos/:photoId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const photoId = parseInt(req.params.photoId as string);
      if (isNaN(photoId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteEventPhoto(photoId, req.user!.id);
      return res.json({ message: "Photo deleted successfully" });
    } catch (error: any) {
      logRouteError('Error deleting photo', error, req);
      if (error.message?.includes('Unauthorized')) {
        return res.status(403).json({ message: error.message });
      }
      if (error.message?.includes('not found')) {
        return res.status(404).json({ message: error.message });
      }
      return res.status(500).json({ message: "Failed to delete photo" });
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
      logger.info(`Support ticket saved: ${ticket.id}`);
      
      return res.json({ 
        message: "Your message has been sent to our support team. We'll contact you soon.",
        success: true 
      });
    } catch (error: any) {
      logRouteError('Error submitting support ticket', error, req);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid ticket data", errors: error.issues });
      }
      return res.status(500).json({ message: "Failed to submit support ticket" });
    }
  });

  app.get("/api/business/:businessId/reviews", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const reviews = await storage.getReviewsByBusiness(businessId);
      return res.json(reviews);
    } catch (error) {
      logRouteError('Error fetching business reviews', error, req);
      return res.status(500).json({ message: "Failed to fetch reviews" });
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

      return res.status(201).json(enhancedReview);
    } catch (error) {
      logRouteError('Error creating review', error, req);
      return res.status(500).json({ message: "Failed to create review" });
    }
  });

  // Get reviews by business with user info and media
  app.get("/api/businesses/:id/reviews", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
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

      return res.json(enhancedReviews);
    } catch (error) {
      logRouteError('Error fetching reviews', error, req);
      return res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  // Get reviews by user (for profile page)
  app.get("/api/users/:userId/reviews", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId as string);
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

      return res.json(enhancedReviews);
    } catch (error) {
      logRouteError('Error fetching user reviews', error, req);
      return res.status(500).json({ message: "Failed to fetch user reviews" });
    }
  });

  // Get single review
  app.get("/api/reviews/:id", async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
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

      return res.json({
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
      return res.status(500).json({ message: "Failed to fetch review" });
    }
  });

  // Update review (owner only)
  app.put("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only edit your own reviews" });
      }

      // Snapshot old comment text into history before saving
      await db.insert(reviewEditHistory).values({
        reviewId,
        previousText: review.comment ?? null,
        editedAt: new Date(),
      });

      const updatedReview = await storage.updateReview(reviewId, {
        rating: req.body.rating,
        comment: req.body.comment,
        hasPhotos: req.body.hasPhotos,
        hasVideo: req.body.hasVideo,
        isEdited: true,
        lastEditedAt: new Date(),
      });

      return res.json(updatedReview);
    } catch (error) {
      logRouteError('Error updating review', error, req);
      return res.status(500).json({ message: "Failed to update review" });
    }
  });

  // Get edit history for a review (author only)
  app.get("/api/reviews/:id/edit-history", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      if (!review) return res.status(404).json({ message: "Review not found" });
      if (review.userId !== req.user!.id) return res.status(403).json({ message: "Not authorized" });
      const history = await db.select().from(reviewEditHistory)
        .where(eq(reviewEditHistory.reviewId, reviewId))
        .orderBy(desc(reviewEditHistory.editedAt));
      return res.json(history);
    } catch (error) {
      logRouteError('Error fetching review edit history', error, req);
      return res.status(500).json({ message: "Failed to fetch edit history" });
    }
  });

  // Delete review (owner only)
  app.delete("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only delete your own reviews" });
      }

      await storage.deleteReview(reviewId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting review', error, req);
      return res.status(500).json({ message: "Failed to delete review" });
    }
  });

  // Add media to review (max 3 photos OR 1 video) - accepts URL-based media
  app.post("/api/reviews/:id/media", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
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

      return res.status(201).json(newMedia);
    } catch (error) {
      logRouteError('Error adding review media', error, req);
      return res.status(500).json({ message: "Failed to add media to review" });
    }
  });

  // Delete review media
  app.delete("/api/reviews/:reviewId/media/:mediaId", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId as string);
      if (isNaN(reviewId)) return res.status(400).json({ message: "Invalid ID" });
      const mediaId = parseInt(req.params.mediaId as string);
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

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error deleting review media', error, req);
      return res.status(500).json({ message: "Failed to delete media" });
    }
  });

  // Report a review
  app.post("/api/reviews/:id/report", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id as string);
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

      return res.status(201).json(report);
    } catch (error) {
      logRouteError('Error reporting review', error, req);
      return res.status(500).json({ message: "Failed to report review" });
    }
  });

  // Report a business
  app.post("/api/businesses/:id/report", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      const { reason, description } = req.body;
      const validReasons = ['spam', 'fake', 'inappropriate', 'harassment', 'scam', 'other'];
      if (!reason || !validReasons.includes(reason)) {
        return res.status(400).json({ message: "Invalid reason. Must be one of: spam, fake, inappropriate, harassment, scam, other" });
      }

      if (description && (typeof description !== 'string' || description.length > 500)) {
        return res.status(400).json({ message: "Description must be a string of max 500 characters" });
      }

      // Create a support ticket for admin review
      const ticketData = insertSupportTicketSchema.parse({
        userId: req.user!.id,
        userName: req.user?.fullName || req.user?.username,
        userEmail: req.user?.email || '',
        subject: `Business Report: ${business.name} (${reason})`,
        category: 'GENERAL',
        message: `Business ID: ${businessId}\nBusiness Name: ${business.name}\nReason: ${reason}\n\nDetails: ${description || 'None provided'}`.slice(0, 490),
      });
      const ticket = await storage.createSupportTicket(ticketData);

      return res.status(201).json({ success: true, ticketId: ticket.id });
    } catch (error) {
      logRouteError('Error reporting business', error, req);
      return res.status(500).json({ message: "Failed to report business" });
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
      return res.json({ reportedIds });
    } catch (error) {
      logRouteError('Error checking reported reviews', error, req);
      return res.status(500).json({ message: "Failed to check reported reviews" });
    }
  });

  // Admin: Get pending review reports
  app.get("/api/admin/review-reports", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {

      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const data = await storage.getPendingReviewReports(limit, offset);
      return res.json(data);
    } catch (error) {
      logRouteError('Error fetching review reports', error, req);
      return res.status(500).json({ message: "Failed to fetch review reports" });
    }
  });

  // Admin: Action a review report (dismiss or action/remove)
  app.patch("/api/admin/review-reports/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {

      const reportId = parseInt(req.params.id as string);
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
        return res.json(updated);
      } else {
        await storage.updateReviewReportStatus(reportId, 'actioned');
        await storage.dismissReviewReportsByReview(report.reviewId);
        await storage.deleteReview(report.reviewId);
        return res.json({ success: true, message: "Review removed and report actioned" });
      }
    } catch (error) {
      logRouteError('Error actioning review report', error, req);
      return res.status(500).json({ message: "Failed to action review report" });
    }
  });

}
