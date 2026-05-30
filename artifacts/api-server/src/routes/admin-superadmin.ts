import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businessCredits, businessCreditTransactions, businesses,
  payments, users, walletTransactions, newOrders, advertisements,
} from "@workspace/db";
import { eq, and, or, desc, sql, inArray, gte, lt } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logSecurityEvent } from "../logger";
import { sendNotificationToUser } from "../push-notifications";
import { verificationCodes } from "./shared";
import { platformFeeTransactions, platformConfig } from "@workspace/db";
import { sendEmail } from "../gmail";

export function registerAdminSuperadminRoutes(app: Express): void {
  // ===== DATABASE MIGRATION API ENDPOINTS =====
  // These endpoints allow migrating data from PostgreSQL to Google Cloud Firestore
  
  app.get('/api/admin/migration/status', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
        // @ts-ignore — migration-service is optional
      const { getMigrationStatus } = await import('./migration-service');
      const status = await getMigrationStatus();
      return res.json(status);
    } catch (error: any) {
      logRouteError('Error getting migration status', error, req);
      return res.status(500).json({ error: 'Failed to get migration status', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-full', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
        // @ts-ignore — migration-service is optional
      const { runFullMigration } = await import('./migration-service');
      
      // Send immediate response that migration has started
      return res.json({ message: 'Migration started. Check /api/admin/migration/status for progress.' });
      
      // Run migration in background
      runFullMigration().then((report: any) => {
        logger.info('Full migration completed:', report);
      }).catch((error: any) => {
        logRouteError('Full migration failed', error, req);
      });
    } catch (error: any) {
      logRouteError('Error starting full migration', error, req);
      return res.status(500).json({ error: 'Failed to start migration', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-collection', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { collection } = req.body;
      
      if (!collection) {
        return res.status(400).json({ error: 'Collection name is required' });
      }
      
        // @ts-ignore — migration-service is optional
      const { migrateCollection } = await import('./migration-service');
      const result = await migrateCollection(collection);
      return res.json(result);
    } catch (error: any) {
      logRouteError('Error migrating collection', error, req);
      return res.status(500).json({ error: 'Failed to migrate collection', message: error.message });
    }
  });

  app.get('/api/admin/migration/collections', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
        // @ts-ignore — migration-service is optional
      const { COLLECTIONS } = await import('./migration-service');
      return res.json(Object.values(COLLECTIONS));
    } catch (error: any) {
      logRouteError('Error getting collections', error, req);
      return res.status(500).json({ error: 'Failed to get collections' });
    }
  });

  // Get revenue summary for SUPERADMIN dashboard
  app.get('/api/admin/revenue/summary', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const payments = await storage.getAllPayments();
      const now = new Date();
      
      // Calculate proper calendar-based date boundaries
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      
      // Week starts on Sunday (day 0)
      const dayOfWeek = now.getDay();
      const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek, 0, 0, 0, 0);
      
      // First day of current month
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      
      // First day of current year
      const yearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      
      // Filter completed/successful payments and calculate gross profit (platform fees)
      const completedPayments = payments.filter(p => 
        String(p.status) === 'COMPLETED' || p.status === 'PAID' || String(p.status) === 'completed' || String(p.status) === 'succeeded'
      );
      
      // Calculate gross profit (platform transaction fees - typically 1.9% + $0.10)
      const calculateGrossProfit = (payment: any) => {
        const amount = parseFloat(String(payment.amount || 0));
        const platformFee = parseFloat(String(payment.platformFee || 0));
        // If platformFee is stored, use it; otherwise calculate 1.9% + $0.10
        return platformFee > 0 ? platformFee : (amount * 0.019) + 0.10;
      };
      
      const today = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= todayStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisWeek = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= weekStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisMonth = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= monthStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisYear = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= yearStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const lifetime = completedPayments
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
      
      return res.json({
        today,
        thisWeek,
        thisMonth,
        thisYear,
        lifetime,
        lastUpdated: now.toISOString()
      });
    } catch (error: any) {
      logRouteError('Error getting revenue summary', error, req);
      return res.status(500).json({ error: 'Failed to get revenue summary', message: error.message });
    }
  });

  // Get event ticket platform fee report for SUPERADMIN
  app.get('/api/admin/revenue/event-ticket-fees', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const rows = await db
        .select({
          id: platformFeeTransactions.id,
          eventId: platformFeeTransactions.eventId,
          ticketTypeId: platformFeeTransactions.ticketTypeId,
          businessId: platformFeeTransactions.businessId,
          purchaserId: platformFeeTransactions.purchaserId,
          quantity: platformFeeTransactions.quantity,
          feePerTicket: platformFeeTransactions.feePerTicket,
          feeTotal: platformFeeTransactions.feeTotal,
          createdAt: platformFeeTransactions.createdAt,
        })
        .from(platformFeeTransactions)
        .orderBy(desc(platformFeeTransactions.createdAt));

      const totalFees = rows.reduce((sum, r) => sum + parseFloat(r.feeTotal), 0);

      return res.json({
        transactions: rows,
        totalFees: parseFloat(totalFees.toFixed(2)),
        count: rows.length,
      });
    } catch (error: any) {
      logRouteError('Error getting event ticket fee report', error, req);
      return res.status(500).json({ error: 'Failed to get event ticket fee report', message: error.message });
    }
  });

  // Get migration logs for SUPERADMIN dashboard
  app.get('/api/admin/migration/logs', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const now = new Date();
      const logs = [
        {
          timestamp: now.toISOString(),
          level: 'INFO',
          message: 'System ready for migration operations'
        },
        {
          timestamp: new Date(now.getTime() - 1000).toISOString(),
          level: 'STATUS',
          message: 'PostgreSQL connection: Active'
        },
        {
          timestamp: new Date(now.getTime() - 2000).toISOString(),
          level: 'STATUS',
          message: 'Firestore connection: Checking...'
        }
      ];
      
      // Try to get actual migration status
      try {
        // @ts-ignore — migration-service is optional
        const { getMigrationStatus } = await import('./migration-service');
        const status = await getMigrationStatus();
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: status.firestoreConnected ? 'SUCCESS' : 'WARNING',
          message: `Firestore connection: ${status.firestoreConnected ? 'Active' : 'Inactive'}`
        });
        
        if (status.firestoreConnected) {
          const totalMigrated = status.collections.reduce((sum: any, c: any) => sum + c.count, 0);
          logs.push({
            timestamp: new Date(now.getTime() - 4000).toISOString(),
            level: 'INFO',
            message: `Total migrated records: ${totalMigrated}`
          });
        }
      } catch (e) {
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: 'ERROR',
          message: 'Failed to check Firestore status'
        });
      }
      
      return res.json(logs);
    } catch (error: any) {
      logRouteError('Error getting migration logs', error, req);
      return res.status(500).json({ error: 'Failed to get migration logs', message: error.message });
    }
  });

  // Get current database counts (PostgreSQL)
  app.get('/api/admin/migration/source-counts', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const counts = {
        usersCount: (await storage.getAllUsers()).length,
        businesses: (await storage.getAllBusinesses()).length,
        businessAccounts: (await storage.getAllBusinessAccounts()).length,
        menuItems: (await storage.getAllMenuItems()).length,
        products: (await storage.getAllProducts()).length,
        inventoryItems: (await storage.getAllInventoryItems()).length,
        orders: (await storage.getAllOrders()).length,
        payments: (await storage.getAllPayments()).length,
        reviews: (await storage.getAllReviews()).length,
        events: (await storage.getAllEvents()).length,
        deals: (await storage.getAllDeals()).length,
        challenges: (await storage.getAllChallenges()).length,
        businessCredits: (await storage.getAllBusinessCredits()).length,
        adCampaigns: (await storage.getAllAdCampaigns()).length,
        bookings: (await storage.getAllBookings()).length,
        businessServices: (await storage.getAllBusinessServices()).length
      };
      return res.json(counts);
    } catch (error: any) {
      logRouteError('Error getting source counts', error, req);
      return res.status(500).json({ error: 'Failed to get source counts', message: error.message });
    }
  });

  // ===== SUPERADMIN BUSINESS CREDIT MANAGEMENT =====
  
  // Search businesses for credit management
  app.get('/api/admin/businesses/search', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const query = req.query.q as string || '';
      
      if (query.length < 1) {
        // Return all businesses if no query
        const allBusinesses = await storage.getBusinesses();
        const results = await Promise.all(allBusinesses.map(async (b) => {
          const owner = await storage.getUser(b.ownerId!);
          const credit = await storage.getBusinessCredit(b.id);
          return {
            businessId: b.id,
            businessName: b.name,
            ownerName: owner?.fullName || owner?.username || 'Unknown',
            creditBalance: credit?.balance || '0.00'
          };
        }));
        return res.json(results);
      }
      
      const results = await storage.searchBusinesses(query);
      return res.json(results);
    } catch (error: any) {
      logRouteError('Error searching businesses', error, req);
      return res.status(500).json({ error: 'Failed to search businesses', message: error.message });
    }
  });

  // Get all businesses with credit info for admin dashboard
  app.get('/api/admin/businesses/credits', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const allBusinesses = await storage.getBusinesses();
      const results = await Promise.all(allBusinesses.map(async (b) => {
        const owner = await storage.getUser(b.ownerId!);
        const credit = await storage.getBusinessCredit(b.id);
        const account = await storage.getBusinessAccountByBusinessId(b.id);
        return {
          businessId: b.id,
          businessName: b.name,
          ownerId: b.ownerId,
          ownerName: owner?.fullName || owner?.username || 'Unknown',
          ownerEmail: owner?.email,
          creditBalance: credit?.balance || '0.00',
          subscriptionTier: account?.subscriptionTier || 'basic'
        };
      }));
      return res.json(results);
    } catch (error: any) {
      logRouteError('Error getting businesses with credits', error, req);
      return res.status(500).json({ error: 'Failed to get businesses', message: error.message });
    }
  });

  // Send advertisement credits to a specific business
  app.post('/api/admin/credits/send', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, amount, message } = req.body;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      // Add credits
      const description = message || `Admin credit grant from ${req.user?.username}`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'MANUAL');
      
      // Get updated balance
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));
      
      // Send notification message to business owner
      if (message) {
        const owner = await storage.getUser(business.ownerId!);
        if (owner) {
          await storage.createMessage({
            senderId: req.user!.id,
            recipientId: owner.id,
            content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message}`,
            messageType: 'TEXT',
            isRead: false
          });
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent ${creditAmount} advertisement credits to business ${business.name} (ID: ${businessId})`);

      logSecurityEvent('admin.credits_sent', {
        event: 'ADMIN_CREDITS_SENT',
        adminId: req.user!.id,
        adminUsername: req.user?.username,
        businessId: parseInt(businessId),
        businessName: business.name,
        amount: creditAmount,
        ip: req.ip,
      });

      return res.json({
        success: true,
        message: `Successfully sent ${creditAmount.toFixed(2)} credits to ${business.name}`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logRouteError('Error sending credits', error, req);
      return res.status(500).json({ error: 'Failed to send credits', message: error.message });
    }
  });

  // Broadcast credits to all businesses
  app.post('/api/admin/credits/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { amount, message } = req.body;
      
      if (!amount) {
        return res.status(400).json({ error: 'Amount is required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Get all businesses
      const allBusinesses = await storage.getBusinesses();
      
      const results = {
        successful: 0,
        failed: 0,
        errors: [] as string[]
      };
      
      for (const business of allBusinesses) {
        try {
          const description = message || `Broadcast credit from ${req.user?.username}`;
          await storage.addBusinessCredit(business.id, creditAmount, description, 'PROMOTION');
          
          // Send notification to business owner
          const owner = await storage.getUser(business.ownerId!);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message || 'Thank you for being part of inBonaire!'}`,
              messageType: 'TEXT',
              isRead: false
            });
          }
          
          results.successful++;
        } catch (err: any) {
          results.failed++;
          results.errors.push(`${business.name}: ${err.message}`);
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) broadcast ${creditAmount} advertisement credits to ${results.successful} businesses`);
      logSecurityEvent('admin.credits_broadcast', {
        event: 'ADMIN_CREDITS_BROADCAST',
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        creditAmount,
        recipientCount: results.successful,
        message: message || null,
        ip: req.ip,
      });

      return res.json({
        success: true,
        message: `Broadcast complete: ${results.successful} businesses received ${creditAmount.toFixed(2)} credits`,
        results
      });
    } catch (error: any) {
      logRouteError('Error broadcasting credits', error, req);
      return res.status(500).json({ error: 'Failed to broadcast credits', message: error.message });
    }
  });

  // Send message broadcast to businesses
  app.post('/api/admin/messages/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { message, businessIds, businessType, segment, channel } = req.body;
      
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }

      // A4: Explicit pre-flight checks for optional channels
      if (channel === 'email' || channel === 'mail') {
        try {
          const { getUncachableGmailClient } = await import('../replit_integrations/google-mail/client');
          const gmail = await getUncachableGmailClient();
          await gmail.users.getProfile({ userId: 'me' });
        } catch {
          return res.status(503).json({
            error: 'Mail channel unavailable',
            code: 'MAIL_UNCONFIGURED',
            message: 'Gmail integration is not connected. Please reconnect it via the Integrations panel before using the email channel.',
          });
        }
      }

      if (channel === 'push') {
        const vapidPublic = process.env.VAPID_PUBLIC_KEY;
        const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
        if (!vapidPublic || !vapidPrivate) {
          return res.status(503).json({
            error: 'Push channel unavailable',
            code: 'PUSH_UNCONFIGURED',
            message: 'Web Push (VAPID) is not configured. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY environment variables to enable push notifications.',
          });
        }
      }

      const results = { successful: 0, failed: 0 };

      // User-targeted segments: all_users, consumers, consumers_playa, consumers_rincon
      const isUserSegment = segment === 'all_users' || segment === 'consumers' || (segment && segment.startsWith('consumers_'));
      if (isUserSegment) {
        const allUsers = await storage.getAllUsers({ limit: 10000 });
        const allBusinesses = await storage.getBusinesses();
        const ownerIds = new Set(allBusinesses.map((b: any) => b.ownerId).filter(Boolean));
        // Non-owner users only (consumers)
        let consumerUsers = allUsers.filter((u: any) => !ownerIds.has(u.id));

        if (segment === 'all_users') {
          // All registered users — no filter
        } else if (segment === 'consumers') {
          // consumerUsers already filtered above
        } else if (segment === 'consumers_playa') {
          // Consumers who have placed at least one order at a Playa/Kralendijk business
          const playaBusinessIdSet = new Set(
            allBusinesses
              .filter((b: any) => {
                const addr = ((b.address || '') + ' ' + (b.location || '') + ' ' + (b.city || '')).toLowerCase();
                return addr.includes('playa') || addr.includes('kralendijk');
              })
              .map((b: any) => b.id)
          );
          // Get user IDs who ordered from those businesses
          const playaOrderRows = await db
            .selectDistinct({ userId: newOrders.userId })
            .from(newOrders)
            .where(
              inArray(
                newOrders.businessId,
                playaBusinessIdSet.size > 0 ? [...playaBusinessIdSet] : [-1]
              )
            );
          const playaConsumerIds = new Set(playaOrderRows.map((r: any) => r.userId));
          consumerUsers = consumerUsers.filter((u: any) => playaConsumerIds.has(u.id));
        } else if (segment === 'consumers_rincon') {
          // Consumers who have placed at least one order at a Rincon business
          const rinconBusinessIdSet = new Set(
            allBusinesses
              .filter((b: any) => {
                const addr = ((b.address || '') + ' ' + (b.location || '') + ' ' + (b.city || '')).toLowerCase();
                return addr.includes('rincon');
              })
              .map((b: any) => b.id)
          );
          const rinconOrderRows = await db
            .selectDistinct({ userId: newOrders.userId })
            .from(newOrders)
            .where(
              inArray(
                newOrders.businessId,
                rinconBusinessIdSet.size > 0 ? [...rinconBusinessIdSet] : [-1]
              )
            );
          const rinconConsumerIds = new Set(rinconOrderRows.map((r: any) => r.userId));
          consumerUsers = consumerUsers.filter((u: any) => rinconConsumerIds.has(u.id));
        }

        const targetUsers = segment === 'all_users' ? allUsers : consumerUsers;

        for (const user of targetUsers) {
          try {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: user.id,
              content: message,
              messageType: 'SYSTEM',
              isRead: false,
            });
            results.successful++;
          } catch (err) {
            results.failed++;
          }
        }

        logger.info(`SUPERADMIN (${req.user?.username}) sent broadcast to ${results.successful} users (segment: ${segment})`);
        logSecurityEvent('admin.message_broadcast', {
          event: 'ADMIN_MESSAGE_BROADCAST',
          adminId: req.user!.id,
          adminUsername: req.user!.username,
          segment,
          recipientCount: results.successful,
          ip: req.ip,
        });

        return res.json({
          success: true,
          message: `Message sent to ${results.successful} users`,
          results,
        });
      }
      
      // Business-owner-targeted broadcast
      let targetBusinesses;
      if (businessIds && Array.isArray(businessIds) && businessIds.length > 0) {
        // Send to specific businesses
        targetBusinesses = await Promise.all(
          businessIds.map((id: number) => storage.getBusiness(id))
        );
        targetBusinesses = targetBusinesses.filter(b => b !== undefined);
      } else {
        const allBusinesses = await storage.getBusinesses();
        const effectiveSegment = segment || businessType;
        if (effectiveSegment && typeof effectiveSegment === 'string' && effectiveSegment !== 'all') {
          if (effectiveSegment.startsWith('cat_')) {
            // Category-based filter: segment like 'cat_LOCAL_CUISINE' → filter by businesses.category
            const categoryValue = effectiveSegment.slice(4); // strip 'cat_' prefix
            targetBusinesses = allBusinesses.filter((b: any) =>
              b.category && b.category.toUpperCase() === categoryValue.toUpperCase()
            );
          } else {
            // Business-type filter (normalize case)
            const typeUpper = effectiveSegment.toUpperCase();
            targetBusinesses = allBusinesses.filter((b: any) =>
              b.businessType && b.businessType.toUpperCase() === typeUpper
            );
          }
        } else {
          targetBusinesses = allBusinesses;
        }
      }
      
      for (const business of targetBusinesses) {
        try {
          const owner = await storage.getUser(business!.ownerId!);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: message,
              messageType: 'SYSTEM',
              isRead: false
            });
            results.successful++;
          }
        } catch (err) {
          results.failed++;
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent broadcast message to ${results.successful} businesses`);
      logSecurityEvent('admin.message_broadcast', {
        event: 'ADMIN_MESSAGE_BROADCAST',
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        recipientCount: results.successful,
        targeted: !!(businessIds && Array.isArray(businessIds) && businessIds.length > 0),
        ip: req.ip,
      });

      return res.json({
        success: true,
        message: `Message sent to ${results.successful} businesses`,
        results
      });
    } catch (error: any) {
      logRouteError('Error sending broadcast message', error, req);
      return res.status(500).json({ error: 'Failed to send broadcast message', message: error.message });
    }
  });

  // ===== SUPERADMIN SUBSCRIPTION MANAGEMENT =====

  app.get('/api/admin/subscriptions/overview', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const allBusinesses = await storage.getBusinesses();
      const activeSubscriptions = allBusinesses.filter(b => b.subscriptionStatus === 'active');
      const inFreeTrial = allBusinesses.filter(b => b.isInFreeTrial === true);
      const expiredTrials = allBusinesses.filter(b => b.trialEndsAt && new Date(b.trialEndsAt) < new Date() && !b.isInFreeTrial);

      const byType = {
        RESTAURANT: allBusinesses.filter(b => b.businessType === 'RESTAURANT').length,
        SHOP: allBusinesses.filter(b => b.businessType === 'SHOP').length,
        SERVICE: allBusinesses.filter(b => b.businessType === 'SERVICE').length,
      };

      return res.json({
        totalBusinesses: allBusinesses.length,
        activeSubscriptions: activeSubscriptions.length,
        inFreeTrial: inFreeTrial.length,
        expiredTrials: expiredTrials.length,
        businessesByType: byType,
        businesses: await Promise.all(allBusinesses.map(async b => {
          let ownerStatus: string | null = null;
          if (b.ownerId) {
            try {
              const owner = await storage.getUser(b.ownerId);
              ownerStatus = (owner as any)?.status || null;
            } catch {}
          }
          return {
            id: b.id,
            name: b.name,
            businessType: b.businessType,
            subscriptionStatus: b.subscriptionStatus || 'inactive',
            subscriptionType: b.subscriptionType || 'NONE',
            isInFreeTrial: b.isInFreeTrial || false,
            trialEndsAt: b.trialEndsAt,
            subscriptionStartDate: b.subscriptionStartDate,
            isFreeSubscription: b.isFreeSubscription || false,
            freeSubscriptionUntil: b.freeSubscriptionUntil || null,
            freeTourListingsUntil: b.freeTourListingsUntil || null,
            freeRentalListingsUntil: b.freeRentalListingsUntil || null,
            ownerId: b.ownerId,
            ownerStatus,
            createdAt: b.createdAt || null,
          };
        }))
      });
    } catch (error: any) {
      logRouteError('Error fetching subscription overview', error, req);
      return res.status(500).json({ error: 'Failed to fetch subscription overview' });
    }
  });

  app.post('/api/admin/subscriptions/break', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, businessType, allBusinesses: targetAll, breakType, durationDays, message, gracePeriodDays } = req.body;

      if (!breakType || !durationDays) {
        return res.status(400).json({ error: 'breakType and durationDays are required' });
      }

      const duration = parseInt(durationDays);
      if (isNaN(duration) || duration < 1 || duration > 365) {
        return res.status(400).json({ error: 'durationDays must be between 1 and 365' });
      }

      const graceDays = gracePeriodDays ? Math.max(0, Math.min(30, parseInt(gracePeriodDays))) : 0;

      let targetBusinesses: any[] = [];
      const allBiz = await storage.getBusinesses();

      if (businessId) {
        const biz = allBiz.find(b => b.id === parseInt(businessId));
        if (biz) targetBusinesses = [biz];
      } else if (businessType) {
        targetBusinesses = allBiz.filter(b => b.businessType === businessType);
      } else if (targetAll) {
        targetBusinesses = allBiz;
      }

      if (targetBusinesses.length === 0) {
        return res.status(400).json({ error: 'No businesses matched the target criteria' });
      }

      const results = { successful: 0, failed: 0 };
      const now = new Date();
      // Grace period: break starts after graceDays; break ends graceDays + duration after now
      const breakStartDate = graceDays > 0 ? new Date(now.getTime() + graceDays * 24 * 60 * 60 * 1000) : now;
      const breakEndDate = new Date(breakStartDate.getTime() + duration * 24 * 60 * 60 * 1000);

      for (const biz of targetBusinesses) {
        try {
          const updateData: any = {};
          if (breakType === 'FREE_MONTH' || breakType === 'EXTENSION') {
            updateData.isInFreeTrial = true;
            updateData.trialEndsAt = breakEndDate;
            updateData.subscriptionStatus = 'active';
            updateData.subscriptionType = 'INBONAIRE_TEAMS';
            updateData.subscriptionPlan = 'INBONAIRE_TEAMS';
          } else if (breakType === 'DISCOUNT') {
            updateData.subscriptionStatus = 'active';
            updateData.trialEndsAt = breakEndDate;
          }

          await storage.updateBusiness(biz.id, updateData);

          const owner = await storage.getUser(biz.ownerId);
          if (owner) {
            const breakLabel = breakType === 'FREE_MONTH' ? 'Free Month' : breakType === 'EXTENSION' ? 'Subscription Extension' : 'Subscription Discount';
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: `🎉 Subscription Break: You've received a ${breakLabel} (${duration} days${graceDays > 0 ? `, starting in ${graceDays} day${graceDays !== 1 ? 's' : ''}` : ''})! ${message || 'Thank you for being part of inBonaire!'}`,
              messageType: 'TEXT',
              isRead: false
            });
            await storage.createUserNotification({
              userId: owner.id,
              title: `Subscription Break: ${breakLabel}`,
              message: `You've received a ${breakLabel} for ${duration} days${graceDays > 0 ? ` (starts in ${graceDays} day${graceDays !== 1 ? 's' : ''})` : ''}! ${message || ''}`,
              type: 'PROMOTION',
              isRead: false
            } as any);
          }
          results.successful++;
        } catch (err) {
          results.failed++;
        }
      }

      logger.info(`SUPERADMIN (${req.user?.username}) sent subscription break (${breakType}, ${duration} days) to ${results.successful} businesses`);

      logSecurityEvent('admin.subscription_break_sent', {
        event: 'ADMIN_SUBSCRIPTION_BREAK_SENT',
        adminId: req.user!.id,
        adminUsername: req.user?.username,
        breakType,
        durationDays: duration,
        gracePeriodDays: graceDays,
        target: businessId ? `business:${businessId}` : businessType ? `type:${businessType}` : 'all',
        affected: results.successful,
        ip: req.ip,
      });

      return res.json({
        success: true,
        message: `Subscription break sent to ${results.successful} businesses`,
        results
      });
    } catch (error: any) {
      logRouteError('Error sending subscription break', error, req);
      return res.status(500).json({ error: 'Failed to send subscription break' });
    }
  });

  app.post('/api/admin/subscriptions/grant-trial', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, durationDays } = req.body;
      if (!businessId) return res.status(400).json({ error: 'businessId is required' });

      const duration = parseInt(durationDays || '30');
      const trialEnd = new Date(Date.now() + duration * 24 * 60 * 60 * 1000);

      await storage.updateBusiness(parseInt(businessId), {
        isInFreeTrial: true,
        trialEndsAt: trialEnd,
        subscriptionStatus: 'active',
      } as any);

      logSecurityEvent('admin.subscription_trial_granted', {
        event: 'ADMIN_SUBSCRIPTION_TRIAL_GRANTED',
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        businessId: parseInt(businessId),
        durationDays: duration,
        trialEndsAt: trialEnd.toISOString(),
        ip: req.ip,
      });

      return res.json({ success: true, message: `Free trial granted for ${duration} days` });
    } catch (error: any) {
      logRouteError('Error granting trial', error, req);
      return res.status(500).json({ error: 'Failed to grant trial' });
    }
  });

  app.post('/api/admin/subscriptions/revoke', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId } = req.body;
      if (!businessId) return res.status(400).json({ error: 'businessId is required' });

      await storage.updateBusiness(parseInt(businessId), {
        isInFreeTrial: false,
        subscriptionStatus: 'inactive',
      } as any);

      logSecurityEvent('admin.subscription_revoked', {
        event: 'ADMIN_SUBSCRIPTION_REVOKED',
        adminId: req.user!.id,
        adminUsername: req.user?.username,
        businessId: parseInt(businessId),
        ip: req.ip,
      });

      return res.json({ success: true, message: 'Subscription revoked' });
    } catch (error: any) {
      logRouteError('Error revoking subscription', error, req);
      return res.status(500).json({ error: 'Failed to revoke subscription' });
    }
  });

  // Grant free listing posting access to businesses (superadmin only)
  // Accepts: { businessId?, businessType?, allBusinesses?, listingTypes: string[], durationDays, message? }
  app.post('/api/admin/listings/grant-free', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, businessType, allBusinesses: targetAll, listingTypes, durationDays, message } = req.body;

      if (!listingTypes || !Array.isArray(listingTypes) || listingTypes.length === 0) {
        return res.status(400).json({ error: 'At least one listingType is required (tours, rentals)' });
      }
      if (!durationDays) {
        return res.status(400).json({ error: 'durationDays is required' });
      }

      const duration = parseInt(durationDays);
      if (isNaN(duration) || duration < 1 || duration > 365) {
        return res.status(400).json({ error: 'durationDays must be between 1 and 365' });
      }

      let targetBusinesses: any[] = [];
      const allBiz = await storage.getBusinesses();

      if (businessId) {
        const biz = allBiz.find(b => b.id === parseInt(businessId));
        if (biz) targetBusinesses = [biz];
      } else if (businessType) {
        targetBusinesses = allBiz.filter(b => b.businessType === businessType);
      } else if (targetAll) {
        targetBusinesses = allBiz;
      }

      if (targetBusinesses.length === 0) {
        return res.status(400).json({ error: 'No businesses matched the target criteria' });
      }

      const grantEnd = new Date(Date.now() + duration * 24 * 60 * 60 * 1000);
      const results = { successful: 0, failed: 0 };

      for (const biz of targetBusinesses) {
        try {
          const updateData: any = {};
          if (listingTypes.includes('tours')) updateData.freeTourListingsUntil = grantEnd;
          if (listingTypes.includes('rentals')) updateData.freeRentalListingsUntil = grantEnd;

          await storage.updateBusiness(biz.id, updateData);

          if (biz.ownerId) {
            const owner = await storage.getUser(biz.ownerId);
            if (owner) {
              const typeLabel = listingTypes.map((t: string) => t === 'tours' ? 'Tour' : t === 'rentals' ? 'Rental' : t).join(' & ');
              await storage.createMessage({
                senderId: req.user!.id,
                recipientId: owner.id,
                content: `🎉 Free Listings Grant: You've received free ${typeLabel} listing posting access for ${duration} days! ${message || 'Thank you for being part of inBonaire!'}`,
                messageType: 'TEXT',
                isRead: false,
              } as any);
              await storage.createUserNotification({
                userId: owner.id,
                title: 'Free Listing Access Granted',
                message: `You now have free ${typeLabel} listing posting access for ${duration} days!${message ? ' ' + message : ''}`,
                type: 'PROMOTION',
                isRead: false,
              } as any);
            }
          }
          results.successful++;
        } catch {
          results.failed++;
        }
      }

      logger.info(`SUPERADMIN (${req.user?.username}) granted free listings (${listingTypes.join(', ')}, ${duration} days) to ${results.successful} businesses`);

      logSecurityEvent('admin.free_listings_granted', {
        event: 'ADMIN_FREE_LISTINGS_GRANTED',
        adminId: req.user!.id,
        adminUsername: req.user?.username,
        listingTypes,
        durationDays: duration,
        target: businessId ? `business:${businessId}` : businessType ? `type:${businessType}` : 'all',
        affected: results.successful,
        ip: req.ip,
      });

      return res.json({
        success: true,
        message: `Free listing access granted to ${results.successful} business${results.successful !== 1 ? 'es' : ''}`,
        results,
      });
    } catch (error: any) {
      logRouteError('Error granting free listings', error, req);
      return res.status(500).json({ error: 'Failed to grant free listings' });
    }
  });

  // Change subscription tier and/or grant free subscription for a business (superadmin only)
  // Accepts: { tier: 'NONE' | 'BUSINESS_ACCOUNT' | 'INBONAIRE_BUSINESS_PRO', free: boolean, freeUntil?: string | null }
  app.patch('/api/admin/businesses/:id/subscription', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req: any, res: any) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      const { tier, free, freeUntil, adminMessage } = req.body;

      // Map public alias INBONAIRE_BUSINESS_PRO → internal DB enum value INBONAIRE_TEAMS
      const TIER_ALIAS: Record<string, string> = { INBONAIRE_BUSINESS_PRO: 'INBONAIRE_TEAMS' };
      const normalizedTier = tier !== undefined ? (TIER_ALIAS[tier] ?? tier) : undefined;

      const validTiers = ['NONE', 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'];
      if (normalizedTier !== undefined && !validTiers.includes(normalizedTier)) {
        return res.status(400).json({ error: 'tier must be one of: NONE, BUSINESS_ACCOUNT, INBONAIRE_BUSINESS_PRO' });
      }

      const updateData: any = {};
      const previousType = business.subscriptionType || 'NONE';
      const previousStatus = business.subscriptionStatus || 'inactive';
      const previousIsFree = Boolean(business.isFreeSubscription);

      if (normalizedTier !== undefined) {
        updateData.subscriptionType = normalizedTier;
        updateData.subscriptionPlan = normalizedTier === 'NONE' ? null : normalizedTier;
        if (normalizedTier === 'NONE') {
          updateData.subscriptionStatus = 'inactive';
        }
      }

      if (free !== undefined) {
        updateData.isFreeSubscription = Boolean(free);
        // Auto-activate when granting free on a real tier
        const effectiveTier = normalizedTier ?? previousType;
        if (updateData.isFreeSubscription && effectiveTier !== 'NONE') {
          updateData.subscriptionStatus = 'active';
        }
      }

      if (freeUntil !== undefined) {
        updateData.freeSubscriptionUntil = freeUntil ? new Date(freeUntil) : null;
      }

      await storage.updateBusiness(businessId, updateData);

      const newType = updateData.subscriptionType ?? previousType;
      const newStatus = updateData.subscriptionStatus ?? previousStatus;

      // Write to DB audit log table
      await storage.createSecurityAuditLog({
        userId: req.user!.id,
        action: 'ADMIN_SUBSCRIPTION_TIER_CHANGED',
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent') || null,
        details: {
          adminUsername: req.user!.username,
          businessId,
          businessName: business.name,
          previousType,
          previousStatus,
          previousIsFree,
          newType,
          newStatus,
          isFreeSubscription: updateData.isFreeSubscription ?? previousIsFree,
          freeSubscriptionUntil: updateData.freeSubscriptionUntil ?? null,
        },
      });

      logSecurityEvent('admin.subscription_tier_changed', {
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        businessId,
        businessName: business.name,
        previousType,
        previousStatus,
        newType,
        newStatus,
        isFreeSubscription: updateData.isFreeSubscription,
        freeSubscriptionUntil: updateData.freeSubscriptionUntil,
      });

      logger.info(`SUPERADMIN (${req.user?.username}) changed subscription for business ${businessId} (${business.name}): ${previousType}/${previousStatus} → ${newType}/${newStatus}${updateData.isFreeSubscription ? ' [free grant]' : ''}`);

      // Notify the business owner about the tier change
      try {
        const TIER_DISPLAY: Record<string, string> = {
          NONE: 'No Subscription',
          BUSINESS_ACCOUNT: 'inBonaire Business',
          INBONAIRE_TEAMS: 'inBonaire Business Pro',
        };
        const tierLabel = TIER_DISPLAY[newType] ?? newType;
        const isFreeNow = updateData.isFreeSubscription ?? previousIsFree;
        const freeUntilDate: Date | null = updateData.freeSubscriptionUntil ?? null;

        let notifTitle = 'Subscription Updated';
        let notifBody = `Your subscription plan has been changed to ${tierLabel}`;
        if (newType === 'NONE') {
          notifTitle = 'Subscription Removed';
          notifBody = 'Your inBonaire subscription has been removed by an administrator.';
        } else if (isFreeNow) {
          notifBody += ' (complimentary)';
          if (freeUntilDate) {
            const until = freeUntilDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            notifBody += ` — active until ${until}`;
          }
          notifBody += '.';
        } else {
          notifBody += '.';
        }
        if (adminMessage && typeof adminMessage === 'string' && adminMessage.trim()) {
          notifBody += ` Message from admin: ${adminMessage.trim()}`;
        }

        const owner = await storage.getUser(business.ownerId!);
        if (owner) {
          await storage.createUserNotification({
            userId: owner.id,
            title: notifTitle,
            message: notifBody,
            type: 'PROMOTION',
            isRead: false,
          } as any);
          sendNotificationToUser(owner.id, notifTitle, notifBody, '/dashboard?tab=subscription').catch(() => {});
        }
      } catch (notifErr) {
        logger.warn('Failed to send subscription tier change notification to business owner:', notifErr);
      }

      const updated = await storage.getBusiness(businessId);
      return res.json({ success: true, business: updated });
    } catch (error: any) {
      logRouteError('Error changing business subscription tier', error, req);
      return res.status(500).json({ error: 'Failed to update subscription' });
    }
  });

  // Billing history for admin subscription management
  app.get('/api/admin/subscriptions/billing-history', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const transactions = await db.select({
        id: businessCreditTransactions.id,
        businessId: businessCreditTransactions.businessId,
        amount: businessCreditTransactions.amount,
        transactionType: businessCreditTransactions.transactionType,
        description: businessCreditTransactions.description,
        referenceId: businessCreditTransactions.referenceId,
        createdAt: businessCreditTransactions.createdAt,
      })
        .from(businessCreditTransactions)
        .orderBy(desc(businessCreditTransactions.createdAt))
        .limit(limit);

      // Attach business names
      const allBusinesses = await storage.getBusinesses();
      const businessMap = new Map(allBusinesses.map(b => [b.id, b.name]));

      const enriched = transactions.map(t => ({
        ...t,
        businessName: businessMap.get(t.businessId) || `Business #${t.businessId}`,
      }));

      return res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching billing history', error, req);
      return res.status(500).json({ error: 'Failed to fetch billing history' });
    }
  });

  // Superadmin: send test email to verify Gmail integration is live
  app.post('/api/admin/send-test-email', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req: any, res) => {
    try {
      const adminUser = req.user as any;
      const recipient = req.body?.to || adminUser?.email;
      if (!recipient) return res.status(400).json({ error: 'No recipient email address found' });
      const html = `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
          <h2 style="color:#1a1a1a">inBonaire — Email Delivery Test</h2>
          <p>This is a test email sent from the inBonaire superadmin panel.</p>
          <p>If you received this, the Gmail integration is working correctly.</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
          <p style="font-size:12px;color:#999">Sent at ${new Date().toISOString()} by superadmin ${adminUser?.username || adminUser?.email}</p>
        </div>`;
      const sent = await sendEmail(recipient, 'inBonaire — Email Delivery Test', html);
      if (sent) {
        logSecurityEvent('admin.test_email_sent', { event: 'ADMIN_TEST_EMAIL_SENT', userId: adminUser?.id, to: recipient, ip: req.ip });
        return res.json({ success: true, to: recipient });
      } else {
        return res.status(502).json({ error: 'Email was not delivered — check Gmail integration credentials' });
      }
    } catch (error: any) {
      logRouteError('Error sending test email', error, req);
      return res.status(500).json({ error: 'Failed to send test email', message: error.message });
    }
  });

  // Superadmin: get / update platform tax defaults
  app.get('/api/admin/tax-defaults', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (_req, res) => {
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
    } catch (error: any) {
      logRouteError('Error fetching tax defaults', error, _req);
      return res.status(500).json({ error: 'Failed to fetch tax defaults' });
    }
  });

}
