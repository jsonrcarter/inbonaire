/**
 * Subscription Service
 * Handles business subscription management, billing, and first-month-free trials
 */

import { type IStorage } from './storage';
import { PRICING, calculateNextBillingDate, isInFreeTrial } from '../shared/pricing';
import { createCustomerVault, chargeVault } from './cxpayClient';

export interface SubscriptionDetails {
  subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB';
  isFreeTrial: boolean;
  trialEndsAt: Date | null;
  nextBillingDate: Date | null;
  monthlyAmount: number;
  status: string;
}

export class SubscriptionService {
  constructor(private storage: IStorage) {}

  /**
   * Create a new subscription for a business (with first month free for eligible plans)
   */
  async createSubscription(
    businessId: number,
    subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB',
    paymentToken?: string
  ): Promise<SubscriptionDetails> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    const plan = PRICING.SUBSCRIPTIONS[subscriptionType];
    const isNewBusiness = !business.subscriptionStartDate;
    const isEligibleForTrial = plan.firstMonthFree && isNewBusiness;

    const now = new Date();
    const trialEndsAt = isEligibleForTrial ? calculateNextBillingDate(now, true) : null;
    const nextBillingDate = isEligibleForTrial ? trialEndsAt : calculateNextBillingDate(now, false);

    // Get the business account to find the owner/user
    const businessAccount = await this.storage.getBusinessAccountByBusinessId(businessId);
    if (!businessAccount) {
      throw new Error('Business account not found');
    }

    const user = await this.storage.getUser(businessAccount.userId);
    if (!user) {
      throw new Error('Business owner not found');
    }

    let cxpayVaultId = user.cxpayVaultId;

    // If payment token provided, create/update vault
    if (paymentToken) {
      const vaultResponse = await createCustomerVault(paymentToken);
      if (!vaultResponse.configured) {
        throw new Error(vaultResponse.message || 'Card payments are not configured');
      }
      if (!vaultResponse.success || !vaultResponse.vaultId) {
        throw new Error(vaultResponse.error || 'Failed to save card details');
      }
      cxpayVaultId = vaultResponse.vaultId;
      // Save vault to user and set preferred method
      await this.storage.updateUser(user.id, {
        cxpayVaultId: cxpayVaultId,
        preferredPaymentMethod: 'card'
      });
    }

    if (!isEligibleForTrial) {
      if (!cxpayVaultId) {
        throw new Error('No saved card found. Please provide a payment method.');
      }

      // Charge the vault for the first month if not a trial
      const chargeResponse = await chargeVault(cxpayVaultId, plan.monthlyCost, `Subscription: ${subscriptionType}`);
      if (!chargeResponse.configured) {
        throw new Error(chargeResponse.message || 'Card payments are not configured');
      }
      if (!chargeResponse.success) {
        throw new Error(chargeResponse.error || 'Failed to charge saved card');
      }
    }

    const subscriptionId = `sub_cxpay_${Date.now()}_${businessId}`;
    const subscriptionStatus = 'active';
    const periodEnd = nextBillingDate || now;

    // Update business in database
    await this.storage.updateBusiness(businessId, {
      subscriptionType,
      subscriptionStatus,
      subscriptionPlan: subscriptionType,
      subscriptionStartDate: now,
      nextBillingDate: nextBillingDate!,
      isInFreeTrial: isEligibleForTrial,
      trialEndsAt,
      // Stripe fields kept for compatibility but stopped being used for logic
      stripeSubscriptionId: subscriptionId,
      stripeSubscriptionStatus: subscriptionStatus,
      stripeSubscriptionPlan: subscriptionType,
      stripeSubscriptionPeriodEnd: periodEnd,
    });

    return {
      subscriptionType,
      isFreeTrial: isEligibleForTrial,
      trialEndsAt,
      nextBillingDate,
      monthlyAmount: plan.monthlyCost,
      status: subscriptionStatus,
    };
  }

  /**
   * Cancel a business subscription
   */
  async cancelSubscription(businessId: number): Promise<void> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    await this.storage.updateBusiness(businessId, {
      subscriptionType: 'NONE',
      subscriptionStatus: 'inactive',
      stripeSubscriptionStatus: 'canceled',
      isInFreeTrial: false,
      trialEndsAt: null,
    });
  }

  /**
   * Upgrade business subscription
   */
  async upgradeSubscription(
    businessId: number,
    newSubscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB'
  ): Promise<SubscriptionDetails> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    // Cancel existing subscription
    if (business.stripeSubscriptionId) {
      await this.cancelSubscription(businessId);
    }

    // Create new subscription (won't be eligible for free trial since not a new business)
    return this.createSubscription(businessId, newSubscriptionType);
  }

  /**
   * Get subscription details for a business
   */
  async getSubscriptionDetails(businessId: number): Promise<SubscriptionDetails | null> {
    const business = await this.storage.getBusiness(businessId);
    if (!business || !business.subscriptionType || business.subscriptionType === 'NONE') {
      return null;
    }

    // Type guard to ensure subscriptionType is valid
    const subscriptionType = business.subscriptionType as 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB';
    const plan = PRICING.SUBSCRIPTIONS[subscriptionType];
    const isFreeTrial = business.isInFreeTrial || false;

    return {
      subscriptionType,
      isFreeTrial,
      trialEndsAt: business.trialEndsAt || null,
      nextBillingDate: business.nextBillingDate || null,
      monthlyAmount: plan.monthlyCost,
      status: business.stripeSubscriptionStatus || 'active',
    };
  }

  /**
   * Check if a business is currently in free trial period
   */
  async checkFreeTrial(businessId: number): Promise<boolean> {
    const business = await this.storage.getBusiness(businessId);
    if (!business || !business.subscriptionStartDate) {
      return false;
    }

    // Check database flag first
    if (business.isInFreeTrial && business.trialEndsAt) {
      return new Date() < new Date(business.trialEndsAt);
    }

    return false;
  }

  /**
   * Sync subscription status from Stripe webhook
   * Note: Call this from webhook endpoint with the businessId from metadata
   * @deprecated Webhooks are no longer used with CXPay recurring vault flow
   */
  async syncSubscriptionFromWebhook(businessId: number, stripeSubscriptionId: string): Promise<void> {
    // This is now a no-op as we use CXPay vault charging directly
    console.log(`Stripe webhook received for business ${businessId}, but Stripe is being deprecated.`);
  }
}
