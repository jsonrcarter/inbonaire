/**
 * Subscription Service
 * Handles business subscription management, billing, and first-month-free trials
 */

import { type IStorage } from './storage';
import { PRICING, calculateNextBillingDate, isInFreeTrial } from '../shared/pricing';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-10-28.acacia',
});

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
    subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB'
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

    // Create Stripe customer if not exists
    let stripeCustomerId = business.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: business.email || undefined,
        name: business.name,
        metadata: {
          businessId: businessId.toString(),
        },
      });
      stripeCustomerId = customer.id;
    }

    // Create Stripe subscription
    const subscription = await stripe.subscriptions.create({
      customer: stripeCustomerId,
      items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: plan.name,
              description: plan.description,
            },
            recurring: {
              interval: 'month',
            },
            unit_amount: plan.monthlyCost * 100, // Convert to cents
          },
        },
      ],
      trial_end: isEligibleForTrial ? Math.floor(trialEndsAt!.getTime() / 1000) : undefined,
      metadata: {
        businessId: businessId.toString(),
        subscriptionType,
      },
    });

    // Update business in database
    await this.storage.updateBusiness(businessId, {
      subscriptionType,
      subscriptionStartDate: now,
      nextBillingDate: nextBillingDate!,
      isInFreeTrial: isEligibleForTrial,
      trialEndsAt,
      stripeCustomerId,
      stripeSubscriptionId: subscription.id,
      stripeSubscriptionStatus: subscription.status,
      stripeSubscriptionPlan: subscriptionType,
      stripeSubscriptionPeriodEnd: new Date(subscription.current_period_end * 1000),
    });

    return {
      subscriptionType,
      isFreeTrial: isEligibleForTrial,
      trialEndsAt,
      nextBillingDate,
      monthlyAmount: plan.monthlyCost,
      status: subscription.status,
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

    if (business.stripeSubscriptionId) {
      await stripe.subscriptions.cancel(business.stripeSubscriptionId);
    }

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
    const business = await this.storage.getBusinessById(businessId);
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
    const business = await this.storage.getBusinessById(businessId);
    if (!business || business.subscriptionType === 'NONE') {
      return null;
    }

    const plan = PRICING.SUBSCRIPTIONS[business.subscriptionType];
    const isFreeTrial = business.isInFreeTrial || false;

    return {
      subscriptionType: business.subscriptionType,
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
    const business = await this.storage.getBusinessById(businessId);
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
   */
  async syncSubscriptionFromWebhook(stripeSubscriptionId: string): Promise<void> {
    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    
    // Find business by Stripe subscription ID
    const businesses = await this.storage.listBusinesses();
    const business = businesses.find(b => b.stripeSubscriptionId === stripeSubscriptionId);
    
    if (!business) {
      console.warn(`No business found for Stripe subscription ${stripeSubscriptionId}`);
      return;
    }

    // Update business subscription status
    await this.storage.updateBusiness(business.id, {
      stripeSubscriptionStatus: subscription.status,
      stripeSubscriptionPeriodEnd: new Date(subscription.current_period_end * 1000),
      nextBillingDate: new Date(subscription.current_period_end * 1000),
    });

    // If trial ended, update trial flags
    if (subscription.status === 'active' && business.isInFreeTrial) {
      await this.storage.updateBusiness(business.id, {
        isInFreeTrial: false,
      });
    }
  }
}
