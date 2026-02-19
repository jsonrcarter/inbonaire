/**
 * inBonaire Platform Pricing Configuration
 * Version: 2026 Wallet-Only App + Flexible POS
 * All monetary values are in USD
 */

export const PRICING = {
  MINIMUM_ORDER_AMOUNT: 2.50,

  /**
   * Tax Rates (Bonaire)
   * Source: Bonaire expenditure tax regulations
   */
  TAX_RATES: {
    GOODS: 0.08, // 8% tax rate for supply of goods
    SERVICES: 0.06, // 6% tax rate for rendering of services
    description: "Bonaire expenditure tax rates - 8% for goods, 6% for services"
  },

  /**
   * Consumer App Payment Rules
   * Consumer accounts can ONLY pay via inWallet (preloaded funds).
   * Direct card payments are NOT available for consumer app orders.
   */
  PAYMENT_RULES: {
    CONSUMER_APP: {
      allowedMethods: ['wallet'] as const,
      description: "Consumer account users can only purchase and process payments via in-wallet credits (preloaded funds). Direct card payments are not available in the app."
    },
    BUSINESS_POS: {
      allowedMethods: ['cash', 'card', 'qr', 'wallet', 'contactless'] as const,
      description: "Businesses retain full flexibility for in-person transactions via POS terminal."
    }
  },

  /**
   * App Transaction Fees (Consumer Online Orders — Wallet-Only)
   * 
   * Platform Fee (paid by business):
   *   - Sliding scale: 10% for orders under $15
   *   - Decreases by 0.1% for every $1 above $15
   *   - Floors at 6.5% (reached at $50 and stays there)
   * 
   * Consumer Service Fee (paid by consumer):
   *   - Under $15: $0.50
   *   - $15 – $49.99: $0.75
   *   - $50+: $1.00
   */
  TRANSACTION_FEES: {
    ONLINE_ORDERS: {
      platformFee: {
        basePercent: 10.0,
        reductionPerDollar: 0.1,
        reductionStartsAt: 15,
        minimumPercent: 6.5,
        description: "Sliding scale: 10% under $15, drops 0.1% per $1 above $15, floors at 6.5% at $50+"
      },
      consumerServiceFee: [
        { maxSubtotal: 14.99, fee: 0.50 },
        { maxSubtotal: 49.99, fee: 0.75 },
        { maxSubtotal: Infinity, fee: 1.00 }
      ],
      description: "Platform fee deducted from business payout. Service fee added to consumer total at checkout."
    },
    IN_PERSON: {
      percentageFee: 2.8,
      fixedFee: 0.15,
      description: "Applied to all in-person transactions processed through the Teams POS app"
    }
  },

  /**
   * Subscription Plans
   */
  SUBSCRIPTIONS: {
    BUSINESS_ACCOUNT: {
      monthlyCost: 35,
      firstMonthFree: true,
      name: "Business Account",
      description: "Includes business dashboard, analytics, menu management, and profile listing",
      features: [
        "Business dashboard",
        "Analytics & insights",
        "Menu management",
        "Profile listing",
        "Customer reviews"
      ]
    },
    INBONAIRE_TEAMS: {
      monthlyCost: 65,
      firstMonthFree: true,
      name: "inBonaire Teams",
      description: "Includes full POS system, order management, and restaurant tools",
      features: [
        "Full POS system",
        "Order management",
        "Restaurant tools",
        "Staff management",
        "Inventory tracking",
        "Real-time sync",
        "All Business Account features"
      ]
    },
    HAPPY_HOUR_CLUB: {
      monthlyCost: 80,
      firstMonthFree: false,
      name: "Happy Hour Club",
      description: "Premium promotional visibility in Happy Hour Club section",
      features: [
        "Premium Happy Hour listing",
        "Featured placement",
        "Special badge",
        "Priority visibility",
        "Analytics dashboard"
      ]
    }
  },

  /**
   * Advertising Options
   */
  ADVERTISING: {
    WEEKLY_SPECIAL: {
      cost: 27,
      duration: 7,
      durationLabel: "1 week",
      name: "Weekly Special",
      description: "Promote limited-time offers or menu items in weekly highlight section",
      features: [
        "7-day promotion",
        "Weekly highlights section",
        "Featured badge",
        "Push notifications"
      ]
    },
    MONTHLY_BANNER: {
      cost: 95,
      duration: 30,
      durationLabel: "1 month",
      name: "Monthly Banner",
      description: "High-visibility banner promotion across app sections",
      features: [
        "30-day banner display",
        "High-visibility placement",
        "All app sections",
        "Click tracking",
        "Performance analytics"
      ]
    }
  }
} as const;

export const TRANSACTION_FEES = PRICING.TRANSACTION_FEES;

