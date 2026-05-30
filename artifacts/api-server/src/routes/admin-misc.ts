import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware, rbacMiddleware } from "../rbac";
import {
  businesses, newOrders, menuItems, menuCategories, products as productsTable,
  inventoryItems, reviews, businessLocations, supportTickets, userFeedback,
  eventAttendees, events, eventPhotos, knowledgeBaseArticles, friendships,
  walletTransactions, users, payouts, securityAuditLogs,
} from "@workspace/db";
import { eq, and, inArray, or, gte, lte, desc, sql } from "drizzle-orm";
import { logger } from "../logger";
import { safeErrorMessage } from "../utils/errors";
import { sendPayoutSettlementEmail } from "../gmail";
import { getPlatformFeePercent } from "../shared/pricing";
import { logRouteError } from "./shared";

export function registerAdminMiscRoutes(app: Express): void {
app.post('/api/inbonaire/feedback', async (req, res) => {
  try {
    const { accountName, profileId, message } = req.body;
    if (!message || typeof message !== 'string' || message.trim().length < 5) {
      return res.status(400).json({ message: 'Message must be at least 5 characters' });
    }
    if (!accountName && !profileId) {
      return res.status(400).json({ message: 'Account name or profile ID is required' });
    }

    const senderLabel = accountName || `Profile #${profileId}`;

    const notificationDetails = `Visitor Feedback from ${senderLabel}: ${message}`;

    // Notify inBonaire_Support via in-app notification
    const supportUser = await storage.getUserByUsername('inBonaire_Support');
    if (supportUser) {
      await storage.createUserNotification({
        userId: supportUser.id,
        senderName: senderLabel,
        type: 'info',
        details: notificationDetails,
        icon: 'bell',
        isRead: false,
      });
    }

    // Also notify the inBonaire brand account
    const inBonaireUser = await storage.getUserByEmail('info@inbonaire.com');
    if (inBonaireUser) {
      await storage.createUserNotification({
        userId: inBonaireUser.id,
        senderName: senderLabel,
        type: 'info',
        details: notificationDetails,
        icon: 'bell',
        isRead: false,
      });
    }

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to submit feedback' });
  }
});

// POST /api/admin/cleanup-mock — remove mock/test data from production DB
// (superadmin-only; requires explicit confirmation key)
app.post('/api/admin/cleanup-mock', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
    return res.status(403).json({ message: 'Admin access required' }); return;
  }
  const { confirmKey } = req.body;
  if (confirmKey !== 'cleanup-2026-mock-data') {
    return res.status(400).json({ message: 'Invalid confirmation key' }); return;
  }
  try {
    const deleted = {
      testUsers: 0,
      testBusinesses: 0,
      testOrders: 0,
      testEvents: 0,
    };

    // Resolve test records by stable identifiers (email / name / title) — never hardcoded IDs
    const TEST_USER_EMAILS = ['testuser@kjnjkn.com', 'testsgop@mail.com'];
    const TEST_BUSINESS_NAMES = ['Test S', 'Testfood'];
    const TEST_EVENT_TITLE = 'Test event by inb';

    const testUserRows = await db.select({ id: users.id })
      .from(users)
      .where(inArray(users.email, TEST_USER_EMAILS));
    const testUserIds = testUserRows.map(r => r.id);

    const testBizRows = await db.select({ id: businesses.id })
      .from(businesses)
      .where(inArray(businesses.name, TEST_BUSINESS_NAMES));
    const testBizIds = testBizRows.map(r => r.id);

    const testEventRows = await db.select({ id: events.id })
      .from(events)
      .where(eq(events.title, TEST_EVENT_TITLE));
    const testEventIds = testEventRows.map(r => r.id);

    // --- Test event cleanup ---
    if (testEventIds.length > 0) {
      await db.delete(eventAttendees).where(inArray(eventAttendees.eventId, testEventIds));
      await db.delete(eventPhotos).where(inArray(eventPhotos.eventId, testEventIds));
      const eventRes = await db.delete(events).where(inArray(events.id, testEventIds)).returning();
      deleted.testEvents = eventRes.length;
    }

    // --- Test business cleanup ---
    // Remove child records first to avoid FK constraint violations
    if (testBizIds.length > 0) {
      const orderRes = await db.delete(newOrders).where(inArray(newOrders.businessId, testBizIds)).returning();
      deleted.testOrders = orderRes.length;
      await db.delete(menuItems).where(inArray(menuItems.businessId, testBizIds));
      await db.delete(menuCategories).where(inArray(menuCategories.businessId, testBizIds));
      await db.delete(productsTable).where(inArray(productsTable.businessId, testBizIds));
      await db.delete(inventoryItems).where(inArray(inventoryItems.businessId, testBizIds));
      await db.delete(reviews).where(inArray(reviews.businessId, testBizIds));
      await db.delete(businessLocations).where(inArray(businessLocations.businessId, testBizIds));
      const bizRes = await db.delete(businesses).where(inArray(businesses.id, testBizIds)).returning();
      deleted.testBusinesses = bizRes.length;
    }

    // --- Test user cleanup ---
    if (testUserIds.length > 0) {
      await db.delete(supportTickets).where(inArray(supportTickets.userId, testUserIds));
      await db.delete(userFeedback).where(inArray(userFeedback.userId, testUserIds));
      await db.delete(eventAttendees).where(inArray(eventAttendees.userId, testUserIds));
      await db.delete(knowledgeBaseArticles).where(inArray(knowledgeBaseArticles.authorId, testUserIds));
      await db.delete(walletTransactions).where(inArray(walletTransactions.userId, testUserIds));
      await db.delete(friendships).where(
        or(inArray(friendships.requesterId, testUserIds), inArray(friendships.addresseeId, testUserIds))
      );
      const userRes = await db.delete(users).where(inArray(users.id, testUserIds)).returning();
      deleted.testUsers = userRes.length;
    }

    return res.json({
      success: true,
      message: 'Mock data cleanup complete',
      deleted,
      resolved: {
        userIds: testUserIds,
        businessIds: testBizIds,
        eventIds: testEventIds,
      },
      summary: `Removed ${deleted.testUsers} test users, ${deleted.testBusinesses} test businesses, ${deleted.testOrders} related orders, ${deleted.testEvents} test events.`
    });
  } catch (error) {
    logRouteError('Error cleaning mock data', error, req);
    return res.status(500).json({ message: 'Failed to clean mock data' });
  }
});

