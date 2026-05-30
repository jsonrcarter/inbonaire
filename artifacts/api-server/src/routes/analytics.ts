import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, walletTransactions, userNotifications,
  communityChallenges, challengeSteps, challengeParticipations, challengePrizeClaims,
  userChallengeProgress, challengeLeaderboards,
  promoCodes,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser } from "../push-notifications";
import { logSecurityEvent } from "../logger";
import { z } from "zod";
import { randomUUID, createHash } from "crypto";

export function registerAnalyticsRoutes(app: Express): void {
  // Superadmin Analytics API Routes
  app.get('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPlatformAnalytics();
        return res.json(latestAnalytics || { message: 'No analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPlatformAnalytics(start, end);
      return res.json(analytics);
    } catch (error) {
      logRouteError('Error fetching platform analytics', error, req);
      return res.status(500).json({ error: 'Failed to fetch platform analytics' });
    }
  });

  app.get('/api/superadmin/analytics/bestsellers', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getBestsellersReport(start, end);
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating bestsellers report', error, req);
      return res.status(500).json({ error: 'Failed to generate bestsellers report' });
    }
  });

  app.get('/api/superadmin/analytics/trending', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { limit } = req.query;
      const itemLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(itemLimit) || itemLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getTrendingProductsReport(itemLimit);
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating trending products report', error, req);
      return res.status(500).json({ error: 'Failed to generate trending products report' });
    }
  });

  app.get('/api/superadmin/analytics/merchant-performance', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate, limit } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      const merchantLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      if (isNaN(merchantLimit) || merchantLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getMerchantPerformanceReport(start, end, merchantLimit);
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating merchant performance report', error, req);
      return res.status(500).json({ error: 'Failed to generate merchant performance report' });
    }
  });

  app.get('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPaymentAnalytics();
        return res.json(latestAnalytics || { message: 'No payment analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPaymentAnalytics(start, end);
      return res.json(analytics);
    } catch (error) {
      logRouteError('Error fetching payment analytics', error, req);
      return res.status(500).json({ error: 'Failed to fetch payment analytics' });
    }
  });

  app.get('/api/superadmin/analytics/payment-methods', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const report = await storage.getPaymentMethodBreakdown();
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating payment method breakdown', error, req);
      return res.status(500).json({ error: 'Failed to generate payment method breakdown' });
    }
  });

  app.get('/api/superadmin/analytics/subscription-revenue', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { year } = req.query;

      if (!year) {
        return res.status(400).json({ error: 'Year parameter is required' });
      }

      const yearValue = parseInt(year as string);

      if (isNaN(yearValue)) {
        return res.status(400).json({ error: 'Invalid year format' });
      }

      const report = await storage.getSubscriptionRevenue(yearValue);
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating subscription revenue report', error, req);
      return res.status(500).json({ error: 'Failed to generate subscription revenue report' });
    }
  });

  app.get('/api/superadmin/analytics/transactions', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getTransactionReport(start, end);
      return res.json(report);
    } catch (error) {
      logRouteError('Error generating transaction report', error, req);
      return res.status(500).json({ error: 'Failed to generate transaction report' });
    }
  });

  app.post("/api/account/delete", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to delete your account" });
  }

  try {
    // Create deletion request
    await storage.requestAccountDeletion({
      userId: req.user!.id,
      status: "PENDING",
      reason: "User requested deletion"
    });

    logSecurityEvent('account.deletion_requested', {
      event: 'ACCOUNT_DELETION_REQUESTED',
      userId: req.user!.id,
      endpoint: '/api/account/delete',
      ip: req.ip,
      userAgent: req.get('user-agent') || undefined,
    });

    // Log out the user
    return req.logout((err) => {
      if (err) {
        logger.error("Error logging out during account deletion:", err);
      }
      return res.status(200).json({ message: "Account deletion process initiated" });
    });
  } catch (error) {
    logRouteError('Error initiating account deletion', error, req);
    return res.status(500).json({ message: "Failed to initiate account deletion" });
  }
});

  app.post("/api/challenges/participate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to participate in challenges" });
    }

    try {
      const { challengeId } = req.body;

      if (!challengeId) {
        return res.status(400).json({ message: "Challenge ID is required" });
      }

      const userId = req.user!.id;
      const existing = await db.select().from(challengeParticipations)
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));
      if (existing.length > 0) {
        return res.status(409).json({ message: "Already participating in this challenge", participation: existing[0] });
      }

      const [participation] = await db.insert(challengeParticipations).values({
        challengeId,
        userId,
        status: 'ACTIVE',
        progressData: {},
        submissionData: {},
        score: 0,
      }).returning();

      return res.status(201).json(participation);
    } catch (error) {
      logRouteError('Error joining challenge', error, req);
      return res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  // Leave a challenge
  app.post("/api/challenges/:id/leave", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to leave a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id as string);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid challenge ID" });
      const userId = req.user!.id;

      await db.update(challengeParticipations)
        .set({ status: 'WITHDRAWN', updatedAt: new Date() })
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));

      return res.json({ success: true, message: "Successfully left the challenge" });
    } catch (error) {
      logRouteError('Error leaving challenge', error, req);
      return res.status(500).json({ message: "Failed to leave challenge" });
    }
  });

  // Join a challenge
  app.post("/api/challenges/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id as string);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid challenge ID" });
      const userId = req.user!.id;

      const existing = await db.select().from(challengeParticipations)
        .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));
      if (existing.length > 0 && existing[0].status === 'ACTIVE') {
        return res.status(409).json({ message: "Already joined this challenge", participation: existing[0] });
      }

      let participation;
      if (existing.length > 0) {
        [participation] = await db.update(challengeParticipations)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(challengeParticipations.id, existing[0].id))
          .returning();
      } else {
        [participation] = await db.insert(challengeParticipations).values({
          challengeId,
          userId,
          status: 'ACTIVE',
          progressData: {},
          submissionData: {},
          score: 0,
        }).returning();
      }

      return res.json({ success: true, message: "Successfully joined the challenge", participation });
    } catch (error) {
      logRouteError('Error joining challenge', error, req);
      return res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  // Complete a challenge step by scanning QR code
  app.post("/api/challenges/:id/steps/:stepId/complete", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to complete challenge steps" });
    }

    try {
      const challengeId = parseInt(req.params.id as string);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const stepId = parseInt(req.params.stepId as string);
      if (isNaN(stepId)) return res.status(400).json({ message: "Invalid ID" });
      const { scannedQrData } = req.body;
      const userId = req.user!.id;

      if (!scannedQrData) {
        return res.status(400).json({ message: "QR code data is required" });
      }

      if (isNaN(challengeId) || isNaN(stepId)) {
        return res.status(400).json({ message: "Invalid challenge or step ID" });
      }

      const secret = process.env.SESSION_SECRET || 'inbonaire-challenge-secret';
      const expectedQrCode = createHash('sha256')
        .update(`INBONAIRE-CHALLENGE-${challengeId}-STEP-${stepId}-${secret}`)
        .digest('hex');

      if (scannedQrData !== expectedQrCode) {
        return res.status(400).json({ message: "Invalid QR code. Make sure you're scanning the correct step's QR code." });
      }

      const existing = await db.select().from(userChallengeProgress)
        .where(and(
          eq(userChallengeProgress.challengeId, challengeId),
          eq(userChallengeProgress.userId, userId),
          eq(userChallengeProgress.stepId, stepId)
        ));
      if (existing.length > 0) {
        return res.status(409).json({ message: "This step was already completed", progress: existing[0] });
      }

      const [progress] = await db.insert(userChallengeProgress).values({
        challengeId,
        userId,
        stepId,
        scannedQrData,
      }).returning();

      const allSteps = await db.select().from(challengeSteps).where(eq(challengeSteps.challengeId, challengeId));
      const allProgress = await db.select().from(userChallengeProgress).where(
        and(eq(userChallengeProgress.challengeId, challengeId), eq(userChallengeProgress.userId, userId))
      );

      const stepScore = allProgress.length * 100;
      try {
        const existingLb = await db.select().from(challengeLeaderboards).where(
          and(eq(challengeLeaderboards.challengeId, challengeId), eq(challengeLeaderboards.userId, userId))
        );
        if (existingLb.length > 0) {
          await db.update(challengeLeaderboards)
            .set({ score: stepScore, lastUpdated: new Date() })
            .where(eq(challengeLeaderboards.id, existingLb[0].id));
        } else {
          await db.insert(challengeLeaderboards).values({
            challengeId, userId, score: stepScore, rank: 1,
            achievementData: { stepsCompleted: allProgress.length },
          }).onConflictDoNothing();
        }
        const allEntries = await db.select().from(challengeLeaderboards)
          .where(eq(challengeLeaderboards.challengeId, challengeId))
          .orderBy(desc(challengeLeaderboards.score));
        for (let i = 0; i < allEntries.length; i++) {
          await db.update(challengeLeaderboards)
            .set({ rank: i + 1 })
            .where(eq(challengeLeaderboards.id, allEntries[i].id));
        }
      } catch (lbErr) {
        logRouteError('Error updating step leaderboard', lbErr, req);
      }

      let prizeResult: { type: string; amount?: number; promoCode?: string; claimQrCode?: string; message: string } | null = null;

      if (allProgress.length >= allSteps.length && allSteps.length > 0) {
        await db.update(challengeParticipations)
          .set({ status: 'COMPLETED', completedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(challengeParticipations.challengeId, challengeId), eq(challengeParticipations.userId, userId)));

        const completionScore = allSteps.length * 100;
        const completionAchievement = { stepsCompleted: allSteps.length, completedAt: new Date().toISOString() };
        try {
          const existingLb = await db.select().from(challengeLeaderboards).where(
            and(eq(challengeLeaderboards.challengeId, challengeId), eq(challengeLeaderboards.userId, userId))
          );
          if (existingLb.length > 0) {
            await db.update(challengeLeaderboards)
              .set({ score: completionScore, lastUpdated: new Date(), achievementData: completionAchievement })
              .where(eq(challengeLeaderboards.id, existingLb[0].id));
          } else {
            await db.insert(challengeLeaderboards).values({
              challengeId, userId, score: completionScore, rank: 1,
              achievementData: completionAchievement,
            }).onConflictDoNothing();
          }
          const allEntries = await db.select().from(challengeLeaderboards)
            .where(eq(challengeLeaderboards.challengeId, challengeId))
            .orderBy(desc(challengeLeaderboards.score));
          for (let i = 0; i < allEntries.length; i++) {
            await db.update(challengeLeaderboards)
              .set({ rank: i + 1 })
              .where(eq(challengeLeaderboards.id, allEntries[i].id));
          }
        } catch (lbErr) {
          logRouteError('Error updating challenge leaderboard', lbErr, req);
        }

        const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));

        if (challenge?.prizeType) {
          try {
            if (challenge.prizeType === 'INWALLET_CREDIT') {
              const creditAmount = parseFloat(challenge.prizeAmount || '0');
              if (creditAmount > 0) {
                const txResult = await db.transaction(async (tx) => {
                  const claimInsert = await tx.insert(challengePrizeClaims).values({
                    challengeId, userId, prizeType: 'INWALLET_CREDIT', status: 'REDEEMED',
                    prizeAmount: creditAmount.toFixed(2), claimedAt: new Date(),
                  }).onConflictDoNothing().returning();
                  if (claimInsert.length === 0) return null;

                  const [user] = await tx.select().from(users).where(eq(users.id, userId));
                  const currentBalance = parseFloat(user?.walletBalance || '0');
                  const newBalance = currentBalance + creditAmount;
                  await tx.update(users).set({ walletBalance: newBalance.toFixed(2) }).where(eq(users.id, userId));
                  const [walletTx] = await tx.insert(walletTransactions).values({
                    userId, type: 'CREDIT', amount: creditAmount.toFixed(2),
                    balanceBefore: currentBalance.toFixed(2), balanceAfter: newBalance.toFixed(2),
                    description: `Challenge prize: ${challenge.title}`,
                  }).returning();
                  await tx.update(challengePrizeClaims).set({ walletTransactionId: walletTx.id })
                    .where(eq(challengePrizeClaims.id, claimInsert[0].id));
                  return { amount: creditAmount };
                });
                if (txResult) {
                  prizeResult = { type: 'INWALLET_CREDIT', amount: creditAmount, message: `$${creditAmount.toFixed(2)} has been added to your wallet!` };
                }
              }
            } else if (challenge.prizeType === 'PROMO_CODE') {
              const code = `PRIZE-${challengeId}-${randomUUID().slice(0, 8).toUpperCase()}`;
              const discountValue = parseFloat(challenge.prizeAmount || challenge.prizeValue || '10');
              const txResult = await db.transaction(async (tx) => {
                const claimInsert = await tx.insert(challengePrizeClaims).values({
                  challengeId, userId, prizeType: 'PROMO_CODE', status: 'AWARDED',
                  prizeAmount: discountValue.toFixed(2), promoCode: code, claimedAt: new Date(),
                }).onConflictDoNothing().returning();
                if (claimInsert.length === 0) return null;

                await tx.insert(promoCodes).values({
                  businessId: challenge.businessId, code, type: 'FIXED_AMOUNT',
                  value: discountValue.toFixed(2), usageLimit: 1, perUserLimit: 1, isActive: true,
                  description: `Challenge prize: ${challenge.title}`,
                  validFrom: new Date(), validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
                });
                return { code, amount: discountValue };
              });
              if (txResult) {
                prizeResult = { type: 'PROMO_CODE', promoCode: code, amount: discountValue, message: `Your promo code: ${code}` };
              }
            } else if (challenge.prizeType === 'PHYSICAL_PRIZE') {
              const claimQr = createHash('sha256').update(`PRIZE-CLAIM-${challengeId}-${userId}-${Date.now()}`).digest('hex');
              const claimInsert = await db.insert(challengePrizeClaims).values({
                challengeId, userId, prizeType: 'PHYSICAL_PRIZE', status: 'AWARDED',
                prizeAmount: challenge.prizeValue || null, claimQrCode: claimQr,
              }).onConflictDoNothing().returning();

              if (claimInsert.length > 0) {
                prizeResult = { type: 'PHYSICAL_PRIZE', claimQrCode: claimQr, message: 'Show the QR code to the business to claim your prize!' };
              }
            }

            if (prizeResult) {
              try {
                await db.insert(userNotifications).values({
                  userId,
                  senderName: 'inBonaire',
                  type: 'success',
                  icon: 'trophy',
                  details: `Congratulations! You completed "${challenge.title}" and earned a prize!`,
                  deepLink: `/challenges/${challengeId}`,
                  isRead: false,
                });
              } catch {}
            }
          } catch (prizeError) {
            logRouteError('Error fulfilling challenge prize', prizeError, req);
          }
        }
      }

      return res.json({ 
        success: true, 
        message: prizeResult ? "Challenge completed! Prize awarded!" : "Step completed successfully! Great progress!",
        progress,
        challengeCompleted: allProgress.length >= allSteps.length && allSteps.length > 0,
        prizeResult,
      });
    } catch (error) {
      logRouteError('Error completing challenge step', error, req);
      return res.status(500).json({ message: "Failed to complete step" });
    }
  });

  app.get("/api/challenges/:id/steps", async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id as string);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));
      if (!challenge) {
        return res.status(404).json({ message: "Challenge not found" });
      }
      const steps = await db.select().from(challengeSteps).where(eq(challengeSteps.challengeId, challengeId)).orderBy(challengeSteps.stepNumber);
      return res.json(steps);
    } catch (error) {
      logRouteError('Error fetching challenge steps', error, req);
      return res.status(500).json({ message: "Failed to fetch challenge steps" });
    }
  });

  // Get user's progress for a challenge
  app.get("/api/challenges/:id/progress", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view progress" });
    }

    try {
      const challengeId = parseInt(req.params.id as string);
      if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
      const userId = req.user!.id;
      const participation = await storage.getChallengeParticipation(challengeId, userId);
      const progressRecords = await storage.getUserChallengeProgress(challengeId, userId);
      const completedSteps = progressRecords.map((p: any) => p.stepId);
      if (participation) {
        return res.json({
          ...participation,
          completedSteps,
          joinedAt: participation.createdAt,
          completedAt: participation.completedAt || null
        });
      } else {
        return res.json({ challengeId, userId, completedSteps: [], joinedAt: null, completedAt: null });
      }
    } catch (error) {
      logRouteError('Error fetching challenge progress', error, req);
      return res.status(500).json({ message: "Failed to fetch progress" });
    }
  });
}
