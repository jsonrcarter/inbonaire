/**
 * Subscription Service
 * Handles business subscription management, billing, and first-month-free trials
 */

import { type IStorage } from './storage';
import { PRICING, calculateNextBillingDate, isInFreeTrial } from '../shared/pricing';
import Stripe from 'stripe';
import { getStripeClient } from './stripeClient';

let stripe: Stripe | null = null;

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

  private async ensureStripe(): Promise<void> {
    if (!stripe) {
      stripe = await getStripeClient();
    }
  }

  /**
   * Create a new subscription for a business (with first month free for eligible plans)
   */
  async createSubscription(
    businessId: number,
    subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB'
  ): Promise<SubscriptionDetails> {
    await this.ensureStripe();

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

    // Create Stripe customer if not exists
    let stripeCustomerId = business.stripeCustomerId;
    if (!stripeCustomerId && stripe) {
      const customer = await stripe.customers.create({
        email: business.email || undefined,
        name: business.name,
        metadata: {
          businessId: businessId.toString(),
        },
      });
      stripeCustomerId = customer.id;
    }

    // TODO: Create Price IDs in Stripe Dashboard for each subscription plan
    // For now, stubbing Stripe subscription creation
    // When ready, use: items: [{ price: plan.stripePriceId }]
    
    // Placeholder: In production, create actual Stripe subscription
    const subscriptionId = `sub_${Date.now()}_${businessId}`;
    const subscriptionStatus = 'active';
    const periodEnd = nextBillingDate || now;

    // Update business in database
    await this.storage.updateBusiness(businessId, {
      subscriptionType,
      subscriptionStartDate: now,
      nextBillingDate: nextBillingDate!,
      isInFreeTrial: isEligibleForTrial,
      trialEndsAt,
      stripeCustomerId,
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

    // TODO: Enable Stripe cancellation when using real subscription IDs
    // if (business.stripeSubscriptionId && business.stripeSubscriptionId.startsWith('sub_')) {
    //   await stripe.subscriptions.cancel(business.stripeSubscriptionId);
    // }

    await this.storage.updateBusiness(businessId, {
      subscriptionType: 'NONE',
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
   */
  async syncSubscriptionFromWebhook(businessId: number, stripeSubscriptionId: string): Promise<void> {
    if (!stripe) {
      console.warn('Stripe not initialized - API key missing');
      return;
    }
    const subscriptionResponse = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    const subscription = subscriptionResponse as Stripe.Subscription; // Type assertion
    const business = await this.storage.getBusiness(businessId);
    
    if (!business) {
      console.warn(`No business found with ID ${businessId}`);
      return;
    }

    // Update business subscription status
    const periodEnd = (subscription as any).current_period_end || 0;
    await this.storage.updateBusiness(business.id, {
      stripeSubscriptionStatus: subscription.status,
      stripeSubscriptionPeriodEnd: new Date(periodEnd * 1000),
      nextBillingDate: new Date(periodEnd * 1000),
    });

    // If trial ended, update trial flags
    if (subscription.status === 'active' && business.isInFreeTrial) {
      await this.storage.updateBusiness(business.id, {
        isInFreeTrial: false,
      });
    }
  }
}
