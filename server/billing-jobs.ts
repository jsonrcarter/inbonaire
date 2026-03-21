/**
 * billing-jobs.ts
 * Daily background jobs:
 * 1. Auto wallet top-up via saved CXPay vault
 * 2. Dispute auto-escalation
 *
 * Required env vars (when ready):
 *   CXPAY_API_KEY — from cxpay.global merchant dashboard
 */

import { storage } from './storage';
import { chargeVault } from './cxpayClient';
import { sendNotificationToUser } from './push-notifications';
import { sendSubscriptionExpiryWarningEmail } from './gmail';
import { logger } from './logger';
import { db } from './db';
import { businesses } from '../shared/schema';
import { and, eq, gte, lte, or } from 'drizzle-orm';

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

async function runAutoTopUpJob() {
  const today = new Date().getDate(); // day of month (1-31)
  logger.info(`[AutoTopUp] Running daily auto top-up job (today is day ${today})`);

  try {
    // Get all users with auto top-up enabled for today
    const users = await storage.getUsersWithAutoTopUpDue(today);
    logger.info(`[AutoTopUp] Found ${users.length} user(s) scheduled for today`);

    for (const user of users) {
      try {
        const amount = parseFloat(user.autoTopUpAmount || '50.00');
        if (amount <= 0) continue;

        if (user.preferredPaymentMethod === 'card' && user.cxpayVaultId) {
          // Charge saved card via CXPay vault
          const result = await chargeVault(
            user.cxpayVaultId,
            amount,
            `Auto wallet top-up (monthly)`
          );

          if (!result.configured) {
            logger.warn(`[AutoTopUp] CXPay not configured — skipping user ${user.id}`);
            continue;
          }

          if (result.success) {
            const currentBalance = parseFloat(user.walletBalance || '0');
            const newBalance = currentBalance + amount;
            await storage.updateUser(user.id, { walletBalance: newBalance.toFixed(2) } as any);
            await storage.createWalletTransaction({
              userId: user.id,
              type: 'TOP_UP',
              amount: amount.toFixed(2),
              balanceBefore: currentBalance.toFixed(2),
              balanceAfter: newBalance.toFixed(2),
              description: `Auto top-up via saved card (ref: ${result.transactionId})`
            });
            logger.info(`[AutoTopUp] Charged $${amount} to user ${user.id} via CXPay vault`);
          } else {
            logger.warn(`[AutoTopUp] CXPay charge failed for user ${user.id}: ${result.error}`);
            // Notify the user their auto top-up failed
            await sendNotificationToUser(
              user.id,
              'Auto top-up failed',
              `Your scheduled wallet top-up of $${amount.toFixed(2)} could not be processed. Please top up manually.`,
              '/profile?tab=inwallet'
            ).catch(() => {});
          }
        } else if (user.preferredPaymentMethod === 'bank') {
          // Cannot auto-charge bank accounts — send reminder notification instead
          const currentBalance = parseFloat(user.walletBalance || '0');
          logger.info(`[AutoTopUp] User ${user.id} uses Local Bank — sending low balance reminder`);
          await sendNotificationToUser(
            user.id,
            'Wallet top-up reminder',
            `Your wallet balance is $${currentBalance.toFixed(2)}. Tap to top up via Local Bank.`,
            '/profile?tab=inwallet'
          ).catch(() => {});
        } else {
          logger.info(`[AutoTopUp] User ${user.id} has no saved payment method — skipping`);
        }
      } catch (userError) {
        logger.error(`[AutoTopUp] Error processing user ${user.id}:`, userError);
      }
    }
  } catch (error) {
    logger.error('[AutoTopUp] Job failed:', error);
  }
}

async function runDisputeEscalationJob() {
  logger.info('[DisputeEscalation] Running daily dispute escalation check');

  try {
    const disputes = await storage.getDisputesNeedingEscalation();
    logger.info(`[DisputeEscalation] Found ${disputes.length} open dispute(s) to check`);

    const now = Date.now();
    let superAdmins: any[] | null = null;

    for (const dispute of disputes) {
      try {
        const createdAt = new Date(dispute.createdAt).getTime();
        const ageMs = now - createdAt;
        const currentLevel = dispute.escalationLevel || 0;
        const existingHistory: any[] = Array.isArray(dispute.escalationHistory) ? dispute.escalationHistory : [];

        if (ageMs >= FIVE_DAYS_MS && currentLevel < 2) {
          if (!superAdmins) {
            superAdmins = await storage.getSuperAdminUsers();
          }
          const assignee = superAdmins.length > 0 ? superAdmins[0] : null;

          const historyEntry = {
            level: 2,
            priority: 'CRITICAL',
            escalatedAt: new Date().toISOString(),
            escalatedToUserId: assignee?.id || null,
            escalatedToUsername: assignee?.username || null,
            reason: 'Unresolved for more than 5 days — auto-escalated to Critical'
          };

          await storage.escalateDispute(dispute.id, {
            escalationLevel: 2,
            priority: 'CRITICAL',
            escalatedToUserId: assignee?.id || null,
            escalationHistory: [...existingHistory, historyEntry]
          });

          if (assignee) {
            await sendNotificationToUser(
              assignee.id,
              'Critical Dispute Escalation',
              `Dispute #${dispute.id} "${dispute.subject}" has been unresolved for over 5 days and requires immediate attention.`,
              '/admin?tab=disputes'
            ).catch(() => {});
          }

          logger.info(`[DisputeEscalation] Dispute #${dispute.id} escalated to CRITICAL (5+ days)`);

        } else if (ageMs >= FORTY_EIGHT_HOURS_MS && currentLevel < 1) {
          const nextPriority = getNextPriority(dispute.priority || 'MEDIUM');

          let assigneeId = dispute.assignedTo || null;
          let assigneeUsername: string | null = null;

          if (assigneeId) {
            const existingAssignee = await storage.getUser(assigneeId);
            assigneeUsername = existingAssignee?.username || null;
          } else {
            if (!superAdmins) {
              superAdmins = await storage.getSuperAdminUsers();
            }
            if (superAdmins.length > 0) {
              assigneeId = superAdmins[0].id;
              assigneeUsername = superAdmins[0].username;
            }
          }

          const historyEntry = {
            level: 1,
            priority: nextPriority,
            escalatedAt: new Date().toISOString(),
            escalatedToUserId: assigneeId,
            escalatedToUsername: assigneeUsername,
            reason: 'Unresolved for more than 48 hours — auto-escalated priority'
          };

          await storage.escalateDispute(dispute.id, {
            escalationLevel: 1,
            priority: nextPriority,
            escalatedToUserId: assigneeId,
            escalationHistory: [...existingHistory, historyEntry]
          });

          if (assigneeId) {
            await sendNotificationToUser(
              assigneeId,
              'Dispute Escalation Warning',
              `Dispute #${dispute.id} "${dispute.subject}" has been escalated to ${nextPriority} priority after 48 hours without resolution.`,
              '/admin?tab=disputes'
            ).catch(() => {});
          }

          logger.info(`[DisputeEscalation] Dispute #${dispute.id} escalated to ${nextPriority} (48+ hours)`);
        }
      } catch (disputeError) {
        logger.error(`[DisputeEscalation] Error processing dispute ${dispute.id}:`, disputeError);
      }
    }
  } catch (error) {
    logger.error('[DisputeEscalation] Job failed:', error);
  }
}

