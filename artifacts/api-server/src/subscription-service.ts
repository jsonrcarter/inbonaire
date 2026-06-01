/**
 * Subscription Service
 * Handles business subscription management, billing, and first-month-free trials
 */

import { type IStorage } from './storage';
import { PRICING, calculateNextBillingDate, isInFreeTrial } from './shared/pricing';
import { createCustomerVault, chargeVault, type ChargeOptions } from './cxpayClient';

export type BasePlanType = 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS';

export interface SubscriptionDetails {
  subscriptionType: BasePlanType;
  isFreeTrial: boolean;
  trialEndsAt: Date | null;
  nextBillingDate: Date | null;
  monthlyAmount: number;
  status: string;
  happyHourClubActive: boolean;
  happyHourClubCost: number;
  totalMonthlyAmount: number;
}

export class SubscriptionService {
  constructor(private storage: Pick<IStorage, 'getBusiness' | 'updateBusiness' | 'getBusinessAccountByBusinessId' | 'getUser' | 'updateUser'>) {}

  /**
   * Create a new subscription for a business (with first month free for eligible plans)
   */
  async createSubscription(
    businessId: number,
    subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS',
    paymentToken?: string,
    cardSecurity: ChargeOptions = {}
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
      const chargeResponse = await chargeVault(cxpayVaultId, plan.monthlyCost, `Subscription: ${subscriptionType}`, cardSecurity);
      if (!chargeResponse.configured) {
        throw new Error(chargeResponse.message || 'Card payments are not configured');
      }
      if (!chargeResponse.success) {
        throw new Error(chargeResponse.error || 'Failed to charge saved card');
      }
    }

    const subscriptionStatus = 'active';

    await this.storage.updateBusiness(businessId, {
      subscriptionType,
      subscriptionStatus,
      subscriptionPlan: subscriptionType,
      subscriptionStartDate: now,
      nextBillingDate: nextBillingDate!,
      isInFreeTrial: isEligibleForTrial,
      trialEndsAt,
    });

