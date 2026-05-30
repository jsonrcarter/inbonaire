/**
 * inBonaire Platform Pricing Configuration
 * Version: 2026 Wallet-Only App + Flexible POS
 * All monetary values are in USD
 */

export const PRICING = {
  MINIMUM_ORDER_AMOUNT: 2.50,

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
   * Platform Fee (paid by business, deducted from payout):
   *   - Under $15:   8%
   *   - $15 – $39.99: 7.5%
   *   - $40+:        6%
   *
   * Consumer Service Fee (paid by consumer):
   *   - Under $15: $0.50
   *   - $15 – $49.99: $0.75
   *   - $50+: $1.00
   */
  TRANSACTION_FEES: {
    ONLINE_ORDERS: {
      platformFeeTiers: [
        { maxSubtotal: 14.99, percent: 8.0 },
        { maxSubtotal: 39.99, percent: 7.5 },
        { maxSubtotal: Infinity, percent: 6.5 }
      ] as const,
      consumerServiceFee: [
        { maxSubtotal: 14.99, fee: 0.50 },
        { maxSubtotal: 49.99, fee: 0.75 },
        { maxSubtotal: Infinity, fee: 1.00 }
      ] as const,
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
      monthlyCost: 40,
      firstMonthFree: true,
      name: "inBonaire Business",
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
      name: "inBonaire Business Pro",
      description: "Includes full POS system, order management, and restaurant tools",
      features: [
        "Full POS system",
        "Order management",
        "Restaurant tools",
        "Staff management",
        "Inventory tracking",
        "Real-time sync",
        "All inBonaire Business features"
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
   * Event Ticket Platform Fee
   * Applied per paid ticket sold through inBonaire (price > $0).
   * Free-ticket events (price = $0) are never charged.
   */
  EVENTS: {
    TICKET_FEE: 0.65,
    description: "Per-ticket platform fee charged to the business for every paid ticket sold through inBonaire. Free tickets are exempt."
  },

  /**
   * Advertising Options
   */
  ADVERTISING: {
    SPECIAL_OFFER: {
      costPerDay: 3.50,
      flatRate30Days: 75,
      name: "Special Offer",
      description: "Promote limited-time offers displayed on your business profile and the shopping page",
      features: [
        "Custom duration (1–30 days)",
        "$3.50/day or $75 flat for 30 days",
        "Business profile placement",
        "Shopping page visibility"
      ]
    },
    PROMOTIONAL_BANNER: {
      cost: 80,
      duration: 30,
      durationLabel: "30 days",
      name: "Promotional Banner",
      description: "High-visibility banner promotion across the platform",
      features: [
        "30-day banner display",
        "Home page placement",
        "Category page placement",
        "Click tracking",
        "Performance analytics"
      ]
    },
    TOUR_LISTING: {
      cost: 80,
      name: "Tour Listing",
      description: "One-time fee to list a tour or attraction permanently",
      features: [
        "Permanent listing",
        "Tours & Attractions section",
        "Photo gallery",
        "Location mapping"
      ]
    },
    RENTAL_ACCESS: {
      cost: 80,
      name: "Rental Access",
      description: "One-time fee to unlock unlimited rental listing creation",
      features: [
        "Unlimited rental listings",
        "All rental categories",
        "Photo uploads",
        "Booking management"
      ]
    },
    COMMUNITY_CHALLENGE: {
      cost: 0,
      name: "Community Challenge",
      description: "Free for all businesses — engage customers with interactive challenges",
      features: [
        "QR code challenge steps",
        "Leaderboard tracking",
        "Customer engagement",
        "Completely free"
      ]
    }
  },
  // Default tax rates for Bonaire (used as fallback when DB rates not configured)
  TAX_RATES: {
    GOODS: 0.06,     // 6% ABB tax on goods
    SERVICES: 0.06,  // 6% ABB tax on services
  },

  // Consumer service fee (platform fee charged to consumer on checkout)
  CONSUMER_SERVICE_FEE: 0.025, // 2.5%
} as const;

export const TRANSACTION_FEES = PRICING.TRANSACTION_FEES;

/**
 * Calculate the platform fee for event ticket purchases.
 * Returns $0 for free tickets (ticketPrice = 0).
 * @param ticketPrice - price per ticket (0 for free events)
 * @param quantity - number of tickets being purchased
 */
export function calculateEventTicketFee(ticketPrice: number, quantity: number): number {
  if (ticketPrice <= 0) return 0;
  return parseFloat((PRICING.EVENTS.TICKET_FEE * quantity).toFixed(2));
}

/**
 * Get the platform fee percentage for a given subtotal using 3-tier bracket:
 * - Under $15:    8%
 * - $15 – $39.99: 7.5%
 * - $40+:         6%
 */
export function getPlatformFeePercent(subtotal: number): number {
  const tiers = PRICING.TRANSACTION_FEES.ONLINE_ORDERS.platformFeeTiers;
  for (const tier of tiers) {
    if (subtotal <= tier.maxSubtotal) {
      return tier.percent;
    }
  }
  return tiers[tiers.length - 1].percent;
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
 * Canonical alias for the Pro tier — maps to the DB enum value INBONAIRE_TEAMS.
 * Use INBONAIRE_BUSINESS_PRO in all new code and user-facing references.
 */
export const INBONAIRE_BUSINESS_PRO = 'INBONAIRE_TEAMS' as const;

/**
 * Get subscription plan details by type.
 * Accepts both the canonical alias INBONAIRE_BUSINESS_PRO and the legacy INBONAIRE_TEAMS value.
 */
export function getSubscriptionPlan(type: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'INBONAIRE_BUSINESS_PRO' | 'HAPPY_HOUR_CLUB') {
  const key = type === 'INBONAIRE_BUSINESS_PRO' ? 'INBONAIRE_TEAMS' : type;
  return PRICING.SUBSCRIPTIONS[key as 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB'];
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
export function getAdvertisingPlan(type: 'SPECIAL_OFFER' | 'PROMOTIONAL_BANNER' | 'TOUR_LISTING' | 'RENTAL_ACCESS' | 'COMMUNITY_CHALLENGE') {
  return PRICING.ADVERTISING[type];
}

/**
 * Calculate special offer cost based on duration
 * 30 days = flat $75, otherwise $3.50/day
 */
export function calculateSpecialOfferCost(durationDays: number): number {
  if (durationDays === 30) {
    return PRICING.ADVERTISING.SPECIAL_OFFER.flatRate30Days;
  }
  return parseFloat((durationDays * PRICING.ADVERTISING.SPECIAL_OFFER.costPerDay).toFixed(2));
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
