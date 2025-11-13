/**
 * inBonaire Platform Pricing Configuration
 * All monetary values are in USD
 */

export const PRICING = {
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
   * Transaction Fees
   */
  TRANSACTION_FEES: {
    IN_PERSON: {
      percentageFee: 1.9, // 1.9%
      fixedFee: 0.10, // $0.10
      description: "Applied to all in-person transactions processed through the Teams POS app"
    },
    ONLINE_ORDERS: {
      minimumFee: 2.50, // $2.50 flat fee for orders under $50
      percentageFee: 4.5, // 4.5%
      fixedFee: 0.50, // $0.50
      threshold: 50, // $50 threshold
      description: "For online orders under $50, apply flat $2.50. For $50+, apply 4.5% + $0.50"
    }
  },

  /**
   * Subscription Plans
   */
  SUBSCRIPTIONS: {
    BUSINESS_ACCOUNT: {
      monthlyCost: 35, // $35/month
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
      monthlyCost: 65, // $65/month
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
      monthlyCost: 80, // $80/month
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
      cost: 27, // $27
      duration: 7, // days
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
      cost: 95, // $95
      duration: 30, // days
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

// Export TRANSACTION_FEES separately for convenience
export const TRANSACTION_FEES = PRICING.TRANSACTION_FEES;

/**
 * Calculate transaction fee for in-person payments
 * Formula: (amount * 1.9%) + $0.10
 */
export function calculateInPersonFee(amount: number): number {
  const { percentageFee, fixedFee } = PRICING.TRANSACTION_FEES.IN_PERSON;
  return (amount * (percentageFee / 100)) + fixedFee;
}

/**
 * Calculate transaction fee for online orders
 * - Orders under $50: flat $2.50 fee
 * - Orders $50+: (amount * 4.5%) + $0.50
 */
export function calculateOnlineFee(amount: number): number {
  const { minimumFee, percentageFee, fixedFee, threshold } = PRICING.TRANSACTION_FEES.ONLINE_ORDERS;
  
  if (amount < threshold) {
    return minimumFee;
  }
  
  return (amount * (percentageFee / 100)) + fixedFee;
}

/**
 * Calculate total amount including fees
 */
export function calculateTotalWithFee(amount: number, isInPerson: boolean): {
  subtotal: number;
  fee: number;
  total: number;
} {
  const fee = isInPerson ? calculateInPersonFee(amount) : calculateOnlineFee(amount);
  
  return {
    subtotal: amount,
    fee: parseFloat(fee.toFixed(2)),
    total: parseFloat((amount + fee).toFixed(2))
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
    // First month free - billing starts after 30 days
    nextBilling.setDate(nextBilling.getDate() + 30);
  } else {
    // Regular billing - next month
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