// =====================================================
// PAYOUT & SETTLEMENT TRACKING
// =====================================================

// Set per-business platform fee rate override (SUPERADMIN only)
app.patch('/api/admin/businesses/:id/platform-fee-rate', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const businessId = parseInt(req.params.id as string);
    if (isNaN(businessId)) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid business ID' });
    const { platformFeeRate } = req.body;
    if (platformFeeRate === null || platformFeeRate === undefined) {
      await db.update(businesses).set({ platformFeeRate: null }).where(eq(businesses.id, businessId));
      return res.json({ success: true, platformFeeRate: null });
    }
    const rate = parseFloat(String(platformFeeRate));
    if (isNaN(rate) || rate < 0 || rate > 1) {
      return res.status(400).json({ error: 'INVALID_RATE', message: 'platformFeeRate must be between 0 and 1 (e.g. 0.035 = 3.5%)' });
    }
    await db.update(businesses).set({ platformFeeRate: rate.toFixed(4) }).where(eq(businesses.id, businessId));
    return res.json({ success: true, platformFeeRate: rate });
  } catch (error) {
    logRouteError('Error setting business platform fee rate', error, req);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to update fee rate' });
  }
});

// Calculate and create a payout period for a business (SUPERADMIN only)
app.post('/api/admin/businesses/:id/payouts/calculate', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const businessId = parseInt(req.params.id as string);
    if (isNaN(businessId)) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid business ID' });
    const { periodStart, periodEnd } = req.body;
    if (!periodStart || !periodEnd) {
      return res.status(400).json({ error: 'MISSING_PARAMS', message: 'periodStart and periodEnd are required' });
    }
    const start = new Date(periodStart);
    const end = new Date(periodEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ error: 'INVALID_DATES', message: 'Invalid period dates' });
    }

    const [biz] = await db.select().from(businesses).where(eq(businesses.id, businessId));
    if (!biz) return res.status(404).json({ error: 'NOT_FOUND', message: 'Business not found' });

    const alreadyPaidIds = await storage.getPendingPayoutOrderIds(businessId);

    const periodOrders = await db.select({
      id: newOrders.id,
      subtotal: newOrders.subtotal,
    }).from(newOrders).where(
      and(
        eq(newOrders.businessId, businessId),
        eq(newOrders.status, 'COMPLETED'),
        gte(newOrders.createdAt, start),
        lte(newOrders.createdAt, end),
      )
    );

    const eligibleOrders = periodOrders.filter(o => !alreadyPaidIds.includes(o.id));
    if (eligibleOrders.length === 0) {
      return res.status(400).json({ error: 'NO_ORDERS', message: 'No eligible completed orders in this period' });
    }

    const grossAmount = eligibleOrders.reduce((s, o) => s + parseFloat(String(o.subtotal || 0)), 0);
    const feeRate = biz.platformFeeRate != null
      ? parseFloat(String(biz.platformFeeRate))
      : getPlatformFeePercent(grossAmount) / 100;
    const platformFeeAmount = grossAmount * feeRate;
    const netAmount = grossAmount - platformFeeAmount;
    const orderIds = eligibleOrders.map(o => o.id);

    const payout = await storage.createPayout({
      businessId,
      periodStart: start,
      periodEnd: end,
      grossAmount: grossAmount.toFixed(2),
      platformFeeAmount: platformFeeAmount.toFixed(2),
      platformFeeRate: feeRate.toFixed(4),
      netAmount: netAmount.toFixed(2),
      orderIds,
      orderCount: orderIds.length,
      status: 'PENDING',
    });

    return res.json({ success: true, payout });
  } catch (error) {
    logRouteError('Error calculating payout', error, req);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to calculate payout' });
  }
});