/**
 * Calculate the sliding platform fee percentage for a given subtotal.
 * - 10% for subtotals under $15
 * - Drops by 0.1% for every $1 above $15
 * - Floors at 6.5% (reached at $50+)
 */
export function getPlatformFeePercent(subtotal: number): number {
  const { basePercent, reductionPerDollar, reductionStartsAt, minimumPercent } = PRICING.TRANSACTION_FEES.ONLINE_ORDERS.platformFee;
  
  if (subtotal < reductionStartsAt) {
    return basePercent;
  }
  
  const dollarsAboveThreshold = subtotal - reductionStartsAt;
  const reduction = dollarsAboveThreshold * reductionPerDollar;
  const percent = basePercent - reduction;
  
  return Math.max(minimumPercent, parseFloat(percent.toFixed(1)));
}

/**
 * Calculate the platform fee amount (paid by business, deducted from payout)
 */
export function calculatePlatformFee(subtotal: number): { percent: number; amount: number } {
  const percent = getPlatformFeePercent(subtotal);
  const amount = parseFloat((subtotal * (percent / 100)).toFixed(2));
  return { percent, amount };
}

/**
 * Calculate the consumer service fee (paid by consumer, added at checkout)
 */
export function calculateConsumerServiceFee(subtotal: number): number {
  const tiers = PRICING.TRANSACTION_FEES.ONLINE_ORDERS.consumerServiceFee;
  for (const tier of tiers) {
    if (subtotal <= tier.maxSubtotal) {
      return tier.fee;
    }
  }
  return tiers[tiers.length - 1].fee;
}

/**
 * Calculate full online order fee breakdown
 */
export function calculateOnlineOrderFees(subtotal: number): {
  subtotal: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  consumerServiceFee: number;
  consumerTotal: number;
  vendorPayout: number;
  platformRevenue: number;
} {
  const { percent: platformFeePercent, amount: platformFeeAmount } = calculatePlatformFee(subtotal);
  const consumerServiceFee = calculateConsumerServiceFee(subtotal);
  
  return {
    subtotal,
    platformFeePercent,
    platformFeeAmount,
    consumerServiceFee,
    consumerTotal: parseFloat((subtotal + consumerServiceFee).toFixed(2)),
    vendorPayout: parseFloat((subtotal - platformFeeAmount).toFixed(2)),
    platformRevenue: parseFloat((platformFeeAmount + consumerServiceFee).toFixed(2))
  };
}

/**
 * Calculate transaction fee for in-person POS payments
 * Formula: (amount * 2.8%) + $0.15
 */
export function calculateInPersonFee(amount: number): number {
  const { percentageFee, fixedFee } = PRICING.TRANSACTION_FEES.IN_PERSON;
  return parseFloat(((amount * (percentageFee / 100)) + fixedFee).toFixed(2));
}

/**
 * Legacy compatibility: Calculate online fee (returns platform fee amount)
 */
export function calculateOnlineFee(amount: number): number {
  return calculatePlatformFee(amount).amount;
}

/**
 * Calculate total amount including fees
 */
export function calculateTotalWithFee(amount: number, isInPerson: boolean): {
  subtotal: number;
  fee: number;
  total: number;
} {
  if (isInPerson) {
    const fee = calculateInPersonFee(amount);
    return {
      subtotal: amount,
      fee,
      total: parseFloat((amount + fee).toFixed(2))
    };
  }
  
  const fees = calculateOnlineOrderFees(amount);
  return {
    subtotal: amount,
    fee: fees.consumerServiceFee,
    total: fees.consumerTotal
  };
}

/**
 * Get subscription plan details by type
 */
export function getSubscriptionPlan(type: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB') {
  return PRICING.SUBSCRIPTIONS[type];
}

/**
 * Calculate next billing date (30 days from registration for new accounts)
 */
export function calculateNextBillingDate(registrationDate: Date, isNewAccount: boolean): Date {
  const nextBilling = new Date(registrationDate);
  
  if (isNewAccount) {
    nextBilling.setDate(nextBilling.getDate() + 30);
  } else {
    nextBilling.setMonth(nextBilling.getMonth() + 1);
  }
  
  return nextBilling;
}

/**
 * Check if account is in free trial period
 */
export function isInFreeTrial(registrationDate: Date, currentDate: Date = new Date()): boolean {
  const daysSinceRegistration = Math.floor((currentDate.getTime() - registrationDate.getTime()) / (1000 * 60 * 60 * 24));
  return daysSinceRegistration < 30;
}

/**
 * Get advertising campaign details by type
 */
export function getAdvertisingPlan(type: 'WEEKLY_SPECIAL' | 'MONTHLY_BANNER') {
  return PRICING.ADVERTISING[type];
}

/**
 * Format currency for display
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}
