import { pgTable, text, serial, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema
export const authProviderEnum = pgEnum('auth_provider', ['LOCAL', 'GOOGLE', 'FACEBOOK']);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password"),
  fullName: text("full_name"),
  profilePicture: text("profile_picture"),
  authProvider: authProviderEnum("auth_provider").default('LOCAL'),
  authProviderId: text("auth_provider_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
  fullName: true,
  profilePicture: true,
  authProvider: true,
  authProviderId: true,
});

// Business Categories
export const businessCategoryEnum = pgEnum('business_category', [
  'LOCAL_CUISINE', 
  'DINING', 
  'SOUL_FOOD', 
  'FAST_FOOD', 
  'INTERNATIONAL',
  'DIVE_SHOPS',
  'SPA_WELLNESS',
  'CAR_RENTAL',
  'TOUR_GUIDES',
  'CLOTHING',
  'SOUVENIRS',
  'GROCERIES',
  'ART',
  'JEWELRY'
]);

// Price Range Enum
export const priceRangeEnum = pgEnum('price_range', ['LOW', 'MEDIUM', 'HIGH']);

// Business Types Enum
export const businessTypeEnum = pgEnum('business_type', ['RESTAURANT', 'SHOP', 'SERVICE']);

// Subscription Tier Enum
export const subscriptionTierEnum = pgEnum('subscription_tier', ['NONE', 'BASIC', 'PREMIUM']);

// Business schema
export const businesses = pgTable("businesses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  address: text("address"),
  phone: text("phone"),
  website: text("website"),
  email: text("email"),
  imageUrl: text("image_url"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  priceRange: priceRangeEnum("price_range"),
  businessType: businessTypeEnum("business_type").notNull(),
  isPremium: boolean("is_premium").default(false),
  // Business owner user ID (null if not registered with InBonairePro)
  ownerId: integer("owner_id"),
  // Subscription details for InBonairePro
  subscriptionTier: subscriptionTierEnum("subscription_tier").default('NONE'),
  subscriptionStartDate: timestamp("subscription_start_date"),
  subscriptionEndDate: timestamp("subscription_end_date"),
  // Banking details for payment processing
  bankName: text("bank_name"),
  bankAccountNumber: text("bank_account_number"),
  bankAccountHolder: text("bank_account_holder"),
  // Business verification status
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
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

// Deals/Promotions
export const deals = pgTable("deals", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  discount: text("discount"), // e.g., "20% OFF", "BOGO"
  validUntil: timestamp("valid_until"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDealSchema = createInsertSchema(deals).omit({
  id: true,
  createdAt: true,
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
  category: text("category"), // Food, Music, Sport, etc.
  organizer: text("organizer"),
  ticketLink: text("ticket_link"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
});

// Reviews
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  rating: integer("rating").notNull(), // 1-5
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReviewSchema = createInsertSchema(reviews).omit({
  id: true,
  createdAt: true,
});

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
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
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

// Order Status Enum
export const orderStatusEnum = pgEnum('order_status', ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED']);

// Order Delivery Type Enum
export const deliveryTypeEnum = pgEnum('delivery_type', ['PICKUP', 'DELIVERY']);

// Orders table
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  orderNumber: text("order_number").notNull(),
  status: orderStatusEnum("status").default('PENDING'),
  deliveryType: deliveryTypeEnum("delivery_type").default('PICKUP'),
  deliveryAddress: text("delivery_address"),
  deliveryNotes: text("delivery_notes"),
  scheduledTime: timestamp("scheduled_time"),
  subtotal: integer("subtotal").notNull(), // in cents
  tax: integer("tax").notNull(), // in cents
  platformFee: integer("platform_fee").notNull().default(300), // $3.00 fixed fee in cents
  total: integer("total").notNull(), // in cents
  paymentStatus: text("payment_status").default('PENDING'),
  paymentMethod: text("payment_method"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Order Items
export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  itemName: text("item_name").notNull(),
  itemDescription: text("item_description"),
  quantity: integer("quantity").notNull(),
  price: integer("price").notNull(), // in cents
  specialInstructions: text("special_instructions"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrderItemSchema = createInsertSchema(orderItems).omit({
  id: true,
  createdAt: true,
});

// Payments
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  amount: integer("amount").notNull(), // in cents
  platformFee: integer("platform_fee").notNull(), // in cents
  businessAmount: integer("business_amount").notNull(), // amount - platformFee (in cents)
  transactionId: text("transaction_id"),
  status: text("status").default('PENDING'), // PENDING, COMPLETED, FAILED
  payoutStatus: text("payout_status").default('PENDING'), // PENDING, COMPLETED
  payoutDate: timestamp("payout_date"),
  paymentMethod: text("payment_method"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Menus
export const menus = pgTable("menus", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuSchema = createInsertSchema(menus).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Menu Categories
export const menuCategories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  menuId: integer("menu_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMenuCategorySchema = createInsertSchema(menuCategories).omit({
  id: true,
  createdAt: true,
});

// Menu Items
export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  price: integer("price").notNull(), // in cents
  imageUrl: text("image_url"),
  isAvailable: boolean("is_available").default(true),
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuItemSchema = createInsertSchema(menuItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Chat Messages
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  userId: integer("user_id").notNull(),
  orderId: integer("order_id"),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
  isFromBusiness: boolean("is_from_business").notNull(),
  isRead: boolean("is_read").default(false),
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  sentAt: true,
});

// Business Analytics
export const businessAnalytics = pgTable("business_analytics", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  date: timestamp("date").notNull(),
  orderCount: integer("order_count").default(0),
  revenue: integer("revenue").default(0), // in cents
  visitorCount: integer("visitor_count").default(0),
  favoriteCount: integer("favorite_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBusinessAnalyticsSchema = createInsertSchema(businessAnalytics).omit({
  id: true,
  createdAt: true,
});

// Export the new types
export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

export type Menu = typeof menus.$inferSelect;
export type InsertMenu = z.infer<typeof insertMenuSchema>;

export type MenuCategory = typeof menuCategories.$inferSelect;
export type InsertMenuCategory = z.infer<typeof insertMenuCategorySchema>;

export type MenuItem = typeof menuItems.$inferSelect;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export type BusinessAnalytics = typeof businessAnalytics.$inferSelect;
export type InsertBusinessAnalytics = z.infer<typeof insertBusinessAnalyticsSchema>;
