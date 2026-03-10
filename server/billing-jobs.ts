/**
 * billing-jobs.ts
 * Daily background job for auto wallet top-up via saved CXPay vault.
 *
 * Required env vars (when ready):
 *   CXPAY_API_KEY — from cxpay.global merchant dashboard
 */

import { storage } from './storage';
import { chargeVault } from './cxpayClient';
import { sendNotificationToUser } from './push-notifications';
import { logger } from './logger';

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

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

export function startBillingJobs() {
  // Run once on startup (in case server was down on a scheduled day)
  setTimeout(runAutoTopUpJob, 30_000); // 30s delay after startup

  // Then run every 24 hours
  setInterval(runAutoTopUpJob, TWENTY_FOUR_HOURS);

  logger.info('[AutoTopUp] Daily billing job scheduler started');
}