    return {
      subscriptionType,
      isFreeTrial: isEligibleForTrial,
      trialEndsAt,
      nextBillingDate,
      monthlyAmount: plan.monthlyCost,
      status: subscriptionStatus,
      happyHourClubActive: false,
      happyHourClubCost: 0,
      totalMonthlyAmount: plan.monthlyCost,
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
      isInFreeTrial: false,
      trialEndsAt: null,
      happyHourClubActive: false,
    });
  }

  /**
   * Upgrade business subscription
   */
  async upgradeSubscription(
    businessId: number,
    newSubscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS'
  ): Promise<SubscriptionDetails> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    const hadHappyHourClub = business.happyHourClubActive || false;

    if (business.subscriptionStatus === 'active') {
      await this.cancelSubscription(businessId);
    }

    const result = await this.createSubscription(businessId, newSubscriptionType);

    if (hadHappyHourClub) {
      await this.storage.updateBusiness(businessId, { happyHourClubActive: true });
      result.happyHourClubActive = true;
      result.happyHourClubCost = PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost;
      result.totalMonthlyAmount = result.monthlyAmount + result.happyHourClubCost;
    }

    return result;
  }

  /**
   * Get subscription details for a business
   */
  async getSubscriptionDetails(businessId: number): Promise<SubscriptionDetails | null> {
    const business = await this.storage.getBusiness(businessId);
    if (!business || !business.subscriptionType || business.subscriptionType === 'NONE') {
      return null;
    }

    const rawType = business.subscriptionType as string;
    const basePlanType: BasePlanType = rawType === 'HAPPY_HOUR_CLUB' ? 'BUSINESS_ACCOUNT' : rawType as BasePlanType;
    
    const plan = PRICING.SUBSCRIPTIONS[basePlanType];
    const isFreeTrial = business.isInFreeTrial || false;
    const happyHourClubActive = business.happyHourClubActive || (rawType === 'HAPPY_HOUR_CLUB');
    const happyHourClubCost = happyHourClubActive ? PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost : 0;

    return {
      subscriptionType: basePlanType,
      isFreeTrial,
      trialEndsAt: business.trialEndsAt || null,
      nextBillingDate: business.nextBillingDate || null,
      monthlyAmount: plan.monthlyCost,
      status: business.subscriptionStatus || 'active',
      happyHourClubActive,
      happyHourClubCost,
      totalMonthlyAmount: plan.monthlyCost + happyHourClubCost,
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

  async joinHappyHourClub(businessId: number): Promise<void> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    if (business.businessType !== 'RESTAURANT') {
      throw new Error('Happy Hour Club is only available for restaurant businesses');
    }

    if (!business.subscriptionType || business.subscriptionType === 'NONE') {
      throw new Error('You must have an active subscription to join Happy Hour Club');
    }

    if (business.happyHourClubActive) {
      throw new Error('Happy Hour Club is already active');
    }

    const addOnCost = PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost;

    const businessAccount = await this.storage.getBusinessAccountByBusinessId(businessId);
    if (!businessAccount) {
      throw new Error('Business account not found');
    }
    const user = await this.storage.getUser(businessAccount.userId);
    if (!user) {
      throw new Error('Business owner not found');
    }

    if (!user.cxpayVaultId) {
      throw new Error('No saved card found. Please add a payment method before joining Happy Hour Club.');
    }

    const chargeResponse = await chargeVault(user.cxpayVaultId, addOnCost, 'Happy Hour Club Add-On');
    if (!chargeResponse.configured) {
      throw new Error(chargeResponse.message || 'Card payments are not configured');
    }
    if (!chargeResponse.success) {
      throw new Error(chargeResponse.error || 'Failed to charge for Happy Hour Club add-on');
    }

    if (business.subscriptionType === 'HAPPY_HOUR_CLUB') {
      await this.storage.updateBusiness(businessId, {
        subscriptionType: 'BUSINESS_ACCOUNT',
        happyHourClubActive: true,
      });
    } else {
      await this.storage.updateBusiness(businessId, {
        happyHourClubActive: true,
      });
    }
  }

  async migrateLegacyHappyHourClub(businessId: number): Promise<void> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) return;
    
    if (business.subscriptionType === 'HAPPY_HOUR_CLUB') {
      await this.storage.updateBusiness(businessId, {
        subscriptionType: 'BUSINESS_ACCOUNT',
        happyHourClubActive: true,
      });
    }
  }

  async renewSubscription(businessId: number): Promise<{ success: boolean; error?: string; transactionId?: string }> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      return { success: false, error: 'Business not found' };
    }

    const rawType = business.subscriptionType as string;
    if (!rawType || rawType === 'NONE') {
      return { success: false, error: 'No active subscription to renew' };
    }

    const basePlanType: BasePlanType = rawType === 'HAPPY_HOUR_CLUB' ? 'BUSINESS_ACCOUNT' : rawType as BasePlanType;
    const plan = PRICING.SUBSCRIPTIONS[basePlanType];
    const happyHourClubActive = business.happyHourClubActive || (rawType === 'HAPPY_HOUR_CLUB');
    const happyHourCost = happyHourClubActive ? PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost : 0;
    const totalAmount = plan.monthlyCost + happyHourCost;

    const businessAccount = await this.storage.getBusinessAccountByBusinessId(businessId);
    if (!businessAccount) {
      return { success: false, error: 'Business account not found' };
    }

    const user = await this.storage.getUser(businessAccount.userId);
    if (!user) {
      return { success: false, error: 'Business owner not found' };
    }

    if (!user.cxpayVaultId) {
      return { success: false, error: 'No saved payment method' };
    }

    const chargeResponse = await chargeVault(
      user.cxpayVaultId,
      totalAmount,
      `Subscription renewal: ${basePlanType}${happyHourClubActive ? ' + Happy Hour Club' : ''}`
    );

    if (!chargeResponse.configured) {
      return { success: false, error: 'Payment system not configured' };
    }

    if (!chargeResponse.success) {
      return { success: false, error: chargeResponse.error || 'Payment failed' };
    }

    const now = new Date();
    const currentBillingDate = business.nextBillingDate ? new Date(business.nextBillingDate) : now;
    const anchor = currentBillingDate > now ? currentBillingDate : now;
    const nextBillingDate = calculateNextBillingDate(anchor, false);

    await this.storage.updateBusiness(businessId, {
      subscriptionStatus: 'active',
      nextBillingDate,
      isInFreeTrial: false,
      subscriptionGracePeriodEnd: null,
    });

    return { success: true, transactionId: chargeResponse.transactionId };
  }

  async cancelHappyHourClub(businessId: number): Promise<void> {
    const business = await this.storage.getBusiness(businessId);
    if (!business) {
      throw new Error('Business not found');
    }

    if (business.businessType !== 'RESTAURANT') {
      throw new Error('Happy Hour Club is only available for restaurant businesses');
    }

    if (!business.happyHourClubActive) {
      throw new Error('Happy Hour Club is not active');
    }

    await this.storage.updateBusiness(businessId, {
      happyHourClubActive: false,
    });
  }

}