// List payouts for a business (SUPERADMIN only)
app.get('/api/admin/businesses/:id/payouts', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const businessId = parseInt(req.params.id as string);
    if (isNaN(businessId)) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid business ID' });
    const payoutList = await storage.getPayouts(businessId);
    const [biz] = await db.select({
      id: businesses.id,
      name: businesses.name,
      email: businesses.email,
      platformFeeRate: businesses.platformFeeRate,
    }).from(businesses).where(eq(businesses.id, businessId));
    return res.json({ payouts: payoutList, business: biz || null });
  } catch (error) {
    logRouteError('Error listing payouts', error, req);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to list payouts' });
  }
});

// Mark a payout as paid and send settlement email (SUPERADMIN only)
app.patch('/api/admin/payouts/:id', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const payoutId = parseInt(req.params.id as string);
    if (isNaN(payoutId)) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid payout ID' });
    const existing = await storage.getPayout(payoutId);
    if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'Payout not found' });
    const { status, referenceNote } = req.body;
    if (!status || !['PENDING', 'PAID', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'INVALID_STATUS', message: 'status must be PENDING, PAID, or CANCELLED' });
    }
    const updateData: any = { status, referenceNote: referenceNote ?? existing.referenceNote };
    if (status === 'PAID' && existing.status !== 'PAID') {
      updateData.paidAt = new Date();
    }
    const updated = await storage.updatePayout(payoutId, updateData);

    if (status === 'PAID' && existing.status !== 'PAID') {
      try {
        const [biz] = await db.select({ name: businesses.name, email: businesses.email })
          .from(businesses).where(eq(businesses.id, existing.businessId));
        if (biz?.email) {
          await sendPayoutSettlementEmail(biz.email, {
            id: updated.id,
            periodStart: updated.periodStart,
            periodEnd: updated.periodEnd,
            grossAmount: updated.grossAmount,
            platformFeeAmount: updated.platformFeeAmount,
            platformFeeRate: updated.platformFeeRate,
            netAmount: updated.netAmount,
            orderCount: updated.orderCount,
            referenceNote: updated.referenceNote,
            paidAt: updated.paidAt,
          }, biz.name);
        }
      } catch (emailErr) {
        logger.warn('Failed to send payout settlement email', { payoutId, error: safeErrorMessage(emailErr) });
      }
    }

    return res.json({ success: true, payout: updated });
  } catch (error) {
    logRouteError('Error updating payout', error, req);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to update payout' });
  }
});

