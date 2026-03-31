/**
 * billing-jobs.ts
 * Daily background jobs:
 * 1. Auto wallet top-up via saved CXPay vault
 * 2. Dispute auto-escalation
 * 3. Subscription auto-renewal billing
 * 4. Subscription expiry warning emails
 *
 * Required env vars (when ready):
 *   CXPAY_API_KEY — from cxpay.global merchant dashboard
 */

import { storage, IStorage } from './storage';
import { chargeVault } from './cxpayClient';
import { sendNotificationToUser } from './push-notifications';
import { sendSubscriptionExpiryWarningEmail, sendEmail } from './gmail';
import { SubscriptionService } from './subscription-service';
import { PRICING } from '../shared/pricing';
import { logger } from './logger';
import { db } from './db';
import { businesses } from '../shared/schema';
import { and, eq, gte, lte, or } from 'drizzle-orm';

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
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

async function runSubscriptionRenewalJob() {
  logger.info('[SubscriptionRenewal] Running daily subscription renewal job');
  const subscriptionService = new SubscriptionService(storage as unknown as IStorage);

  try {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + TWENTY_FOUR_HOURS);

    const expiringBusinesses = await storage.getBusinessesWithExpiringSubscriptions(tomorrow);
    logger.info(`[SubscriptionRenewal] Found ${expiringBusinesses.length} subscription(s) expiring within 24 hours`);

    for (const business of expiringBusinesses) {
      try {
        const result = await subscriptionService.renewSubscription(business.id);

        const businessAccount = await storage.getBusinessAccountByBusinessId(business.id);
        const userId = businessAccount?.userId;
        const user = userId ? await storage.getUser(userId) : null;

        if (result.success) {
          const rawType = business.subscriptionType as string;
          const basePlanType = rawType === 'HAPPY_HOUR_CLUB' ? 'BUSINESS_ACCOUNT' : rawType;
          const plan = PRICING.SUBSCRIPTIONS[basePlanType as keyof typeof PRICING.SUBSCRIPTIONS];
          const happyHourActive = business.happyHourClubActive || rawType === 'HAPPY_HOUR_CLUB';
          const happyHourCost = happyHourActive ? PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost : 0;
          const totalAmount = (plan?.monthlyCost || 0) + happyHourCost;

          logger.info(`[SubscriptionRenewal] Successfully renewed subscription for business ${business.id} (ref: ${result.transactionId})`);

          if (userId) {
            await sendNotificationToUser(
              userId,
              'Subscription Renewed',
              `Your ${business.name || 'business'} subscription has been renewed. $${totalAmount.toFixed(2)} was charged to your saved card.`,
              '/business/subscription'
            ).catch(() => {});
          }

          if (user?.email) {
            const emailHtml = `
              <!DOCTYPE html>
              <html>
              <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
                  <p style="color: #666;">Subscription Renewal Confirmation</p>
                </div>
                <div style="background-color: #f0fdf4; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
                  <h2 style="color: #1f2937; margin-top: 0;">Subscription Renewed</h2>
                  <p>Hi ${user.username || 'there'},</p>
                  <p>Your <strong>${plan?.name || basePlanType}</strong> subscription for <strong>${business.name || 'your business'}</strong> has been successfully renewed.</p>
                  <table style="width: 100%; margin: 16px 0; font-size: 14px;">
                    <tr><td style="padding: 6px 0; color: #666;">Amount Charged</td><td style="text-align: right; font-weight: 600;">$${totalAmount.toFixed(2)}</td></tr>
                    <tr><td style="padding: 6px 0; color: #666;">Transaction ID</td><td style="text-align: right;">${result.transactionId || 'N/A'}</td></tr>
                  </table>
                </div>
                <div style="text-align: center; color: #9ca3af; font-size: 12px; padding-top: 20px;">
                  <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
                </div>
              </body>
              </html>
            `;
            await sendEmail(user.email, 'Subscription Renewed — inBonaire', emailHtml).catch(() => {});
          }
        } else {
          logger.warn(`[SubscriptionRenewal] Payment failed for business ${business.id}: ${result.error}`);

          const gracePeriodEnd = new Date(now.getTime() + THREE_DAYS_MS);
          await storage.updateBusiness(business.id, {
            subscriptionStatus: 'past_due',
            subscriptionGracePeriodEnd: gracePeriodEnd,
          } as any);

          if (userId) {
            await sendNotificationToUser(
              userId,
              'Subscription Payment Failed',
              `We couldn't renew your ${business.name || 'business'} subscription. Please update your payment method within 3 days to avoid service interruption.`,
              '/business/subscription'
            ).catch(() => {});
          }

          if (user?.email) {
            const emailHtml = `
              <!DOCTYPE html>
              <html>
              <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
                  <p style="color: #666;">Subscription Payment Issue</p>
                </div>
                <div style="background-color: #fef2f2; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
                  <h2 style="color: #991b1b; margin-top: 0;">Payment Failed</h2>
                  <p>Hi ${user.username || 'there'},</p>
                  <p>We were unable to process the renewal payment for your <strong>${business.name || 'business'}</strong> subscription.</p>
                  <p><strong>Reason:</strong> ${result.error}</p>
                  <p>You have a <strong>3-day grace period</strong> to update your payment method. If payment is not resolved by <strong>${gracePeriodEnd.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</strong>, your subscription will be deactivated.</p>
                  <div style="text-align: center; margin: 24px 0;">
                    <a href="/business/subscription" style="background-color: #f59e0b; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Update Payment Method</a>
                  </div>
                </div>
                <div style="text-align: center; color: #9ca3af; font-size: 12px; padding-top: 20px;">
                  <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
                </div>
              </body>
              </html>
            `;
            await sendEmail(user.email, 'Action Required: Subscription Payment Failed — inBonaire', emailHtml).catch(() => {});
          }
        }
      } catch (bizError) {
        logger.error(`[SubscriptionRenewal] Error processing business ${business.id}:`, bizError);
      }
    }

    const graceExpiredBusinesses = await storage.getBusinessesInSubscriptionGracePeriod(now);
    logger.info(`[SubscriptionRenewal] Found ${graceExpiredBusinesses.length} subscription(s) with expired grace period`);

    for (const business of graceExpiredBusinesses) {
      try {
        const retryResult = await subscriptionService.renewSubscription(business.id);

        const businessAccount = await storage.getBusinessAccountByBusinessId(business.id);
        const userId = businessAccount?.userId;
        const user = userId ? await storage.getUser(userId) : null;

        if (retryResult.success) {
          logger.info(`[SubscriptionRenewal] Grace period retry succeeded for business ${business.id}`);

          if (userId) {
            await sendNotificationToUser(
              userId,
              'Subscription Renewed',
              `Great news! Your ${business.name || 'business'} subscription has been successfully renewed after the grace period.`,
              '/business/subscription'
            ).catch(() => {});
          }

          if (user?.email) {
            const rawType = business.subscriptionType as string;
            const basePlanType = rawType === 'HAPPY_HOUR_CLUB' ? 'BUSINESS_ACCOUNT' : rawType;
            const plan = PRICING.SUBSCRIPTIONS[basePlanType as keyof typeof PRICING.SUBSCRIPTIONS];
            const emailHtml = `
              <!DOCTYPE html>
              <html>
              <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
                  <p style="color: #666;">Subscription Renewal Confirmation</p>
                </div>
                <div style="background-color: #f0fdf4; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
                  <h2 style="color: #1f2937; margin-top: 0;">Subscription Renewed</h2>
                  <p>Hi ${user.username || 'there'},</p>
                  <p>Your <strong>${plan?.name || basePlanType}</strong> subscription for <strong>${business.name || 'your business'}</strong> has been successfully renewed after the grace period.</p>
                  <table style="width: 100%; margin: 16px 0; font-size: 14px;">
                    <tr><td style="padding: 6px 0; color: #666;">Transaction ID</td><td style="text-align: right;">${retryResult.transactionId || 'N/A'}</td></tr>
                  </table>
                </div>
                <div style="text-align: center; color: #9ca3af; font-size: 12px; padding-top: 20px;">
                  <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
                </div>
              </body>
              </html>
            `;
            await sendEmail(user.email, 'Subscription Renewed — inBonaire', emailHtml).catch(() => {});
          }
        } else {
          logger.warn(`[SubscriptionRenewal] Grace period expired and retry failed for business ${business.id} — deactivating`);

          await storage.updateBusiness(business.id, {
            subscriptionStatus: 'inactive',
            subscriptionGracePeriodEnd: null,
          } as any);

          if (userId) {
            await sendNotificationToUser(
              userId,
              'Subscription Deactivated',
              `Your ${business.name || 'business'} subscription has been deactivated due to payment failure. Please renew manually to restore access.`,
              '/business/subscription'
            ).catch(() => {});
          }

          if (user?.email) {
            const emailHtml = `
              <!DOCTYPE html>
              <html>
              <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
                  <p style="color: #666;">Subscription Deactivated</p>
                </div>
                <div style="background-color: #fef2f2; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
                  <h2 style="color: #991b1b; margin-top: 0;">Subscription Deactivated</h2>
                  <p>Hi ${user.username || 'there'},</p>
                  <p>Your subscription for <strong>${business.name || 'your business'}</strong> has been deactivated because the renewal payment could not be processed after the 3-day grace period.</p>
                  <p>You can reactivate your subscription at any time by updating your payment method and subscribing again from your business dashboard.</p>
                  <div style="text-align: center; margin: 24px 0;">
                    <a href="/business/subscription" style="background-color: #f59e0b; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Reactivate Subscription</a>
                  </div>
                </div>
                <div style="text-align: center; color: #9ca3af; font-size: 12px; padding-top: 20px;">
                  <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
                </div>
              </body>
              </html>
            `;
            await sendEmail(user.email, 'Subscription Deactivated — inBonaire', emailHtml).catch(() => {});
          }
        }
      } catch (bizError) {
        logger.error(`[SubscriptionRenewal] Error processing grace-expired business ${business.id}:`, bizError);
      }
    }
  } catch (error) {
    logger.error('[SubscriptionRenewal] Job failed:', error);
  }
}

export function startBillingJobs() {
  setTimeout(runAutoTopUpJob, 30_000);
  setTimeout(runDisputeEscalationJob, 45_000);
  setTimeout(runSubscriptionExpiryWarningJob, 60_000);
  setTimeout(runSubscriptionRenewalJob, 75_000);

  setInterval(runAutoTopUpJob, TWENTY_FOUR_HOURS);
  setInterval(runDisputeEscalationJob, TWENTY_FOUR_HOURS);
  setInterval(runSubscriptionExpiryWarningJob, TWENTY_FOUR_HOURS);
  setInterval(runSubscriptionRenewalJob, TWENTY_FOUR_HOURS);

  logger.info('[BillingJobs] Daily billing, dispute escalation, subscription expiry warning, and subscription renewal job scheduler started');
}
