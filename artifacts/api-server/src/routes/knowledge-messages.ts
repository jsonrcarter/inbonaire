import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, knowledgeBaseArticles, messages,
  userNotifications, communityChallenges, challengeSteps,
  challengeParticipations, rentalListings, rentalBookings,
  platformConfig, insertCommunityChallengeSchema,
  challengeLikes, challengeComments,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser, sendNewMessageNotification } from "../push-notifications";
import { broadcastToUser } from "./realtime";
import { onlineUserIds } from "./shared";
import { uploadToFirebaseStorage } from "../firebase";
import { uploadLimiter } from "../rate-limit";
import { format } from "date-fns";
import { z } from "zod";

export function registerKnowledgeMessagesRoutes(app: Express): void {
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
      return res.json(articles);
    } catch (error) {
      logRouteError('Error fetching knowledge base articles', error, req);
      return res.status(500).json({ message: "Failed to fetch articles" });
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
      return res.json(articles);
    } catch (error) {
      logRouteError('Error fetching all articles', error, req);
      return res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Get a specific article
  app.get("/api/knowledge-base/articles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const article = await storage.getKnowledgeBaseArticle(id);
      
      if (!article) {
        return res.status(404).json({ message: "Article not found" });
      }

      // Increment view count
      await storage.incrementArticleViewCount(id);
      
      return res.json(article);
    } catch (error) {
      logRouteError('Error fetching article', error, req);
      return res.status(500).json({ message: "Failed to fetch article" });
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
      return res.status(201).json(article);
    } catch (error) {
      logRouteError('Error creating article', error, req);
      return res.status(500).json({ message: "Failed to create article" });
    }
  });

  // Delete a knowledge base article (admin only)
  app.delete("/api/knowledge-base/articles/:id", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteKnowledgeBaseArticle(id);
      return res.status(204).send();
    } catch (error) {
      logRouteError('Error deleting article', error, req);
      return res.status(500).json({ message: "Failed to delete article" });
    }
  });

  // Rate article helpfulness
  app.post("/api/knowledge-base/articles/:id/helpful", async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { helpful } = req.body;
      
      if (typeof helpful !== 'boolean') {
        return res.status(400).json({ message: "helpful must be a boolean" });
      }

      await storage.markArticleHelpful(id, helpful);

      // Notify support/admin agents who have feedbackReceived enabled
      try {
        const article = await storage.getKnowledgeBaseArticle(id);
        const allUsers = await storage.getAllUsers({ limit: 200 });
        const agents = allUsers.filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''));
        await Promise.all(agents.map(async agent => {
          const prefs = agent.supportNotificationPrefs;
          if (!prefs || prefs.feedbackReceived !== false) {
            await storage.createUserNotification({
              userId: agent.id,
              senderName: 'KB Rating',
              senderPhoto: null,
              type: 'kb_article_rated',
              details: `KB article "${article?.title || `#${id}`}" received a ${helpful ? '👍 helpful' : '👎 not helpful'} rating.`,
              icon: helpful ? 'thumbs-up' : 'thumbs-down',
              deepLink: '/support-dashboard',
              isRead: false,
            });
          }
        }));
      } catch (notifyErr) {
        logger.warn('[KBRating] Failed to notify agents of article rating:', notifyErr);
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error rating article', error, req);
      return res.status(500).json({ message: "Failed to rate article" });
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
      
      return res.json({
        recentOrders,
        upcomingEvents,
        favorites: favorites.slice(0, 5),
        stats
      });
    } catch (error) {
      logRouteError('Error fetching dashboard overview', error, req);
      return res.status(500).json({ error: 'Failed to fetch dashboard data' });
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
      return res.json([]);
    } catch (error) {
      logRouteError('Error fetching business accounts', error, req);
      return res.status(500).json({ error: 'Failed to fetch business accounts' });
    }
  });


  // ── Trading & gift-card sub-modules ──────────────────────────────────────


  app.get('/api/rentals/listings', authMiddleware, async (req, res) => {
    try {
      const allListings = await db.select().from(rentalListings);
      const userId = req.user!.id;
      const userBookings = await db.select().from(rentalBookings).where(eq(rentalBookings.userId, userId));
      return res.json({
        listings: allListings,
        active: userBookings.filter((b: any) => b.status === 'ACTIVE' || b.status === 'CONFIRMED'),
        requests: userBookings.filter((b: any) => b.status === 'PENDING')
      });
    } catch (error) {
      logRouteError('Error fetching rental listings', error, req);
      return res.status(500).json({ error: 'Failed to fetch rental listings' });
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
            customerName: booking.fullName || 'Walk-in',
            customerPhone: booking.phone || '',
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
      
      return res.json(enrichedBookings);
    } catch (error) {
      logRouteError('Error fetching bookings', error, req);
      return res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Business Challenges API - For My Challenges tab in business dashboard
  app.get('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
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
      const enriched = await Promise.all((challenges as any[]).map(async (c) => {
        const [likeResult] = await db.select({ count: count() }).from(challengeLikes).where(eq(challengeLikes.challengeId, c.id));
        const [commentResult] = await db.select({ count: count() }).from(challengeComments).where(eq(challengeComments.challengeId, c.id));
        return { ...c, likeCount: likeResult?.count || 0, commentCount: commentResult?.count || 0 };
      }));
      return res.json(enriched);
    } catch (error) {
      logRouteError('Error fetching business challenges', error, req);
      return res.status(500).json({ error: 'Failed to fetch business challenges' });
    }
  });

  app.post('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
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
          details: validationResult.error.issues 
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

      return res.status(201).json({ ...challenge, steps });
    } catch (error) {
      logRouteError('Error creating business challenge', error, req);
      return res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  app.get('/api/challenges/:id/participants', authMiddleware, async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id as string);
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

      return res.json(enrichedParticipants);
    } catch (error) {
      logRouteError('Error fetching challenge participants', error, req);
      return res.status(500).json({ error: 'Failed to fetch participants' });
    }
  });

  // Challenges API Routes - Connected to real database
  app.get('/api/challenges/active', async (req, res) => {
    try {
      const challenges = await storage.getChallenges('ACTIVE');
      return res.json(challenges);
    } catch (error) {
      logRouteError('Error fetching active challenges', error, req);
      return res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges/my', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const participations = await storage.getUserChallengeParticipations(userId);

      const enriched = await Promise.all(participations
        .filter((p) => p.status !== 'WITHDRAWN')
        .map(async (p) => {
          const challenge = await storage.getChallenge(p.challengeId);
          if (!challenge) return null;

          // Count total steps for this challenge
          const steps = await db.select({ id: challengeSteps.id })
            .from(challengeSteps)
            .where(eq(challengeSteps.challengeId, p.challengeId));
          const totalSteps = steps.length;

          // Count completed steps for this user
          const progressRecords = await storage.getUserChallengeProgress(p.challengeId, userId);
          const completedCount = progressRecords.length;
          const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

          // Get business name
          let businessName: string | null = null;
          if (challenge.businessId) {
            const [biz] = await db.select({ name: businesses.name })
              .from(businesses)
              .where(eq(businesses.id, challenge.businessId))
              .limit(1);
            businessName = biz?.name ?? null;
          }

          return {
            id: challenge.id,
            participationId: p.id,
            title: challenge.title,
            description: challenge.description,
            rules: challenge.rules ?? null,
            imageUrl: challenge.imageUrl ?? null,
            type: challenge.type,
            challengeStatus: challenge.status,
            participationStatus: p.status,
            startDate: challenge.startDate,
            endDate: challenge.endDate,
            prizeDescription: challenge.prizeDescription ?? null,
            prizeType: challenge.prizeType ?? null,
            prizeAmount: challenge.prizeAmount ?? null,
            businessId: challenge.businessId,
            businessName,
            currentParticipants: challenge.currentParticipants ?? 0,
            progress: progressPercent,
            completedSteps: completedCount,
            totalSteps,
            joinedAt: p.createdAt,
            completedAt: p.completedAt ?? null,
          };
        }));

      return res.json(enriched.filter(Boolean));
    } catch (error) {
      logRouteError('Error fetching user challenges', error, req);
      return res.status(500).json({ error: 'Failed to fetch your challenges' });
    }
  });

  app.get('/api/challenges', async (req, res) => {
    try {
      const challengeQuerySchema = z.object({
        status: z.enum(['DRAFT', 'ACTIVE', 'COMPLETED', 'UPCOMING', 'CANCELLED']).optional(),
        type: z.enum(['PHOTO_CONTEST', 'CHECK_IN', 'PURCHASE_GOAL', 'TRIVIA', 'SCAVENGER_HUNT', 'OTHER']).optional(),
        businessId: z.string().optional(),
      });
      const queryParsed = challengeQuerySchema.safeParse(req.query);
      if (!queryParsed.success) {
        return res.status(400).json({ error: 'Invalid query parameters', errors: queryParsed.error.flatten().fieldErrors });
      }
      const { status, type, businessId } = queryParsed.data;
      if (businessId) {
        const businessIdNum = parseInt(businessId);
        if (isNaN(businessIdNum)) return res.status(400).json({ error: 'Invalid businessId' });
        const challenges = await storage.getChallengesByBusiness(businessIdNum);
        return res.json(challenges);
      }
      const challenges = await storage.getChallenges(status, type);
      return res.json(challenges);
    } catch (error) {
      logRouteError('Error fetching challenges', error, req);
      return res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const challenge = await storage.getChallenge(id);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found' });
      }
      return res.json(challenge);
    } catch (error) {
      logRouteError('Error fetching challenge', error, req);
      return res.status(500).json({ error: 'Failed to fetch challenge' });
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
          details: validationResult.error.issues 
        });
      }

      const challenge = await storage.createChallenge(validationResult.data);
      return res.status(201).json(challenge);
    } catch (error) {
      logRouteError('Error creating challenge', error, req);
      return res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  // Notifications API Routes — real data from user_notifications table
  app.get('/api/notifications', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const notifications = await db.select().from(userNotifications).where(eq(userNotifications.userId, userId));
      return res.json(notifications);
    } catch (error) {
      logRouteError('Error fetching notifications', error, req);
      return res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark notification as read
  app.post('/api/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const notificationId = parseInt(req.params.id as string);
      if (isNaN(notificationId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      await db.update(userNotifications).set({ isRead: true }).where(and(eq(userNotifications.id, notificationId), eq(userNotifications.userId, userId)));
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking notification as read', error, req);
      return res.status(500).json({ error: 'Failed to mark notification as read' });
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
    return res.json(result);
  });

  app.get('/api/messages', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      
      // Fetch real messages from database (both sent and received)
      const userMessages = await storage.getMessagesByRecipient(userId, 50);
      
      // If no messages yet, send a welcome message to new regular users.
      // Skip system accounts (IDs 0, 1, 2) to avoid infinite self-message loops.
      const isSystemAccount = userId <= 2;
      if (userMessages.length === 0 && !isSystemAccount) {
        // Check if a welcome message was already created for this user (received only)
        const existingWelcome = await db.select({ id: messages.id })
          .from(messages)
          .where(and(
            eq(messages.recipientId, userId),
            eq(messages.messageType, 'SYSTEM')
          ))
          .limit(1);
        
        if (existingWelcome.length === 0) {
          // Create welcome message from inBonaire Support (ID 2, never self-sends)
          try {
            const welcomeMessage = await storage.createMessage({
              senderId: 2,
              recipientId: userId,
              content: "Welcome to inBonaire! We're here to help you discover the best of our beautiful island. Explore restaurants, shops, and services around you.",
              messageType: 'SYSTEM',
              isRead: false
            });
            
            return res.json([{
              ...welcomeMessage,
              senderName: "inBonaire",
              businessName: "inBonaire",
              type: "welcome",
              priority: "normal"
            }]);
          } catch (welcomeErr) {
            logRouteError('Failed to create welcome message, returning empty inbox', welcomeErr, req);
            // Graceful fallback: return empty list so user can still start a conversation
            return res.json([]);
          }
          return;
        }
      }
      
      // Format messages with additional display info
      const formattedMessages = userMessages.map(msg => ({
        ...msg,
        senderName: msg.senderName || "inBonaire",
        businessName: msg.businessName || "inBonaire",
        type: msg.messageType?.toLowerCase() || "message",
        priority: "normal"
      }));
      
      return res.json(formattedMessages);
    } catch (error) {
      logRouteError('Error fetching messages', error, req);
      return res.status(500).json({ error: 'Failed to fetch messages' });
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
        // Real-time: push NEW_MESSAGE event to recipient via WebSocket
        broadcastToUser(recipientId, {
          type: 'NEW_MESSAGE',
          senderId: req.user!.id,
          senderName,
          messageId: newMessage.id,
        });
        // Also notify the sender's other sessions (multi-device sync)
        broadcastToUser(req.user!.id, {
          type: 'NEW_MESSAGE',
          senderId: req.user!.id,
          recipientId,
          messageId: newMessage.id,
        });
        sendNewMessageNotification(
          recipientId,
          senderName,
          content.trim().substring(0, 100),
          `/chat?userId=${req.user!.id}`
        ).catch(err => logger.error('Failed to send message push notification:', err));
      }
      
      return res.json({ success: true, message: newMessage });
    } catch (error) {
      logRouteError('Error sending message', error, req);
      return res.status(500).json({ error: 'Failed to send message' });
    }
  });

  app.get('/api/wallet/linked-bank', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const key = `linked_bank_account_${userId}`;
      const rows = await db.select().from(platformConfig).where(eq(platformConfig.key, key)).limit(1);
      if (!rows[0]) return res.json(null);
      return res.json(JSON.parse(rows[0].value));
    } catch {
      return res.json(null);
    }
  });

  app.post('/api/wallet/link-bank', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { bankName, accountHolder, iban } = req.body;
      if (!bankName || !accountHolder || !iban) {
        return res.status(400).json({ error: 'bankName, accountHolder, and iban are required' });
      }
      const ibanClean = String(iban).replace(/\s/g, '').toUpperCase();
      if (ibanClean.length < 8) {
        return res.status(400).json({ error: 'Invalid IBAN format' });
      }
      const last4 = ibanClean.slice(-4);
      const record = { bankName: String(bankName), accountHolder: String(accountHolder), last4, linkedAt: new Date().toISOString() };
      const key = `linked_bank_account_${userId}`;
      await db.insert(platformConfig)
        .values({ key, value: JSON.stringify(record) })
        .onConflictDoUpdate({ target: platformConfig.key, set: { value: JSON.stringify(record), updatedAt: new Date() } });
      return res.json(record);
    } catch (e) {
      logger.error('link-bank error', e);
      return res.status(500).json({ error: 'Failed to link bank account' });
    }
  });

  app.delete('/api/wallet/linked-bank', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const key = `linked_bank_account_${userId}`;
      await db.delete(platformConfig).where(eq(platformConfig.key, key));
      return res.json({ success: true });
    } catch (e) {
      logger.error('unlink-bank error', e);
      return res.status(500).json({ error: 'Failed to unlink bank account' });
    }
  });

  app.post('/api/messages/image', authMiddleware, uploadLimiter, async (req, res) => {
    try {
      const recipientId = parseInt(req.body.recipientId);
      if (isNaN(recipientId)) {
        return res.status(400).json({ error: 'Valid recipientId is required' });
      }

      const file = req.files && (req.files as any).image;
      if (!file) {
        return res.status(400).json({ error: 'Image file is required' });
      }

      const imageFile = Array.isArray(file) ? file[0] : file;

      if (!imageFile.mimetype.startsWith('image/')) {
        return res.status(400).json({ error: 'File must be an image' });
      }

      const maxSize = 10 * 1024 * 1024;
      if (imageFile.size > maxSize) {
        return res.status(400).json({ error: 'Image too large (max 10MB)' });
      }

      const timestamp = Date.now();
      const ext = imageFile.name?.split('.').pop() || 'jpg';
      const fileName = `chat-images/${req.user!.id}/${timestamp}-image.${ext}`;
      const fileUrl = await uploadToFirebaseStorage(fileName, imageFile.data, imageFile.mimetype);

      const newMessage = await storage.createMessage({
        senderId: req.user!.id,
        recipientId,
        content: '📷 Image',
        messageType: 'IMAGE',
        fileUrl,
        fileSize: imageFile.size,
        fileType: imageFile.mimetype,
        isRead: false,
      });

      const sender = await storage.getUser(req.user!.id);
      const senderName = sender?.fullName || sender?.username || 'Someone';

      broadcastToUser(recipientId, {
        type: 'NEW_MESSAGE',
        senderId: req.user!.id,
        senderName,
        messageId: newMessage.id,
        messageType: 'IMAGE',
      });
      broadcastToUser(req.user!.id, {
        type: 'NEW_MESSAGE',
        senderId: req.user!.id,
        recipientId,
        messageId: newMessage.id,
        messageType: 'IMAGE',
      });
      sendNotificationToUser(
        recipientId,
        `New image from ${senderName}`,
        '📷 Image',
        `/chat?userId=${req.user!.id}`
      ).catch(err => logger.error('Failed to send image message push notification:', err));

      return res.json({ success: true, message: newMessage });
    } catch (error) {
      logRouteError('Error sending image message', error, req);
      return res.status(500).json({ error: 'Failed to send image message' });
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
      // Real-time: push NEW_MESSAGE event to recipient and sender via WebSocket
      broadcastToUser(recipientId, {
        type: 'NEW_MESSAGE',
        senderId: req.user!.id,
        senderName,
        messageId: newMessage.id,
        messageType: 'VOICE',
      });
      broadcastToUser(req.user!.id, {
        type: 'NEW_MESSAGE',
        senderId: req.user!.id,
        recipientId,
        messageId: newMessage.id,
        messageType: 'VOICE',
      });
      sendNotificationToUser(
        recipientId,
        `New voice message from ${senderName}`,
        '🎤 Voice message',
        `/chat?userId=${req.user!.id}`
      ).catch(err => logger.error('Failed to send voice message push notification:', err));

      return res.json({ success: true, message: newMessage });
    } catch (error) {
      logRouteError('Error sending voice message', error, req);
      return res.status(500).json({ error: 'Failed to send voice message' });
    }
  });

  // Mark message as read
  app.post('/api/messages/read-batch', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.some(id => typeof id !== 'number')) {
        return res.status(400).json({ error: 'ids must be an array of numbers' });
      }
      if (ids.length > 500) {
        return res.status(400).json({ error: 'ids array must not exceed 500 entries' });
      }
      // Scope update to messages where the current user is the recipient (authz guard)
      await storage.markMessagesAsReadBatch(ids, userId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error batch-marking messages as read', error, req);
      return res.status(500).json({ error: 'Failed to mark messages as read' });
    }
  });

  app.post('/api/messages/:id/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id as string);
      if (isNaN(messageId)) return res.status(400).json({ message: "Invalid ID" });
      
      // Update message status in database
      await storage.markMessageAsRead(messageId);
      
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking message as read', error, req);
      return res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  app.delete('/api/messages/conversation/:recipientId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const recipientId = parseInt(req.params.recipientId as string);
      if (isNaN(recipientId)) return res.status(400).json({ error: 'Invalid recipient ID' });

      const conversationMessages = await db.select({ id: messages.id, metadata: messages.metadata }).from(messages).where(
        or(
          and(eq(messages.senderId, userId), eq(messages.recipientId, recipientId)),
          and(eq(messages.senderId, recipientId), eq(messages.recipientId, userId))
        )
      );

      for (const msg of conversationMessages) {
        const existingMeta = (msg.metadata as Record<string, unknown>) || {};
        const deletedBy: number[] = (existingMeta.deletedBy as number[]) || [];
        if (!deletedBy.includes(userId)) {
          deletedBy.push(userId);
        }
        await db.update(messages).set({
          metadata: { ...existingMeta, deletedBy },
          ...(deletedBy.length >= 2 ? { isDeleted: true } : {}),
        }).where(eq(messages.id, msg.id));
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error clearing conversation', error, req);
      return res.status(500).json({ error: 'Failed to clear conversation' });
    }
  });

}
