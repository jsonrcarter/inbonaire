import { pgTable, text, serial, integer, smallint, boolean, timestamp, pgEnum, json, jsonb, decimal, uniqueIndex, index, varchar, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// User schema
export const authProviderEnum = pgEnum('auth_provider', ['LOCAL', 'GOOGLE', 'FACEBOOK']);
export const userRoleEnum = pgEnum('user_role', ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'SUPPORT', 'DRIVER']);
export const friendshipStatusEnum = pgEnum('friendship_status', ['PENDING', 'ACCEPTED', 'BLOCKED', 'DECLINED']);
export const profileVisibilityEnum = pgEnum('profile_visibility', ['PUBLIC', 'FRIENDS_ONLY', 'PRIVATE']);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password"),
  fullName: text("full_name"),
  profilePicture: text("profile_picture"),
  profilePictureType: text("profile_picture_type"), // Store image format (jpg, png, webp)
  authProvider: authProviderEnum("auth_provider").default('LOCAL'),
  authProviderId: text("auth_provider_id"),
  role: userRoleEnum("role").default('CUSTOMER'),
  emailVerified: boolean("email_verified").default(false),
  verificationToken: text("verification_token"),
  verificationTokenExpiry: timestamp("verification_token_expiry"),
  resetPasswordToken: text("reset_password_token"),
  resetPasswordExpiry: timestamp("reset_password_expiry"),
  passwordResetRequired: boolean("password_reset_required").default(false),
  lastLogin: timestamp("last_login"),
  lastActive: timestamp("last_active"),
  failedLoginAttempts: integer("failed_login_attempts").default(0),
  lockedUntil: timestamp("locked_until"),
  preferredLanguage: text("preferred_language").default('en'),
  phoneNumber: text("phone_number"), // User phone number for contact
  accountId: text("account_id").unique(), // Public 6-digit account identifier (user-selectable or auto-generated)
  dateOfBirth: date("date_of_birth"), // User date of birth
  // Profile display settings
  displayName: text("display_name"), // Public name shown to other users
  contactEmail: text("contact_email"), // Separate contact email (shown on profile, different from login email)
  bio: text("bio"), // Max 200 characters
  bannerImage: text("banner_image"), // Header banner photo URL
  profileVisibility: profileVisibilityEnum("profile_visibility").default('PUBLIC'),
  // Privacy settings for friend interactions
  shareFavorites: boolean("share_favorites").default(true),
  shareWishlist: boolean("share_wishlist").default(true),
  shareChallenges: boolean("share_challenges").default(true),
  shareConfirmedEvents: boolean("share_confirmed_events").default(true),
  allowGiftsFromFriends: boolean("allow_gifts_from_friends").default(true),
  shareBirthday: boolean("share_birthday").default(true),
  // inWallet balance
  walletBalance: decimal("wallet_balance", { precision: 10, scale: 2 }).default('0.00').notNull(),
  // Auto top-up settings
  autoTopUpEnabled: boolean("auto_topup_enabled").default(false),
  autoTopUpAmount: decimal("auto_topup_amount", { precision: 10, scale: 2 }).default('50.00'),
  autoTopUpDay: integer("auto_topup_day").default(1),
  // CXPay Integration
  preferredPaymentMethod: text("preferred_payment_method"), // 'card' | null (legacy 'bank' value retained for backward compat)
  cxpayVaultId: text("cxpay_vault_id"),
  // Legacy/unused — Stripe fields retained in DB schema to avoid migration risk; all payment processing uses CXPay
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeSubscriptionStatus: text("stripe_subscription_status"),
  stripeSubscriptionPlan: text("stripe_subscription_plan"),
  stripeSubscriptionPeriodEnd: timestamp("stripe_subscription_period_end"),
  profileQrToken: text("profile_qr_token").unique(),
  termsAcceptedAt: timestamp("terms_accepted_at"),
  privacyAcceptedAt: timestamp("privacy_accepted_at"),
  termsVersionAccepted: text("terms_version_accepted"),
  profileComplete: boolean("profile_complete").default(true),
  // Support agent availability
  agentStatus: text("agent_status").default('online'), // 'online' | 'away' | 'busy'
  // Support notification preferences (JSONB stored as JSON)
  supportNotificationPrefs: json("support_notification_prefs").$type<{
    newTicket: boolean;
    ticketEscalated: boolean;
    newMessage: boolean;
    feedbackReceived: boolean;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
  fullName: true,
  profilePicture: true,
  profilePictureType: true,
  authProvider: true,
  authProviderId: true,
  role: true,
  emailVerified: true,
  preferredLanguage: true,
  phoneNumber: true,
  accountId: true,
  displayName: true,
  bio: true,
  bannerImage: true,
  profileVisibility: true,
  shareChallenges: true,
  shareConfirmedEvents: true,
  termsAcceptedAt: true,
  privacyAcceptedAt: true,
  termsVersionAccepted: true,
});

// Type for user profile visibility
export type ProfileVisibility = 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE';

// Business Categories
export const businessCategoryEnum = pgEnum('business_category', [
  // Restaurant categories
  'LOCAL_CUISINE', 
  'DINING', 
  'FAST_FOOD', 
  'INTERNATIONAL',
  'FOOD_TRUCK',
  'HOME_KITCHEN',
  'BAKERY',

  // Shop categories
  'CLOTHING',
  'SOUVENIRS',
  'GROCERIES',
  'ART',
  'JEWELRY',
  'PRODUCTS',
  'SERVICES',
  'OTHER',

  // Spa & Wellness categories
  'SPA_WELLNESS',
  'MASSAGE',
  'YOGA',
  'BEAUTY',
  'FITNESS',
  'DIVE_SHOPS',
  'TOUR_GUIDES',

  // Rental categories
  'RENTAL',
  'EQUIPMENT_RENTAL',
  'EVENT_SPACE',
  'COMMERCIAL_GEAR',
  'CAR_RENTAL',

  // Repair categories
  'REPAIR',
  'MECHANICS',
  'CONTRACTORS',
  'ELECTRICIANS',
  'PLUMBING',
  'ELECTRONICS',

  // Other service categories
  'OTHER_SERVICES',
  'TAILORING',
  'CHILDCARE',
  'PETCARE',
  'PHOTOGRAPHY',
  'HOME_DECOR',
  'CLEANING',
  'DIGITAL'
]);

// Price Range Enum
export const priceRangeEnum = pgEnum('price_range', ['LOW', 'MEDIUM', 'HIGH']);

// Business Types Enum
export const businessTypeEnum = pgEnum('business_type', ['RESTAURANT', 'SHOP', 'SERVICE']);

// Verification status enum
export const verificationStatusEnum = pgEnum('verification_status', ['PENDING', 'VERIFIED', 'REJECTED']);

// Subscription type enum
export const subscriptionTypeEnum = pgEnum('subscription_type', ['NONE', 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS', 'HAPPY_HOUR_CLUB']);

// Platform configuration (key-value settings)
export const platformConfig = pgTable("platform_config", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Business schema
export const businesses = pgTable("businesses", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id"),
  name: text("name").notNull(),
  description: text("description"),
  address: text("address"),
  phone: text("phone"),
  website: text("website"),
  email: text("email"),
  imageUrl: text("image_url"),
  logoUrl: text("logo_url"), // Business profile/logo photo
  latitude: text("latitude"),
  longitude: text("longitude"),
  priceRange: priceRangeEnum("price_range"),
  businessType: businessTypeEnum("business_type").notNull(),
  isPremium: boolean("is_premium").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  // New fields
  mainCategory: text("main_category"), // SPA_WELLNESS, RENTAL, REPAIR, OTHER_SERVICES
  subCategory: text("sub_category"), // TECHNICIAN, EDUCATION, LAW_FINANCE, MEDIA, OTHER, BUILDERS, etc.
  verificationStatus: verificationStatusEnum("verification_status").default('PENDING'),
  verifiedAt: timestamp("verified_at"),
  safetyCertified: boolean("safety_certified").default(false),
  safetyExpiresAt: timestamp("safety_expires_at"),
  responseTime: text("response_time"), // "Within 1 hour", "Same day", etc.

  // Business type-specific features
  hasMenuManagement: boolean("has_menu_management").default(false),
  hasTableReservation: boolean("has_table_reservation").default(false),
  hasInventoryManagement: boolean("has_inventory_management").default(false),
  hasBookingCalendar: boolean("has_booking_calendar").default(false),
  hasStaffAssignment: boolean("has_staff_assignment").default(false),

  // Order capability flags
  acceptsOrders: boolean("accepts_orders").default(true),
  onlineOrdersEnabled: boolean("online_orders_enabled").default(true),
  pickupEnabled: boolean("pickup_enabled").default(true),
  deliveryAvailable: boolean("delivery_available").default(false),
  mobileServiceAvailable: boolean("mobile_service_available").default(false),
  giftsEnabled: boolean("gifts_enabled").default(true),
  bookingsEnabled: boolean("bookings_enabled").default(false),
  tabsEnabled: boolean("tabs_enabled").default(false), // Allow customers to open tabs at this business
  takeoutAvailable: boolean("takeout_available").default(false),

  // Payment method flags
  acceptsCash: boolean("accepts_cash").default(true),
  acceptsCard: boolean("accepts_card").default(true),
  acceptsQr: boolean("accepts_qr").default(true),
  acceptsWallet: boolean("accepts_wallet").default(true),
  
  // Social media
  socialMedia: json("social_media"),

  // Manager/Staff info
  managerName: text("manager_name"),
  managerBio: text("manager_bio"),
  managerPhotoUrl: text("manager_photo_url"),
  managerOverridePin: text("manager_override_pin"),

  // Chef info (restaurant-specific)
  chefName: text("chef_name"),
  chefBio: text("chef_bio"),
  chefPhotoUrl: text("chef_photo_url"),

  // Cuisine categories
  cuisineCategories: text("cuisine_categories").array(),
  
  // Key features / amenities
  keyFeatures: text("key_features").array(),

  // Gallery
  galleryImages: text("gallery_images").array(),
  
  // Operating hours (JSON object with day -> hours mapping)
  operatingHours: json("operating_hours"),

  // Layout preferences
  layoutStyle: text("layout_style"), // "restaurant", "retail", "service"
  displayMode: text("display_mode").default("grid"), // "grid", "list", "card"
  
  // Tax & Pricing
  taxRate: decimal("tax_rate", { precision: 5, scale: 4 }),
  taxRateEnabled: boolean("tax_rate_enabled").default(false),
  taxLabel: text("tax_label"),
  taxInclusive: boolean("tax_inclusive").default(false), // true = tax already included in displayed price

  // Video support
  videoEnabled: boolean("video_enabled").default(false), // Toggle for video upload functionality
  videoUrl: text("video_url"), // URL to business intro/promo video

  // Subscription & Billing
  subscriptionType: subscriptionTypeEnum("subscription_type").default('NONE'),
  subscriptionStatus: text("subscription_status").default('inactive'), // 'active', 'inactive', 'canceled', 'past_due'
  subscriptionPlan: text("subscription_plan"), // 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS', 'HAPPY_HOUR_CLUB'
  subscriptionStartDate: timestamp("subscription_start_date"),
  nextBillingDate: timestamp("next_billing_date"),
  isInFreeTrial: boolean("is_in_free_trial").default(false),
  trialEndsAt: timestamp("trial_ends_at"),
  happyHourClubActive: boolean("happy_hour_club_active").default(false),
  subscriptionGracePeriodEnd: timestamp("subscription_grace_period_end"),

  // Legacy/unused — Stripe fields retained in DB schema to avoid migration risk; all payment processing uses CXPay
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeSubscriptionStatus: text("stripe_subscription_status"),
  stripeSubscriptionPlan: text("stripe_subscription_plan"),
  stripeSubscriptionPeriodEnd: timestamp("stripe_subscription_period_end"),

  // Payout account setup
  payoutConnected: boolean("payout_connected").default(false),

  // Supplier / account reference
  accountNumber: text("account_number"),
  averageRating: decimal("average_rating", { precision: 3, scale: 2 }).default('0'),

  // Order settings
  deliveryRadius: integer("delivery_radius").default(5),
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }),
  mobileServiceFee: decimal("mobile_service_fee", { precision: 10, scale: 2 }),
  estimatedPickupTime: integer("estimated_pickup_time").default(15),
  estimatedDeliveryTime: integer("estimated_delivery_time").default(30),
  minimumOrderAmount: decimal("minimum_order_amount", { precision: 10, scale: 2 }).default('0'),
  maxOrdersPerHour: integer("max_orders_per_hour").default(20),
  autoAcceptOrders: boolean("auto_accept_orders").default(false),

  // Map visibility
  showOnMap: boolean("show_on_map").default(true),

  // Rental access payment
  rentalAccessPaid: boolean("rental_access_paid").default(false),
  rentalAccessPaidAt: timestamp("rental_access_paid_at"),

  // Vacation mode (isActive=false means on vacation)
  isActive: boolean("is_active").default(true),

  // Admin-controlled status (ACTIVE, SUSPENDED, FLAGGED)
  status: text("status").default('ACTIVE'),

  // Quick messages for customer communication
  quickMessages: json("quick_messages"),

  // Admin-granted free subscription (no payment required)
  isFreeSubscription: boolean("is_free_subscription").default(false),
  freeSubscriptionUntil: timestamp("free_subscription_until"), // null = permanent

  // Admin-granted free listing posting access (superadmin can grant per listing type)
  freeTourListingsUntil: timestamp("free_tour_listings_until"),
  freeRentalListingsUntil: timestamp("free_rental_listings_until"),

  // Clock-in/out QR rotation offset (incremented when owner clicks "Regenerate")
  clockQrOffset: integer("clock_qr_offset").default(0),

  // Per-business platform fee override (null = use global default)
  platformFeeRate: decimal("platform_fee_rate", { precision: 5, scale: 4 }),

  // Onboarding wizard progress (0=fresh/not started, 1-4=in progress, 5=completed)
  onboardingStep: smallint("onboarding_step").default(0),

  // Image optimisation — WebP thumbnail (200x200) generated at upload time
  thumbnailUrl: text("thumbnail_url"),
});

export const insertBusinessSchema = createInsertSchema(businesses).omit({
  id: true,
  createdAt: true,
});

// Business Categories M:N relationship
export const businessCategories = pgTable("business_categories", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  category: businessCategoryEnum("category").notNull(),
});

export const insertBusinessCategorySchema = createInsertSchema(businessCategories).omit({
  id: true,
});

// Business Hours
export const businessHours = pgTable("business_hours", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0-6, 0 is Sunday
  openTime: text("open_time").notNull(), // "09:00"
  closeTime: text("close_time").notNull(), // "17:00"
  isClosed: boolean("is_closed").default(false),
});

export const insertBusinessHoursSchema = createInsertSchema(businessHours).omit({
  id: true,
});

// Special Offer Payment Status Enum
export const specialOfferPaymentStatusEnum = pgEnum('special_offer_payment_status', ['PENDING', 'PAID', 'FAILED', 'REFUNDED']);

// Deals/Promotions (Special Offers)
export const deals = pgTable("deals", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  discount: text("discount"), // e.g., "20% OFF", "BOGO"
  validUntil: timestamp("valid_until"),
  createdAt: timestamp("created_at").defaultNow(),
  // Special offer enhancements
  isGiftable: boolean("is_giftable").default(false),
  dietaryTags: text("dietary_tags").array(), // For food businesses: vegan, gluten-free, etc.
  durationDays: integer("duration_days").default(1),
  originalPrice: decimal("original_price", { precision: 10, scale: 2 }),
  dealPrice: decimal("deal_price", { precision: 10, scale: 2 }),
  isActive: boolean("is_active").default(true),
  paidWithAdCredit: boolean("paid_with_ad_credit").default(false),
  colorTheme: text("color_theme").default("pink"), // pink, blue, green, orange, purple
  paymentStatus: specialOfferPaymentStatusEnum("payment_status").default('PENDING'),
  // Legacy/unused — Stripe field retained in DB schema to avoid migration risk
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paidAt: timestamp("paid_at"),
  totalCost: decimal("total_cost", { precision: 10, scale: 2 }), // durationDays * $3
  // Additional offer details
  items: json("items"), // Array of items in the special offer
  maxQuantity: integer("max_quantity").default(50),
  soldCount: integer("sold_count").default(0),
  isFlashSale: boolean("is_flash_sale").default(false),
  flashSaleEndTime: timestamp("flash_sale_end_time"),
});

export const insertDealSchema = createInsertSchema(deals).omit({
  id: true,
  createdAt: true,
});

// Advertisement category enum for banner placement
export const advertisementCategoryEnum = pgEnum('advertisement_category', ['FOOD', 'SHOPPING', 'SERVICES', 'EVENTS']);

