import { z } from "zod";

// Collection name constants
export const COLLECTIONS = {
  USERS: "users",
  BUSINESSES: "businesses",
  PRODUCTS: "products",
  MENU_ITEMS: "menuItems",
  ORDERS: "orders",
  EVENTS: "events",
  TICKETS: "tickets",
  VIBES_ALBUMS: "vibesAlbums",
  VIBES_PHOTOS: "vibesPhotos",
  CHALLENGES: "challenges",
  FAVORITES: "favorites",
  WISHLISTS: "wishlists",
  GIFTS: "gifts",
  FRIENDSHIPS: "friendships",
  POOL_SHARES: "poolShares",
  MESSAGES: "messages",
  SUPPORT_TICKETS: "supportTickets",
  ADS: "ads",
  TRANSACTIONS: "transactions",
  TEAMS_SUBSCRIPTIONS: "inbonaireTeamsSubscriptions",
} as const;

// Enums
export const AccountTypeEnum = z.enum(["user", "business", "worker", "support"]);
export const BusinessTypeEnum = z.enum(["restaurant", "retail", "service", "rental", "none"]);
export const LanguageEnum = z.enum(["en", "pap", "nl", "es"]);
export const SubscriptionStatusEnum = z.enum(["free", "paid"]);
export const OpenStatusEnum = z.enum(["open", "closed"]);
export const OrderTypeEnum = z.enum(["delivery", "pickup", "dine-in", "rental"]);
export const PaymentMethodEnum = z.enum(["wallet", "card"]);
export const PaymentStatusEnum = z.enum(["paid", "pending", "failed"]);
export const OrderStatusEnum = z.enum(["pending", "accepted", "preparing", "ready", "delivered"]);
export const TicketTypeEnum = z.enum(["earlybird", "general", "vip"]);
export const TicketStatusEnum = z.enum(["active", "used", "cancelled"]);
export const GiftStatusEnum = z.enum(["normal", "sent", "received", "pending"]);
export const GiftItemStatusEnum = z.enum(["pending", "accepted", "declined"]);
export const GiftTypeEnum = z.enum(["ticket", "product"]);
export const FriendshipStatusEnum = z.enum(["pending", "accepted"]);
export const SupportTicketStatusEnum = z.enum(["open", "in-review", "closed"]);
export const AdTypeEnum = z.enum(["weeklySpecial", "banner", "happyHour"]);