// Merchant view: list payouts for own business
app.get('/api/business/payouts/:businessId', authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid business ID' });

    const isAdmin = req.user && req.user.role && ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user.role);
    if (!isAdmin) {
      const ownedBiz = await storage.getBusinessByOwner(req.user!.id);
      if (!ownedBiz || ownedBiz.id !== businessId) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
      }
    }

    const payoutList = await storage.getPayouts(businessId);
    const [biz] = await db.select({
      id: businesses.id,
      name: businesses.name,
      platformFeeRate: businesses.platformFeeRate,
    }).from(businesses).where(eq(businesses.id, businessId));

    const pendingBalance = payoutList
      .filter(p => p.status === 'PENDING')
      .reduce((s, p) => s + parseFloat(String(p.netAmount || 0)), 0);

    return res.json({ payouts: payoutList, pendingBalance: pendingBalance.toFixed(2), business: biz || null });
  } catch (error) {
    logRouteError('Error fetching merchant payouts', error, req);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to fetch payouts' });
  }
});

// =====================================================
// ADMIN: BUSINESS EDIT AUDIT LOG
// =====================================================

// ── App changelog ────────────────────────────────────────────────────────────
// Returns the latest version entry with only the user-visible updates.
// admin_only entries are stripped for all non-SUPERADMIN / non-SUPPORT viewers.
app.get('/api/app/changelog', async (req, res) => {
  try {
    const { getPublicChangelog } = await import('../changelog');
    const role = (req.user as any)?.role;
    const showAdmin = role === 'SUPERADMIN' || role === 'SUPPORT';
    const data = getPublicChangelog(showAdmin);
    if (!data) return res.json(null);
    return res.json(data);
  } catch (error) {
    logRouteError('Error fetching changelog', error, req);
    return res.status(500).json({ error: 'Failed to fetch changelog' });
  }
});

app.get('/api/admin/audit-logs/business-edits', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const { businessId, from, to, limit: limitParam, offset: offsetParam } = req.query;
    const limitVal = Math.min(parseInt(limitParam as string) || 50, 200);
    const offsetVal = parseInt(offsetParam as string) || 0;

    const conditions: any[] = [
      eq(securityAuditLogs.targetResourceType, 'business'),
      sql`${securityAuditLogs.action} LIKE 'SUPERADMIN_%'`,
    ];

    if (businessId) {
      conditions.push(eq(securityAuditLogs.targetResourceId, parseInt(businessId as string)));
    }
    if (from) {
      conditions.push(gte(securityAuditLogs.timestamp, new Date(from as string)));
    }
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      conditions.push(sql`${securityAuditLogs.timestamp} <= ${toDate}`);
    }

    const rows = await db
      .select({
        id: securityAuditLogs.id,
        userId: securityAuditLogs.userId,
        action: securityAuditLogs.action,
        ipAddress: securityAuditLogs.ipAddress,
        details: securityAuditLogs.details,
        timestamp: securityAuditLogs.timestamp,
        targetResourceType: securityAuditLogs.targetResourceType,
        targetResourceId: securityAuditLogs.targetResourceId,
      })
      .from(securityAuditLogs)
      .where(and(...conditions))
      .orderBy(desc(securityAuditLogs.timestamp))
      .limit(limitVal)
      .offset(offsetVal);

    const enriched = await Promise.all(rows.map(async row => {
      const admin = row.userId ? await storage.getUser(row.userId) : null;
      return {
        ...row,
        adminUsername: admin?.username ?? null,
        adminFullName: admin?.fullName ?? null,
      };
    }));

    return res.json({ logs: enriched, total: enriched.length, limit: limitVal, offset: offsetVal });
  } catch (error) {
    logRouteError('Error fetching business edit audit logs', error, req);
    return res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

}
