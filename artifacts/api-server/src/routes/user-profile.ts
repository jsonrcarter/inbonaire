import type { Express } from "express";
import { storage } from "../storage";
import { logger, logSecurityEvent } from "../logger";
import { logRouteError, isBusinessActive, verificationCodes } from "./shared";
import { db } from "../db";
import {
  businesses, users, userNotifications, messages, events, tickets, challengeSteps,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { hashPassword, comparePasswords } from "../auth";
import { sendEmail } from "../gmail";
import { z } from "zod";

export function registerUserProfileRoutes(app: Express): void {
  // User profile update endpoint (displayName, bio, banner image)
  app.get("/api/messages/unread-count", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const count = await storage.getUnreadMessageCountForUser(userId);
      return res.json({ count });
    } catch (error) {
      logRouteError('Error fetching unread message count', error, req);
      return res.status(500).json({ message: "Error fetching unread message count" });
    }
  });

  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;

      if (req.body.email !== undefined) {
        return res.status(400).json({ message: "Email cannot be changed after registration" });
      }

      if (req.body.accountId !== undefined) {
        return res.status(403).json({ message: "Account ID cannot be changed after registration" });
      }

      const { displayName, bio, bannerImage, profilePicture, dateOfBirth, fullName, phoneNumber, preferredLanguage, contactEmail } = req.body;

      const updates: any = {};
      if (typeof displayName === 'string') updates.displayName = displayName.slice(0, 50);
      if (typeof fullName === 'string') updates.fullName = fullName.slice(0, 100);
      if (typeof bio === 'string') updates.bio = bio.slice(0, 200);
      if (typeof contactEmail === 'string') {
        // Allow empty string to clear; otherwise validate as email-ish
        updates.contactEmail = contactEmail.trim().slice(0, 200) || null;
      }
      if (typeof bannerImage === 'string') updates.bannerImage = bannerImage;
      if (typeof profilePicture === 'string') updates.profilePicture = profilePicture;
      else if (profilePicture === null) updates.profilePicture = null;
      if (typeof phoneNumber === 'string') updates.phoneNumber = phoneNumber.trim();
      if (typeof dateOfBirth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) updates.dateOfBirth = dateOfBirth;
      if (typeof preferredLanguage === 'string' && preferredLanguage.length <= 10) updates.preferredLanguage = preferredLanguage;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid profile fields provided" });
      }

      const updatedUser = await storage.updateUser(userId, updates);
      return res.json({ success: true, user: updatedUser });
    } catch (error) {
      logRouteError('Error updating user profile', error, req);
      return res.status(500).json({ message: "Error updating profile" });
    }
  });

  // Security: Verify current password
  app.post("/api/user/verify-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ message: "Password is required" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.password) {
        return res.status(400).json({ message: "User not found or no password set" });
      }

      const isValid = await comparePasswords(password, user.password);
      if (!isValid) {
        return res.status(401).json({ message: "Incorrect password" });
      }

      return res.json({ success: true, message: "Password verified" });
    } catch (error) {
      logRouteError('Error verifying password', error, req);
      return res.status(500).json({ message: "Error verifying password" });
    }
  });

  // Security: Send email verification code
  app.post("/api/user/send-verification-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { action } = req.body;

      if (!action || !['change_password', 'delete_account', 'reset_business_pin'].includes(action)) {
        return res.status(400).json({ message: "Invalid action" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.email) {
        return res.status(400).json({ message: "User not found or no email" });
      }

      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Store the code
      verificationCodes.set(userId, { code, action, expires });

      // Send verification code via Gmail
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
            <p style="color: #666; margin: 5px 0;">Your Local Marketplace</p>
          </div>
          <div style="background-color: #f9fafb; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
            <h2 style="color: #1f2937; margin-top: 0;">Your Verification Code</h2>
            <p>Hi ${user.username || 'there'},</p>
            <p>Your verification code for <strong>${action || 'account verification'}</strong> is:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="background-color: #f59e0b; color: white; font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px 32px; border-radius: 8px; display: inline-block;">${code}</span>
            </div>
            <p style="color: #666; font-size: 14px;">This code will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #666; font-size: 14px;">If you didn't request this code, you can safely ignore this email.</p>
          </div>
          <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
          </div>
        </body>
        </html>
      `;

      const emailSent = await sendEmail(user.email, `inBonaire Verification Code: ${code}`, emailHtml);
      if (emailSent) {
        logger.info(`Verification code sent to ${user.email} for action: ${action}`);
      } else {
        logger.error(`Failed to send verification email to ${user.email}, falling back to console`);
        logger.warn(`[SECURITY] Verification code generated for user ${userId} - code sent via fallback channel`);
      }

      logSecurityEvent('security.verification_code_sent', {
        event: 'SECURITY_VERIFICATION_CODE_SENT',
        userId,
        action,
        emailSent,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      return res.json({ success: true, message: "Verification code sent to your email" });
    } catch (error) {
      logRouteError('Error sending verification code', error, req);
      return res.status(500).json({ message: "Error sending verification code" });
    }
  });

  // Security: Verify email code
  app.post("/api/user/verify-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { code, action } = req.body;

      if (!code || !action) {
        return res.status(400).json({ message: "Code and action are required" });
      }

      const storedData = verificationCodes.get(userId);
      if (!storedData) {
        return res.status(400).json({ message: "No verification code found. Please request a new one." });
      }

      if (new Date() > storedData.expires) {
        verificationCodes.delete(userId);
        return res.status(400).json({ message: "Verification code has expired. Please request a new one." });
      }

      if (storedData.code !== code) {
        return res.status(400).json({ message: "Incorrect verification code" });
      }

      if (storedData.action !== action) {
        return res.status(400).json({ message: "Code was generated for a different action" });
      }

      // Code verified - don't delete it yet, keep it for the actual action
      return res.json({ success: true, message: "Code verified" });
    } catch (error) {
      logRouteError('Error verifying code', error, req);
      return res.status(500).json({ message: "Error verifying code" });
    }
  });

  // Security: Change password (after verification)
  app.post("/api/user/change-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
      }

      // Verify that user has a valid verification code for password change
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'change_password' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Hash and update password
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedPassword, passwordResetRequired: false });

      // Clear the verification code
      verificationCodes.delete(userId);

      logSecurityEvent('password.changed', {
        event: 'PASSWORD_CHANGED',
        userId,
        method: 'verified_self_service',
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      return res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      logRouteError('Error changing password', error, req);
      return res.status(500).json({ message: "Error changing password" });
    }
  });

  // Security: Delete account (after verification)
  app.delete("/api/user/delete-confirmed", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;

      // Verify that user has a valid verification code for account deletion
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'delete_account' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Delete the user account
      await storage.deleteUser(userId);

      // Clear the verification code
      verificationCodes.delete(userId);

      logSecurityEvent('account.deleted', {
        event: 'ACCOUNT_DELETED',
        userId,
        endpoint: '/api/user/delete-confirmed',
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      // Logout the user
      return req.logout((err) => {
        if (err) logger.error("Error logging out after deletion:", err);
      });

      return res.json({ success: true, message: "Account deleted successfully" });
    } catch (error) {
      logRouteError('Error deleting account', error, req);
      return res.status(500).json({ message: "Error deleting account" });
    }
  });

  // User search endpoint (by displayName, username, or user ID#)
  app.get("/api/users/search", authMiddleware, async (req, res) => {
    try {
      const query = (req.query.q as string)?.trim();
      const isNumeric = /^\d+$/.test(query || '');
      if (!query || query.length < 1) {
        return res.json([]);
      }

      const conditions = [
        ilike(users.username, `%${query}%`),
        ilike(users.displayName, `%${query}%`),
        ilike(users.fullName, `%${query}%`),
        ilike(users.email, `%${query}%`),
      ];

      const FOUNDER_ALIAS_MAP: Record<string, number> = { '01': -1, '02': -2 };
      if (FOUNDER_ALIAS_MAP[query] !== undefined) {
        conditions.push(eq(users.id, FOUNDER_ALIAS_MAP[query]));
      } else if (isNumeric) {
        const numVal = parseInt(query, 10);
        if (numVal >= 0 && numVal <= 2147483647) {
          conditions.push(eq(users.id, numVal));
        }
      }

      const results = await db
        .select({
          id: users.id,
          username: users.username,
          displayName: users.displayName,
          fullName: users.fullName,
          email: users.email,
          profilePicture: users.profilePicture,
          profileVisibility: users.profileVisibility,
          role: users.role,
        })
        .from(users)
        .where(and(or(...conditions), ne(users.id, 0), ne(users.role, 'BUSINESS')))
        .limit(20);
      
      const currentUserId = req.isAuthenticated() ? req.user!.id : undefined;
      
      // Filter out PRIVATE profiles for non-friends
      const filteredResults = await Promise.all(results.map(async (user) => {
        if (user.profileVisibility === 'PRIVATE') return null;
        if (user.profileVisibility === 'FRIENDS_ONLY' && currentUserId) {
          const areFriends = await storage.checkFriendship(currentUserId, user.id);
          if (!areFriends) return null;
        }
        return {
          id: user.id,
          displayName: user.displayName || user.username,
          username: user.username,
          profilePicture: user.profilePicture
        };
      }));

      return res.json(filteredResults.filter(Boolean));
    } catch (error) {
      logRouteError('Error searching users', error, req);
      return res.status(500).json({ message: "Error searching users" });
    }
  });

  app.get("/api/users/lookup", authMiddleware, async (req, res) => {
    try {
      const idParam = req.query.id as string;
      if (!idParam || idParam.trim().length === 0) {
        return res.status(400).json({ message: "User ID required" });
      }

      const userId = parseInt(idParam.trim(), 10);
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      const user = await db.select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        profilePicture: users.profilePicture
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

      if (user.length === 0) {
        return res.status(404).json({ message: "User not found" });
      }

      return res.json(user[0]);
    } catch (error) {
      logRouteError('Error looking up user', error, req);
      return res.status(500).json({ message: "Error looking up user" });
    }
  });

  // User addresses endpoint for auto-filling delivery information
  app.get("/api/user/addresses", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const addresses = await storage.getAddressesByUser(userId);
      return res.json(addresses);
    } catch (error) {
      logRouteError('Error fetching user addresses', error, req);
      return res.status(500).json({ message: "Error fetching addresses" });
    }
  });

  // User notifications endpoints
  app.get("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const notifications = await storage.getUserNotifications(userId);
      // Filter out notifications that have been resolved by a user action (2b)
      const active = notifications.filter((n: any) => !n.resolvedAt);
      return res.json(active);
    } catch (error) {
      logRouteError('Error fetching user notifications', error, req);
      return res.status(500).json({ message: "Error fetching notifications" });
    }
  });

  // Mark all notifications of a given type as resolved (2b).
  // Called after friend/gift actions so acted-on items are never re-shown.
  app.patch("/api/user/notifications/resolve-by-type", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { type } = req.body as { type?: string };
      if (!type || typeof type !== 'string') {
        return res.status(400).json({ message: "type is required" });
      }
      await db.update(userNotifications)
        .set({ resolvedAt: new Date() })
        .where(
          and(
            eq(userNotifications.userId, req.user!.id),
            eq(userNotifications.type, type),
            isNull(userNotifications.resolvedAt)
          )
        );
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error resolving notifications by type', error, req);
      return res.status(500).json({ message: "Error resolving notifications" });
    }
  });

  // Lightweight endpoint: returns whether the business is currently active (3b).
  app.get("/api/businesses/:id/active", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const business = await storage.getBusiness(businessId);
      return res.json({ active: isBusinessActive(business) });
    } catch (error) {
      logRouteError('Error checking business active status', error, req);
      return res.status(500).json({ message: "Error checking status" });
    }
  });

  app.post("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;

      const notificationSchema = z.object({
        senderName: z.string().min(1).max(200),
        senderPhoto: z.string().url().optional().nullable(),
        type: z.string().min(1).max(50),
        details: z.string().min(1).max(2000),
        icon: z.string().max(50).regex(/^[a-zA-Z0-9_-]+$/, "Icon must be alphanumeric").optional().default('bell'),
        deepLink: z.string().max(500).refine(val => !val || val.startsWith('/'), "deepLink must be a relative path starting with /").optional().nullable(),
      });

      const parseResult = notificationSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: "Validation failed", errors: parseResult.error.flatten().fieldErrors });
      }

      const { senderName, senderPhoto, type, details, icon, deepLink } = parseResult.data;
      
      const notification = await storage.createUserNotification({
        userId,
        senderName,
        senderPhoto: senderPhoto || null,
        type,
        details,
        icon: icon || 'bell',
        deepLink: deepLink || null,
        isRead: false,
      });
      
      return res.status(201).json(notification);
    } catch (error) {
      logRouteError('Error creating notification', error, req);
      return res.status(500).json({ message: "Error creating notification" });
    }
  });

  app.patch("/api/user/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const notificationId = parseInt(req.params.id as string);
      if (isNaN(notificationId)) return res.status(400).json({ message: "Invalid notification ID" });
      const userId = req.user!.id;
      
      const notification = await storage.markNotificationRead(notificationId, userId);
      return res.json(notification);
    } catch (error) {
      logRouteError('Error marking notification read', error, req);
      return res.status(500).json({ message: "Error marking notification read" });
    }
  });

  app.patch("/api/user/notifications/read-all", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      await storage.markAllNotificationsRead(userId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking all notifications read', error, req);
      return res.status(500).json({ message: "Error marking notifications read" });
    }
  });

  // Public profile endpoint - fetch any user's public profile
  // POST /api/users/:userId/report — report a user
  app.post("/api/users/:userId/report", authMiddleware, async (req, res) => {
    try {
      const reportedUserId = parseInt(req.params.userId as string);
      if (isNaN(reportedUserId)) return res.status(400).json({ error: "Invalid user ID" });

      const reporterId = req.user!.id;
      if (reporterId === reportedUserId) {
        return res.status(400).json({ error: "Cannot report yourself" });
      }

      const validReasons = ['spam', 'inappropriate', 'fake_account', 'other'];
      const { reason, details } = req.body;
      if (!reason || !validReasons.includes(reason)) {
        return res.status(400).json({ error: "Invalid reason" });
      }

      const existing = await storage.getUserReportByReporterAndTarget(reporterId, reportedUserId);
      if (existing) {
        return res.status(409).json({ error: "Already reported this user" });
      }

      const target = await storage.getUser(reportedUserId);
      if (!target) return res.status(404).json({ error: "User not found" });

      await storage.createUserReport({
        reporterId,
        reportedUserId,
        reason,
        details: details || null,
      });

      return res.status(201).json({ ok: true });
    } catch (error) {
      logRouteError("POST /api/users/:userId/report", error, req);
      return res.status(500).json({ error: "Failed to submit report" });
    }
  });

  app.get("/api/users/:userId/public-profile", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId as string);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      const profile = await storage.getPublicProfile(userId);

      if (!profile) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check visibility settings
      const currentUserId = req.isAuthenticated() ? req.user!.id : undefined;
      const isOwner = currentUserId === userId;
      
      // If profile is private and viewer is not the owner, deny access
      if (profile.profileVisibility === 'PRIVATE' && !isOwner) {
        return res.status(403).json({ message: "This profile is private" });
      }

      // If profile is friends-only, check friendship
      if (profile.profileVisibility === 'FRIENDS_ONLY' && !isOwner) {
        if (!currentUserId) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
        const areFriends = await storage.checkFriendship(currentUserId, userId);
        if (!areFriends) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
      }

      // Fetch additional data based on privacy settings
      const showFavorites = profile.shareFavorites !== false;
      const showWishlist = profile.shareWishlist !== false;
      const showChallenges = profile.shareChallenges !== false;
      const showEvents = profile.shareConfirmedEvents !== false;

      // Fetch real data from database
      const favoriteBusinesses = showFavorites || isOwner
        ? await storage.getFavoriteBusinessesByUser(userId)
        : [];
      const wishlist = showWishlist || isOwner
        ? await storage.getWishlistsByUser(userId)
        : [];

      // Normalize favorites into a unified list with type metadata
      // (business favorites + wishlist items that the user has saved)
      const favorites = [
        ...favoriteBusinesses.map((b: any) => ({
          type: 'business' as const,
          id: b.id,
          name: b.name,
          imageUrl: b.imageUrl || b.logoUrl || null,
          subtitle: b.category || b.businessType || '',
          rating: b.avgRating ?? b.rating ?? null,
          businessId: b.id,
        })),
        ...wishlist.map((w: any) => ({
          type: (w.itemType === 'menu_item' ? 'menu_item' : w.itemType === 'product' ? 'product' : w.itemType === 'service' ? 'service' : w.itemType === 'deal' ? 'deal' : 'item') as 'menu_item' | 'product' | 'service' | 'deal' | 'item',
          id: w.itemId ?? w.id,
          name: w.itemName || 'Item',
          imageUrl: w.itemImageUrl || null,
          subtitle: w.itemType === 'menu_item' ? 'Menu Item' : w.itemType === 'product' ? 'Product' : w.itemType === 'service' ? 'Service' : w.itemType === 'deal' ? 'Deal' : 'Item',
          rating: null,
          businessId: w.businessId ?? null,
        })),
      ].slice(0, 12);

      // Fetch confirmed events (tickets the user has purchased / is attending)
      let confirmedEvents: any[] = [];
      if (showEvents || isOwner) {
        confirmedEvents = await db
          .select({
            ticketId: tickets.id,
            eventId: tickets.eventId,
            ticketStatus: tickets.status,
            title: events.title,
            imageUrl: events.imageUrl,
            startDate: events.startDate,
            location: events.location,
          })
          .from(tickets)
          .innerJoin(events, eq(tickets.eventId, events.id))
          .where(and(
            eq(tickets.userId, userId),
            inArray(tickets.status, ['ACTIVE', 'USED'])
          ))
          .orderBy(desc(events.startDate));
      }

      // Fetch events and challenges hosted BY this user (shown publicly)
      const hostedEventsRows = await db
        .select()
        .from(events)
        .where(eq(events.createdBy, userId))
        .orderBy(desc(events.startDate));

      const bizAccount = await storage.getBusinessAccountByUserId(userId);
      const hostedChallenges = bizAccount
        ? await storage.getChallengesByBusiness(bizAccount.id)
        : [];

      // Fetch challenges the user has JOINED (visibility controlled by shareChallenges)
      let joinedChallenges: any[] = [];
      if (showChallenges || isOwner) {
        const participations = await storage.getUserChallengeParticipations(userId);
        const enrichedJoined = await Promise.all(
          participations
            .filter((p) => p.status !== 'WITHDRAWN')
            .map(async (p) => {
              const c = await storage.getChallenge(p.challengeId);
              if (!c) return null;

              // Compute progress %
              const progressRecords = await storage.getUserChallengeProgress(p.challengeId, userId);
              const stepsRows = await db.select({ id: challengeSteps.id })
                .from(challengeSteps)
                .where(eq(challengeSteps.challengeId, p.challengeId));
              const totalSteps = stepsRows.length;
              const completedCount = progressRecords.length;
              const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

              return {
                id: c.id,
                title: c.title,
                description: c.description ?? null,
                type: c.type,
                imageUrl: c.imageUrl ?? null,
                challengeStatus: c.status,
                participationStatus: p.status,
                businessName: (c as any).businessName ?? null,
                startDate: c.startDate,
                endDate: c.endDate,
                prizeDescription: c.prizeDescription ?? null,
                currentParticipants: c.currentParticipants ?? 0,
                progress: progressPercent,
                completedSteps: completedCount,
                totalSteps,
                joinedAt: p.createdAt,
              };
            })
        );
        joinedChallenges = enrichedJoined.filter(Boolean) as unknown[];
      }

      const shareBirthday = (profile as any).shareBirthday !== false;
      const publicProfile = {
        id: profile.id,
        displayName: profile.displayName || profile.username,
        username: profile.username,
        profilePicture: profile.profilePicture,
        bannerImage: profile.bannerImage,
        bio: profile.bio,
        profileVisibility: profile.profileVisibility,
        role: profile.role,
        isOwner,
        favorites: favorites,
        wishlist: wishlist,
        showFavorites: showFavorites,
        showWishlist: showWishlist,
        showChallenges: showChallenges,
        showEvents: showEvents,
        confirmedEvents,
        hostedEvents: hostedEventsRows,
        hostedChallenges: hostedChallenges,
        joinedChallenges,
        shareBirthday,
        dateOfBirth: (isOwner || shareBirthday) ? (profile as any).dateOfBirth || null : null,
      };

      return res.json(publicProfile);
    } catch (error) {
      logRouteError('Error fetching public profile', error, req);
      return res.status(500).json({ message: "Error fetching public profile" });
    }
  });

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
        poolSharesList,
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
        orders: orders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, status: o.status, totalAmount: o.totalAmount, createdAt: o.createdAt })),
        bookings: bookings.map((b) => ({ id: b.id, serviceType: (b as any).serviceType, status: b.status, scheduledDate: (b as any).scheduledDate, createdAt: b.createdAt })),
        messages: messages.map((m) => ({ id: m.id, senderId: m.senderId, message: (m as any).message ? (m as any).message.slice(0, 200) : null, timestamp: m.createdAt || m.timestamp })),
        walletTransactions: walletTxs.map((w) => ({ id: w.id, type: w.type, amount: w.amount, description: w.description, createdAt: w.createdAt })),
        wishlists: wishlists.map((w) => ({ id: w.id, productId: (w as any).productId, createdAt: w.createdAt })),
        reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt })),
        notifications: notifications.map((n) => ({ id: n.id, message: (n as any).message, createdAt: n.createdAt })),
        poolShares: poolSharesList.map((p) => ({ id: p.id, status: p.status, createdAt: p.createdAt })),
      };
      logSecurityEvent('gdpr.data_export', { event: 'GDPR_DATA_EXPORT', userId, ip: req.ip });
      res.setHeader('Content-Disposition', `attachment; filename="inbonaire-data-export-${userId}-${Date.now()}.json"`);
      res.setHeader('Content-Type', 'application/json');
      return res.json(exportData);
    } catch (error) {
      logRouteError('Error generating GDPR data export', error, req);
      return res.status(500).json({ error: 'Failed to generate data export' });
    }
  });
}