// ==================== USER SCHEMA ====================
export const UserSchema = z.object({
  fullName: z.string(),
  email: z.string().email(),
  phone: z.string().optional(),
  profilePhoto: z.string().optional(),
  accountType: AccountTypeEnum,
  businessType: BusinessTypeEnum.default("none"),
  favorites: z.array(z.string()).default([]),
  wishlist: z.array(z.string()).default([]),
  friends: z.array(z.string()).default([]),
  friendRequests: z.array(z.string()).default([]),
  giftInbox: z.array(z.string()).default([]),
  languagePreference: LanguageEnum.default("en"),
  subscriptionStatus: SubscriptionStatusEnum.default("free"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreUser = z.infer<typeof UserSchema>;
export const InsertUserSchema = UserSchema.pick({
  fullName: true,
  email: true,
  phone: true,
  profilePhoto: true,
  accountType: true,
  businessType: true,
  languagePreference: true,
}).partial({ phone: true, profilePhoto: true, businessType: true, languagePreference: true });
export type InsertUser = z.infer<typeof InsertUserSchema>;

// ==================== BUSINESS SCHEMA ====================
export const OpeningHoursSchema = z.record(z.object({
  open: z.string(),
  close: z.string(),
  closed: z.boolean().optional(),
}));

export const BusinessSchema = z.object({
  name: z.string(),
  type: BusinessTypeEnum.exclude(["none"]),
  description: z.string().optional(),
  location: z.string().optional(),
  address: z.string().optional(),
  openingHours: OpeningHoursSchema.optional(),
  openStatus: OpenStatusEnum.default("closed"),
  rating: z.number().default(0),
  ratingCount: z.number().default(0),
  premiumStatus: z.boolean().default(false),
  menuCategories: z.array(z.string()).default([]),
  serviceCategories: z.array(z.string()).default([]),
  productCategories: z.array(z.string()).default([]),
  specialDeals: z.array(z.string()).default([]),
  happyHours: z.array(z.string()).default([]),
  ownerId: z.string(),
  createdAt: z.string().or(z.date()),
});

export type FirestoreBusiness = z.infer<typeof BusinessSchema>;
export const InsertBusinessSchema = BusinessSchema.pick({
  name: true,
  type: true,
  description: true,
  location: true,
  address: true,
  openingHours: true,
  ownerId: true,
  menuCategories: true,
  serviceCategories: true,
  productCategories: true,
}).partial({ 
  description: true, 
  location: true, 
  address: true, 
  openingHours: true,
  menuCategories: true,
  serviceCategories: true,
  productCategories: true,
});
export type InsertBusiness = z.infer<typeof InsertBusinessSchema>;

// ==================== PRODUCT SCHEMA ====================
export const ProductSchema = z.object({
  businessId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  price: z.number(),
  sizes: z.array(z.string()).default(["S", "M", "L"]),
  photos: z.array(z.string()).default([]),
  stock: z.number().default(0),
  category: z.string().optional(),
  isRentalItem: z.boolean().default(false),
  rentalPricePerDay: z.number().default(0),
  available: z.boolean().default(true),
  views: z.number().default(0),
  purchases: z.number().default(0),
  rating: z.number().default(0),
  ratingCount: z.number().default(0),
});

export type FirestoreProduct = z.infer<typeof ProductSchema>;
export const InsertProductSchema = ProductSchema.pick({
  businessId: true,
  name: true,
  description: true,
  price: true,
  sizes: true,
  photos: true,
  stock: true,
  category: true,
  isRentalItem: true,
  rentalPricePerDay: true,
  available: true,
}).partial({
  description: true,
  sizes: true,
  photos: true,
  stock: true,
  category: true,
  isRentalItem: true,
  rentalPricePerDay: true,
  available: true,
});
export type InsertProduct = z.infer<typeof InsertProductSchema>;

// ==================== MENU ITEM SCHEMA ====================
export const MenuItemSchema = z.object({
  businessId: z.string(),
  category: z.string(),
  name: z.string(),
  description: z.string().optional(),
  price: z.number(),
  dietaryTags: z.array(z.string()).default([]),
  photo: z.string().optional(),
  rating: z.number().default(0),
  ratingCount: z.number().default(0),
});

export type FirestoreMenuItem = z.infer<typeof MenuItemSchema>;
export const InsertMenuItemSchema = MenuItemSchema.pick({
  businessId: true,
  category: true,
  name: true,
  description: true,
  price: true,
  dietaryTags: true,
  photo: true,
}).partial({
  description: true,
  dietaryTags: true,
  photo: true,
});
export type InsertMenuItem = z.infer<typeof InsertMenuItemSchema>;

// ==================== ORDER SCHEMA ====================
export const OrderItemSchema = z.object({
  itemId: z.string(),
  name: z.string(),
  quantity: z.number(),
  price: z.number(),
  notes: z.string().optional(),
});

export const OrderSchema = z.object({
  userId: z.string(),
  businessId: z.string(),
  items: z.array(OrderItemSchema),
  totalPrice: z.number(),
  orderType: OrderTypeEnum,
  paymentMethod: PaymentMethodEnum,
  paymentStatus: PaymentStatusEnum.default("pending"),
  orderStatus: OrderStatusEnum.default("pending"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreOrder = z.infer<typeof OrderSchema>;
export const InsertOrderSchema = OrderSchema.pick({
  userId: true,
  businessId: true,
  items: true,
  totalPrice: true,
  orderType: true,
  paymentMethod: true,
});
export type InsertOrder = z.infer<typeof InsertOrderSchema>;

// ==================== EVENT SCHEMA ====================
export const TicketTierSchema = z.object({
  price: z.number(),
  quantity: z.number(),
  sold: z.number().default(0),
  available: z.number(),
});

export const EventSchema = z.object({
  organizerBusinessId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  date: z.string(),
  startTime: z.string().optional(),
  location: z.string().optional(),
  coverPhoto: z.string().optional(),
  earlyBirdTickets: TicketTierSchema.optional(),
  generalTickets: TicketTierSchema.optional(),
  vipTickets: TicketTierSchema.optional(),
  views: z.number().default(0),
  rating: z.number().default(0),
  ratingCount: z.number().default(0),
});

export type FirestoreEvent = z.infer<typeof EventSchema>;
export const InsertEventSchema = EventSchema.pick({
  organizerBusinessId: true,
  name: true,
  description: true,
  date: true,
  startTime: true,
  location: true,
  coverPhoto: true,
  earlyBirdTickets: true,
  generalTickets: true,
  vipTickets: true,
}).partial({
  description: true,
  startTime: true,
  location: true,
  coverPhoto: true,
  earlyBirdTickets: true,
  generalTickets: true,
  vipTickets: true,
});
export type InsertEvent = z.infer<typeof InsertEventSchema>;

// ==================== TICKET SCHEMA ====================
export const TicketSchema = z.object({
  eventId: z.string(),
  ownerId: z.string(),
  ticketType: TicketTypeEnum,
  qrCode: z.string().optional(),
  ticketNumber: z.string(),
  status: TicketStatusEnum.default("active"),
  giftStatus: GiftStatusEnum.default("normal"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreTicket = z.infer<typeof TicketSchema>;
export const InsertTicketSchema = TicketSchema.pick({
  eventId: true,
  ownerId: true,
  ticketType: true,
  ticketNumber: true,
  qrCode: true,
}).partial({
  qrCode: true,
});
export type InsertTicket = z.infer<typeof InsertTicketSchema>;

// ==================== VIBES ALBUM SCHEMA ====================
export const VibesAlbumSchema = z.object({
  eventId: z.string(),
  eventName: z.string(),
  startDate: z.string().or(z.date()),
  expirationDate: z.string().or(z.date()),
  views: z.number().default(0),
});

export type FirestoreVibesAlbum = z.infer<typeof VibesAlbumSchema>;
export const InsertVibesAlbumSchema = VibesAlbumSchema.pick({
  eventId: true,
  eventName: true,
  startDate: true,
  expirationDate: true,
});
export type InsertVibesAlbum = z.infer<typeof InsertVibesAlbumSchema>;

// ==================== VIBES PHOTO SCHEMA ====================
export const VibesPhotoSchema = z.object({
  albumId: z.string(),
  uploaderId: z.string(),
  imageUrl: z.string(),
  caption: z.string().max(50).optional(),
  likes: z.number().default(0),
  views: z.number().default(0),
  flagCount: z.number().default(0),
  isHidden: z.boolean().default(false),
  createdAt: z.string().or(z.date()),
});

export type FirestoreVibesPhoto = z.infer<typeof VibesPhotoSchema>;
export const InsertVibesPhotoSchema = VibesPhotoSchema.pick({
  albumId: true,
  uploaderId: true,
  imageUrl: true,
  caption: true,
}).partial({
  caption: true,
});
export type InsertVibesPhoto = z.infer<typeof InsertVibesPhotoSchema>;

// ==================== CHALLENGE SCHEMA ====================
export const ChallengeSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  reward: z.string().optional(),
  businessId: z.string(),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
  participants: z.array(z.string()).default([]),
  completionStatusByUser: z.record(z.boolean()).default({}),
});

export type FirestoreChallenge = z.infer<typeof ChallengeSchema>;
export const InsertChallengeSchema = ChallengeSchema.pick({
  title: true,
  description: true,
  reward: true,
  businessId: true,
  startDate: true,
  endDate: true,
}).partial({
  description: true,
  reward: true,
});
export type InsertChallenge = z.infer<typeof InsertChallengeSchema>;

// ==================== FAVORITES SCHEMA ====================
export const FavoritesSchema = z.object({
  favoriteBusinesses: z.array(z.string()).default([]),
  favoriteProducts: z.array(z.string()).default([]),
});

export type FirestoreFavorites = z.infer<typeof FavoritesSchema>;
export const InsertFavoritesSchema = FavoritesSchema.omit({});
export type InsertFavorites = z.infer<typeof InsertFavoritesSchema>;

// ==================== WISHLIST SCHEMA ====================
export const WishlistSchema = z.object({
  wishlistProducts: z.array(z.string()).default([]),
});

export type FirestoreWishlist = z.infer<typeof WishlistSchema>;
export const InsertWishlistSchema = WishlistSchema.omit({});
export type InsertWishlist = z.infer<typeof InsertWishlistSchema>;

// ==================== GIFT SCHEMA ====================
export const GiftSchema = z.object({
  senderId: z.string(),
  receiverId: z.string(),
  type: GiftTypeEnum,
  itemId: z.string(),
  status: GiftItemStatusEnum.default("pending"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreGift = z.infer<typeof GiftSchema>;
export const InsertGiftSchema = GiftSchema.pick({
  senderId: true,
  receiverId: true,
  type: true,
  itemId: true,
});
export type InsertGift = z.infer<typeof InsertGiftSchema>;

// ==================== FRIENDSHIP SCHEMA ====================
export const FriendshipSchema = z.object({
  userA: z.string(),
  userB: z.string(),
  status: FriendshipStatusEnum.default("pending"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreFriendship = z.infer<typeof FriendshipSchema>;
export const InsertFriendshipSchema = FriendshipSchema.pick({
  userA: true,
  userB: true,
});
export type InsertFriendship = z.infer<typeof InsertFriendshipSchema>;

// ==================== POOL SHARE SCHEMA ====================
export const PoolPaymentSchema = z.object({
  userId: z.string(),
  amount: z.number(),
  paidAt: z.string().or(z.date()),
});

export const PoolShareSchema = z.object({
  title: z.string(),
  ownerId: z.string(),
  participants: z.array(z.string()).default([]),
  contributionAmount: z.number(),
  totalTarget: z.number(),
  currentAmount: z.number().default(0),
  status: z.string().default("active"),
  payments: z.array(PoolPaymentSchema).default([]),
  createdAt: z.string().or(z.date()),
});

export type FirestorePoolShare = z.infer<typeof PoolShareSchema>;
export const InsertPoolShareSchema = PoolShareSchema.pick({
  title: true,
  ownerId: true,
  participants: true,
  contributionAmount: true,
  totalTarget: true,
}).partial({
  participants: true,
});
export type InsertPoolShare = z.infer<typeof InsertPoolShareSchema>;

// ==================== MESSAGE SCHEMA ====================
export const MessageSchema = z.object({
  chatId: z.string(),
  senderId: z.string(),
  receiverId: z.string(),
  message: z.string(),
  timestamp: z.string().or(z.date()),
  isRead: z.boolean().default(false),
});

export type FirestoreMessage = z.infer<typeof MessageSchema>;
export const InsertMessageSchema = MessageSchema.pick({
  chatId: true,
  senderId: true,
  receiverId: true,
  message: true,
});
export type InsertMessage = z.infer<typeof InsertMessageSchema>;

// ==================== SUPPORT TICKET SCHEMA ====================
export const SupportTicketSchema = z.object({
  userId: z.string(),
  subject: z.string(),
  category: z.string().optional(),
  message: z.string(),
  attachment: z.string().optional(),
  status: SupportTicketStatusEnum.default("open"),
  createdAt: z.string().or(z.date()),
});

export type FirestoreSupportTicket = z.infer<typeof SupportTicketSchema>;
export const InsertSupportTicketSchema = SupportTicketSchema.pick({
  userId: true,
  subject: true,
  category: true,
  message: true,
  attachment: true,
}).partial({
  category: true,
  attachment: true,
});
export type InsertSupportTicket = z.infer<typeof InsertSupportTicketSchema>;

// ==================== AD SCHEMA ====================
export const AdSchema = z.object({
  businessId: z.string(),
  title: z.string(),
  description: z.string().optional(),
  photo: z.string().optional(),
  price: z.number().default(0),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
  type: AdTypeEnum,
});

export type FirestoreAd = z.infer<typeof AdSchema>;
export const InsertAdSchema = AdSchema.pick({
  businessId: true,
  title: true,
  description: true,
  photo: true,
  price: true,
  startDate: true,
  endDate: true,
  type: true,
}).partial({
  description: true,
  photo: true,
  price: true,
});
export type InsertAd = z.infer<typeof InsertAdSchema>;

// ==================== TRANSACTION SCHEMA ====================
export const TransactionSchema = z.object({
  userId: z.string(),
  businessId: z.string(),
  orderId: z.string().optional(),
  amount: z.number(),
  fee: z.number().default(0),
  netAmount: z.number(),
  paymentMethod: PaymentMethodEnum,
  createdAt: z.string().or(z.date()),
});

export type FirestoreTransaction = z.infer<typeof TransactionSchema>;
export const InsertTransactionSchema = TransactionSchema.pick({
  userId: true,
  businessId: true,
  orderId: true,
  amount: true,
  fee: true,
  netAmount: true,
  paymentMethod: true,
}).partial({
  orderId: true,
  fee: true,
});
export type InsertTransaction = z.infer<typeof InsertTransactionSchema>;

// ==================== TEAMS SUBSCRIPTION SCHEMA ====================
export const TeamsSubscriptionSchema = z.object({
  isActive: z.boolean().default(true),
  startDate: z.string().or(z.date()),
  renewalDate: z.string().or(z.date()),
  plan: z.string().default("Teams"),
  teamMembers: z.array(z.string()).default([]),
});

export type FirestoreTeamsSubscription = z.infer<typeof TeamsSubscriptionSchema>;
export const InsertTeamsSubscriptionSchema = TeamsSubscriptionSchema.pick({
  startDate: true,
  renewalDate: true,
  plan: true,
  teamMembers: true,
}).partial({ plan: true, teamMembers: true });
export type InsertTeamsSubscription = z.infer<typeof InsertTeamsSubscriptionSchema>;
