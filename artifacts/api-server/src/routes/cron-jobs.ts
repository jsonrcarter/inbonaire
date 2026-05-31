import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  poolItems as poolItemsTable, poolShares, businesses,
  tradingItems, walletHolds, businessVacationMode, userNotifications, newOrders,
} from "@workspace/db";
import { eq, and, lt, gt, desc, sql, ilike } from "drizzle-orm";
import { broadcastToUser } from "./realtime";
import { sendNotificationToUser } from "../push-notifications";
import { syncManager } from "../sync-manager";
import { withDbRetry, isTransientDbError } from "../utils/db-retry";
import { safeErrorCode, safeErrorMessage } from "../utils/errors";

export function registerCronJobRoutes(app: Express): void {
  // ============================================================================
  // BACKGROUND JOB SCHEDULER - Gift Expiration (runs every 10 minutes)
  // ============================================================================
  const runGiftExpirationJob = async () => {
    try {
      const expiredGifts = await withDbRetry(
        () => storage.getExpiredGiftOrders(),
        { label: 'GiftExpiration' },
      );
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold. Each DB call is retried individually so a
        // transient retry never re-runs a different, already-committed write.
        if (gift.holdId) {
          await withDbRetry(() => storage.releaseWalletHold(gift.holdId!), { label: 'GiftExpiration.releaseWalletHold' });
        }

        // Update gift status to EXPIRED
        await withDbRetry(() => storage.updateGiftOrderStatus(gift.id, 'EXPIRED'), { label: 'GiftExpiration.updateStatus' });

        // Notify sender via database notification (frontend polls /api/gifts/notifications)
        if (gift.senderUserId) {
          await withDbRetry(() => storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId!,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          }), { label: 'GiftExpiration.createNotification' });
        }

        // Note: Gift notifications rely on frontend polling with authenticated HTTP requests
        // WebSocket targeted messaging deferred to future implementation with proper auth

        processedCount++;
      }

      if (processedCount > 0) {
        logger.info(`[Gift Expiration Job] Processed ${processedCount} expired gifts`);
      }
    } catch (error) {
      // A transient connection blip that survived retries is logged quietly —
      // the next cycle (10 min later) will pick up any gifts we missed.
      if (isTransientDbError(error)) {
        logger.debug('[Gift Expiration Job] Skipped cycle due to transient DB connectivity; will retry next interval', {
          code: safeErrorCode(error),
          message: safeErrorMessage(error),
        });
      } else {
        logRouteError('[Gift Expiration Job] Error', error);
      }
    }
  };

  // Run immediately on startup then every 10 minutes
  setTimeout(runGiftExpirationJob, 5000); // Run 5 seconds after startup
  setInterval(runGiftExpirationJob, 10 * 60 * 1000); // Run every 10 minutes

  logger.info('[Gift Expiration Job] Background scheduler started');

  // Pool item removal window expiry — server-authoritative scheduler
  const notifiedPoolItemIds = new Set<number>();
  const runPoolItemExpiryNotifications = async () => {
    try {
      const now = new Date();
      const fourMinutesAgo = new Date(now.getTime() - 4 * 60 * 1000);
      const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

      const expiredItems = await withDbRetry(
        () => db
          .select({
            id: poolItemsTable.id,
            poolId: poolItemsTable.poolId,
            itemName: poolItemsTable.itemName,
          })
          .from(poolItemsTable)
          .where(and(
            lt(poolItemsTable.createdAt, fourMinutesAgo),
            gt(poolItemsTable.createdAt, thirtyMinutesAgo)
          )),
        { label: 'PoolItemExpiry' },
      );

      for (const item of expiredItems) {
        if (notifiedPoolItemIds.has(item.id)) continue;

        const poolRow = await withDbRetry(
          () => db
            .select({ businessId: poolShares.businessId, creatorId: poolShares.creatorId })
            .from(poolShares)
            .where(eq(poolShares.id, item.poolId))
            .limit(1),
          { label: 'PoolItemExpiry.poolShare' },
        );
        // Missing related row is a genuine "not found" (not a transient error,
        // which would have thrown); mark it so we don't re-query it every cycle.
        if (!poolRow[0]) { notifiedPoolItemIds.add(item.id); continue; }

        const bizRow = await withDbRetry(
          () => db
            .select({ ownerId: businesses.ownerId })
            .from(businesses)
            .where(eq(businesses.id, poolRow[0].businessId))
            .limit(1),
          { label: 'PoolItemExpiry.business' },
        );
        if (!bizRow[0]) { notifiedPoolItemIds.add(item.id); continue; }

        const ownerId = bizRow[0].ownerId!;
        broadcastToUser(ownerId, {
          type: 'POOL_ITEM_REMOVAL_EXPIRED',
          poolId: item.poolId,
          businessId: poolRow[0].businessId,
          data: { itemName: item.itemName },
        });
        sendNotificationToUser(
          ownerId,
          'Pool item removal window expired',
          `The 4-minute removal window for "${item.itemName}" has passed.`,
          `/my-business`
        ).catch(() => {});

        // Mark as notified only after dispatch succeeds, so a transient DB
        // failure above (which throws) leaves the item to be retried next cycle.
        notifiedPoolItemIds.add(item.id);
      }

      // Prevent unbounded growth of in-memory set
      if (notifiedPoolItemIds.size > 50000) notifiedPoolItemIds.clear();
    } catch (e) {
      // Transient connection blips (survived retries) are expected with the
      // serverless driver and self-heal on the next 60s cycle — log quietly.
      // Genuine errors keep their full error-level visibility.
      if (isTransientDbError(e)) {
        logger.debug('[PoolItemExpiry] Skipped cycle due to transient DB connectivity; will retry next interval', {
          code: safeErrorCode(e),
          message: safeErrorMessage(e),
        });
      } else {
        logger.error('[PoolItemExpiry] Scheduler error:', e);
      }
    }
  };

  setTimeout(runPoolItemExpiryNotifications, 10 * 1000);
  setInterval(runPoolItemExpiryNotifications, 60 * 1000);
  logger.info('[PoolItemExpiry] Pool item removal window expiry scheduler started');

  const runTradingEscrowExpiry = async () => {
    try {
      const expiredHolds = await db.select().from(walletHolds)
        .where(and(
          eq(walletHolds.status, 'ACTIVE'),
          lt(walletHolds.expiresAt, new Date()),
          sql`${walletHolds.tradingItemId} IS NOT NULL`
        ));

      for (const hold of expiredHolds) {
        try {
          if (hold.tradingItemId) {
            const item = await storage.getTradingItem(hold.tradingItemId);
            if (item && item.status === 'RESERVED') {
              if (item.buyerConfirmed || item.sellerConfirmed) {
                const existingNotifs = await db.select({ id: userNotifications.id })
                  .from(userNotifications)
                  .where(and(
                    eq(userNotifications.userId, item.userId),
                    ilike(userNotifications.details, `%Escrow for "${item.title}" has expired but one party confirmed%`)
                  ))
                  .limit(1);

                if (existingNotifs.length === 0) {
                  logger.info(`[TradingEscrow] Hold ${hold.id} expired but item ${hold.tradingItemId} has partial confirmation (buyer: ${item.buyerConfirmed}, seller: ${item.sellerConfirmed}) — keeping in escrow for admin review`);
                  const notifyUsers = [item.userId];
                  if (item.buyerId) notifyUsers.push(item.buyerId);
                  for (const uid of notifyUsers) {
                    await storage.createUserNotification({
                      userId: uid,
                      senderName: 'inBonaire',
                      type: 'alert',
                      details: `Escrow for "${item.title}" has expired but one party confirmed. Funds remain held for admin review. Please contact support.`,
                      icon: 'alert',
                      deepLink: '/trading',
                      isRead: false
                    });
                  }
                }
                continue;
              }

              await storage.releaseWalletHold(hold.id);

              await db.update(tradingItems).set({
                status: 'ACTIVE',
                buyerId: null,
                escrowHoldId: null,
                buyerConfirmed: false,
                sellerConfirmed: false,
                updatedAt: new Date(),
              }).where(eq(tradingItems.id, hold.tradingItemId));

              const notifyUsers = [item.userId];
              if (item.buyerId) notifyUsers.push(item.buyerId);
              for (const uid of notifyUsers) {
                await storage.createUserNotification({
                  userId: uid,
                  senderName: 'inBonaire',
                  type: 'alert',
                  details: `Escrow expired for "${item.title}". No confirmations were made — the item is back on the marketplace.`,
                  icon: 'alert',
                  deepLink: '/trading',
                  isRead: false
                });
                sendNotificationToUser(uid, 'Escrow Expired', `The 7-day escrow for "${item.title}" has expired. Funds released.`, '/trading').catch(() => {});
              }
              logger.info(`[TradingEscrow] Expired hold ${hold.id} for item ${hold.tradingItemId} — no confirmations, released`);
            } else {
              await storage.releaseWalletHold(hold.id);
            }
          } else {
            await storage.releaseWalletHold(hold.id);
          }
        } catch (err) {
          logger.error(`[TradingEscrow] Error processing expired hold ${hold.id}:`, err);
        }
      }
    } catch (error) {
      logger.error('[TradingEscrow] Error in escrow expiry job:', error);
    }
  };
  setTimeout(runTradingEscrowExpiry, 15000);
  setInterval(runTradingEscrowExpiry, 30 * 60 * 1000);
  logger.info('[TradingEscrow] Escrow expiry scheduler started — runs every 30 minutes');

  // ===== TRADING ITEM AUTO-EXPIRY JOB (SOLD → EXPIRED after 5 days) =====
  const runTradingItemExpiry = async () => {
    try {
      const cutoff = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const soldItems = await storage.getExpiredSoldTradingItems(cutoff);
      for (const item of soldItems) {
        await storage.updateTradingItem(item.id, { status: 'EXPIRED' });
      }
      if (soldItems.length > 0) {
        logger.info(`[TradingItemExpiry] Transitioned ${soldItems.length} sold items to EXPIRED`);
      }
    } catch (error) {
      logRouteError('[TradingItemExpiry] Error in auto-expiry job', error);
    }
  };
  setTimeout(runTradingItemExpiry, 25000);
  setInterval(runTradingItemExpiry, 60 * 60 * 1000); // Every hour
  logger.info('[TradingItemExpiry] Auto-expiry scheduler started — runs every hour');

  // ===== VACATION AUTO-REACTIVATION JOB =====
  const runVacationAutoReactivation = async () => {
    try {
      const now = new Date();
      const expiredVacations = await db.select().from(businessVacationMode).where(
        and(
          eq(businessVacationMode.isActive, true),
          eq(businessVacationMode.autoReply, true),
          lt(businessVacationMode.endDate, sql`NOW()`)
        )
      );

      for (const vac of expiredVacations) {
        if (!vac.endDate || vac.endDate > now) continue;
        await storage.updateBusiness(vac.businessId, { isActive: true });
        await db.update(businessVacationMode).set({
          isActive: false,
          updatedAt: new Date(),
        }).where(eq(businessVacationMode.id, vac.id));
        logger.info(`[VacationReactivation] Business ${vac.businessId} auto-reactivated (return date: ${vac.endDate.toISOString()})`);
      }
    } catch (error) {
      logRouteError('[VacationReactivation] Error', error);
    }
  };

  setTimeout(runVacationAutoReactivation, 15000);
  setInterval(runVacationAutoReactivation, 30 * 60 * 1000);
  logger.info('[VacationReactivation] Auto-reactivation scheduler started');

  // ===== AUTOMATIC FIRESTORE SYNC JOB =====
  const runFirestoreSync = async () => {
    try {
      logger.info('[FirestoreSync] Starting background sync of PostgreSQL → Firestore...');
        // @ts-ignore — migration-service is optional
      const { runFullMigration } = await import('./migration-service');
      const report = await runFullMigration();
      logger.info(`[FirestoreSync] Sync complete — ${report.totalMigrated} records synced, ${report.totalErrors} errors, status: ${report.status}`);
    } catch (error) {
      logRouteError('[FirestoreSync] Background sync error', error);
    }
  };

  // Run every 6 hours only — no startup sync to avoid hammering the server on cold start
  setInterval(runFirestoreSync, 6 * 60 * 60 * 1000);

  logger.info('[FirestoreSync] Background sync job started — runs every 6 hours');

  // ===== ABANDONED ORDER CLEANUP JOB =====
  const runAbandonedOrderCleanup = async () => {
    try {
      const cutoff = new Date(Date.now() - 60 * 60 * 1000); // 60 minutes ago
      const staleOrders = await db
        .select()
        .from(newOrders)
        .where(
          and(
            eq(newOrders.paymentStatus, 'PENDING'),
            eq(newOrders.status, 'PENDING'),
            lt(newOrders.createdAt, cutoff)
          )
        );
      for (const order of staleOrders) {
        await db.update(newOrders)
          .set({ paymentStatus: 'FAILED', status: 'CANCELLED' })
          .where(eq(newOrders.id, order.id));
        logger.info(`[OrderCleanup] Cancelled abandoned order #${order.id} (older than 60 min, payment pending)`);
      }
      if (staleOrders.length > 0) {
        logger.info(`[OrderCleanup] Cleaned up ${staleOrders.length} abandoned orders`);
      }
    } catch (error) {
      logRouteError('[OrderCleanup] Error during abandoned order cleanup', error);
    }
  };

  setTimeout(runAbandonedOrderCleanup, 2 * 60 * 1000); // 2 min after startup
  setInterval(runAbandonedOrderCleanup, 60 * 60 * 1000); // Every hour
  logger.info('[OrderCleanup] Abandoned order cleanup job started — runs every hour');

}