function getNextPriority(current: string): string {
  const levels: Record<string, string> = {
    'LOW': 'MEDIUM',
    'MEDIUM': 'HIGH',
    'HIGH': 'URGENT',
    'URGENT': 'URGENT',
    'CRITICAL': 'CRITICAL'
  };
  return levels[current] || current;
}

async function runSubscriptionExpiryWarningJob() {
  logger.info('[SubscriptionExpiry] Running daily subscription expiry warning check');

  try {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sixDaysFromNow = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);

    const expiringBusinesses = await db.select({
      id: businesses.id,
      name: businesses.name,
      ownerId: businesses.ownerId,
      subscriptionType: businesses.subscriptionType,
      subscriptionStatus: businesses.subscriptionStatus,
      nextBillingDate: businesses.nextBillingDate,
      trialEndsAt: businesses.trialEndsAt,
    }).from(businesses)
      .where(
        and(
          or(
            eq(businesses.subscriptionStatus, 'active'),
            eq(businesses.subscriptionStatus, 'trialing')
          ),
          or(
            and(
              gte(businesses.nextBillingDate, sixDaysFromNow),
              lte(businesses.nextBillingDate, sevenDaysFromNow)
            ),
            and(
              gte(businesses.trialEndsAt, sixDaysFromNow),
              lte(businesses.trialEndsAt, sevenDaysFromNow)
            )
          )
        )
      );

    logger.info(`[SubscriptionExpiry] Found ${expiringBusinesses.length} business(es) with subscriptions expiring in ~7 days`);

    for (const biz of expiringBusinesses) {
      try {
        if (!biz.ownerId) continue;

        const owner = await storage.getUser(biz.ownerId);
        if (!owner?.email) continue;

        const trialEnd = biz.trialEndsAt ? new Date(biz.trialEndsAt) : null;
        const billingEnd = biz.nextBillingDate ? new Date(biz.nextBillingDate) : null;
        let expiryDate: Date | null = null;
        if (trialEnd && trialEnd >= sixDaysFromNow && trialEnd <= sevenDaysFromNow) {
          expiryDate = trialEnd;
        } else if (billingEnd && billingEnd >= sixDaysFromNow && billingEnd <= sevenDaysFromNow) {
          expiryDate = billingEnd;
        } else {
          expiryDate = trialEnd || billingEnd;
        }
        if (!expiryDate) continue;

        const ownerName = owner.fullName || owner.username || 'Business Owner';

        await sendSubscriptionExpiryWarningEmail(
          owner.email,
          biz.name,
          ownerName,
          new Date(expiryDate),
          biz.subscriptionType || 'BUSINESS_ACCOUNT'
        );

        await sendNotificationToUser(
          biz.ownerId,
          'Subscription Expiring Soon',
          `Your subscription for ${biz.name} will expire on ${new Date(expiryDate).toLocaleDateString()}. Please ensure your payment method is up to date.`,
          '/business-dashboard?tab=subscription'
        ).catch(() => {});

        logger.info(`[SubscriptionExpiry] Sent expiry warning for business ${biz.id} (${biz.name}) to ${owner.email}`);
      } catch (bizError) {
        logger.error(`[SubscriptionExpiry] Error processing business ${biz.id}:`, bizError);
      }
    }
  } catch (error) {
    logger.error('[SubscriptionExpiry] Job failed:', error);
  }
}

export function startBillingJobs() {
  setTimeout(runAutoTopUpJob, 30_000);
  setTimeout(runDisputeEscalationJob, 45_000);
  setTimeout(runSubscriptionExpiryWarningJob, 60_000);

  setInterval(runAutoTopUpJob, TWENTY_FOUR_HOURS);
  setInterval(runDisputeEscalationJob, TWENTY_FOUR_HOURS);
  setInterval(runSubscriptionExpiryWarningJob, TWENTY_FOUR_HOURS);

  logger.info('[BillingJobs] Daily billing, dispute escalation, and subscription expiry job scheduler started');
}