// Advertisements (paid banner ads in category tabs)
export const advertisements = pgTable("advertisements", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  link: text("link"), // Link to business profile or specific page
  category: advertisementCategoryEnum("category").notNull(), // Which tab to display in
  // Payment tracking
  paymentStatus: specialOfferPaymentStatusEnum("payment_status").default('PENDING'),
  // Legacy/unused — Stripe field retained in DB schema to avoid migration risk
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paidAt: timestamp("paid_at"),
  costPerDay: decimal("cost_per_day", { precision: 10, scale: 2 }).default("3.00"),
  totalCost: decimal("total_cost", { precision: 10, scale: 2 }),
  // Duration
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  durationDays: integer("duration_days").default(1),
  // Status
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdvertisementSchema = createInsertSchema(advertisements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Events
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  location: text("location"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  category: text("category"),
  organizer: text("organizer"),
  ticketLink: text("ticket_link"),
  price: decimal("price", { precision: 10, scale: 2 }).default("0"),
  ticketsAvailable: boolean("tickets_available").default(true),
  businessId: integer("business_id"),
  createdBy: integer("created_by"),
  status: text("status").default("active"),
  refundsEnabled: boolean("refunds_enabled").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const happyHourStatusEnum = pgEnum('happy_hour_status', ['active', 'paused', 'expired']);

export const happyHourListings = pgTable("happy_hour_listings", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  createdBy: integer("created_by").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  daysOfWeek: text("days_of_week").array().notNull(),
  drinkSpecials: text("drink_specials"),
  foodSpecials: text("food_specials"),
  discountPercentage: integer("discount_percentage"),
  location: text("location"),
  status: happyHourStatusEnum("status").default("active").notNull(),
  validFrom: timestamp("valid_from"),
  validUntil: timestamp("valid_until"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertHappyHourListingSchema = createInsertSchema(happyHourListings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type HappyHourListing = typeof happyHourListings.$inferSelect;
export type InsertHappyHourListing = z.infer<typeof insertHappyHourListingSchema>;

// Event Ticket Types
export const ticketTypeEnum = pgEnum('ticket_type', ['EARLY_BIRD', 'GENERAL', 'VIP']);
export const ticketStatusEnum = pgEnum('ticket_status', ['ACTIVE', 'GIFTED', 'USED', 'CANCELLED', 'REFUND_REQUESTED', 'REFUNDED']);

export const eventTicketTypes = pgTable("event_ticket_types", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  ticketType: ticketTypeEnum("ticket_type").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  totalAvailable: integer("total_available").notNull(),
  soldCount: integer("sold_count").default(0),
  maxPerUser: integer("max_per_user").default(10),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventTicketTypeSchema = createInsertSchema(eventTicketTypes).omit({
  id: true,
  soldCount: true,
  createdAt: true,
});

// Tickets (purchased tickets)
export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  userId: integer("user_id").notNull(),
  ticketTypeId: integer("ticket_type_id").notNull(),
  ticketType: ticketTypeEnum("ticket_type").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  status: ticketStatusEnum("status").default('ACTIVE'),
  qrCode: text("qr_code").notNull().unique(), // Unique QR code hash
  ticketNumber: text("ticket_number").notNull().unique(), // Unique ticket number
  paymentMethod: text("payment_method"), // InWallet, Card
  // Legacy/unused — Stripe field retained in DB schema to avoid migration risk
  paymentIntentId: text("payment_intent_id"),
  // Gifting fields
  isGift: boolean("is_gift").default(false),
  senderId: integer("sender_id"), // User who sent the gift
  receiverId: integer("receiver_id"), // User who received the gift
  giftMessage: text("gift_message"),
  giftSentAt: timestamp("gift_sent_at"),
  giftAcceptedAt: timestamp("gift_accepted_at"),
  // Timestamps
  purchasedAt: timestamp("purchased_at").defaultNow(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  createdAt: true,
});

// Platform Fee Transactions — persists per-ticket platform fees for reporting and reconciliation
export const platformFeeTransactions = pgTable("platform_fee_transactions", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  ticketTypeId: integer("ticket_type_id").notNull(),
  businessId: integer("business_id").notNull(),
  purchaserId: integer("purchaser_id").notNull(),
  quantity: integer("quantity").notNull(),
  feePerTicket: decimal("fee_per_ticket", { precision: 10, scale: 2 }).notNull(),
  feeTotal: decimal("fee_total", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPlatformFeeTransactionSchema = createInsertSchema(platformFeeTransactions).omit({
  id: true,
  createdAt: true,
});

export type PlatformFeeTransaction = typeof platformFeeTransactions.$inferSelect;
export type InsertPlatformFeeTransaction = z.infer<typeof insertPlatformFeeTransactionSchema>;

// Event Attendees (for free events)
export const eventAttendees = pgTable("event_attendees", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 20 }).notNull().default("GOING"), // e.g., GOING, NOT_GOING, INTERESTED
  registeredAt: timestamp("registered_at").notNull().defaultNow(),
});

// Event Waitlist
export const eventWaitlist = pgTable("event_waitlist", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  userId: integer("user_id").notNull(),
  position: integer("position").notNull(),
  status: text("status").default("WAITING"),
  notifiedAt: timestamp("notified_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventWaitlistSchema = createInsertSchema(eventWaitlist).omit({
  id: true,
  createdAt: true,
});

export type EventWaitlist = typeof eventWaitlist.$inferSelect;
export type InsertEventWaitlist = z.infer<typeof insertEventWaitlistSchema>;

// Review media type enum
export const reviewMediaTypeEnum = pgEnum('review_media_type', ['PHOTO', 'VIDEO']);

// Reviews
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  rating: integer("rating").notNull(), // 1-5
  comment: text("comment"),
  hasPhotos: boolean("has_photos").default(false),
  hasVideo: boolean("has_video").default(false),
  ownerResponse: text("owner_response"),
  ownerResponseAt: timestamp("owner_response_at"),
  isEdited: boolean("is_edited").default(false),
  lastEditedAt: timestamp("last_edited_at"),
  updatedAt: timestamp("updated_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReviewSchema = createInsertSchema(reviews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Review Media (photos and videos)
export const reviewMedia = pgTable("review_media", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  userId: integer("user_id").notNull(),
  mediaType: reviewMediaTypeEnum("media_type").notNull(),
  mediaUrl: text("media_url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  durationSeconds: integer("duration_seconds"), // For videos only
  orderIndex: integer("order_index").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReviewMediaSchema = createInsertSchema(reviewMedia).omit({
  id: true,
  createdAt: true,
});

export type ReviewMedia = typeof reviewMedia.$inferSelect;
export type InsertReviewMedia = z.infer<typeof insertReviewMediaSchema>;

export const reviewReportReasonEnum = pgEnum('review_report_reason', ['spam', 'fake', 'inappropriate', 'harassment', 'other']);
export const reviewReportStatusEnum = pgEnum('review_report_status', ['pending', 'dismissed', 'actioned']);

export const reviewReports = pgTable("review_reports", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  reporterId: integer("reporter_id").notNull(),
  reason: reviewReportReasonEnum("reason").notNull(),
  description: text("description"),
  status: reviewReportStatusEnum("status").default('pending').notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("review_reports_review_reporter_unique").on(table.reviewId, table.reporterId),
]);

export const insertReviewReportSchema = createInsertSchema(reviewReports).omit({
  id: true,
  createdAt: true,
  status: true,
});

export type ReviewReport = typeof reviewReports.$inferSelect;
export type InsertReviewReport = z.infer<typeof insertReviewReportSchema>;

// Review Edit History - stores previous text before each edit
export const reviewEditHistory = pgTable("review_edit_history", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  previousText: text("previous_text"),
  editedAt: timestamp("edited_at").defaultNow(),
});

export type ReviewEditHistory = typeof reviewEditHistory.$inferSelect;

// Favorites
export const favorites = pgTable("favorites", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertFavoriteSchema = createInsertSchema(favorites).omit({
  id: true,
  createdAt: true,
});

// Push notification subscriptions
export const notificationSubscriptions = pgTable("notification_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  expirationTime: timestamp("expiration_time"),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotificationSubscriptionSchema = createInsertSchema(notificationSubscriptions).omit({
  id: true,
  createdAt: true,
});

// Notification preferences
export const notificationPreferences = pgTable("notification_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  deals: boolean("deals").default(true),
  events: boolean("events").default(true),
  nearbyOffers: boolean("nearby_offers").default(false),
  messages: boolean("messages").default(true),
  favoriteUpdates: boolean("favorite_updates").default(true),
  orderStatus: boolean("order_status").default(true),
  pushEnabled: boolean("push_enabled").default(true),
  emailEnabled: boolean("email_enabled").default(true),
  callsEnabled: boolean("calls_enabled").default(true),
  videoCallsEnabled: boolean("video_calls_enabled").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// User notifications - stores all notifications for display on dashboard
export const userNotifications = pgTable("user_notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderPhoto: text("sender_photo"),
  type: text("type").notNull(), // message, order, event, gift, payment, social, review, alert, success, info
  details: text("details").notNull(),
  icon: text("icon").default("bell"), // message, order, event, gift, payment, social, review, alert, success, info, bell
  deepLink: text("deep_link"),
  isRead: boolean("is_read").default(false),
  resolvedAt: timestamp("resolved_at"), // set when the user acts on the notification; filtered from future loads
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserNotificationSchema = createInsertSchema(userNotifications).omit({
  id: true,
  createdAt: true,
});

// User payment methods
export const paymentMethods = pgTable("payment_methods", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  nickname: text("nickname"), // E.g., "Work Visa", "Personal Mastercard"
  cardType: text("card_type"), // VISA, MASTERCARD, etc.
  last4: text("last4"), // Last 4 digits of card number
  expiryMonth: text("expiry_month"),
  expiryYear: text("expiry_year"),
  cardholderName: text("cardholder_name"),
  billingAddress: json("billing_address"), // JSON object with address details
  isDefault: boolean("is_default").default(false),
  tokenizedData: text("tokenized_data"), // Tokenized card data for secure storage
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPaymentMethodSchema = createInsertSchema(paymentMethods).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// User addresses schema
export const addresses = pgTable("addresses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  nickname: text("nickname"), // E.g., "Home", "Work"
  addressLine1: text("address_line1").notNull(),
  addressLine2: text("address_line2"),
  city: text("city").notNull(),
  postalCode: text("postal_code"),
  state: text("state"),
  country: text("country").notNull().default('Caribbean Netherlands'), // Fixed to Bonaire - can be re-enabled for future expansion
  isDefault: boolean("is_default").default(false),
  latitude: text("latitude"),
  longitude: text("longitude"),
  instructions: text("instructions"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAddressSchema = createInsertSchema(addresses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// User saved events schema (calendar integration)
export const savedEvents = pgTable("saved_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  eventId: integer("event_id").notNull(),
  reminderEnabled: boolean("reminder_enabled").default(false),
  reminderTime: timestamp("reminder_time"),
  isAddedToCalendar: boolean("is_added_to_calendar").default(false),
  calendarId: text("calendar_id"), // External calendar ID if synced
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSavedEventSchema = createInsertSchema(savedEvents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// User shopping cart
export const shoppingCartItems = pgTable("shopping_cart_items", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  menuItemId: integer("menu_item_id"), // Optional - for restaurant items
  productId: integer("product_id"), // Optional - for retail products
  serviceId: integer("service_id"), // Optional - for service bookings
  quantity: integer("quantity").default(1).notNull(),
  selectedSize: text("selected_size"), // For products with size options
  specialInstructions: text("special_instructions"),
  modifiers: json("modifiers"), // JSON array of selected options
  addedAt: timestamp("added_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertShoppingCartItemSchema = createInsertSchema(shoppingCartItems).omit({
  id: true,
  addedAt: true,
  updatedAt: true,
});

// Booking system enums
export const bookingStatusEnum = pgEnum('booking_status', [
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
  'COMPLETED',
  'NO_SHOW',
  'CHECKED_IN',
  'IN_PROGRESS'
]);

export const availabilityStatusEnum = pgEnum('availability_status', [
  'AVAILABLE',
  'BOOKED',
  'UNAVAILABLE',
  'BLOCKED'
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'REFUNDED',
  'PAID'
]);

// Ad campaign status enum
export const adCampaignStatusEnum = pgEnum('ad_campaign_status', [
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED'
]);

// Challenge types and status enums
export const challengeTypeEnum = pgEnum('challenge_type', [
  'PHOTO_CONTEST',
  'CHECK_IN', 
  'PURCHASE_GOAL',
  'TRIVIA',
  'SCAVENGER_HUNT',
  'OTHER'
]);

export const challengeStatusEnum = pgEnum('challenge_status', [
  'DRAFT',
  'ACTIVE',
  'COMPLETED',
  'UPCOMING',
  'CANCELLED'
]);

// Ad campaigns schema
export const adCampaigns = pgTable("ad_campaigns", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  status: adCampaignStatusEnum("status").default('DRAFT'),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  budget: decimal("budget", { precision: 10, scale: 2 }),
  impressions: integer("impressions").default(0),
  clicks: integer("clicks").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdCampaignSchema = createInsertSchema(adCampaigns).omit({
  id: true,
  impressions: true,
  clicks: true,
  createdAt: true,
  updatedAt: true,
});

// Business Credits - for tracking ad-only credits (signup bonus, promotions)
export const creditTypeEnum = pgEnum('credit_type', ['AD_ONLY', 'GENERAL']);
export const creditOriginEnum = pgEnum('credit_origin', ['SIGNUP_BONUS', 'PROMOTION', 'REFUND', 'MANUAL']);
export const creditTransactionTypeEnum = pgEnum('credit_transaction_type', ['CREDIT', 'DEBIT']);

export const businessCredits = pgTable("business_credits", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  balance: decimal("balance", { precision: 10, scale: 2 }).default('0').notNull(),
  creditType: creditTypeEnum("credit_type").default('AD_ONLY').notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessCreditSchema = createInsertSchema(businessCredits).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessCredit = typeof businessCredits.$inferSelect;
export type InsertBusinessCredit = z.infer<typeof insertBusinessCreditSchema>;

// Business Credit Transactions - audit log for credit changes
export const businessCreditTransactions = pgTable("business_credit_transactions", {
  id: serial("id").primaryKey(),
  businessCreditId: integer("business_credit_id").notNull(),
  businessId: integer("business_id").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  transactionType: creditTransactionTypeEnum("transaction_type").notNull(),
  origin: creditOriginEnum("origin").notNull(),
  description: text("description"),
  referenceId: integer("reference_id"), // e.g., ad campaign ID if used for ad
  referenceType: text("reference_type"), // e.g., 'AD_CAMPAIGN', 'DEAL'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBusinessCreditTransactionSchema = createInsertSchema(businessCreditTransactions).omit({
  id: true,
  createdAt: true,
});

export type BusinessCreditTransaction = typeof businessCreditTransactions.$inferSelect;
export type InsertBusinessCreditTransaction = z.infer<typeof insertBusinessCreditTransactionSchema>;

// Business Services for booking system
export const businessServices = pgTable("business_services", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  duration: integer("duration").notNull(), // Duration in minutes
  price: decimal("price", { precision: 10, scale: 2 }),
  priceRangeMin: decimal("price_range_min", { precision: 10, scale: 2 }), // Minimum price for variable-price services
  priceRangeMax: decimal("price_range_max", { precision: 10, scale: 2 }), // Maximum price for variable-price services
  priceRange: text("price_range"), // Human-readable price range label e.g. '$50–$200'
  categories: text("categories").array(), // Service categories (multiple allowed)
  avgRating: decimal("avg_rating", { precision: 3, scale: 2 }), // Cached average rating (updated on review)
  reviewCount: integer("review_count").default(0), // Cached review count
  isOpen: boolean("is_open").default(true), // Whether this service is currently accepting bookings
  isActive: boolean("is_active").default(true),
  requiresPayment: boolean("requires_payment").default(false),
  isVirtual: boolean("is_virtual").default(false),
  maxCapacity: integer("max_capacity").default(1),
  imageUrl: text("image_url"),
  category: varchar("category", { length: 100 }),
  requestCount: integer("request_count").default(0), // Tracks total times this service has been requested (for automatic Popular tag)
  isPopular: boolean("is_popular").default(false), // System-controlled Popular indicator
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessServiceSchema = createInsertSchema(businessServices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Business Staff for booking assignments
export const businessStaff = pgTable("business_staff", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  linkedEmployeeId: integer("linked_employee_id"),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  profilePhoto: text("profile_photo"),
  bio: text("bio"),
  services: jsonb("services").$type<number[]>(),
  isActive: boolean("is_active").default(true),
  weeklySchedule: jsonb("weekly_schedule").$type<Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isOff: boolean;
  }>>(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBusinessStaffSchema = createInsertSchema(businessStaff).omit({
  id: true,
  createdAt: true,
});

// Bookings table
export const bookings = pgTable("bookings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  serviceId: integer("service_id").notNull(),
  staffId: integer("staff_id"),
  customerId: integer("customer_id"),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  status: bookingStatusEnum("status").default('PENDING'),
  paymentStatus: paymentStatusEnum("payment_status").default('PENDING'),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }),
  notes: text("notes"), // 500-word limit
  isVirtual: boolean("is_virtual").default(false),
  virtualMeetingLink: text("virtual_meeting_link"),
  reminderSent: boolean("reminder_sent").default(false),
  paymentMethod: text("payment_method"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBookingSchema = createInsertSchema(bookings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const bookingRemindersSent = pgTable("booking_reminders_sent", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull(),
  reminderType: text("reminder_type").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
}, (table) => ({
  bookingReminderIdx: uniqueIndex("booking_reminder_idx").on(table.bookingId, table.reminderType),
}));

// Business availability calendar
export const businessAvailability = pgTable("business_availability", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  staffId: integer("staff_id"),
  date: timestamp("date").notNull(),
  startTime: text("start_time").notNull(), // "09:00"
  endTime: text("end_time").notNull(), // "17:00"
  status: availabilityStatusEnum("status").default('AVAILABLE'),
  isRecurring: boolean("is_recurring").default(false),
  recurringPattern: text("recurring_pattern"), // daily, weekly, monthly
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBusinessAvailabilitySchema = createInsertSchema(businessAvailability).omit({
  id: true,
  createdAt: true,
});

// Business booking settings
export const businessBookingSettings = pgTable("business_booking_settings", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull().unique(),
  enableBookings: boolean("enable_bookings").default(false),
  allowOnlinePayment: boolean("allow_online_payment").default(false),
  requirePaymentUpfront: boolean("require_payment_upfront").default(false),
  advanceBookingDays: integer("advance_booking_days").default(30),
  cancellationPolicy: text("cancellation_policy"),
  autoConfirm: boolean("auto_confirm").default(false),
  businessTimezone: text("business_timezone").default('America/Kralendijk'),
  bufferTime: integer("buffer_time").default(0), // Minutes between appointments
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessBookingSettingsSchema = createInsertSchema(businessBookingSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Dine-in waitlist for when fully booked
export const dineInWaitlistStatusEnum = pgEnum('dine_in_waitlist_status', ['WAITING', 'NOTIFIED', 'SEATED', 'CANCELLED', 'NO_SHOW']);

export const dineInWaitlist = pgTable("dine_in_waitlist", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id"),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone"),
  customerEmail: text("customer_email"),
  partySize: integer("party_size").notNull().default(2),
  preferredDate: timestamp("preferred_date").notNull(),
  preferredTimeSlot: text("preferred_time_slot"), // "lunch", "dinner", "12:00-14:00"
  notes: text("notes"),
  status: dineInWaitlistStatusEnum("status").default('WAITING'),
  position: integer("position"), // Queue position
  notifiedAt: timestamp("notified_at"),
  seatedAt: timestamp("seated_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDineInWaitlistSchema = createInsertSchema(dineInWaitlist).omit({
  id: true,
  position: true,
  notifiedAt: true,
  seatedAt: true,
  createdAt: true,
});

export type DineInWaitlist = typeof dineInWaitlist.$inferSelect;
export type InsertDineInWaitlist = z.infer<typeof insertDineInWaitlistSchema>;

// Type exports for booking system
export type Booking = typeof bookings.$inferSelect;
export type InsertBooking = z.infer<typeof insertBookingSchema>;

export type BusinessService = typeof businessServices.$inferSelect;
export type InsertBusinessService = z.infer<typeof insertBusinessServiceSchema>;

export type BusinessStaff = typeof businessStaff.$inferSelect;
export type InsertBusinessStaff = z.infer<typeof insertBusinessStaffSchema>;

export type BusinessAvailability = typeof businessAvailability.$inferSelect;
export type InsertBusinessAvailability = z.infer<typeof insertBusinessAvailabilitySchema>;

export type BusinessBookingSettings = typeof businessBookingSettings.$inferSelect;
export type InsertBusinessBookingSettings = z.infer<typeof insertBusinessBookingSettingsSchema>;

// Floor Plan Tables for restaurant seating
export const floorPlanTableStatusEnum = pgEnum('floor_plan_table_status', ['available', 'occupied', 'reserved', 'needs_cleaning']);
export const floorPlanTableShapeEnum = pgEnum('floor_plan_table_shape', ['square', 'circle', 'rectangle']);

export const floorPlanTables = pgTable("floor_plan_tables", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  tableNumber: text("table_number").notNull(),
  capacity: integer("capacity").notNull().default(2),
  status: floorPlanTableStatusEnum("status").default('available'),
  x: integer("x").notNull().default(0),
  y: integer("y").notNull().default(0),
  width: integer("width").notNull().default(80),
  height: integer("height").notNull().default(80),
  shape: floorPlanTableShapeEnum("shape").default('square'),
  section: text("section"), // "Window", "Patio", "Bar", etc.
  rotation: integer("rotation").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertFloorPlanTableSchema = createInsertSchema(floorPlanTables).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type FloorPlanTable = typeof floorPlanTables.$inferSelect;
export type InsertFloorPlanTable = z.infer<typeof insertFloorPlanTableSchema>;

// Trading/Marketplace Items schema
export const tradingItemStatusEnum = pgEnum('trading_item_status', ['PENDING', 'ACTIVE', 'SOLD', 'RESERVED', 'EXPIRED', 'REMOVED']);

export const tradingItems = pgTable("trading_items", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category"),
  condition: text("condition"),
  price: decimal("price", { precision: 10, scale: 2 }),
  isFree: boolean("is_free").default(false),
  isNegotiable: boolean("is_negotiable").default(true),
  images: text("images").array(),
  videoUrl: text("video_url"),
  status: tradingItemStatusEnum("status").default('PENDING'),
  interestedParties: integer("interested_parties").default(0),
  viewCount: integer("view_count").default(0),
  uniqueViewerCount: integer("unique_viewer_count").default(0),
  buyerId: integer("buyer_id"),
  buyerConfirmed: boolean("buyer_confirmed").default(false),
  sellerConfirmed: boolean("seller_confirmed").default(false),
  escrowHoldId: integer("escrow_hold_id"),
  expiresAt: timestamp("expires_at"),
  soldAt: timestamp("sold_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTradingItemSchema = createInsertSchema(tradingItems).omit({
  id: true,
  interestedParties: true,
  viewCount: true,
  createdAt: true,
  updatedAt: true,
});

export type TradingItem = typeof tradingItems.$inferSelect;
export type InsertTradingItem = z.infer<typeof insertTradingItemSchema>;

// Per-user view tracking for deduplication (one row per user per item)
export const tradingItemUserViews = pgTable("trading_item_user_views", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull(),
  userId: integer("user_id").notNull(),
  viewedAt: timestamp("viewed_at").defaultNow(),
}, (t) => ({
  uniq: uniqueIndex("trading_item_user_views_item_user_uniq").on(t.itemId, t.userId),
}));

export type TradingItemUserView = typeof tradingItemUserViews.$inferSelect;

// Business account schema for inBonairePro
export const businessAccounts = pgTable("business_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  businessId: integer("business_id").notNull().unique(),
  businessType: text("business_type"),
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  routingNumber: text("routing_number"),
  acceptsOrders: boolean("accepts_orders").default(true),
  deliveryAvailable: boolean("delivery_available").default(false),
  deliveryRadius: decimal("delivery_radius", { precision: 5, scale: 2 }),
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 }),
  subscriptionTier: text("subscription_tier").default('basic'), // 'basic' or 'premium'
  subscriptionExpiresAt: timestamp("subscription_expires_at"),
  paymentMethod: text("payment_method"), // bank or paypal
  paypalEmail: text("paypal_email"),
  lastSessionActivity: timestamp("last_session_activity"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  marketingBudget: decimal("marketing_budget", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessAccountSchema = createInsertSchema(businessAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Order status and service type enums for ordering system
export const newOrderStatusEnum = pgEnum('new_order_status', [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'PICKED_UP',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'REJECTED'
]);

export const serviceTypeEnum = pgEnum('service_type', ['PICKUP', 'DELIVERY', 'DINE_IN', 'GIFT', 'SERVICE']);
export const newPaymentStatusEnum = pgEnum('new_payment_status', ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIAL']);

// Enhanced Orders schema for comprehensive ordering system
export const newOrders = pgTable("new_orders", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  orderNumber: text("order_number").notNull().unique(),
  status: newOrderStatusEnum("status").default('PENDING'),
  serviceType: serviceTypeEnum("service_type").notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default('0'),
  taxSnapshot: json("tax_snapshot"), // { name, rate } captured at time of sale
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }).default('0'),
  transactionFee: decimal("transaction_fee", { precision: 10, scale: 2 }).default('0'),
  tipAmount: decimal("tip_amount", { precision: 10, scale: 2 }).default('0'),
  serverId: integer("server_id"), // Employee who served/processed this order (for tip attribution)
  paymentStatus: newPaymentStatusEnum("payment_status").default('PENDING'),
  paymentMethodId: integer("payment_method_id"),
  paymentMethod: text("payment_method"), // 'cash', 'card', 'inwallet', 'pool'
  specialInstructions: text("special_instructions"),
  estimatedTime: integer("estimated_time"), // in minutes
  scheduledFor: timestamp("scheduled_for"),
  deliveryAddress: json("delivery_address"), // JSON object for delivery details
  isGroupOrder: boolean("is_group_order").default(false),
  groupOrderToken: text("group_order_token"), // For shareable group orders
  maxGroupSize: integer("max_group_size").default(10),
  poolId: integer("pool_id"), // Links to payment_pools.id for open tab orders
  tableId: integer("table_id"), // Links to floor_plan_tables.id for dine-in orders
  locationId: integer("location_id"), // Links to business_locations.id for multi-location businesses
  isRush: boolean("is_rush").default(false), // Priority/rush order flag for kitchen
  rating: integer("rating"), // 1-5 customer rating
  ratingComment: text("rating_comment"), // Customer feedback comment
  items: json("items").notNull().default([]), // Array of items in the order
  idempotencyKey: text("idempotency_key"),
  refundAmount: decimal("refund_amount", { precision: 10, scale: 2 }).default('0'),
  refundItems: json("refund_items"), // Array of { itemIndex, name, qty, amount } for partial refunds
  manualPayoutRequired: boolean("manual_payout_required").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertNewOrderSchema = createInsertSchema(newOrders).omit({
  id: true,
  orderNumber: true,
  createdAt: true,
  updatedAt: true,
});

// Payments schema
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  // Nullable: ad-hoc / POS payments are not always tied to a persisted order row.
  // UNIQUE still applies to non-null values (Postgres treats NULLs as distinct),
  // so order-linked payments stay 1:1 while standalone payments store null.
  orderId: integer("order_id").unique(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).notNull().default('3.50'), // Default $3.50 fee per transaction
  merchantAmount: decimal("merchant_amount", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").notNull(),
  transactionId: text("transaction_id"),
  status: newPaymentStatusEnum("status").default('PENDING'),
  payoutDate: timestamp("payout_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  // Fields for admin financial tracking
  isDisputed: boolean("is_disputed").default(false),
  disputeReason: text("dispute_reason"),
  disputeStatus: text("dispute_status"),
  disputeResolvedAt: timestamp("dispute_resolved_at"),
  taxDocumentGenerated: boolean("tax_document_generated").default(false),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Message type enum
export const messageTypeEnum = pgEnum('message_type', [
  'TEXT',
  'IMAGE',
  'FILE',
  'SYSTEM',
  'LOCATION',
  'VOICE'
]);

// Messages schema for user-to-user chat
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  recipientId: integer("recipient_id").notNull(),
  orderId: integer("order_id"),
  content: text("content").notNull(),
  messageType: messageTypeEnum("message_type").default('TEXT'),
  fileUrl: text("file_url"),
  fileSize: integer("file_size"),
  fileType: text("file_type"),
  isRead: boolean("is_read").default(false),
  isDeleted: boolean("is_deleted").default(false),
  isStarred: boolean("is_starred").default(false),
  deliveryStatus: text("delivery_status").default('SENT'), // SENT, DELIVERED, FAILED
  metadata: json("metadata"), // For additional data like location coordinates, typing indicators
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Conversations schema to track and organize chats
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  user1Id: integer("user1_id").notNull(),
  user2Id: integer("user2_id").notNull(),
  lastMessageId: integer("last_message_id"),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
  isPinned: boolean("is_pinned").default(false),
  isArchived: boolean("is_archived").default(false),
  isHidden: boolean("is_hidden").default(false),
  user1UnreadCount: integer("user1_unread_count").default(0),
  user2UnreadCount: integer("user2_unread_count").default(0),
  encryption: json("encryption"), // For end-to-end encryption keys
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  lastMessageAt: true,
  createdAt: true,
  updatedAt: true,
});

// Business analytics
export const businessAnalytics = pgTable("business_analytics", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  date: timestamp("date").notNull(),
  totalOrders: integer("total_orders").default(0),
  totalRevenue: decimal("total_revenue", { precision: 10, scale: 2 }).default('0'),
  totalFees: decimal("total_fees", { precision: 10, scale: 2 }).default('0'),
  customerCount: integer("customer_count").default(0),
  avgOrderValue: decimal("avg_order_value", { precision: 10, scale: 2 }),
  topSellingItems: json("top_selling_items"), // Array of top items
  categoryPerformance: json("category_performance"), // Performance by category
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Platform analytics for superadmin dashboard
export const platformAnalytics = pgTable("platform_analytics", {
  id: serial("id").primaryKey(),
  date: timestamp("date").notNull(),
  totalBusinesses: integer("total_businesses").default(0),
  activeBusinesses: integer("active_businesses").default(0),
  totalCustomers: integer("total_customers").default(0),
  activeCustomers: integer("active_customers").default(0),
  newSignups: integer("new_signups").default(0),
  totalOrders: integer("total_orders").default(0),
  totalRevenue: decimal("total_revenue", { precision: 12, scale: 2 }).default('0'),
  platformFees: decimal("platform_fees", { precision: 12, scale: 2 }).default('0'),
  totalSessions: integer("total_sessions").default(0),
  avgSessionDuration: integer("avg_session_duration").default(0), // in seconds  bestsellingCategories: json("bestselling_categories"), // Performance by category
  topMerchants: json("top_merchants"), // Top performing merchants
  trendingProducts: json("trending_products"), // Trending products across platform
  marketingEffectiveness: json("marketing_effectiveness"), // Data on marketing campaigns
  deviceStats: json("device_stats"), // Mobile vs desktop usage
  regionPerformance: json("region_performance"), // Performance by geographic region
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPlatformAnalyticsSchema = createInsertSchema(platformAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBusinessAnalyticsSchema = createInsertSchema(businessAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Media type enum for image formats
export const mediaTypeEnum = pgEnum('media_type', [
  'JPEG',
  'PNG',
  'GIF',
  'WEBP',
  'PDF'
]);

// Media status enum for moderation workflow
export const mediaStatusEnum = pgEnum('media_status', [
  'PENDING',
  'APPROVED',
  'REJECTED'
]);

// Menu item dietary tags enum
export const dietaryTagEnum = pgEnum('dietary_tag', [
  'VEGAN',
  'VEGETARIAN',
  'GLUTEN_FREE',
  'DAIRY_FREE',
  'NUT_FREE',
  'HALAL',
  'KOSHER',
  'SPICY',
  'ORGANIC',
  'LOCAL',
  'PESCATARIAN',
  'HEALTHY'
]);

// Menu item quantity mode enum
export const quantityModeEnum = pgEnum('quantity_mode', [
  'MANUAL',
  'NEUTRAL',
  'INFINITE'
]);

// Menu item type enum (for budget filter - only meals are budget eligible)
export const menuItemTypeEnum = pgEnum('menu_item_type', [
  'MEAL',
  'DRINK',
  'DESSERT',
  'APPETIZER',
  'SIDE',
  'GIFT_CARD'
]);

// Permission types enum
export const permissionTypeEnum = pgEnum('permission_type', [
  'READ',
  'WRITE',
  'DELETE',
  'MANAGE'
]);

// Resource types enum
export const resourceTypeEnum = pgEnum('resource_type', [
  'USER',
  'BUSINESS',
  'ORDER',
  'PAYMENT',
  'ANALYTICS',
  'CONTENT',
  'ADMIN',
  'SYSTEM',
  'MEDIA'
]);

// Permissions schema
export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  role: userRoleEnum("role").notNull(),
  resourceType: resourceTypeEnum("resource_type").notNull(),
  permissionType: permissionTypeEnum("permission_type").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPermissionSchema = createInsertSchema(permissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Admin biometric data schema
export const adminBiometrics = pgTable("admin_biometrics", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  fingerprintHash: text("fingerprint_hash"),
  faceIdHash: text("face_id_hash"),
  lastVerified: timestamp("last_verified"),
  isEnabled: boolean("is_enabled").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdminBiometricSchema = createInsertSchema(adminBiometrics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Monthly financial summaries
export const financialSummaries = pgTable("financial_summaries", {
  id: serial("id").primaryKey(),
  month: integer("month").notNull(),
  year: integer("year").notNull(),
  totalRevenue: decimal("total_revenue", { precision: 12, scale: 2 }).default('0'),
  totalFees: decimal("total_fees", { precision: 12, scale: 2 }).default('0'),
  totalMerchantPayouts: decimal("total_merchant_payouts", { precision: 12, scale: 2 }).default('0'),
  pendingPayouts: decimal("pending_payouts", { precision: 12, scale: 2 }).default('0'),
  orderCount: integer("order_count").default(0),
  averageOrderValue: decimal("average_order_value", { precision: 10, scale: 2 }),
  // Advanced financial metrics for Superadmin
  subscriptionRevenue: decimal("subscription_revenue", { precision: 12, scale: 2 }).default('0'),
  promotionRevenue: decimal("promotion_revenue", { precision: 12, scale: 2 }).default('0'),
  perOrderFees: decimal("per_order_fees", { precision: 12, scale: 2 }).default('0'),
  refundAmount: decimal("refundAmount", { precision: 12, scale: 2 }).default('0'),
  taxesCollected: decimal("taxes_collected", { precision: 12, scale: 2 }).default('0'),
  processingFees: decimal("processing_fees", { precision: 12, scale: 2 }).default('0'),
  avgMerchantPayout: decimal("avg_merchant_payout", { precision: 10, scale: 2 }),
  payoutCount: integer("payout_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Payment analytics for detailed payment tracking
export const paymentAnalytics = pgTable("payment_analytics", {
  id: serial("id").primaryKey(),
  date: timestamp("date").notNull(),
  totalTransactions: integer("total_transactions").default(0),
  successfulTransactions: integer("successful_transactions").default(0),
  failedTransactions: integer("failed_transactions").default(0),
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).default('0'),
  averageTransactionValue: decimal("average_transaction_value", { precision: 10, scale: 2 }),
  creditCardCount: integer("credit_card_count").default(0),
  debitCardCount: integer("debit_card_count").default(0),
  walletCount: integer("wallet_count").default(0),
  otherMethodCount: integer("other_method_count").default(0),
  mobilePaymentCount: integer("mobile_payment_count").default(0),
  desktopPaymentCount: integer("desktop_payment_count").default(0),
  subscriptionPayments: decimal("subscription_payments", { precision: 12, scale: 2 }).default('0'),
  oneTimePayments: decimal("one_time_payments", { precision: 12, scale: 2 }).default('0'),
  refundCount: integer("refund_count").default(0),
  refundAmount: decimal("refund_amount", { precision: 12, scale: 2 }).default('0'),
  disputeCount: integer("dispute_count").default(0),
  disputeAmount: decimal("dispute_amount", { precision: 12, scale: 2 }).default('0'),
  paymentMethodBreakdown: json("payment_method_breakdown"),
  countryBreakdown: json("country_breakdown"),
  conversionRate: decimal("conversion_rate", { precision: 5, scale: 2 }),
  abandonedCartValue: decimal("abandoned_cart_value", { precision: 12, scale: 2 }).default('0'),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPaymentAnalyticsSchema = createInsertSchema(paymentAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFinancialSummarySchema = createInsertSchema(financialSummaries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Friend system schema
export const friendships = pgTable("friendships", {
  id: serial("id").primaryKey(),
  requesterId: integer("requester_id").notNull(),
  addresseeId: integer("addressee_id").notNull(),
  status: friendshipStatusEnum("status").default('PENDING'),
  requestedAt: timestamp("requested_at").defaultNow(),
  acceptedAt: timestamp("accepted_at"),
  blockedAt: timestamp("blocked_at"),
  lastInteraction: timestamp("last_interaction"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueFriendship: uniqueIndex("unique_friendship").on(table.requesterId, table.addresseeId),
}));

export const insertFriendshipSchema = createInsertSchema(friendships).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Friend gifts tracking
export const friendGifts = pgTable("friend_gifts", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  receiverId: integer("receiver_id").notNull(),
  giftType: text("gift_type").notNull(), // e.g., 'voucher', 'discount', 'item', 'wishlist_item'
  giftValue: decimal("gift_value", { precision: 10, scale: 2 }),
  giftDescription: text("gift_description"),
  giftItemId: integer("gift_item_id"), // ID of wishlist item or product
  message: text("message"),
  // Payment tracking
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  transactionFee: decimal("transaction_fee", { precision: 10, scale: 2 }).default('0.00').notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  paymentStatus: text("payment_status").default('PENDING').notNull(), // PENDING, PAID, FAILED, REFUNDED
  paidAt: timestamp("paid_at"),
  // Recipient acceptance tracking
  isAccepted: boolean("is_accepted").default(false),
  acceptedAt: timestamp("accepted_at"),
  isRedeemed: boolean("is_redeemed").default(false),
  redeemedAt: timestamp("redeemed_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertFriendGiftSchema = createInsertSchema(friendGifts).omit({
  id: true,
  createdAt: true,
});

// Business Media Gallery schema
export const businessMedia = pgTable("business_media", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  fileName: text("file_name").notNull(),
  originalPath: text("original_path").notNull(),
  processedPath: text("processed_path").notNull(),
  thumbnailPath: text("thumbnail_path"),
  mediaType: mediaTypeEnum("media_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  sizeInBytes: integer("size_in_bytes").notNull(),
  isAnimated: boolean("is_animated").default(false),
  status: mediaStatusEnum("status").default('PENDING'),
  displayOrder: integer("display_order").default(999),
  title: text("title"),
  description: text("description"),
  scanStatus: text("scan_status"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    // Ensure a business can't have more than 20 images
    businessMediaCount: uniqueIndex("business_media_count_idx").on(table.businessId)
  };
});


// ============================================================================
// PROMO CODES - Discount codes for checkout
// ============================================================================

export const promoCodeTypeEnum = pgEnum('promo_code_type', ['PERCENTAGE', 'FIXED_AMOUNT']);

export const promoCodes = pgTable("promo_codes", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id"), // null = global promo code
  code: text("code").notNull().unique(),
  type: promoCodeTypeEnum("type").notNull(),
  value: decimal("value", { precision: 10, scale: 2 }).notNull(), // Percentage (0-100) or fixed amount
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 }), // Minimum order to apply
  maxDiscount: decimal("max_discount", { precision: 10, scale: 2 }), // Max discount for percentage codes
  usageLimit: integer("usage_limit"), // null = unlimited
  usageCount: integer("usage_count").default(0).notNull(),
  perUserLimit: integer("per_user_limit").default(1), // How many times a single user can use
  validFrom: timestamp("valid_from").defaultNow().notNull(),
  validUntil: timestamp("valid_until"),
  isActive: boolean("is_active").default(true).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPromoCodeSchema = createInsertSchema(promoCodes).omit({
  id: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});

// Track promo code usage per user
export const promoCodeUsage = pgTable("promo_code_usage", {
  id: serial("id").primaryKey(),
  promoCodeId: integer("promo_code_id").notNull(),
  userId: integer("user_id").notNull(),
  orderId: integer("order_id"),
  discountApplied: decimal("discount_applied", { precision: 10, scale: 2 }).notNull(),
  usedAt: timestamp("used_at").defaultNow().notNull(),
});

export const insertPromoCodeUsageSchema = createInsertSchema(promoCodeUsage).omit({
  id: true,
  usedAt: true,
});

export type PromoCode = typeof promoCodes.$inferSelect;
export type InsertPromoCode = z.infer<typeof insertPromoCodeSchema>;
export type PromoCodeUsage = typeof promoCodeUsage.$inferSelect;
export type InsertPromoCodeUsage = z.infer<typeof insertPromoCodeUsageSchema>;

// Saved Carts table - allows users to save their cart for later
export const savedCarts = pgTable("saved_carts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(), // User-friendly name like "My favorite order"
  items: json("items").notNull().$type<{
    menuItemId: number;
    name: string;
    price: number;
    quantity: number;
    note?: string;
  }[]>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSavedCartSchema = createInsertSchema(savedCarts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type SavedCart = typeof savedCarts.$inferSelect;
export type InsertSavedCart = z.infer<typeof insertSavedCartSchema>;

export const insertBusinessMediaSchema = createInsertSchema(businessMedia).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  scanStatus: true,
});

// Menu Category schema
export const menuCategories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  displayOrder: integer("display_order").default(999),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuCategorySchema = createInsertSchema(menuCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Menu Item schema
export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  priceKids: decimal("price_kids", { precision: 10, scale: 2 }),
  priceSmall: decimal("price_small", { precision: 10, scale: 2 }),
  priceLarge: decimal("price_large", { precision: 10, scale: 2 }),
  imageId: integer("image_id"),
  imageUrl: text("image_url"),
  isAvailable: boolean("is_available").default(true),
  isPopular: boolean("is_popular").default(false),
  isSeasonal: boolean("is_seasonal").default(false),
  isSpecial: boolean("is_special").default(false),
  sizeKidsAvailable: boolean("size_kids_available").default(false),
  sizeSmallAvailable: boolean("size_small_available").default(true),
  sizeLargeAvailable: boolean("size_large_available").default(true),
  ingredients: text("ingredients"), // Comma-separated list of ingredients
  availableQuantity: integer("available_quantity"),
  inStock: boolean("in_stock").default(true), // Kept in sync with inventory_items.currentStock > 0 when inventoryItemId is set
  quantityMode: quantityModeEnum("quantity_mode").default('NEUTRAL'),
  inventoryItemId: integer("inventory_item_id"), // Link to inventory item for auto-sync
  teamsSyncOverride: boolean("teams_sync_override").default(false),
  displayOrder: integer("display_order").default(999),
  itemType: menuItemTypeEnum("item_type").default('MEAL'),
  budgetEligible: boolean("budget_eligible").default(true),
  prepStation: text("prep_station"), // Kitchen station: grill, fry, salad, dessert, drinks, etc.
  prepTimeMinutes: integer("prep_time_minutes").default(10),
  orderCount: integer("order_count").default(0), // Tracks total times this item has been ordered (for automatic Popular tag)
  taxCategory: text("tax_category").default('TAXABLE'), // 'TAXABLE' | 'EXEMPT'
  thumbnailUrl: text("thumbnail_url"), // 240x240 WebP thumbnail generated on upload
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuItemSchema = createInsertSchema(menuItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Menu Item Dietary Tags (M:N relationship)
export const menuItemDietaryTags = pgTable("menu_item_dietary_tags", {
  id: serial("id").primaryKey(),
  menuItemId: integer("menu_item_id").notNull(),
  tag: dietaryTagEnum("tag").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMenuItemDietaryTagSchema = createInsertSchema(menuItemDietaryTags).omit({
  id: true,
  createdAt: true,
});

// PDF Menus schema
export const pdfMenus = pgTable("pdf_menus", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  thumbnailPath: text("thumbnail_path"),
  pageCount: integer("page_count"),
  sizeInBytes: integer("size_in_bytes").notNull(),
  version: integer("version").default(1),
  isActive: boolean("is_active").default(true),
  title: text("title"),
  scanStatus: text("scan_status"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPdfMenuSchema = createInsertSchema(pdfMenus).omit({
  id: true,
  pageCount: true,
  version: true,
  scanStatus: true,
  createdAt: true,
  updatedAt: true,
});

// Product size options enum
export const productSizeEnum = pgEnum('product_size', ['SMALL', 'MEDIUM', 'LARGE']);

// Products schema (for retail businesses)
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  category: text("category"),
  sku: text("sku"),
  stockQuantity: integer("stock_quantity").default(0),
  lowStockThreshold: integer("low_stock_threshold").default(5), // Alert when stock falls below this
  inStock: boolean("in_stock").default(true),
  inventoryItemId: integer("inventory_item_id"), // Links to inventory_items table for sync
  rating: decimal("rating", { precision: 3, scale: 2 }).default('0.00'),
  purchaseCount: integer("purchase_count").default(0),
  tags: json("tags"), // Array of tags like ["local", "handmade"]
  variants: json("variants"), // Array of variants like colors, sizes
  enableSizeOptions: boolean("enable_size_options").default(false),
  availableSizes: json("available_sizes"), // Array of available sizes if enabled
  isActive: boolean("is_active").default(true),
  displayOrder: integer("display_order").default(999),
  productCategoryId: integer("product_category_id"), // Reference to product_categories table
  isAgeRestricted: boolean("is_age_restricted").default(false),
  minimumAge: integer("minimum_age").default(18),
  taxCategory: text("tax_category").default('TAXABLE'), // 'TAXABLE' | 'EXEMPT'
  thumbnailUrl: text("thumbnail_url"), // 240x240 WebP thumbnail generated on upload
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Product Categories schema (for retail businesses - max 4 per business)
export const productCategories = pgTable("product_categories", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  displayOrder: integer("display_order").default(0),
  isAgeRestricted: boolean("is_age_restricted").default(false),
  minimumAge: integer("minimum_age").default(18),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertProductCategorySchema = createInsertSchema(productCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ProductCategory = typeof productCategories.$inferSelect;
export type InsertProductCategory = z.infer<typeof insertProductCategorySchema>;

// Media Analytics
export const mediaAnalytics = pgTable("media_analytics", {
  id: serial("id").primaryKey(),
  mediaId: integer("media_id"),
  pdfId: integer("pdf_id"),
  viewCount: integer("view_count").default(0),
  clickCount: integer("click_count").default(0),
  downloadCount: integer("download_count").default(0),
  shareCount: integer("share_count").default(0),
  lastViewed: timestamp("last_viewed"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMediaAnalyticsSchema = createInsertSchema(mediaAnalytics).omit({
  id: true,
  viewCount: true,
  clickCount: true,
  downloadCount: true,
  shareCount: true,
  lastViewed: true,
  createdAt: true,
  updatedAt: true,
});

// User sessions for tracking and managing login sessions
export const userSessions = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  deviceInfo: json("device_info"),
  expiresAt: timestamp("expires_at").notNull(),
  lastActive: timestamp("last_active").defaultNow(),
  isRevoked: boolean("is_revoked").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSessionSchema = createInsertSchema(userSessions).omit({
  id: true,
  createdAt: true,
});

// Security audit logs for compliance and monitoring
export const securityAuditLogs = pgTable("security_audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  action: text("action").notNull(), // LOGIN, LOGOUT, PROFILE_UPDATE, PASSWORD_CHANGE, SUPERADMIN_BUSINESS_EDIT, etc.
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  details: json("details"),
  timestamp: timestamp("timestamp").defaultNow(),
  targetResourceType: text("target_resource_type"), // 'business', 'user', etc.
  targetResourceId: integer("target_resource_id"),   // e.g. businessId
});

export const insertSecurityAuditLogSchema = createInsertSchema(securityAuditLogs).omit({
  id: true,
  timestamp: true,
});

// User files for storing uploaded content
export const userFiles = pgTable("user_files", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(), // in bytes
  path: text("path").notNull(),
  isPublic: boolean("is_public").default(false),
  metadata: json("metadata"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

export const insertUserFileSchema = createInsertSchema(userFiles).omit({
  id: true,
  uploadedAt: true,
});

// Account deletion requests
export const accountDeletionRequests = pgTable("account_deletion_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  reason: text("reason"),
  status: text("status").default("PENDING"), // PENDING, PROCESSING, COMPLETED, CANCELLED
  requestedAt: timestamp("requested_at").defaultNow(),
  scheduledForDeletion: timestamp("scheduled_for_deletion"),
  completedAt: timestamp("completed_at"),
});

export const insertAccountDeletionRequestSchema = createInsertSchema(accountDeletionRequests).omit({
  id: true,
  requestedAt: true,
  completedAt: true,
});

// Type exports
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Business = typeof businesses.$inferSelect;
export type InsertBusiness = z.infer<typeof insertBusinessSchema>;

export type BusinessCategory = typeof businessCategories.$inferSelect;
export type InsertBusinessCategory = z.infer<typeof insertBusinessCategorySchema>;

export type BusinessHours = typeof businessHours.$inferSelect;
export type InsertBusinessHours = z.infer<typeof insertBusinessHoursSchema>;

export type Deal = typeof deals.$inferSelect;
export type InsertDeal = z.infer<typeof insertDealSchema>;

export type Advertisement = typeof advertisements.$inferSelect;
export type InsertAdvertisement = z.infer<typeof insertAdvertisementSchema>;

export type Event = typeof events.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;

export type Review = typeof reviews.$inferSelect;
export type InsertReview = z.infer<typeof insertReviewSchema>;

export type Favorite = typeof favorites.$inferSelect;
export type InsertFavorite = z.infer<typeof insertFavoriteSchema>;

export type NotificationSubscription = typeof notificationSubscriptions.$inferSelect;
export type InsertNotificationSubscription = z.infer<typeof insertNotificationSubscriptionSchema>;

export type NotificationPreference = typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreference = z.infer<typeof insertNotificationPreferencesSchema>;

export type UserNotification = typeof userNotifications.$inferSelect;
export type InsertUserNotification = z.infer<typeof insertUserNotificationSchema>;

export type BusinessAccount = typeof businessAccounts.$inferSelect;
export type InsertBusinessAccount = z.infer<typeof insertBusinessAccountSchema>;

export type Order = typeof newOrders.$inferSelect;
export type InsertOrder = z.infer<typeof insertNewOrderSchema>;

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export type BusinessAnalytic = typeof businessAnalytics.$inferSelect;
export type InsertBusinessAnalytic = z.infer<typeof insertBusinessAnalyticsSchema>;

export type Permission = typeof permissions.$inferSelect;
export type InsertPermission = z.infer<typeof insertPermissionSchema>;

// ===========================================================================
// USER FEEDBACK & SUPPORT TICKETS
// ===========================================================================

export const userFeedback = pgTable("user_feedback", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  userName: text("user_name").notNull(),
  userEmail: text("user_email").notNull(),
  rating: integer("rating").notNull(),
  feedbackText: text("feedback_text").notNull(),
  feedbackType: text("feedback_type").default("general"),
  category: text("category").default("other"),
  status: text("status").default("NEW"),
  adminNotes: text("admin_notes"),
  pageUrl: text("page_url"),
  deviceInfo: text("device_info"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserFeedbackSchema = createInsertSchema(userFeedback).omit({
  id: true,
  createdAt: true,
  status: true,
  adminNotes: true,
}).extend({
  rating: z.number().min(1).max(5),
  feedbackText: z.string().min(1).max(1000),
  feedbackType: z.enum(["bug_report", "suggestion", "general"]).optional().default("general"),
  category: z.enum(["ui", "payments", "orders", "business", "account", "performance", "other"]).optional().default("other"),
  pageUrl: z.string().max(500).optional(),
  deviceInfo: z.string().max(500).optional(),
});

export type UserFeedback = typeof userFeedback.$inferSelect;
export type InsertUserFeedback = z.infer<typeof insertUserFeedbackSchema>;

export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  userName: text("user_name").notNull(),
  userEmail: text("user_email").notNull(),
  subject: text("subject"),
  category: text("category").default('GENERAL'),
  message: text("message").notNull(),
  status: text("status").default('OPEN').notNull(),
  priority: text("priority").default('MEDIUM').notNull(), // 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  assignedTo: integer("assigned_to").references(() => users.id),
  lastAgentReplyAt: timestamp("last_agent_reply_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({
  id: true,
  status: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  message: z.string().min(1).max(500),
  subject: z.string().min(1).max(200).optional(),
  category: z.enum(['GENERAL', 'ORDERS', 'PAYMENTS', 'ACCOUNT', 'BUSINESSES']).optional(),
});

export type SupportTicket = typeof supportTickets.$inferSelect;
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;

// ===========================================================================
// KNOWLEDGE BASE FOR SUPPORT
// ===========================================================================

export const knowledgeBaseArticles = pgTable("knowledge_base_articles", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(), // 'ORDERS', 'PAYMENTS', 'ACCOUNT', 'BUSINESSES', 'GENERAL'
  tags: text("tags").array(),
  isPublished: boolean("is_published").default(true),
  viewCount: integer("view_count").default(0),
  helpfulCount: integer("helpful_count").default(0),
  notHelpfulCount: integer("not_helpful_count").default(0),
  authorId: integer("author_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertKnowledgeBaseArticleSchema = createInsertSchema(knowledgeBaseArticles).omit({
  id: true,
  viewCount: true,
  helpfulCount: true,
  notHelpfulCount: true,
  createdAt: true,
  updatedAt: true,
});

export type KnowledgeBaseArticle = typeof knowledgeBaseArticles.$inferSelect;
export type InsertKnowledgeBaseArticle = z.infer<typeof insertKnowledgeBaseArticleSchema>;

// ===========================================================================
// SUPPORT CHAT MESSAGES
// ===========================================================================

export const supportChatMessages = pgTable("support_chat_messages", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").references(() => supportTickets.id).notNull(),
  senderId: integer("sender_id").references(() => users.id).notNull(),
  senderRole: text("sender_role").notNull(), // 'CUSTOMER', 'AGENT', 'SYSTEM'
  message: text("message").notNull(),
  attachmentUrl: text("attachment_url"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupportChatMessageSchema = createInsertSchema(supportChatMessages).omit({
  id: true,
  isRead: true,
  createdAt: true,
});

export type SupportChatMessage = typeof supportChatMessages.$inferSelect;
export type InsertSupportChatMessage = z.infer<typeof insertSupportChatMessageSchema>;

export type AdminBiometric = typeof adminBiometrics.$inferSelect;
export type InsertAdminBiometric = z.infer<typeof insertAdminBiometricSchema>;

export type FinancialSummary = typeof financialSummaries.$inferSelect;
export type InsertFinancialSummary = z.infer<typeof insertFinancialSummarySchema>;

export type BusinessMedia = typeof businessMedia.$inferSelect;
export type InsertBusinessMedia = z.infer<typeof insertBusinessMediaSchema>;

export type MenuCategory = typeof menuCategories.$inferSelect;
export type InsertMenuCategory = z.infer<typeof insertMenuCategorySchema>;

export type MenuItem = typeof menuItems.$inferSelect;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;

export type MenuItemDietaryTag = typeof menuItemDietaryTags.$inferSelect;
export type InsertMenuItemDietaryTag = z.infer<typeof insertMenuItemDietaryTagSchema>;

export type PdfMenu = typeof pdfMenus.$inferSelect;
export type InsertPdfMenu = z.infer<typeof insertPdfMenuSchema>;

export type MediaAnalytic = typeof mediaAnalytics.$inferSelect;
export type InsertMediaAnalytic = z.infer<typeof insertMediaAnalyticsSchema>;


// New types for user profile and messaging system
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;

export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type InsertPaymentMethod = z.infer<typeof insertPaymentMethodSchema>;

export type Address = typeof addresses.$inferSelect;
export type InsertAddress = z.infer<typeof insertAddressSchema>;

export type SavedEvent = typeof savedEvents.$inferSelect;
export type InsertSavedEvent = z.infer<typeof insertSavedEventSchema>;

export type ShoppingCartItem = typeof shoppingCartItems.$inferSelect;
export type InsertShoppingCartItem = z.infer<typeof insertShoppingCartItemSchema>;

export type UserSession = typeof userSessions.$inferSelect;
export type InsertUserSession = z.infer<typeof insertUserSessionSchema>;

export type SecurityAuditLog = typeof securityAuditLogs.$inferSelect;
export type InsertSecurityAuditLog = z.infer<typeof insertSecurityAuditLogSchema>;

export type UserFile = typeof userFiles.$inferSelect;
export type InsertUserFile = z.infer<typeof insertUserFileSchema>;

export type AccountDeletionRequest = typeof accountDeletionRequests.$inferSelect;
export type InsertAccountDeletionRequest = z.infer<typeof insertAccountDeletionRequestSchema>;

export type PlatformAnalytic = typeof platformAnalytics.$inferSelect;
export type InsertPlatformAnalytic = z.infer<typeof insertPlatformAnalyticsSchema>;

export type PaymentAnalytic = typeof paymentAnalytics.$inferSelect;
export type InsertPaymentAnalytic = z.infer<typeof insertPaymentAnalyticsSchema>;

// Inventory category enum
export const inventoryCategoryEnum = pgEnum('inventory_category', [
  'COFFEE',
  'BEVERAGES',
  'FOOD',
  'MERCHANDISE',
  'CLEANING',
  'SUPPLIES',
  'EQUIPMENT',
  'OTHER',
  'OFFICE',
  'INGREDIENTS',
  'PACKAGING'
]);

// Inventory items schema
export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  category: inventoryCategoryEnum("category").default('OTHER'),
  currentStock: integer("current_stock").default(0),
  minStockThreshold: integer("min_stock_threshold").default(5),
  supplier: text("supplier"),
  supplierId: integer("supplier_id"),
  sku: text("sku"),
  barcode: text("barcode"),
  imageUrl: text("image_url"),
  sellable: boolean("sellable").default(false),
  ageRestricted: boolean("age_restricted").default(false),
  minimumAge: integer("minimum_age").default(18),
  lastRestockDate: timestamp("last_restock_date"),
  unit: text("unit"),
  costPrice: decimal("cost_price", { precision: 10, scale: 2 }),
  sellPrice: decimal("sell_price", { precision: 10, scale: 2 }),
  price: decimal("price", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertInventoryItemSchema = createInsertSchema(inventoryItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Inventory transactions for tracking stock changes
export const inventoryTransactions = pgTable("inventory_transactions", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull(),
  businessId: integer("business_id").notNull(),
  quantity: integer("quantity").notNull(), // Positive for restock, negative for consumption
  transactionType: text("transaction_type").notNull(), // RESTOCK, CONSUMPTION, ADJUSTMENT, WASTE
  transactionDate: timestamp("transaction_date").defaultNow(),
  performedBy: integer("performed_by"), // User ID who performed the action
  notes: text("notes"),
  reference: text("reference"), // Purchase order, invoice number, etc.
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInventoryTransactionSchema = createInsertSchema(inventoryTransactions).omit({
  id: true,
  createdAt: true,
});

// Community Challenges schema (uses existing challenge enums defined above)
export const communityChallenges = pgTable("community_challenges", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: challengeTypeEnum("type").notNull(),
  status: challengeStatusEnum("status").default('DRAFT'),
  imageUrl: text("image_url"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  maxParticipants: integer("max_participants"),
  currentParticipants: integer("current_participants").default(0),
  prizeDescription: text("prize_description"),
  prizeValue: decimal("prize_value", { precision: 10, scale: 2 }),
  rules: text("rules"),
  requirements: json("requirements"), // Flexible requirements object
  steps: json("steps").$type<{ stepNumber: number; description: string }[]>(), // Challenge steps (max 8)
  viewCount: integer("view_count").default(0),
  shareCount: integer("share_count").default(0),
  isSponsored: boolean("is_sponsored").default(false),
  sponsorshipAmount: decimal("sponsorship_amount", { precision: 10, scale: 2 }),
  prizeType: text("prize_type"), // 'INWALLET_CREDIT' | 'PROMO_CODE' | 'PHYSICAL_PRIZE'
  prizeAmount: decimal("prize_amount", { precision: 10, scale: 2 }), // Amount for InWallet Credit
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCommunityChallengeSchema = createInsertSchema(communityChallenges).omit({
  id: true,
  currentParticipants: true,
  viewCount: true,
  shareCount: true,
  createdAt: true,
  updatedAt: true,
});

// Challenge Participation schema
export const challengeParticipations = pgTable("challenge_participations", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  status: text("status").default('ACTIVE'), // ACTIVE, COMPLETED, WITHDRAWN
  progressData: json("progress_data"), // Track progress metrics
  submissionData: json("submission_data"), // User submissions (photos, text, etc.)
  completedAt: timestamp("completed_at"),
  score: integer("score").default(0),
  rank: integer("rank"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    // Ensure a user can only participate in a challenge once
    uniqueParticipation: uniqueIndex("unique_challenge_participation").on(table.challengeId, table.userId)
  };
});

export const insertChallengeParticipationSchema = createInsertSchema(challengeParticipations).omit({
  id: true,
  rank: true,
  createdAt: true,
  updatedAt: true,
});

// Challenge Comments schema
export const challengeComments = pgTable("challenge_comments", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  parentCommentId: integer("parent_comment_id"), // For nested replies
  content: text("content").notNull(),
  imageUrl: text("image_url"), // Optional image attachment
  likeCount: integer("like_count").default(0),
  isBusinessResponse: boolean("is_business_response").default(false),
  isEdited: boolean("is_edited").default(false),
  lastEditedAt: timestamp("last_edited_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertChallengeCommentSchema = createInsertSchema(challengeComments).omit({
  id: true,
  likeCount: true,
  createdAt: true,
  updatedAt: true,
});

// Comment Edit History - stores previous text before each edit (challenge comments + vybs captions)
export const commentEditHistory = pgTable("comment_edit_history", {
  id: serial("id").primaryKey(),
  commentId: integer("comment_id").notNull(),
  source: text("source").notNull(), // 'challenge' | 'vybs'
  previousText: text("previous_text"),
  editedAt: timestamp("edited_at").defaultNow(),
});

export type CommentEditHistory = typeof commentEditHistory.$inferSelect;

// Challenge Likes schema
export const challengeLikes = pgTable("challenge_likes", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id"),
  commentId: integer("comment_id"),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    // Ensure a user can only like a challenge or comment once
    uniqueLike: uniqueIndex("unique_challenge_like").on(table.challengeId, table.commentId, table.userId)
  };
});

export const insertChallengeLikeSchema = createInsertSchema(challengeLikes).omit({
  id: true,
  createdAt: true,
});

// Challenge Leaderboard schema
export const challengeLeaderboards = pgTable("challenge_leaderboards", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  score: integer("score").notNull(),
  rank: integer("rank").notNull(),
  achievementData: json("achievement_data"), // Detailed achievement information
  lastUpdated: timestamp("last_updated").defaultNow(),
}, (table) => {
  return {
    // Ensure unique ranking per challenge
    uniqueRanking: uniqueIndex("unique_challenge_ranking").on(table.challengeId, table.userId)
  };
});

export const insertChallengeLeaderboardSchema = createInsertSchema(challengeLeaderboards).omit({
  id: true,
  lastUpdated: true,
});

// Challenge Steps schema - each challenge has 3-7 steps with unique QR codes
export const challengeSteps = pgTable("challenge_steps", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  stepNumber: integer("step_number").notNull(), // 1-7
  title: text("title").notNull(),
  description: text("description"),
  qrCode: text("qr_code").notNull().unique(), // Unique QR code for this step
  qrCodeData: text("qr_code_data").notNull(), // Data encoded in QR (for verification)
  location: text("location"), // Optional location hint
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    uniqueStep: uniqueIndex("unique_challenge_step").on(table.challengeId, table.stepNumber)
  };
});

export const insertChallengeStepSchema = createInsertSchema(challengeSteps).omit({
  id: true,
  createdAt: true,
});

// User Challenge Step Progress - tracks which steps a user has completed
export const userChallengeProgress = pgTable("user_challenge_progress", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  stepId: integer("step_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  scannedQrData: text("scanned_qr_data"), // Store scanned data for verification
}, (table) => {
  return {
    uniqueProgress: uniqueIndex("unique_user_step_progress").on(table.challengeId, table.userId, table.stepId)
  };
});

export const insertUserChallengeProgressSchema = createInsertSchema(userChallengeProgress).omit({
  id: true,
  completedAt: true,
});

export type ChallengeStep = typeof challengeSteps.$inferSelect;
export type InsertChallengeStep = z.infer<typeof insertChallengeStepSchema>;

export type UserChallengeProgress = typeof userChallengeProgress.$inferSelect;
export type InsertUserChallengeProgress = z.infer<typeof insertUserChallengeProgressSchema>;

export const challengePrizeClaims = pgTable("challenge_prize_claims", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  prizeType: text("prize_type").notNull(), // 'INWALLET_CREDIT' | 'PROMO_CODE' | 'PHYSICAL_PRIZE'
  status: text("status").default('AWARDED').notNull(), // 'AWARDED' | 'CLAIMED' | 'REDEEMED'
  prizeAmount: decimal("prize_amount", { precision: 10, scale: 2 }),
  promoCode: text("promo_code"),
  walletTransactionId: integer("wallet_transaction_id"),
  claimQrCode: text("claim_qr_code"),
  claimedAt: timestamp("claimed_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    uniqueClaim: uniqueIndex("unique_challenge_prize_claim").on(table.challengeId, table.userId)
  };
});

export const insertChallengePrizeClaimSchema = createInsertSchema(challengePrizeClaims).omit({
  id: true,
  createdAt: true,
});

export type ChallengePrizeClaim = typeof challengePrizeClaims.$inferSelect;
export type InsertChallengePrizeClaim = z.infer<typeof insertChallengePrizeClaimSchema>;

export type InventoryItem = typeof inventoryItems.$inferSelect;
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;

export type InventoryTransaction = typeof inventoryTransactions.$inferSelect;
export type InsertInventoryTransaction = z.infer<typeof insertInventoryTransactionSchema>;

// Community Challenge Board types
export type CommunityChallenge = typeof communityChallenges.$inferSelect;
export type InsertCommunityChallenge = z.infer<typeof insertCommunityChallengeSchema>;

export type ChallengeParticipation = typeof challengeParticipations.$inferSelect;
export type InsertChallengeParticipation = z.infer<typeof insertChallengeParticipationSchema>;

export type ChallengeComment = typeof challengeComments.$inferSelect;
export type InsertChallengeComment = z.infer<typeof insertChallengeCommentSchema>;

export type ChallengeLike = typeof challengeLikes.$inferSelect;
export type InsertChallengeLike = z.infer<typeof insertChallengeLikeSchema>;

export type ChallengeLeaderboard = typeof challengeLeaderboards.$inferSelect;
export type InsertChallengeLeaderboard = z.infer<typeof insertChallengeLeaderboardSchema>;

// Friend system types (missing exports)
export type Friendship = typeof friendships.$inferSelect;
export type InsertFriendship = z.infer<typeof insertFriendshipSchema>;

export type FriendGift = typeof friendGifts.$inferSelect;
export type InsertFriendGift = z.infer<typeof insertFriendGiftSchema>;

// Event Ticket System types
export type EventTicketType = typeof eventTicketTypes.$inferSelect;
export type InsertEventTicketType = z.infer<typeof insertEventTicketTypeSchema>;

export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;

// Event Attendee type
export type EventAttendee = typeof eventAttendees.$inferSelect;
export const insertEventAttendeeSchema = createInsertSchema(eventAttendees).omit({ id: true, registeredAt: true });
export type InsertEventAttendee = z.infer<typeof insertEventAttendeeSchema>;

// Product types
export type Product = typeof products.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;

// Export orders alias to match storage imports
export const orders = newOrders;

// ============================================================================
// VIBES FEATURE - Event Photo Albums
// ============================================================================

// Album status enum
export const albumStatusEnum = pgEnum('album_status', ['DRAFT', 'LIVE', 'ARCHIVED', 'DELETED', 'UPCOMING']);
export const albumVisibilityEnum = pgEnum('album_visibility', ['PUBLIC', 'PRIVATE', 'FRIENDS_ONLY', 'HIDDEN']);

// Event Albums - auto-created for completed/in-progress events
export const eventAlbums = pgTable("event_albums", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  coverPhotoUrl: text("cover_photo_url"),
  photoCount: integer("photo_count").default(0).notNull(),
  status: albumStatusEnum("status").default('UPCOMING').notNull(),
  visibility: albumVisibilityEnum("visibility").default('PUBLIC').notNull(),
  openedAt: timestamp("opened_at"),
  closedAt: timestamp("closed_at"),
  expiresAt: timestamp("expires_at").notNull(), // 30 days after event
  autoDeleteAt: timestamp("auto_delete_at").notNull(), // When to delete from storage
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    // One live album per event
    uniqueLiveAlbum: uniqueIndex("unique_event_live_album").on(table.eventId, table.status)
  };
});

export const insertEventAlbumSchema = createInsertSchema(eventAlbums).omit({
  id: true,
  photoCount: true,
  createdAt: true,
  updatedAt: true,
});

// Photo hidden reason enum
export const photoHiddenReasonEnum = pgEnum('photo_hidden_reason', ['FLAGGED', 'MANUAL', 'EXPIRED']);

// Event Photos - user-uploaded photos for events
export const eventPhotos = pgTable("event_photos", {
  id: serial("id").primaryKey(),
  albumId: integer("album_id").notNull(),
  eventId: integer("event_id").notNull(), // Denormalized for fast queries
  userId: integer("user_id").notNull(),
  ticketId: integer("ticket_id"), // For audit trail
  storageKey: text("storage_key").notNull(), // Firebase/GCS path
  thumbnailKey: text("thumbnail_key"), // Thumbnail path
  caption: text("caption"), // Max 50 chars validated at app level
  isHidden: boolean("is_hidden").default(false).notNull(),
  hiddenReason: photoHiddenReasonEnum("hidden_reason"),
  flaggedCount: integer("flagged_count").default(0).notNull(),
  likeCount: integer("like_count").default(0).notNull(), // Cached count
  viewCount: integer("view_count").default(0).notNull(), // View counter
  isVideo: boolean("is_video").default(false).notNull(), // True for video uploads — excluded from album cover selection
  isEdited: boolean("is_edited").default(false),
  lastEditedAt: timestamp("last_edited_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventPhotoSchema = createInsertSchema(eventPhotos).omit({
  id: true,
  flaggedCount: true,
  likeCount: true,
  viewCount: true,
  createdAt: true,
});

// Photo Likes - track who liked which photos
export const photoLikes = pgTable("photo_likes", {
  id: serial("id").primaryKey(),
  photoId: integer("photo_id").notNull(),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    // One like per user per photo
    uniquePhotoLike: uniqueIndex("unique_photo_like").on(table.photoId, table.userId)
  };
});

export const insertPhotoLikeSchema = createInsertSchema(photoLikes).omit({
  id: true,
  createdAt: true,
});

// Flag status enum
export const flagStatusEnum = pgEnum('flag_status', ['PENDING', 'REVIEWED', 'ESCALATED']);
export const flagReasonEnum = pgEnum('flag_reason', ['INAPPROPRIATE', 'SPAM', 'COPYRIGHT', 'OTHER']);

// Photo Flags - moderation system
export const photoFlags = pgTable("photo_flags", {
  id: serial("id").primaryKey(),
  photoId: integer("photo_id").notNull(),
  userId: integer("user_id").notNull(),
  reason: flagReasonEnum("reason").notNull(),
  reasonText: text("reason_text"), // User-provided text
  status: flagStatusEnum("status").default('PENDING').notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: integer("reviewed_by"), // Support user ID
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPhotoFlagSchema = createInsertSchema(photoFlags).omit({
  id: true,
  status: true,
  reviewedAt: true,
  reviewedBy: true,
  createdAt: true,
});

// Event Ratings - star ratings for events
export const eventRatings = pgTable("event_ratings", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  userId: integer("user_id").notNull(),
  rating: integer("rating").notNull(), // 1-5 stars
  comment: text("comment"), // Optional comment
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    // One rating per user per event
    uniqueEventRating: uniqueIndex("unique_event_rating").on(table.eventId, table.userId)
  };
});

export const insertEventRatingSchema = createInsertSchema(eventRatings).omit({
  id: true,
  createdAt: true,
});

// Vibes types
export type EventAlbum = typeof eventAlbums.$inferSelect;
export type InsertEventAlbum = z.infer<typeof insertEventAlbumSchema>;

export type EventPhoto = typeof eventPhotos.$inferSelect;
export type InsertEventPhoto = z.infer<typeof insertEventPhotoSchema>;

export type PhotoLike = typeof photoLikes.$inferSelect;
export type InsertPhotoLike = z.infer<typeof insertPhotoLikeSchema>;

export type PhotoFlag = typeof photoFlags.$inferSelect;
export type InsertPhotoFlag = z.infer<typeof insertPhotoFlagSchema>;

export type EventRating = typeof eventRatings.$inferSelect;
export type InsertEventRating = z.infer<typeof insertEventRatingSchema>;

// ============= GIFT ORDER SYSTEM =============

// Gift order status enum
export const giftOrderStatusEnum = pgEnum('gift_order_status', [
  'INITIATED',       // Gift order created, waiting for QR scan
  'PENDING_RECIPIENT', // Sender confirmed, waiting for recipient response
  'ACCEPTED',        // Recipient accepted, order is active
  'REJECTED',        // Recipient rejected the gift
  'EXPIRED',         // 48-hour timeout, no response
  'CANCELLED'        // Cancelled by sender or system
]);

// Wallet hold status enum
export const walletHoldStatusEnum = pgEnum('wallet_hold_status', [
  'ACTIVE',          // Funds are frozen
  'RELEASED',        // Funds released back to user
  'APPLIED',         // Funds applied to transaction
  'EXPIRED'          // Hold expired
]);

// Wallet transaction type enum
export const walletTransactionTypeEnum = pgEnum('wallet_transaction_type', [
  'CREDIT',          // Add funds
  'DEBIT',           // Remove funds
  'HOLD',            // Freeze funds
  'RELEASE',         // Unfreeze funds
  'GIFT_SENT',       // Gift payment sent
  'GIFT_RECEIVED'    // Gift payment received
]);

// Gift Orders table
export const giftOrders = pgTable("gift_orders", {
  id: serial("id").primaryKey(),
  giftCode: text("gift_code").notNull().unique(), // Unique code for QR
  orderId: integer("order_id"), // Links to orders table when activated
  businessId: integer("business_id").notNull(),
  senderUserId: integer("sender_user_id"), // Null until consumer scans QR
  recipientUserId: integer("recipient_user_id"), // Null until sender selects recipient
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  tipAmount: decimal("tip_amount", { precision: 10, scale: 2 }).default('0.00'),
  transactionFee: decimal("transaction_fee", { precision: 10, scale: 2 }).default('0.00'),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  giftMessage: text("gift_message"), // Optional message from sender
  items: json("items").notNull(), // Snapshot of order items
  status: giftOrderStatusEnum("status").default('INITIATED').notNull(),
  holdId: integer("hold_id"), // Links to wallet_holds when funds frozen
  expiresAt: timestamp("expires_at"), // 48-hour expiration for recipient response
  respondedAt: timestamp("responded_at"), // When recipient accepted/rejected
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertGiftOrderSchema = createInsertSchema(giftOrders).omit({
  id: true,
  orderId: true,
  holdId: true,
  expiresAt: true,
  respondedAt: true,
  createdAt: true,
  updatedAt: true,
});

// Wallet Holds table - tracks frozen funds
export const walletHolds = pgTable("wallet_holds", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  giftId: integer("gift_id"),
  tradingItemId: integer("trading_item_id"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  status: walletHoldStatusEnum("status").default('ACTIVE').notNull(),
  expiresAt: timestamp("expires_at"),
  releasedAt: timestamp("released_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWalletHoldSchema = createInsertSchema(walletHolds).omit({
  id: true,
  status: true,
  releasedAt: true,
  createdAt: true,
});

// Wallet Transactions table - audit trail for all wallet operations
export const walletTransactions = pgTable("wallet_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: walletTransactionTypeEnum("type").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  balanceBefore: decimal("balance_before", { precision: 10, scale: 2 }).notNull(),
  balanceAfter: decimal("balance_after", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  status: text("status").default('COMPLETED'), // 'COMPLETED' | 'PENDING' | 'FAILED' | 'REVERSED'
  giftId: integer("gift_id"), // Links to gift_orders if related
  holdId: integer("hold_id"), // Links to wallet_holds if related
  orderId: integer("order_id"), // Links to new_orders.id when related to an order
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWalletTransactionSchema = createInsertSchema(walletTransactions).omit({
  id: true,
  createdAt: true,
});

// Gift notification table - track notifications sent for gifts
export const giftNotifications = pgTable("gift_notifications", {
  id: serial("id").primaryKey(),
  giftId: integer("gift_id").notNull(),
  userId: integer("user_id").notNull(), // Recipient
  type: text("type").notNull(), // 'GIFT_RECEIVED', 'GIFT_REMINDER', 'GIFT_EXPIRED'
  message: text("message"),
  isRead: boolean("is_read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertGiftNotificationSchema = createInsertSchema(giftNotifications).omit({
  id: true,
  isRead: true,
  createdAt: true,
});

// Gift types
export type GiftOrder = typeof giftOrders.$inferSelect;
export type InsertGiftOrder = z.infer<typeof insertGiftOrderSchema>;

export type WalletHold = typeof walletHolds.$inferSelect;
export type InsertWalletHold = z.infer<typeof insertWalletHoldSchema>;

export type WalletTransaction = typeof walletTransactions.$inferSelect;
export type InsertWalletTransaction = z.infer<typeof insertWalletTransactionSchema>;

export type GiftNotification = typeof giftNotifications.$inferSelect;
export type InsertGiftNotification = z.infer<typeof insertGiftNotificationSchema>;

// ============= BIG FIX 1 - ADDITIONAL SCHEMAS =============

// POS Transaction status enum
export const posTransactionStatusEnum = pgEnum('pos_transaction_status', [
  'PENDING',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED'
]);

// POS payment method enum  
export const posPaymentMethodEnum = pgEnum('pos_payment_method', [
  'CASH',
  'CARD',
  'WALLET',
  'SPLIT'
]);

// POS Transactions table - for point of sale transactions
export const posTransactions = pgTable("pos_transactions", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  staffId: integer("staff_id"),
  transactionNumber: text("transaction_number").notNull().unique(),
  items: json("items").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: posPaymentMethodEnum("payment_method").notNull(),
  amountReceived: decimal("amount_received", { precision: 10, scale: 2 }),
  changeGiven: decimal("change_given", { precision: 10, scale: 2 }),
  status: posTransactionStatusEnum("status").default('COMPLETED').notNull(),
  notes: text("notes"),
  receiptPrinted: boolean("receipt_printed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPosTransactionSchema = createInsertSchema(posTransactions).omit({
  id: true,
  createdAt: true,
});

export type PosTransaction = typeof posTransactions.$inferSelect;
export type InsertPosTransaction = z.infer<typeof insertPosTransactionSchema>;

// Wishlists table
export const wishlists = pgTable("wishlists", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id"),
  itemType: text("item_type").notNull(), // 'menu_item', 'product', 'service', 'deal'
  itemId: integer("item_id").notNull(),
  itemName: text("item_name").notNull(),
  itemPrice: decimal("item_price", { precision: 10, scale: 2 }),
  itemImageUrl: text("item_image_url"),
  notes: text("notes"),
  isPublic: boolean("is_public").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWishlistSchema = createInsertSchema(wishlists).omit({
  id: true,
  createdAt: true,
});

export type Wishlist = typeof wishlists.$inferSelect;
export type InsertWishlist = z.infer<typeof insertWishlistSchema>;


// Review responses table - for business owners to respond to reviews
export const reviewResponses = pgTable("review_responses", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  businessId: integer("business_id").notNull(),
  responderId: integer("responder_id").notNull(),
  responseText: text("response_text").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertReviewResponseSchema = createInsertSchema(reviewResponses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ReviewResponse = typeof reviewResponses.$inferSelect;
export type InsertReviewResponse = z.infer<typeof insertReviewResponseSchema>;

// Business vacation mode table
export const businessVacationMode = pgTable("business_vacation_mode", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull().unique(),
  isActive: boolean("is_active").default(false).notNull(),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  message: text("message"),
  autoReply: boolean("auto_reply").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessVacationModeSchema = createInsertSchema(businessVacationMode).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessVacationMode = typeof businessVacationMode.$inferSelect;
export type InsertBusinessVacationMode = z.infer<typeof insertBusinessVacationModeSchema>;

// Support canned responses table
export const supportCannedResponses = pgTable("support_canned_responses", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category"),
  isActive: boolean("is_active").default(true),
  usageCount: integer("usage_count").default(0),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupportCannedResponseSchema = createInsertSchema(supportCannedResponses).omit({
  id: true,
  usageCount: true,
  createdAt: true,
});

export type SupportCannedResponse = typeof supportCannedResponses.$inferSelect;
export type InsertSupportCannedResponse = z.infer<typeof insertSupportCannedResponseSchema>;

// Inventory suppliers table - supports linking to inBonaire businesses
export const inventorySuppliers = pgTable("inventory_suppliers", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  linkedBusinessId: integer("linked_business_id"), // Link to another inBonaire business as supplier
  linkedBusinessAccountNumber: text("linked_business_account_number"), // Business account number for reference
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInventorySupplierSchema = createInsertSchema(inventorySuppliers).omit({
  id: true,
  createdAt: true,
});

export type InventorySupplier = typeof inventorySuppliers.$inferSelect;
export type InsertInventorySupplier = z.infer<typeof insertInventorySupplierSchema>;

// Inventory barcodes table
export const inventoryBarcodes = pgTable("inventory_barcodes", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  inventoryItemId: integer("inventory_item_id").notNull(),
  barcode: text("barcode").notNull(),
  barcodeType: text("barcode_type").default('EAN13'),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInventoryBarcodeSchema = createInsertSchema(inventoryBarcodes).omit({
  id: true,
  createdAt: true,
});

export type InventoryBarcode = typeof inventoryBarcodes.$inferSelect;
export type InsertInventoryBarcode = z.infer<typeof insertInventoryBarcodeSchema>;

// ========== Admin Dashboard Tables ==========

// Dispute status enum
export const disputeStatusEnum = pgEnum('dispute_status', [
  'OPEN',
  'IN_PROGRESS',
  'AWAITING_RESPONSE',
  'ESCALATED',
  'RESOLVED',
  'CLOSED',
  'CANCELLED'
]);

// Dispute type enum
export const disputeTypeEnum = pgEnum('dispute_type', [
  'ORDER_ISSUE',
  'PAYMENT_DISPUTE',
  'REFUND_REQUEST',
  'SERVICE_COMPLAINT',
  'BUSINESS_MISCONDUCT',
  'USER_COMPLAINT',
  'OTHER'
]);

// Disputes table for dispute resolution system
export const disputes = pgTable("disputes", {
  id: serial("id").primaryKey(),
  ticketNumber: text("ticket_number").notNull().unique(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id"),
  orderId: integer("order_id"),
  type: disputeTypeEnum("type").notNull(),
  status: disputeStatusEnum("status").default('OPEN').notNull(),
  priority: text("priority").default('MEDIUM'), // LOW, MEDIUM, HIGH, URGENT, CRITICAL
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  assignedTo: integer("assigned_to"), // Admin user ID
  resolution: text("resolution"),
  refundAmount: decimal("refund_amount", { precision: 10, scale: 2 }),
  refundProcessed: boolean("refund_processed").default(false),
  internalNotes: text("internal_notes"),
  escalationLevel: integer("escalation_level").default(0), // 0=none, 1=elevated (48h), 2=critical (5d)
  escalatedAt: timestamp("escalated_at"),
  escalatedToUserId: integer("escalated_to_user_id"),
  escalationHistory: json("escalation_history").$type<Array<{ level: number; priority: string; escalatedAt: string; escalatedToUserId: number | null; escalatedToUsername: string | null; reason: string }>>(),
  resolvedAt: timestamp("resolved_at"),
  closedAt: timestamp("closed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDisputeSchema = createInsertSchema(disputes).omit({
  id: true,
  ticketNumber: true,
  status: true,
  resolution: true,
  refundProcessed: true,
  escalationLevel: true,
  escalatedAt: true,
  escalatedToUserId: true,
  escalationHistory: true,
  resolvedAt: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
});

export type Dispute = typeof disputes.$inferSelect;
export type InsertDispute = z.infer<typeof insertDisputeSchema>;

// Dispute timeline/messages
export const disputeMessages = pgTable("dispute_messages", {
  id: serial("id").primaryKey(),
  disputeId: integer("dispute_id").notNull(),
  senderId: integer("sender_id").notNull(),
  senderType: text("sender_type").notNull(), // 'USER', 'BUSINESS', 'ADMIN'
  message: text("message").notNull(),
  isInternal: boolean("is_internal").default(false), // Internal admin notes
  attachmentUrl: text("attachment_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDisputeMessageSchema = createInsertSchema(disputeMessages).omit({
  id: true,
  createdAt: true,
});

export type DisputeMessage = typeof disputeMessages.$inferSelect;
export type InsertDisputeMessage = z.infer<typeof insertDisputeMessageSchema>;

// System health metrics table
export const systemHealthMetrics = pgTable("system_health_metrics", {
  id: serial("id").primaryKey(),
  metricType: text("metric_type").notNull(), // 'API_LATENCY', 'ERROR_RATE', 'DB_CONNECTIONS', 'MEMORY_USAGE', etc.
  metricName: text("metric_name").notNull(),
  value: decimal("value", { precision: 15, scale: 4 }).notNull(),
  unit: text("unit"), // 'ms', '%', 'count', 'bytes', etc.
  tags: json("tags"), // { endpoint: '/api/orders', method: 'POST' }
  recordedAt: timestamp("recorded_at").defaultNow(),
});

export const insertSystemHealthMetricSchema = createInsertSchema(systemHealthMetrics).omit({
  id: true,
  recordedAt: true,
});

export type SystemHealthMetric = typeof systemHealthMetrics.$inferSelect;
export type InsertSystemHealthMetric = z.infer<typeof insertSystemHealthMetricSchema>;

// Admin activity log
export const adminActivityLog = pgTable("admin_activity_log", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull(),
  action: text("action").notNull(), // 'USER_SUSPENDED', 'BUSINESS_APPROVED', 'DISPUTE_RESOLVED', etc.
  targetType: text("target_type"), // 'USER', 'BUSINESS', 'DISPUTE', 'ORDER'
  targetId: integer("target_id"),
  details: json("details"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminActivityLogSchema = createInsertSchema(adminActivityLog).omit({
  id: true,
  createdAt: true,
});

export type AdminActivityLog = typeof adminActivityLog.$inferSelect;
export type InsertAdminActivityLog = z.infer<typeof insertAdminActivityLogSchema>;

// Pool Shares - for group/shared orders
export const poolShareStatusEnum = pgEnum('pool_share_status', ['OPEN', 'COLLECTING', 'PAID', 'COMPLETED', 'CANCELLED', 'SETTLED', 'CLOSED', 'ORDERING', 'SYNCED']);

export const poolShares = pgTable("pool_shares", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(), // Reference to the group order
  businessId: integer("business_id").notNull(),
  creatorId: integer("creator_id").notNull(), // User who started the pool
  poolCode: text("pool_code").notNull().unique(), // Unique code for sharing
  qrCode: text("qr_code").notNull().unique(), // QR code data for scanning
  status: poolShareStatusEnum("status").default('OPEN'),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).default('0'),
  collectedAmount: decimal("collected_amount", { precision: 10, scale: 2 }).default('0'),
  maxParticipants: integer("max_participants").default(10),
  customName: text("custom_name"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPoolShareSchema = createInsertSchema(poolShares).omit({
  id: true,
  collectedAmount: true,
  createdAt: true,
  updatedAt: true,
});

export type PoolShare = typeof poolShares.$inferSelect;
export type InsertPoolShare = z.infer<typeof insertPoolShareSchema>;

// Pool Participants - users who joined a pool
export const poolParticipants = pgTable("pool_participants", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull(),
  userId: integer("user_id").notNull(),
  amountContributed: decimal("amount_contributed", { precision: 10, scale: 2 }).default('0'),
  isPaid: boolean("is_paid").default(false),
  paidAt: timestamp("paid_at"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export const insertPoolParticipantSchema = createInsertSchema(poolParticipants).omit({
  id: true,
  joinedAt: true,
});

export type PoolParticipant = typeof poolParticipants.$inferSelect;
export type InsertPoolParticipant = z.infer<typeof insertPoolParticipantSchema>;

// Pool Items - items added by participants to the pool order
export const poolItems = pgTable("pool_items", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull(),
  participantId: integer("participant_id").notNull(), // pool_participants.id
  addedByUserId: integer("added_by_user_id").notNull(),
  menuItemId: integer("menu_item_id"),
  productId: integer("product_id"),
  serviceId: integer("service_id"),
  itemName: text("item_name").notNull(),
  itemPrice: decimal("item_price", { precision: 10, scale: 2 }).notNull(),
  quantity: integer("quantity").default(1),
  specialInstructions: text("special_instructions"),
  size: text("size"),
  itemImageUrl: text("item_image_url"),
  linkedOrderId: integer("linked_order_id"),
  linkedOrderItemId: integer("linked_order_item_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPoolItemSchema = createInsertSchema(poolItems).omit({
  id: true,
  createdAt: true,
});

export type PoolItem = typeof poolItems.$inferSelect;
export type InsertPoolItem = z.infer<typeof insertPoolItemSchema>;

// Pool Invites - invitations sent to friends
export const poolInviteStatusEnum = pgEnum('pool_invite_status', ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED']);

export const poolInvites = pgTable("pool_invites", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull(),
  inviterId: integer("inviter_id").notNull(),
  inviteeId: integer("invitee_id").notNull(),
  status: poolInviteStatusEnum("status").default('PENDING'),
  respondedAt: timestamp("responded_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPoolInviteSchema = createInsertSchema(poolInvites).omit({
  id: true,
  respondedAt: true,
  createdAt: true,
});

export type PoolInvite = typeof poolInvites.$inferSelect;
export type InsertPoolInvite = z.infer<typeof insertPoolInviteSchema>;

// Event Invites - invitations sent to friends for specific events
export const eventInviteStatusEnum = pgEnum('event_invite_status', ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED']);

export const eventInvites = pgTable("event_invites", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  inviterId: integer("inviter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  inviteeId: integer("invitee_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: eventInviteStatusEnum("status").default('PENDING'),
  respondedAt: timestamp("responded_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventInviteSchema = createInsertSchema(eventInvites).omit({
  id: true,
  respondedAt: true,
  createdAt: true,
});

export type EventInvite = typeof eventInvites.$inferSelect;
export type InsertEventInvite = z.infer<typeof insertEventInviteSchema>;

// QR Token Types for secure, backend-validated QR codes
export const qrTokenTypeEnum = pgEnum('qr_token_type', [
  'EVENT_TICKET',
  'POOL_SHARE', 
  'CHALLENGE_STEP',
  'ORDER',
  'PRODUCT_SERVICE',
  'GIFT_ORDER',
  'DELIVERY_PICKUP',  // Driver picks up order from business
  'DELIVERY_DROPOFF', // Customer receives delivery from driver
  'EMPLOYEE_CLOCK'    // Employee clock-in/out QR code
]);

export const qrTokenStatusEnum = pgEnum('qr_token_status', ['ACTIVE', 'USED', 'EXPIRED', 'REVOKED']);

// Centralized QR Tokens table for secure, backend-validated QR codes
export const qrTokens = pgTable("qr_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(), // Cryptographically secure token (e.g., qr_8f29d3a91c1f4b9e)
  qrType: qrTokenTypeEnum("qr_type").notNull(),
  referenceId: integer("reference_id").notNull(), // Foreign key to ticket/pool/challenge/order
  userId: integer("user_id"), // Owner of the QR code (for permission checks)
  businessId: integer("business_id"), // Business that can scan/validate
  status: qrTokenStatusEnum("status").default('ACTIVE'),
  singleUse: boolean("single_use").default(true),
  expiresAt: timestamp("expires_at"),
  usedAt: timestamp("used_at"),
  usedByUserId: integer("used_by_user_id"), // Who scanned/used the QR
  metadata: json("metadata"), // Additional context-specific data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    tokenIdx: uniqueIndex("qr_token_unique_idx").on(table.token),
    typeRefIdx: uniqueIndex("qr_type_ref_idx").on(table.qrType, table.referenceId)
  };
});

export const insertQrTokenSchema = createInsertSchema(qrTokens).omit({
  id: true,
  status: true,
  usedAt: true,
  usedByUserId: true,
  createdAt: true,
  updatedAt: true,
});

export type QrToken = typeof qrTokens.$inferSelect;
export type InsertQrToken = z.infer<typeof insertQrTokenSchema>;

// Tour Listing Types
export const tourListingTypeEnum = pgEnum('tour_listing_type', [
  'TOURS',
  'ISLAND_TOURS',
  'DIVE_SITES',
  'LOCAL_MONUMENTS',
  'BEACHES',
  'PARKS',
  'TOURISTIC_ATTRACTIONS',
  'OTHER_EXPERIENCES'
]);

// Tour Listings for Tours & Attractions tab
export const tourListings = pgTable("tour_listings", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  thumbnail: text("thumbnail"),
  photos: text("photos").array(),
  listingType: tourListingTypeEnum("listing_type").notNull(),
  location: text("location"),
  locationLat: decimal("location_lat", { precision: 10, scale: 7 }),
  locationLng: decimal("location_lng", { precision: 10, scale: 7 }),
  linkedBusinessId: integer("linked_business_id"),
  isActive: boolean("is_active").default(true),
  isPaused: boolean("is_paused").default(false),
  costPerDay: decimal("cost_per_day", { precision: 10, scale: 2 }).default('0.00'),
  totalCost: decimal("total_cost", { precision: 10, scale: 2 }).default('0.00'),
  lastBilledAt: timestamp("last_billed_at"),
  // Legacy/unused — Stripe field retained in DB schema to avoid migration risk
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  oneTimeFee: decimal("monthly_fee", { precision: 10, scale: 2 }).default('80.00'),
  videoUrl: text("video_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTourListingSchema = createInsertSchema(tourListings).omit({
  id: true,
  totalCost: true,
  lastBilledAt: true,
  createdAt: true,
  updatedAt: true,
});

export type TourListing = typeof tourListings.$inferSelect;
export type InsertTourListing = z.infer<typeof insertTourListingSchema>;

export const tourListingReviews = pgTable("tour_listing_reviews", {
  id: serial("id").primaryKey(),
  tourListingId: integer("tour_listing_id").notNull(),
  userId: integer("user_id").notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  mediaUrls: text("media_urls").array(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTourListingReviewSchema = createInsertSchema(tourListingReviews).omit({
  id: true,
  createdAt: true,
});

export type TourListingReview = typeof tourListingReviews.$inferSelect;
export type InsertTourListingReview = z.infer<typeof insertTourListingReviewSchema>;

// ==================== STAFF MANAGEMENT ====================

// Employee Status Enum
export const employeeStatusEnum = pgEnum('employee_status', ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED']);

// Business Employees - linking users to businesses with position
export const posRoleEnum = pgEnum('pos_role', ['CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER']);

export const businessEmployees = pgTable("business_employees", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  position: text("position").notNull(),
  posRole: posRoleEnum("pos_role").default('CASHIER'),
  status: employeeStatusEnum("status").default('ACTIVE'),
  hireDate: timestamp("hire_date").defaultNow(),
  hourlyRate: decimal("hourly_rate", { precision: 10, scale: 2 }),
  notes: text("notes"),
  staffPin: text("staff_pin"), // Hashed PIN for manager override; only set for SUPERVISOR/MANAGER/OWNER roles
  annualLeaveAllowance: integer("annual_leave_allowance"),
  annualLeaveAllowanceHours: integer("annual_leave_allowance_hours"),
  leaveYearStart: date("leave_year_start"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessEmployeeSchema = createInsertSchema(businessEmployees).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessEmployee = typeof businessEmployees.$inferSelect;
export type InsertBusinessEmployee = z.infer<typeof insertBusinessEmployeeSchema>;

// Time Record Type Enum
export const timeRecordTypeEnum = pgEnum('time_record_type', ['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END']);

// Employee Time Records - clock in/out timestamps
export const employeeTimeRecords = pgTable("employee_time_records", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(), // Links to business_employees.id
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(), // The user who clocked in/out
  recordType: timeRecordTypeEnum("record_type").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  qrTokenId: integer("qr_token_id"), // Reference to the QR token used
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEmployeeTimeRecordSchema = createInsertSchema(employeeTimeRecords).omit({
  id: true,
  createdAt: true,
});

export type EmployeeTimeRecord = typeof employeeTimeRecords.$inferSelect;
export type InsertEmployeeTimeRecord = z.infer<typeof insertEmployeeTimeRecordSchema>;

// Employee Schedules - work schedules per employee
export const employeeSchedules = pgTable("employee_schedules", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(), // Links to business_employees.id
  businessId: integer("business_id").notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = Sunday, 1 = Monday, etc.
  startTime: text("start_time").notNull(), // Format: "09:00"
  endTime: text("end_time").notNull(), // Format: "17:00"
  isOff: boolean("is_off").default(false), // If true, employee is off this day
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertEmployeeScheduleSchema = createInsertSchema(employeeSchedules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type EmployeeSchedule = typeof employeeSchedules.$inferSelect;
export type InsertEmployeeSchedule = z.infer<typeof insertEmployeeScheduleSchema>;

// Business Staff Settings - password for editing schedules and work hour configuration
export const businessStaffSettings = pgTable("business_staff_settings", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull().unique(),
  staffEditPassword: text("staff_edit_password"), // Hashed password for schedule editing
  regularHoursPerWeek: integer("regular_hours_per_week").default(40), // Regular work hours for overtime tracking
  overtimeMultiplier: decimal("overtime_multiplier", { precision: 3, scale: 2 }).default('1.50'), // Overtime pay multiplier
  maxConcurrentTimeOff: integer("max_concurrent_time_off"), // Max staff allowed off at the same time (null = no limit)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessStaffSettingsSchema = createInsertSchema(businessStaffSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessStaffSettings = typeof businessStaffSettings.$inferSelect;
export type InsertBusinessStaffSettings = z.infer<typeof insertBusinessStaffSettingsSchema>;

// ==================== DELIVERY TRACKING ====================

// Delivery Status Enum - normalized values that map to business-specific terminology
export const deliveryStatusEnum = pgEnum('delivery_status', [
  'PENDING',
  'ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'FAILED',
  'CANCELLED'
]);

// Order Deliveries - tracking delivery assignments and status
export const orderDeliveries = pgTable("order_deliveries", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().unique(), // Links to newOrders.id
  businessId: integer("business_id").notNull(),
  driverId: integer("driver_id"), // Links to business_employees.id (assigned driver)
  driverUserId: integer("driver_user_id"), // Links to users.id (driver's user account)
  customerId: integer("customer_id").notNull(), // Links to users.id (customer)
  deliveryStatus: deliveryStatusEnum("delivery_status").default('PENDING'),
  // QR token references for status transitions
  pickupQrTokenId: integer("pickup_qr_token_id"), // QR for driver pickup
  dropoffQrTokenId: integer("dropoff_qr_token_id"), // QR for customer receipt
  // Timestamps for tracking
  driverAssignedAt: timestamp("driver_assigned_at"),
  pickedUpAt: timestamp("picked_up_at"), // When driver scanned pickup QR
  deliveredAt: timestamp("delivered_at"), // When customer scanned dropoff QR
  estimatedDeliveryTime: integer("estimated_delivery_time"), // Minutes
  deliveryNotes: text("delivery_notes"),
  deliveryAddress: json("delivery_address"), // Copy from order for quick reference
  customerPhone: text("customer_phone"),
  driverPhone: text("driver_phone"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOrderDeliverySchema = createInsertSchema(orderDeliveries).omit({
  id: true,
  pickupQrTokenId: true,
  dropoffQrTokenId: true,
  driverAssignedAt: true,
  pickedUpAt: true,
  deliveredAt: true,
  createdAt: true,
  updatedAt: true,
});

export type OrderDelivery = typeof orderDeliveries.$inferSelect;
export type InsertOrderDelivery = z.infer<typeof insertOrderDeliverySchema>;

// ==================== EMPLOYEE CLOCK SESSIONS (inBonaireTeams) ====================

// Active clock-in sessions for employees
export const employeeClockSessions = pgTable("employee_clock_sessions", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(), // Links to business_employees.id
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(), // The logged-in user
  clockInTime: timestamp("clock_in_time").notNull().defaultNow(),
  clockOutTime: timestamp("clock_out_time"), // Null when still clocked in
  clockInQrTokenId: integer("clock_in_qr_token_id"),
  clockOutQrTokenId: integer("clock_out_qr_token_id"),
  isActive: boolean("is_active").default(true), // True = currently clocked in
  isOnBreak: boolean("is_on_break").default(false), // True = currently on break
  breakStartTime: timestamp("break_start_time"), // When current break started
  totalBreakMinutes: integer("total_break_minutes").default(0), // Cumulative break time for this session
  totalMinutes: integer("total_minutes"), // Calculated on clock out
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertEmployeeClockSessionSchema = createInsertSchema(employeeClockSessions).omit({
  id: true,
  clockOutTime: true,
  clockOutQrTokenId: true,
  totalMinutes: true,
  createdAt: true,
  updatedAt: true,
});

export type EmployeeClockSession = typeof employeeClockSessions.$inferSelect;
export type InsertEmployeeClockSession = z.infer<typeof insertEmployeeClockSessionSchema>;

// ==================== TIME-OFF REQUESTS ====================

export const timeOffStatusEnum = pgEnum('time_off_status', ['PENDING', 'APPROVED', 'DENIED', 'CANCELLED']);
export const leaveTypeEnum = pgEnum('leave_type', ['PAID', 'UNPAID', 'ANNUAL', 'SICK', 'PERSONAL']);

export const timeOffRequests = pgTable("time_off_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: text("reason"),
  leaveType: leaveTypeEnum("leave_type").default('PAID'),
  status: timeOffStatusEnum("status").default('PENDING'),
  reviewedBy: integer("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  reviewNote: text("review_note"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTimeOffRequestSchema = createInsertSchema(timeOffRequests).omit({
  id: true,
  status: true,
  reviewedBy: true,
  reviewedAt: true,
  reviewNote: true,
  createdAt: true,
});

export type TimeOffRequest = typeof timeOffRequests.$inferSelect;
export type InsertTimeOffRequest = z.infer<typeof insertTimeOffRequestSchema>;

// ==================== TEAM CHAT MESSAGES ====================

export const teamChatMessages = pgTable("team_chat_messages", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  senderUserId: integer("sender_user_id").notNull(),
  senderName: text("sender_name").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTeamChatMessageSchema = createInsertSchema(teamChatMessages).omit({
  id: true,
  createdAt: true,
});

export type TeamChatMessage = typeof teamChatMessages.$inferSelect;
export type InsertTeamChatMessage = z.infer<typeof insertTeamChatMessageSchema>;

// ==================== QR PAYMENT INTENTS ====================

// QR Payment status enum
export const qrPaymentStatusEnum = pgEnum('qr_payment_status', [
  'PENDING',    // QR generated, waiting for payment
  'PAID',       // Payment completed
  'EXPIRED',    // QR expired before payment
  'CANCELLED'   // Payment cancelled
]);

// QR Payment Intents - for scan-to-pay functionality
export const qrPaymentIntents = pgTable("qr_payment_intents", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  orderId: integer("order_id"), // Links to newOrders.id if associated with order
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  tipAmount: decimal("tip_amount", { precision: 10, scale: 2 }).default('0.00'),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  qrCode: text("qr_code").notNull().unique(), // Unique code for QR scanning
  status: qrPaymentStatusEnum("status").default('PENDING'),
  payerId: integer("payer_id"), // User who paid (set on completion)
  paymentMethod: text("payment_method"), // How the QR was paid (wallet, card, etc)
  transactionId: text("transaction_id"), // Reference to external transaction
  expiresAt: timestamp("expires_at").notNull(), // When QR becomes invalid
  paidAt: timestamp("paid_at"), // When payment was completed
  metadata: json("metadata"), // Additional data like items, table number, etc
  // Scan session binding - ties payment to specific user who scanned
  scanSessionToken: text("scan_session_token"), // Token issued on scan
  scanSessionUserId: integer("scan_session_user_id"), // User who scanned the QR
  scanSessionExpiresAt: timestamp("scan_session_expires_at"), // Session expiration (5 min)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertQrPaymentIntentSchema = createInsertSchema(qrPaymentIntents).omit({
  id: true,
  payerId: true,
  paymentMethod: true,
  transactionId: true,
  paidAt: true,
  scanSessionToken: true,
  scanSessionUserId: true,
  scanSessionExpiresAt: true,
  createdAt: true,
  updatedAt: true,
});

export type QrPaymentIntent = typeof qrPaymentIntents.$inferSelect;
export type InsertQrPaymentIntent = z.infer<typeof insertQrPaymentIntentSchema>;

// ==================== PAYMENT POOLS (Open Tabs) ====================

// Payment pool status enum - for "open tab" functionality
export const paymentPoolStatusEnum = pgEnum('payment_pool_status', [
  'OPEN',      // Tab is open, accepting new orders
  'CLOSED',    // Tab closed, ready for payment
  'PAID',      // Payment completed
  'CANCELLED'  // Tab cancelled without payment
]);

// Payment Pools - for restaurant open tab / group ordering
export const paymentPools = pgTable("payment_pools", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  ownerUserId: integer("owner_user_id").notNull(), // User who opened the tab
  status: paymentPoolStatusEnum("status").default('OPEN'),
  tableNumber: text("table_number"), // Optional table identifier
  name: text("name"), // Optional name like "Birthday Party" or "Table 5"
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).default('0.00'), // Running total
  tipAmount: decimal("tip_amount", { precision: 10, scale: 2 }).default('0.00'),
  paymentMethod: text("payment_method"), // How the pool was paid (wallet, card, etc)
  transactionId: text("transaction_id"), // Reference to payment transaction
  paidAt: timestamp("paid_at"), // When payment was completed
  closedAt: timestamp("closed_at"), // When tab was closed
  expiresAt: timestamp("expires_at"), // Optional auto-close time
  metadata: json("metadata"), // Additional data like participants, notes
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPaymentPoolSchema = createInsertSchema(paymentPools).omit({
  id: true,
  status: true,
  totalAmount: true,
  paymentMethod: true,
  transactionId: true,
  paidAt: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
});

export type PaymentPool = typeof paymentPools.$inferSelect;
export type InsertPaymentPool = z.infer<typeof insertPaymentPoolSchema>;

// ==================== MENU ITEM MODIFIERS ====================

// Modifier selection type enum
export const modifierSelectionTypeEnum = pgEnum('modifier_selection_type', [
  'SINGLE',    // Radio buttons - select one
  'MULTIPLE'   // Checkboxes - select multiple
]);

// Modifier Groups - groups like "Choose your sauce", "Add extras"
export const modifierGroups = pgTable("modifier_groups", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(), // "Choose Your Sauce", "Add Extras", etc.
  description: text("description"),
  selectionType: modifierSelectionTypeEnum("selection_type").default('SINGLE'),
  isRequired: boolean("is_required").default(false),
  minSelections: integer("min_selections").default(0),
  maxSelections: integer("max_selections").default(1),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertModifierGroupSchema = createInsertSchema(modifierGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ModifierGroup = typeof modifierGroups.$inferSelect;
export type InsertModifierGroup = z.infer<typeof insertModifierGroupSchema>;

// Modifiers - individual options within a group
export const modifiers = pgTable("modifiers", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(), // "Extra Cheese", "No Onions", etc.
  price: decimal("price", { precision: 10, scale: 2 }).default('0.00'), // Price adjustment
  isDefault: boolean("is_default").default(false),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertModifierSchema = createInsertSchema(modifiers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Modifier = typeof modifiers.$inferSelect;
export type InsertModifier = z.infer<typeof insertModifierSchema>;

// Menu Item to Modifier Group linking table
export const menuItemModifierGroups = pgTable("menu_item_modifier_groups", {
  id: serial("id").primaryKey(),
  menuItemId: integer("menu_item_id").notNull(),
  modifierGroupId: integer("modifier_group_id").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const insertMenuItemModifierGroupSchema = createInsertSchema(menuItemModifierGroups).omit({
  id: true,
});

export type MenuItemModifierGroup = typeof menuItemModifierGroups.$inferSelect;
export type InsertMenuItemModifierGroup = z.infer<typeof insertMenuItemModifierGroupSchema>;

// ==================== HELD/PARKED ORDERS ====================

// Held order status enum
export const heldOrderStatusEnum = pgEnum('held_order_status', [
  'PARKED',    // Order is on hold
  'RESUMED',   // Order was resumed and completed
  'CANCELLED'  // Order was cancelled
]);

// Held Orders - for POS park/hold functionality
export const heldOrders = pgTable("held_orders", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  staffUserId: integer("staff_user_id"), // Staff who parked the order
  orderName: text("order_name"), // Optional name like "Customer waiting" or "Table 3"
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  tableNumber: text("table_number"),
  orderType: text("order_type"), // 'dine-in', 'pickup', 'delivery'
  items: json("items").notNull(), // Cart items with modifiers
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }),
  notes: text("notes"),
  status: heldOrderStatusEnum("status").default('PARKED'),
  resumedAt: timestamp("resumed_at"),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertHeldOrderSchema = createInsertSchema(heldOrders).omit({
  id: true,
  status: true,
  resumedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
});

export type HeldOrder = typeof heldOrders.$inferSelect;
export type InsertHeldOrder = z.infer<typeof insertHeldOrderSchema>;

// ==================== TIP ALLOCATIONS ====================

// Tip allocation method enum
export const tipAllocationMethodEnum = pgEnum('tip_allocation_method', [
  'INDIVIDUAL',  // Direct tip from order attributed to specific server
  'POOL_EQUAL',  // Equal split from tip pool
  'POOL_HOURS',  // Split based on hours worked
  'POOL_MANUAL'  // Manually assigned by manager
]);

// Tip Allocations - track tips earned by each employee
export const tipAllocations = pgTable("tip_allocations", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  employeeId: integer("employee_id").notNull(), // References business_employees
  orderId: integer("order_id"), // Source order (null for pool allocations)
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  method: tipAllocationMethodEnum("method").notNull(),
  periodStart: timestamp("period_start").notNull(), // Start of tip period (for pool allocations)
  periodEnd: timestamp("period_end").notNull(), // End of tip period
  notes: text("notes"),
  allocatedBy: integer("allocated_by"), // Manager who allocated (for manual)
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTipAllocationSchema = createInsertSchema(tipAllocations).omit({
  id: true,
  createdAt: true,
});

export type TipAllocation = typeof tipAllocations.$inferSelect;
export type InsertTipAllocation = z.infer<typeof insertTipAllocationSchema>;

// ==================== RENTAL LISTINGS ====================

export const rentalListings = pgTable("rental_listings", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  dailyRate: decimal("daily_rate", { precision: 10, scale: 2 }).notNull(),
  weeklyRate: decimal("weekly_rate", { precision: 10, scale: 2 }),
  monthlyRate: decimal("monthly_rate", { precision: 10, scale: 2 }),
  depositAmount: decimal("deposit_amount", { precision: 10, scale: 2 }),
  isAvailable: boolean("is_available").default(true),
  photos: text("photos").array(),
  features: text("features").array(),
  specifications: json("specifications"),
  location: text("location"),
  minRentalDays: integer("min_rental_days").default(1),
  maxRentalDays: integer("max_rental_days"),
  insuranceIncluded: boolean("insurance_included").default(false),
  insuranceFee: decimal("insurance_fee", { precision: 10, scale: 2 }),
  requiresDeposit: boolean("requires_deposit").default(true),
  rules: text("rules"),
  quantity: integer("quantity").default(1),
  availableQuantity: integer("available_quantity").default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRentalListingSchema = createInsertSchema(rentalListings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type RentalListing = typeof rentalListings.$inferSelect;
export type InsertRentalListing = z.infer<typeof insertRentalListingSchema>;

// ==================== RENTAL BOOKINGS ====================

export const rentalBookings = pgTable("rental_bookings", {
  id: serial("id").primaryKey(),
  rentalListingId: integer("rental_listing_id").notNull(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  customerUserId: integer("customer_user_id"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  depositAmount: decimal("deposit_amount", { precision: 10, scale: 2 }),
  depositStatus: text("deposit_status").default("PENDING"),
  depositRetainedReason: text("deposit_retained_reason"),
  status: text("status").default("PENDING"),
  notes: text("notes"),
  pickupLocation: text("pickup_location"),
  returnLocation: text("return_location"),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  customerEmail: text("customer_email"),
  customerIdDoc: text("customer_id_doc"),
  paymentMethod: text("payment_method"),
  duration: integer("duration"),
  durationType: text("duration_type"),
  lateFeeAmount: decimal("late_fee_amount", { precision: 10, scale: 2 }),
  lateFeeStatus: text("late_fee_status"),
  returnedAt: timestamp("returned_at"),
  dailyRate: decimal("daily_rate", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRentalBookingSchema = createInsertSchema(rentalBookings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type RentalBooking = typeof rentalBookings.$inferSelect;
export type InsertRentalBooking = z.infer<typeof insertRentalBookingSchema>;

// ==================== POSTER GENERATION USAGE ====================

export const posterGenerationUsage = pgTable("poster_generation_usage", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  monthYear: text("month_year").notNull(),
  generationsUsed: integer("generations_used").default(0).notNull(),
  paidGenerations: integer("paid_generations").default(0).notNull(),
  totalGenerationCost: decimal("total_generation_cost", { precision: 10, scale: 2 }).default('0.00').notNull(),
}, (table) => ({
  userMonthIdx: uniqueIndex("poster_usage_user_month_idx").on(table.userId, table.monthYear),
}));

export const insertPosterGenerationUsageSchema = createInsertSchema(posterGenerationUsage).omit({
  id: true,
});

export type PosterGenerationUsage = typeof posterGenerationUsage.$inferSelect;
export type InsertPosterGenerationUsage = z.infer<typeof insertPosterGenerationUsageSchema>;

// ==================== POSTER GENERATION SETTINGS ====================

export const posterGenerationSettings = pgTable("poster_generation_settings", {
  id: serial("id").primaryKey(),
  freeMonthlyLimit: integer("free_monthly_limit").default(15).notNull(),
  pricePerGeneration: decimal("price_per_generation", { precision: 10, scale: 2 }).default('0.20').notNull(),
  maxSafetyLimit: integer("max_safety_limit").default(200).notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPosterGenerationSettingsSchema = createInsertSchema(posterGenerationSettings).omit({
  id: true,
  updatedAt: true,
});

export type PosterGenerationSettings = typeof posterGenerationSettings.$inferSelect;
export type InsertPosterGenerationSettings = z.infer<typeof insertPosterGenerationSettingsSchema>;

// ==================== CONTENT MODERATION LOGS ====================

export const moderationLogs = pgTable("moderation_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  flaggedContent: text("flagged_content").notNull(),
  violationCategory: text("violation_category").notNull(),
  action: text("action").notNull().default('BLOCKED'),
  status: text("status").notNull().default('pending'),
  resolvedAction: text("resolved_action"),
  resolvedBy: integer("resolved_by"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertModerationLogSchema = createInsertSchema(moderationLogs).omit({
  id: true,
  createdAt: true,
});

export type ModerationLog = typeof moderationLogs.$inferSelect;
export type InsertModerationLog = z.infer<typeof insertModerationLogSchema>;

// ==================== POS RETURNS ====================

export const posReturnStatusEnum = pgEnum('pos_return_status', ['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED']);
export const returnReasonCodeEnum = pgEnum('return_reason_code', ['DEFECTIVE', 'WRONG_ITEM', 'CHANGED_MIND', 'OTHER']);
export const returnResolutionTypeEnum = pgEnum('return_resolution_type', ['WALLET', 'STORE_CREDIT', 'EXCHANGE']);

export const posReturns = pgTable("pos_returns", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  originalOrderId: integer("original_order_id").notNull(),
  returnNumber: text("return_number").notNull().unique(),
  items: json("items").notNull().default([]),         // [{inventoryItemId, name, qty, unitPrice, isDamaged}]
  reason: text("reason"),                              // free-text notes
  reasonCode: returnReasonCodeEnum("reason_code").default('OTHER'),
  refundAmount: decimal("refund_amount", { precision: 10, scale: 2 }).notNull(),
  refundMethod: text("refund_method").notNull().default('wallet'), // kept for backward compat
  resolutionType: returnResolutionTypeEnum("resolution_type").default('WALLET'),
  exchangeItemId: integer("exchange_item_id"),         // inventory item chosen for exchange
  exchangeOrderId: integer("exchange_order_id"),       // mini-order created for exchange delta
  priceDifference: decimal("price_difference", { precision: 10, scale: 2 }).default('0'),
  status: posReturnStatusEnum("status").default('COMPLETED'),
  processedBy: integer("processed_by").notNull(),
  restockItems: boolean("restock_items").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPosReturnSchema = createInsertSchema(posReturns).omit({
  id: true,
  createdAt: true,
});

export type PosReturn = typeof posReturns.$inferSelect;
export type InsertPosReturn = z.infer<typeof insertPosReturnSchema>;

// ==================== STORE CREDITS ====================

export const storeCredits = pgTable("store_credits", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  usedAmount: decimal("used_amount", { precision: 10, scale: 2 }).notNull().default('0'),
  note: text("note"),                                  // e.g. "Return #RET-001"
  sourceReturnId: integer("source_return_id"),
  expiresAt: timestamp("expires_at"),
  issuedBy: integer("issued_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStoreCreditSchema = createInsertSchema(storeCredits).omit({
  id: true,
  createdAt: true,
});

export type StoreCredit = typeof storeCredits.$inferSelect;
export type InsertStoreCredit = z.infer<typeof insertStoreCreditSchema>;

// ==================== PURCHASE ORDERS ====================

export const poStatusEnum = pgEnum('po_status', ['DRAFT', 'SUBMITTED', 'PARTIAL', 'RECEIVED', 'CANCELLED']);

export const purchaseOrders = pgTable("purchase_orders", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  supplierId: integer("supplier_id"),
  poNumber: text("po_number").notNull().unique(),
  status: poStatusEnum("status").default('DRAFT'),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).default('0'),
  notes: text("notes"),
  expectedDelivery: timestamp("expected_delivery"),
  receivedAt: timestamp("received_at"),
  createdBy: integer("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPurchaseOrderSchema = createInsertSchema(purchaseOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type InsertPurchaseOrder = z.infer<typeof insertPurchaseOrderSchema>;

export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: serial("id").primaryKey(),
  purchaseOrderId: integer("purchase_order_id").notNull(),
  inventoryItemId: integer("inventory_item_id").notNull(),
  quantity: integer("quantity").notNull(),
  unitCost: decimal("unit_cost", { precision: 10, scale: 2 }).notNull(),
  receivedQuantity: integer("received_quantity").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPurchaseOrderItemSchema = createInsertSchema(purchaseOrderItems).omit({
  id: true,
  createdAt: true,
});

export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;
export type InsertPurchaseOrderItem = z.infer<typeof insertPurchaseOrderItemSchema>;

// Business Locations (multi-location support)
export const businessLocations = pgTable("business_locations", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  operatingHours: json("operating_hours"),
  isActive: boolean("is_active").default(true),
  isPrimary: boolean("is_primary").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessLocationSchema = createInsertSchema(businessLocations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type BusinessLocation = typeof businessLocations.$inferSelect;
export type InsertBusinessLocation = z.infer<typeof insertBusinessLocationSchema>;

// ─── CRP (Customer Relationship & Loyalty Program) ───

export const loyaltyProgramTypeEnum = pgEnum('loyalty_program_type', ['POINTS', 'PUNCH_CARD', 'BOTH']);
export const loyaltyTierEnum = pgEnum('loyalty_tier', ['BRONZE', 'SILVER', 'GOLD']);
export const rewardTypeEnum = pgEnum('reward_type', ['DISCOUNT_PERCENT', 'DISCOUNT_FIXED', 'FREE_ITEM']);
export const redemptionStatusEnum = pgEnum('redemption_status', ['PENDING', 'APPLIED', 'CANCELLED']);

export const loyaltyPrograms = pgTable("loyalty_programs", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  enabled: boolean("enabled").default(false).notNull(),
  programType: loyaltyProgramTypeEnum("program_type").default('POINTS').notNull(),
  pointsPerDollar: integer("points_per_dollar").default(1).notNull(),
  tiers: json("tiers").$type<{
    bronze: { minPoints: number; rewards: { type: string; value: number; label: string }[] };
    silver: { minPoints: number; rewards: { type: string; value: number; label: string }[] };
    gold: { minPoints: number; rewards: { type: string; value: number; label: string }[] };
  }>(),
  punchCardConfig: json("punch_card_config").$type<{
    enabled: boolean;
    punchesRequired: number;
    rewardDescription: string;
    rewardType: string;
    rewardValue: number;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertLoyaltyProgramSchema = createInsertSchema(loyaltyPrograms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type LoyaltyProgram = typeof loyaltyPrograms.$inferSelect;
export type InsertLoyaltyProgram = z.infer<typeof insertLoyaltyProgramSchema>;

export const customerLoyalty = pgTable("customer_loyalty", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  points: integer("points").default(0).notNull(),
  totalPointsEarned: integer("total_points_earned").default(0).notNull(),
  tier: loyaltyTierEnum("tier").default('BRONZE').notNull(),
  punchCount: integer("punch_count").default(0).notNull(),
  totalPunches: integer("total_punches").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userBusinessIdx: uniqueIndex("customer_loyalty_user_business_idx").on(table.userId, table.businessId),
}));

export const insertCustomerLoyaltySchema = createInsertSchema(customerLoyalty).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CustomerLoyalty = typeof customerLoyalty.$inferSelect;
export type InsertCustomerLoyalty = z.infer<typeof insertCustomerLoyaltySchema>;

export const rewardRedemptions = pgTable("reward_redemptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  businessId: integer("business_id").notNull(),
  rewardType: rewardTypeEnum("reward_type").notNull(),
  rewardValue: decimal("reward_value", { precision: 10, scale: 2 }).notNull(),
  rewardLabel: text("reward_label").notNull(),
  pointsCost: integer("points_cost").default(0),
  isPunchReward: boolean("is_punch_reward").default(false),
  status: redemptionStatusEnum("status").default('PENDING').notNull(),
  orderId: integer("order_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRewardRedemptionSchema = createInsertSchema(rewardRedemptions).omit({
  id: true,
  createdAt: true,
});

export type RewardRedemption = typeof rewardRedemptions.$inferSelect;
export type InsertRewardRedemption = z.infer<typeof insertRewardRedemptionSchema>;

// ============= GIFT CARDS SYSTEM =============

export const giftCardStatusEnum = pgEnum('gift_card_status', [
  'PENDING_ACCEPT',
  'ACTIVE',
  'PARTIALLY_REDEEMED',
  'EXHAUSTED',
  'FULLY_REDEEMED',
  'EXPIRED',
  'CANCELLED'
]);

export const giftCards = pgTable("gift_cards", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  businessId: integer("business_id").notNull(),
  purchaserUserId: integer("purchaser_user_id").notNull(),
  recipientUserId: integer("recipient_user_id"),
  recipientEmail: text("recipient_email"),
  denomination: decimal("denomination", { precision: 10, scale: 2 }).notNull(),
  balance: decimal("balance", { precision: 10, scale: 2 }).notNull(),
  status: giftCardStatusEnum("status").default('ACTIVE').notNull(),
  purchaseMethod: text("purchase_method").default('wallet'),
  giftMessage: text("gift_message"),
  expiresAt: timestamp("expires_at"),
  // Template-based gift card fields (product listing → issued card instance)
  templateRef: integer("template_ref"),
  backgroundImageUrl: text("background_image_url"),
  issuedTo: integer("issued_to"),
  issuedBy: integer("issued_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertGiftCardSchema = createInsertSchema(giftCards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type GiftCard = typeof giftCards.$inferSelect;
export type InsertGiftCard = z.infer<typeof insertGiftCardSchema>;

export const giftCardRedemptions = pgTable("gift_card_redemptions", {
  id: serial("id").primaryKey(),
  giftCardId: integer("gift_card_id").notNull(),
  orderId: integer("order_id"),
  userId: integer("user_id").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  balanceBefore: decimal("balance_before", { precision: 10, scale: 2 }).notNull(),
  balanceAfter: decimal("balance_after", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertGiftCardRedemptionSchema = createInsertSchema(giftCardRedemptions).omit({
  id: true,
  createdAt: true,
});

export type GiftCardRedemption = typeof giftCardRedemptions.$inferSelect;
export type InsertGiftCardRedemption = z.infer<typeof insertGiftCardRedemptionSchema>;

export const sessions = pgTable("session", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire", { precision: 6, withTimezone: false }).notNull(),
});

// ==================== USER REPORTS ====================

export const userReportReasonEnum = pgEnum('user_report_reason', ['spam', 'inappropriate', 'fake_account', 'other']);

export const userReports = pgTable("user_reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").notNull(),
  reportedUserId: integer("reported_user_id").notNull(),
  reason: userReportReasonEnum("reason").notNull(),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("user_reports_reporter_reported_unique").on(table.reporterId, table.reportedUserId),
]);

export const insertUserReportSchema = createInsertSchema(userReports).omit({
  id: true,
  createdAt: true,
});

export type UserReport = typeof userReports.$inferSelect;
export type InsertUserReport = z.infer<typeof insertUserReportSchema>;

// POS Shifts — tracks open/closed cashier shifts for Z-report scoping
export const posShiftStatusEnum = pgEnum('pos_shift_status', ['OPEN', 'CLOSED']);

export const posShifts = pgTable("pos_shifts", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  openedByUserId: integer("opened_by_user_id").notNull(),
  closedByUserId: integer("closed_by_user_id"),
  openedAt: timestamp("opened_at").defaultNow().notNull(),
  closedAt: timestamp("closed_at"),
  status: posShiftStatusEnum("status").default('OPEN').notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPosShiftSchema = createInsertSchema(posShifts).omit({
  id: true,
  createdAt: true,
});

export type PosShift = typeof posShifts.$inferSelect;
export type InsertPosShift = z.infer<typeof insertPosShiftSchema>;

// ==================== DRIVERS ====================

export const drivers = pgTable("drivers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  assignedBusinessId: integer("assigned_business_id"),
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDriverSchema = createInsertSchema(drivers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Driver = typeof drivers.$inferSelect;
export type InsertDriver = z.infer<typeof insertDriverSchema>;

// ==================== PAYOUTS ====================

export const payoutStatusEnum = pgEnum('payout_status', ['PENDING', 'PAID', 'CANCELLED']);

export const payouts = pgTable("payouts", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  grossAmount: decimal("gross_amount", { precision: 12, scale: 2 }).notNull().default('0'),
  platformFeeAmount: decimal("platform_fee_amount", { precision: 12, scale: 2 }).notNull().default('0'),
  platformFeeRate: decimal("platform_fee_rate", { precision: 5, scale: 4 }).notNull(),
  netAmount: decimal("net_amount", { precision: 12, scale: 2 }).notNull().default('0'),
  orderIds: json("order_ids").notNull().default([]),
  orderCount: integer("order_count").notNull().default(0),
  status: payoutStatusEnum("status").default('PENDING').notNull(),
  paidAt: timestamp("paid_at"),
  referenceNote: text("reference_note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPayoutSchema = createInsertSchema(payouts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Payout = typeof payouts.$inferSelect;
export type InsertPayout = z.infer<typeof insertPayoutSchema>;

// ==================== RATE LIMITING ====================
// Stores sliding-window rate-limit buckets so counters are shared across
// all autoscale server instances (each instance queries this table instead
// of maintaining its own in-memory Map).

export const rateLimitBuckets = pgTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  timestamps: jsonb("timestamps").$type<number[]>().notNull().default([]),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
