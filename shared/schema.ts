import { pgTable, text, serial, integer, boolean, timestamp, pgEnum, json, decimal, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema
export const authProviderEnum = pgEnum('auth_provider', ['LOCAL', 'GOOGLE', 'FACEBOOK']);
export const userRoleEnum = pgEnum('user_role', ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password"),
  fullName: text("full_name"),
  profilePicture: text("profile_picture"),
  authProvider: authProviderEnum("auth_provider").default('LOCAL'),
  authProviderId: text("auth_provider_id"),
  role: userRoleEnum("role").default('CUSTOMER'),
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
  role: true,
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

// Business account schema for inBonairePro
export const businessAccounts = pgTable("business_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  businessId: integer("business_id").notNull().unique(),
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  routingNumber: text("routing_number"),
  acceptsOrders: boolean("accepts_orders").default(true),
  deliveryAvailable: boolean("delivery_available").default(false),
  deliveryRadius: decimal("delivery_radius", { precision: 5, scale: 2 }),
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 }),
  subscriptionTier: text("subscription_tier").default('basic'), // 'basic' or 'premium'
  subscriptionExpiresAt: timestamp("subscription_expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessAccountSchema = createInsertSchema(businessAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Order status enum
export const orderStatusEnum = pgEnum('order_status', [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
  'REJECTED'
]);

// Payment status enum
export const paymentStatusEnum = pgEnum('payment_status', [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'REFUNDED'
]);

// Orders schema
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  businessId: integer("business_id").notNull(),
  orderItems: json("order_items").notNull(), // Array of items with name, quantity, price
  specialInstructions: text("special_instructions"),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  tax: decimal("tax", { precision: 10, scale: 2 }).notNull(),
  platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).default('3.00'),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  status: orderStatusEnum("status").default('PENDING'),
  paymentStatus: paymentStatusEnum("payment_status").default('PENDING'),
  isDelivery: boolean("is_delivery").default(false),
  deliveryAddress: text("delivery_address"),
  requestedTime: timestamp("requested_time"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Payments schema
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().unique(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).notNull(),
  merchantAmount: decimal("merchant_amount", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").notNull(),
  transactionId: text("transaction_id"),
  status: paymentStatusEnum("status").default('PENDING'),
  payoutDate: timestamp("payout_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Messages schema for business-customer chat
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  recipientId: integer("recipient_id").notNull(),
  orderId: integer("order_id"),
  content: text("content").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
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
  'LOCAL'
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

// System health metrics
export const systemHealth = pgTable("system_health", {
  id: serial("id").primaryKey(),
  timestamp: timestamp("timestamp").defaultNow(),
  cpuUsage: decimal("cpu_usage", { precision: 5, scale: 2 }),
  memoryUsage: decimal("memory_usage", { precision: 5, scale: 2 }),
  activeUsers: integer("active_users"),
  responseTime: integer("response_time"), // in ms
  errorRate: decimal("error_rate", { precision: 5, scale: 2 }),
  dbConnections: integer("db_connections"),
  apiRequests: integer("api_requests"),
  status: text("status").default('healthy'), // healthy, warning, critical
});

export const insertSystemHealthSchema = createInsertSchema(systemHealth).omit({
  id: true,
  timestamp: true,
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
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertFinancialSummarySchema = createInsertSchema(financialSummaries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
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
  imageId: integer("image_id"), // Reference to business_media
  isAvailable: boolean("is_available").default(true),
  displayOrder: integer("display_order").default(999),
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

export type BusinessAccount = typeof businessAccounts.$inferSelect;
export type InsertBusinessAccount = z.infer<typeof insertBusinessAccountSchema>;

export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export type BusinessAnalytic = typeof businessAnalytics.$inferSelect;
export type InsertBusinessAnalytic = z.infer<typeof insertBusinessAnalyticsSchema>;

export type Permission = typeof permissions.$inferSelect;
export type InsertPermission = z.infer<typeof insertPermissionSchema>;

export type AdminBiometric = typeof adminBiometrics.$inferSelect;
export type InsertAdminBiometric = z.infer<typeof insertAdminBiometricSchema>;

export type SystemHealth = typeof systemHealth.$inferSelect;
export type InsertSystemHealth = z.infer<typeof insertSystemHealthSchema>;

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
