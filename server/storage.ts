import { 
  users, User, InsertUser, 
  businesses, Business, InsertBusiness,
  businessCategories, BusinessCategory, InsertBusinessCategory,
  businessHours, BusinessHours, InsertBusinessHours,
  deals, Deal, InsertDeal, 
  events, Event, InsertEvent,
  reviews, Review, InsertReview,
  favorites, Favorite, InsertFavorite,
  notificationSubscriptions, NotificationSubscription, InsertNotificationSubscription,
  notificationPreferences, NotificationPreference, InsertNotificationPreference,
  // User profile system types
  paymentMethods, PaymentMethod, InsertPaymentMethod,
  addresses, Address, InsertAddress,
  savedEvents, SavedEvent, InsertSavedEvent,
  shoppingCartItems, ShoppingCartItem, InsertShoppingCartItem,
  userSessions, UserSession, InsertUserSession,
  securityAuditLogs, SecurityAuditLog, InsertSecurityAuditLog, 
  userFiles, UserFile, InsertUserFile,
  accountDeletionRequests, AccountDeletionRequest, InsertAccountDeletionRequest,
  // Message system types
  conversations, Conversation, InsertConversation,
  messages, Message, InsertMessage,
  // inBonairePro types
  businessAccounts, BusinessAccount, InsertBusinessAccount,
  orders, Order, InsertOrder,
  payments, Payment, InsertPayment,
  businessAnalytics, BusinessAnalytic, InsertBusinessAnalytic,
  // Media Management types
  businessMedia, BusinessMedia, InsertBusinessMedia,
  menuCategories, MenuCategory, InsertMenuCategory,
  menuItems, MenuItem, InsertMenuItem,
  menuItemDietaryTags, MenuItemDietaryTag, InsertMenuItemDietaryTag,
  pdfMenus, PdfMenu, InsertPdfMenu,
  mediaAnalytics, MediaAnalytic, InsertMediaAnalytic,
  // RBAC and System types
  permissions, Permission, InsertPermission,
  adminBiometrics, AdminBiometric, InsertAdminBiometric,
  systemHealth, SystemHealth, InsertSystemHealth,
  financialSummaries, FinancialSummary, InsertFinancialSummary,
  // Superadmin analytics and financial tracking
  platformAnalytics, PlatformAnalytic, InsertPlatformAnalytic,
  paymentAnalytics, PaymentAnalytic, InsertPaymentAnalytic,
  // Business Story types
  businessStories, BusinessStory, InsertBusinessStory,
  businessStoryCollections, BusinessStoryCollection, InsertBusinessStoryCollection,
  businessStoryCollectionItems, BusinessStoryCollectionItem, InsertBusinessStoryCollectionItem,
  businessStoryViews, BusinessStoryView, InsertBusinessStoryView
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface Storage {
  // Database reset method
  clearAllData(): Promise<void>;

  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAuthProviderId(authProviderId: string): Promise<User | undefined>;
  getUsers(role?: string, limit?: number): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  
  // Business Story methods
  getBusinessStories(businessId: number): Promise<BusinessStory[]>;
  getBusinessStory(storyId: number): Promise<BusinessStory | undefined>;
  createBusinessStory(story: InsertBusinessStory): Promise<BusinessStory>;
  updateBusinessStory(storyId: number, story: Partial<InsertBusinessStory>): Promise<BusinessStory | undefined>;
  deleteBusinessStory(storyId: number): Promise<boolean>;
  updateBusinessStoryOrder(businessId: number, storyIds: number[]): Promise<boolean>;
  incrementStoryViewCount(storyId: number): Promise<boolean>;
  
  // Business Story Collection methods
  getBusinessStoryCollections(businessId: number): Promise<BusinessStoryCollection[]>;
  getBusinessStoryCollection(collectionId: number): Promise<BusinessStoryCollection | undefined>;
  createBusinessStoryCollection(collection: InsertBusinessStoryCollection): Promise<BusinessStoryCollection>;
  updateBusinessStoryCollection(collectionId: number, collection: Partial<InsertBusinessStoryCollection>): Promise<BusinessStoryCollection | undefined>;
  deleteBusinessStoryCollection(collectionId: number): Promise<boolean>;
  
  // Business Story Collection Item methods
  addStoryToCollection(collectionId: number, storyId: number, displayOrder?: number): Promise<BusinessStoryCollectionItem>;
  removeStoryFromCollection(collectionId: number, storyId: number): Promise<boolean>;
  getStoriesInCollection(collectionId: number): Promise<BusinessStory[]>;
  
  // Business Story View tracking
  recordStoryView(view: InsertBusinessStoryView): Promise<BusinessStoryView>;
  updateUser(id: number, data: Partial<Omit<InsertUser, 'email' | 'username'>>): Promise<User>;
  deleteUser(id: number): Promise<void>;

  // Stripe integration methods
  updateStripeCustomerId(userId: number, stripeCustomerId: string): Promise<User>;
  updateUserStripeInfo(userId: number, data: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    stripeSubscriptionStatus?: string;
    stripeSubscriptionPlan?: string;
    stripeSubscriptionPeriodEnd?: Date;
  }): Promise<User>;

  // Business methods
  getBusiness(id: number): Promise<Business | undefined>;
  getBusinessesByType(type: string, limit?: number): Promise<Business[]>;
  getBusinessCategories(businessId: number): Promise<BusinessCategory[]>;
  getBusinessHours(businessId: number): Promise<BusinessHours[]>;
  createBusiness(business: InsertBusiness): Promise<Business>;
  updateBusiness(id: number, data: Partial<InsertBusiness>): Promise<Business>;
  createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory>;
  createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours>;
  updateBusinessHours(id: number, data: Partial<InsertBusinessHours>): Promise<BusinessHours>;

  // Deal methods
  getDeal(id: number): Promise<Deal | undefined>;
  getDeals(limit?: number): Promise<Deal[]>;
  getDealsByBusiness(businessId: number): Promise<Deal[]>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: number, data: Partial<InsertDeal>): Promise<Deal>;
  deleteDeal(id: number): Promise<void>;

  // Event methods
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(limit?: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, data: Partial<InsertEvent>): Promise<Event>;
  deleteEvent(id: number): Promise<void>;

  // Review methods
  getReviewsByBusiness(businessId: number): Promise<Review[]>;
  getBusinessAvgRating(businessId: number): Promise<number>;
  createReview(review: InsertReview): Promise<Review>;

  // Favorite methods
  getFavoritesByUser(userId: number): Promise<Favorite[]>;
  getFavoriteBusinessesByUser(userId: number): Promise<Business[]>;
  checkFavorite(userId: number, businessId: number): Promise<boolean>;
  createFavorite(favorite: InsertFavorite): Promise<Favorite>;
  deleteFavorite(userId: number, businessId: number): Promise<void>;

  // Notification methods
  getNotificationSubscription(userId: number): Promise<NotificationSubscription | undefined>;
  createNotificationSubscription(subscription: InsertNotificationSubscription & { userId: number }): Promise<NotificationSubscription>;
  deleteNotificationSubscription(userId: number): Promise<void>;
  getNotificationPreferences(userId: number): Promise<NotificationPreference | undefined>;
  updateNotificationPreferences(userId: number, preferences: Partial<Omit<InsertNotificationPreference, 'userId'>>): Promise<NotificationPreference>;
  getUsersSubscribedToDeals(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]>;
  getUsersSubscribedToEvents(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]>;

  // User Profile Methods - Payment Methods
  getPaymentMethod(id: number): Promise<PaymentMethod | undefined>;
  getPaymentMethodsByUser(userId: number): Promise<PaymentMethod[]>;
  getDefaultPaymentMethod(userId: number): Promise<PaymentMethod | undefined>;
  createPaymentMethod(paymentMethod: InsertPaymentMethod): Promise<PaymentMethod>;
  updatePaymentMethod(id: number, data: Partial<InsertPaymentMethod>): Promise<PaymentMethod>;
  setDefaultPaymentMethod(id: number, userId: number): Promise<void>;
  deletePaymentMethod(id: number): Promise<void>;

  // User Profile Methods - Addresses
  getAddress(id: number): Promise<Address | undefined>;
  getAddressesByUser(userId: number): Promise<Address[]>;
  getDefaultAddress(userId: number): Promise<Address | undefined>;
  createAddress(address: InsertAddress): Promise<Address>;
  updateAddress(id: number, data: Partial<InsertAddress>): Promise<Address>;
  setDefaultAddress(id: number, userId: number): Promise<void>;
  deleteAddress(id: number): Promise<void>;

  // User Profile Methods - Saved Events
  getSavedEvent(id: number): Promise<SavedEvent | undefined>;
  getSavedEventsByUser(userId: number): Promise<SavedEvent[]>;
  createSavedEvent(savedEvent: InsertSavedEvent): Promise<SavedEvent>;
  updateSavedEvent(id: number, data: Partial<InsertSavedEvent>): Promise<SavedEvent>;
  deleteSavedEvent(id: number): Promise<void>;

  // User Profile Methods - Shopping Cart
  getShoppingCartItems(userId: number): Promise<ShoppingCartItem[]>;
  getShoppingCartItemsByBusiness(userId: number, businessId: number): Promise<ShoppingCartItem[]>;
  getShoppingCartItem(id: number): Promise<ShoppingCartItem | undefined>;
  addToCart(cartItem: InsertShoppingCartItem): Promise<ShoppingCartItem>;
  updateCartItemQuantity(id: number, quantity: number): Promise<ShoppingCartItem>;
  removeFromCart(id: number): Promise<void>;
  clearUserCart(userId: number): Promise<void>;

  // User Authentication & Security Methods
  createUserSession(session: InsertUserSession): Promise<UserSession>;
  getUserSessionByToken(token: string): Promise<UserSession | undefined>;
  getUserActiveSessions(userId: number): Promise<UserSession[]>;
  updateUserSession(id: number, data: Partial<InsertUserSession>): Promise<UserSession>;
  revokeUserSession(id: number): Promise<void>;
  revokeAllUserSessions(userId: number): Promise<void>;

  logSecurityEvent(log: InsertSecurityAuditLog): Promise<SecurityAuditLog>;
  getSecurityAuditLogs(userId: number, limit?: number): Promise<SecurityAuditLog[]>;

  verifyUserEmail(userId: number): Promise<User>;
  regenerateVerificationToken(userId: number): Promise<string | null>;
  verifyUserByToken(token: string): Promise<User | null>;

  // User Profile Methods - Files
  getUserFile(id: number): Promise<UserFile | undefined>;
  getUserFiles(userId: number): Promise<UserFile[]>;
  createUserFile(file: InsertUserFile): Promise<UserFile>;
  updateUserFile(id: number, data: Partial<InsertUserFile>): Promise<UserFile>;
  deleteUserFile(id: number): Promise<void>;

  // Account Deletion Process
  requestAccountDeletion(request: InsertAccountDeletionRequest): Promise<AccountDeletionRequest>;
  getAccountDeletionRequest(userId: number): Promise<AccountDeletionRequest | undefined>;
  cancelAccountDeletionRequest(userId: number): Promise<void>;
  completeAccountDeletion(userId: number): Promise<void>;

  // Business Account methods (inBonairePro)
  getBusinessAccount(id: number): Promise<BusinessAccount | undefined>;
  getBusinessAccountByUserId(userId: number): Promise<BusinessAccount | undefined>;
  getBusinessAccountByBusinessId(businessId: number): Promise<BusinessAccount | undefined>;
  createBusinessAccount(account: InsertBusinessAccount): Promise<BusinessAccount>;
  updateBusinessAccount(id: number, data: Partial<InsertBusinessAccount>): Promise<BusinessAccount>;

  // Order methods (inBonairePro)
  getOrder(id: number): Promise<Order | undefined>;
  getOrdersByBusiness(businessId: number, status?: string, limit?: number): Promise<Order[]>;
  getOrdersByCustomer(customerId: number, limit?: number): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrderStatus(id: number, status: string): Promise<Order>;
  updateOrderPaymentStatus(id: number, status: string): Promise<Order>;
  getOrdersCountByBusiness(businessId: number): Promise<number>;

  // Payment methods (inBonairePro)
  getPayment(id: number): Promise<Payment | undefined>;
  getPaymentByOrderId(orderId: number): Promise<Payment | undefined>;
  getPaymentsByBusiness(businessId: number, limit?: number): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: number, data: Partial<InsertPayment>): Promise<Payment>;
  getBusinessRevenue(businessId: number): Promise<{ totalRevenue: number; platformFees: number; merchantAmount: number; }>;

  // Message methods (inBonairePro)
  getMessage(id: number): Promise<Message | undefined>;
  getMessagesByOrder(orderId: number): Promise<Message[]>;
  getMessagesBySender(senderId: number, limit?: number): Promise<Message[]>;
  getMessagesByRecipient(recipientId: number, limit?: number): Promise<Message[]>;
  getUnreadMessageCountForUser(userId: number): Promise<number>;
  createMessage(message: InsertMessage): Promise<Message>;
  markMessageAsRead(id: number): Promise<Message>;

  // Business Analytics methods (inBonairePro)
  getBusinessAnalytics(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytic[]>;
  getBusinessAnalyticsByCategory(businessId: number): Promise<any>;
  getBusinessAnalyticsSummary(businessId: number): Promise<BusinessAnalytic | undefined>;
  createBusinessAnalytics(analytics: InsertBusinessAnalytic): Promise<BusinessAnalytic>;
  updateBusinessAnalytics(id: number, data: Partial<InsertBusinessAnalytic>): Promise<BusinessAnalytic>;

  // RBAC Permission methods
  getPermission(id: number): Promise<Permission | undefined>;
  getPermissionsByRole(role: string): Promise<Permission[]>;
  getAllPermissions(): Promise<Permission[]>;
  createPermission(permission: InsertPermission): Promise<Permission>;
  updatePermission(id: number, data: Partial<InsertPermission>): Promise<Permission>;
  deletePermission(id: number): Promise<void>;

  // Admin Biometric methods
  getAdminBiometric(id: number): Promise<AdminBiometric | undefined>;
  getAdminBiometricByUserId(userId: number): Promise<AdminBiometric | undefined>;
  createAdminBiometric(biometric: InsertAdminBiometric): Promise<AdminBiometric>;
  updateAdminBiometric(id: number, data: Partial<InsertAdminBiometric>): Promise<AdminBiometric>;
  verifyBiometric(userId: number, fingerprintHash: string): Promise<boolean>;

  // System Health methods
  getSystemHealth(limit?: number): Promise<SystemHealth[]>;
  createSystemHealthMetric(metric: InsertSystemHealth): Promise<SystemHealth>;
  getLatestSystemHealth(): Promise<SystemHealth | undefined>;

  // Financial Summary methods
  getFinancialSummary(id: number): Promise<FinancialSummary | undefined>;
  getFinancialSummaryByMonth(month: number, year: number): Promise<FinancialSummary | undefined>;
  getFinancialSummaries(limit?: number): Promise<FinancialSummary[]>;
  createFinancialSummary(summary: InsertFinancialSummary): Promise<FinancialSummary>;
  updateFinancialSummary(id: number, data: Partial<InsertFinancialSummary>): Promise<FinancialSummary>;
  getAnnualFinancialSummary(year: number): Promise<any>;

  // Superadmin Analytics methods
  getPlatformAnalytics(startDate: Date, endDate: Date): Promise<PlatformAnalytic[]>;
  getLatestPlatformAnalytics(): Promise<PlatformAnalytic | undefined>;
  createPlatformAnalytics(analytics: InsertPlatformAnalytic): Promise<PlatformAnalytic>;
  updatePlatformAnalytics(id: number, data: Partial<InsertPlatformAnalytic>): Promise<PlatformAnalytic>;
  getBestsellersReport(startDate: Date, endDate: Date): Promise<any>;
  getTrendingProductsReport(limit?: number): Promise<any>;
  getMerchantPerformanceReport(startDate: Date, endDate: Date, limit?: number): Promise<any>;

  // Superadmin Payment Analytics methods
  getPaymentAnalytics(startDate: Date, endDate: Date): Promise<PaymentAnalytic[]>;
  getLatestPaymentAnalytics(): Promise<PaymentAnalytic | undefined>;
  createPaymentAnalytics(analytics: InsertPaymentAnalytic): Promise<PaymentAnalytic>;
  updatePaymentAnalytics(id: number, data: Partial<InsertPaymentAnalytic>): Promise<PaymentAnalytic>;
  getPaymentMethodBreakdown(): Promise<any>;
  getSubscriptionRevenue(year: number): Promise<any>;
  getTransactionReport(startDate: Date, endDate: Date): Promise<any>;
  getDisputeReport(startDate: Date, endDate: Date): Promise<any>;

  // Business Media Gallery methods
  getBusinessMedia(id: number): Promise<BusinessMedia | undefined>;
  getBusinessMediaByBusiness(businessId: number): Promise<BusinessMedia[]>;
  getBusinessMediaCount(businessId: number): Promise<number>;
  createBusinessMedia(media: InsertBusinessMedia): Promise<BusinessMedia>;
  updateBusinessMedia(id: number, data: Partial<InsertBusinessMedia>): Promise<BusinessMedia>;
  updateBusinessMediaStatus(id: number, status: string): Promise<BusinessMedia>;
  updateBusinessMediaOrder(mediaIds: number[], businessId: number): Promise<void>;
  deleteBusinessMedia(id: number): Promise<void>;

  // Menu Category methods
  getMenuCategory(id: number): Promise<MenuCategory | undefined>;
  getMenuCategoriesByBusiness(businessId: number): Promise<MenuCategory[]>;
  createMenuCategory(category: InsertMenuCategory): Promise<MenuCategory>;
  updateMenuCategory(id: number, data: Partial<InsertMenuCategory>): Promise<MenuCategory>;
  updateMenuCategoryOrder(categoryIds: number[], businessId: number): Promise<void>;
  deleteMenuCategory(id: number): Promise<void>;

  // Menu Item methods
  getMenuItem(id: number): Promise<MenuItem | undefined>;
  getMenuItemsByCategory(categoryId: number): Promise<MenuItem[]>;
  getMenuItemsByBusiness(businessId: number): Promise<MenuItem[]>;
  getAvailableMenuItemsByBusiness(businessId: number): Promise<MenuItem[]>;
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: number, data: Partial<InsertMenuItem>): Promise<MenuItem>;
  updateMenuItemAvailability(id: number, isAvailable: boolean): Promise<MenuItem>;
  updateMenuItemOrder(itemIds: number[], categoryId: number): Promise<void>;
  deleteMenuItem(id: number): Promise<void>;

  // Menu Item Dietary Tag methods
  getMenuItemDietaryTags(menuItemId: number): Promise<MenuItemDietaryTag[]>;
  createMenuItemDietaryTag(tag: InsertMenuItemDietaryTag): Promise<MenuItemDietaryTag>;
  deleteMenuItemDietaryTag(menuItemId: number, tag: string): Promise<void>;

  // PDF Menu methods
  getPdfMenu(id: number): Promise<PdfMenu | undefined>;
  getPdfMenusByBusiness(businessId: number): Promise<PdfMenu[]>;
  getActivePdfMenu(businessId: number): Promise<PdfMenu | undefined>;
  createPdfMenu(menu: InsertPdfMenu): Promise<PdfMenu>;
  updatePdfMenu(id: number, data: Partial<InsertPdfMenu>): Promise<PdfMenu>;
  setActivePdfMenu(id: number, businessId: number): Promise<void>;
  deletePdfMenu(id: number): Promise<void>;

  // Media Analytics methods
  getMediaAnalytics(mediaId: number): Promise<MediaAnalytic | undefined>;
  getPdfAnalytics(pdfId: number): Promise<MediaAnalytic | undefined>;
  incrementMediaViews(mediaId: number): Promise<void>;
  incrementMediaDownloads(mediaId: number): Promise<void>;
  incrementMediaShares(mediaId: number): Promise<void>;
  incrementPdfViews(pdfId: number): Promise<void>;
  incrementPdfDownloads(pdfId: number): Promise<void>;
  getBusinessMediaAnalytics(businessId: number): Promise<any[]>;
}

export class MemStorage implements Storage {
  private users: Map<number, User>;
  private businesses: Map<number, Business>;
  private businessCategories: Map<number, BusinessCategory>;
  private businessHours: Map<number, BusinessHours>;
  private deals: Map<number, Deal>;
  private events: Map<number, Event>;
  private reviews: Map<number, Review>;
  private favorites: Map<number, Favorite>;
  private notificationSubscriptions: Map<number, NotificationSubscription>;
  private notificationPreferences: Map<number, NotificationPreference>;
  // User Profile and Messaging System tables
  private paymentMethods: Map<number, PaymentMethod>;
  private addresses: Map<number, Address>;
  private savedEvents: Map<number, SavedEvent>;
  private shoppingCartItems: Map<number, ShoppingCartItem>;
  private userSessions: Map<number, UserSession>;
  private securityAuditLogs: Map<number, SecurityAuditLog>;
  private userFiles: Map<number, UserFile>;
  private accountDeletionRequests: Map<number, AccountDeletionRequest>;
  private conversations: Map<number, Conversation>;
  // inBonairePro tables
  private businessAccounts: Map<number, BusinessAccount>;
  private orders: Map<number, Order>;
  private payments: Map<number, Payment>;
  private messages: Map<number, Message>;
  private businessAnalytics: Map<number, BusinessAnalytic>;
  // Media Management tables
  private businessMedia: Map<number, BusinessMedia>;
  private menuCategories: Map<number, MenuCategory>;
  private menuItems: Map<number, MenuItem>;
  private menuItemDietaryTags: Map<number, MenuItemDietaryTag>;
  private pdfMenus: Map<number, PdfMenu>;
  private mediaAnalytics: Map<number, MediaAnalytic>;
  // RBAC and System tables
  private permissions: Map<number, Permission>;
  private adminBiometrics: Map<number, AdminBiometric>;
  private systemHealth: Map<number, SystemHealth>;
  private financialSummaries: Map<number, FinancialSummary>;
  // Superadmin analytics and financial tracking
  private platformAnalytics: Map<number, PlatformAnalytic>;
  private paymentAnalytics: Map<number, PaymentAnalytic>;
  // Business Story tables
  private businessStories: Map<number, BusinessStory>;
  private businessStoryCollections: Map<number, BusinessStoryCollection>;
  private businessStoryCollectionItems: Map<number, BusinessStoryCollectionItem>;
  private businessStoryViews: Map<number, BusinessStoryView>;
  sessionStore: any; // MemoryStore instance

  private userCurrentId: number;
  private businessCurrentId: number;
  private businessCategoryCurrentId: number;
  private businessHoursCurrentId: number;
  private dealCurrentId: number;
  private eventCurrentId: number;
  private reviewCurrentId: number;
  private favoriteCurrentId: number;
  private notificationSubscriptionCurrentId: number;
  private notificationPreferenceCurrentId: number;
  // User Profile and Messaging System IDs
  private paymentMethodCurrentId: number;
  private addressCurrentId: number;
  private savedEventCurrentId: number;
  private shoppingCartItemCurrentId: number;
  private userSessionCurrentId: number;
  private securityAuditLogCurrentId: number;
  private userFileCurrentId: number;
  private accountDeletionRequestCurrentId: number;
  private conversationCurrentId: number;
  // inBonairePro IDs
  private businessAccountCurrentId: number;
  private orderCurrentId: number;
  private paymentCurrentId: number;
  private messageCurrentId: number;
  private businessAnalyticCurrentId: number;
  // Media Management IDs
  private businessMediaCurrentId: number;
  private menuCategoryCurrentId: number;
  private menuItemCurrentId: number;
  private menuItemDietaryTagCurrentId: number;
  private pdfMenuCurrentId: number;
  private mediaAnalyticsCurrentId: number;
  // RBAC and System IDs
  private permissionCurrentId: number;
  private adminBiometricCurrentId: number;
  private systemHealthCurrentId: number;
  private financialSummaryCurrentId: number;
  // Superadmin analytics and financial tracking IDs
  private platformAnalyticCurrentId: number;
  private paymentAnalyticCurrentId: number;
  // Business Story IDs
  private businessStoryCurrentId: number;
  private businessStoryCollectionCurrentId: number;
  private businessStoryCollectionItemCurrentId: number;
  private businessStoryViewCurrentId: number;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000 // 24 hours
    });

    this.users = new Map();
    this.businesses = new Map();
    this.businessCategories = new Map();
    this.businessHours = new Map();
    this.deals = new Map();
    this.events = new Map();
    this.reviews = new Map();
    this.favorites = new Map();
    this.notificationSubscriptions = new Map();
    this.notificationPreferences = new Map();

    // User Profile and Messaging System maps
    this.paymentMethods = new Map();
    this.addresses = new Map();
    this.savedEvents = new Map();
    this.shoppingCartItems = new Map();
    this.userSessions = new Map();
    this.securityAuditLogs = new Map();
    this.userFiles = new Map();
    this.accountDeletionRequests = new Map();
    this.conversations = new Map();

    // inBonairePro maps
    this.businessAccounts = new Map();
    this.orders = new Map();
    this.payments = new Map();
    this.messages = new Map();
    this.businessAnalytics = new Map();

    // Media Management maps
    this.businessMedia = new Map();
    this.menuCategories = new Map();
    this.menuItems = new Map();
    this.menuItemDietaryTags = new Map();
    this.pdfMenus = new Map();
    this.mediaAnalytics = new Map();

    // RBAC and System maps
    this.permissions = new Map();
    this.adminBiometrics = new Map();
    this.systemHealth = new Map();
    this.financialSummaries = new Map();
    // Superadmin analytics and financial tracking maps
    this.platformAnalytics = new Map();
    this.paymentAnalytics = new Map();
    
    // Business Story maps
    this.businessStories = new Map();
    this.businessStoryCollections = new Map();
    this.businessStoryCollectionItems = new Map();
    this.businessStoryViews = new Map();

    this.userCurrentId = 1;
    this.businessCurrentId = 1;
    this.businessCategoryCurrentId = 1;
    this.businessHoursCurrentId = 1;
    this.dealCurrentId = 1;
    this.eventCurrentId = 1;
    this.reviewCurrentId = 1;
    this.favoriteCurrentId = 1;
    this.notificationSubscriptionCurrentId = 1;
    this.notificationPreferenceCurrentId = 1;

    // User Profile and Messaging System IDs
    this.paymentMethodCurrentId = 1;
    this.addressCurrentId = 1;
    this.savedEventCurrentId = 1;
    this.shoppingCartItemCurrentId = 1;
    this.userSessionCurrentId = 1;
    this.securityAuditLogCurrentId = 1;
    this.userFileCurrentId = 1;
    this.accountDeletionRequestCurrentId = 1;
    this.conversationCurrentId = 1;

    // inBonairePro IDs
    this.businessAccountCurrentId = 1;
    this.orderCurrentId = 1;
    this.paymentCurrentId = 1;
    this.messageCurrentId = 1;
    this.businessAnalyticCurrentId = 1;

    // Media Management IDs
    this.businessMediaCurrentId = 1;
    this.menuCategoryCurrentId = 1;
    this.menuItemCurrentId = 1;
    this.menuItemDietaryTagCurrentId = 1;
    this.pdfMenuCurrentId = 1;
    this.mediaAnalyticsCurrentId = 1;

    // RBAC and System IDs
    this.permissionCurrentId = 1;
    this.adminBiometricCurrentId = 1;
    this.systemHealthCurrentId = 1;
    this.financialSummaryCurrentId = 1;
    // Superadmin analytics and financial tracking IDs
    this.platformAnalyticCurrentId = 1;
    this.paymentAnalyticCurrentId = 1;
    
    // Business Story IDs
    this.businessStoryCurrentId = 1;
    this.businessStoryCollectionCurrentId = 1;
    this.businessStoryCollectionItemCurrentId = 1;
    this.businessStoryViewCurrentId = 1;

    // Sample initialization with default data will happen in routes.ts
  }

  async clearAllData(): Promise<void> {
    // Store the superadmin user, if it exists
    let superadmin: User | undefined = Array.from(this.users.values()).find(user => user.role === 'superadmin');
  
    // Clear all maps
    this.users = new Map();
    this.businesses = new Map();
    this.businessCategories = new Map();
    this.businessHours = new Map();
    this.deals = new Map();
    this.events = new Map();
    this.reviews = new Map();
    this.favorites = new Map();
    this.notificationSubscriptions = new Map();
    this.notificationPreferences = new Map();
    this.paymentMethods = new Map();
    this.addresses = new Map();
    this.savedEvents = new Map();
    this.shoppingCartItems = new Map();
    this.userSessions = new Map();
    this.securityAuditLogs = new Map();
    this.userFiles = new Map();
    this.accountDeletionRequests = new Map();
    this.conversations = new Map();
    this.businessAccounts = new Map();
    this.orders = new Map();
    this.payments = new Map();
    this.messages = new Map();
    this.businessAnalytics = new Map();
    this.businessMedia = new Map();
    this.menuCategories = new Map();
    this.menuItems = new Map();
    this.menuItemDietaryTags = new Map();
    this.pdfMenus = new Map();
    this.mediaAnalytics = new Map();
    this.permissions = new Map();
    this.adminBiometrics = new Map();
    this.systemHealth = new Map();
    this.financialSummaries = new Map();
    this.platformAnalytics = new Map();
    this.paymentAnalytics = new Map();
    this.businessStories = new Map();
    this.businessStoryCollections = new Map();
    this.businessStoryCollectionItems = new Map();
    this.businessStoryViews = new Map();
  
    // Reset all IDs
    this.userCurrentId = 1;
    this.businessCurrentId = 1;
    this.businessCategoryCurrentId = 1;
    this.businessHoursCurrentId = 1;
    this.dealCurrentId = 1;
    this.eventCurrentId = 1;
    this.reviewCurrentId = 1;
    this.favoriteCurrentId = 1;
    this.notificationSubscriptionCurrentId = 1;
    this.notificationPreferenceCurrentId = 1;
    this.paymentMethodCurrentId = 1;
    this.addressCurrentId = 1;
    this.savedEventCurrentId = 1;
    this.shoppingCartItemCurrentId = 1;
    this.userSessionCurrentId = 1;
    this.securityAuditLogCurrentId = 1;
    this.userFileCurrentId = 1;
    this.accountDeletionRequestCurrentId = 1;
    this.conversationCurrentId = 1;
    this.businessAccountCurrentId = 1;
    this.orderCurrentId = 1;
    this.paymentCurrentId = 1;
    this.messageCurrentId = 1;
    this.businessAnalyticCurrentId = 1;
    this.businessMediaCurrentId = 1;
    this.menuCategoryCurrentId = 1;
    this.menuItemCurrentId = 1;
    this.menuItemDietaryTagCurrentId = 1;
    this.pdfMenuCurrentId = 1;
    this.mediaAnalyticsCurrentId = 1;
    this.permissionCurrentId = 1;
    this.adminBiometricCurrentId = 1;
    this.systemHealthCurrentId = 1;
    this.financialSummaryCurrentId = 1;
    this.platformAnalyticCurrentId = 1;
    this.paymentAnalyticCurrentId = 1;
    
    // Business Story IDs
    this.businessStoryCurrentId = 1;
    this.businessStoryCollectionCurrentId = 1;
    this.businessStoryCollectionItemCurrentId = 1;
    this.businessStoryViewCurrentId = 1;
  
    // Restore the superadmin user
    if (superadmin) {
      this.users.set(this.userCurrentId++, superadmin);
    }
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async getUserByAuthProviderId(authProviderId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.authProviderId === authProviderId,
    );
  }

  async getUsers(role?: string, limit: number = 50): Promise<User[]> {
    let users = Array.from(this.users.values());

    if (role) {
      users = users.filter(user => user.role === role);
    }

    return users.slice(0, limit);
  }

  async deleteUser(id: number): Promise<void> {
    if (!this.users.has(id)) {
      throw new Error(`User not found: ${id}`);
    }

    this.users.delete(id);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const now = new Date();
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt: now 
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: number, data: Partial<Omit<InsertUser, 'email' | 'username'>>): Promise<User> {
    const user = await this.getUser(id);
    if (!user) throw new Error(`User not found: ${id}`);

    const updatedUser: User = {
      ...user,
      ...data
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // Stripe integration methods
  async updateStripeCustomerId(userId: number, stripeCustomerId: string): Promise<User> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${userId}`);

    const updatedUser: User = {
      ...user,
      stripeCustomerId
    };
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  async updateUserStripeInfo(userId: number, data: { 
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    stripeSubscriptionStatus?: string;
    stripeSubscriptionPlan?: string;
    stripeSubscriptionPeriodEnd?: Date;
  }): Promise<User> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${userId}`);

    const updatedUser: User = {
      ...user,
      ...data
    };
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  // Business methods
  async getBusiness(id: number): Promise<Business | undefined> {
    return this.businesses.get(id);
  }

  async getBusinessesByType(type: string, limit: number = 100): Promise<Business[]> {
    return Array.from(this.businesses.values())
      .filter(business => business.businessType === type)
      .slice(0, limit);
  }

  async getBusinessCategories(businessId: number): Promise<BusinessCategory[]> {
    return Array.from(this.businessCategories.values())
      .filter(category => category.businessId === businessId);
  }

  async getBusinessHours(businessId: number): Promise<BusinessHours[]> {
    return Array.from(this.businessHours.values())
      .filter(hours => hours.businessId === businessId);
  }

  async createBusiness(business: InsertBusiness): Promise<Business> {
    const id = this.businessCurrentId++;
    const now = new Date();
    const newBusiness: Business = { 
      ...business, 
      id, 
      createdAt: now 
    };
    this.businesses.set(id, newBusiness);
    return newBusiness;
  }

  async updateBusiness(id: number, data: Partial<InsertBusiness>): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) throw new Error(`Business not found: ${id}`);

    const updatedBusiness: Business = {
      ...business,
      ...data
    };
    this.businesses.set(id, updatedBusiness);
    return updatedBusiness;
  }

  async createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory> {
    const id = this.businessCategoryCurrentId++;
    const newCategory: BusinessCategory = { ...category, id };
    this.businessCategories.set(id, newCategory);
    return newCategory;
  }

  async createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours> {
    const id = this.businessHoursCurrentId++;
    const newHours: BusinessHours = { ...hours, id };
    this.businessHours.set(id, newHours);
    return newHours;
  }

  async updateBusinessHours(id: number, data: Partial<InsertBusinessHours>): Promise<BusinessHours> {
    const hours = this.businessHours.get(id);
    if (!hours) throw new Error(`Business hours not found: ${id}`);

    const updatedHours: BusinessHours = {
      ...hours,
      ...data
    };
    this.businessHours.set(id, updatedHours);
    return updatedHours;
  }

  // Deal methods
  async getDeal(id: number): Promise<Deal | undefined> {
    return this.deals.get(id);
  }

  async getDeals(limit: number = 10): Promise<Deal[]> {
    return Array.from(this.deals.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async getDealsByBusiness(businessId: number): Promise<Deal[]> {
    return Array.from(this.deals.values())
      .filter(deal => deal.businessId === businessId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createDeal(deal: InsertDeal): Promise<Deal> {
    const id = this.dealCurrentId++;
    const now = new Date();
    const newDeal: Deal = { 
      ...deal, 
      id, 
      createdAt: now 
    };
    this.deals.set(id, newDeal);
    return newDeal;
  }

  async updateDeal(id: number, data: Partial<InsertDeal>): Promise<Deal> {
    const deal = await this.getDeal(id);
    if (!deal) throw new Error(`Deal not found: ${id}`);

    const updatedDeal: Deal = {
      ...deal,
      ...data
    };
    this.deals.set(id, updatedDeal);
    return updatedDeal;
  }

  async deleteDeal(id: number): Promise<void> {
    if (!this.deals.has(id)) throw new Error(`Deal not found: ${id}`);
    this.deals.delete(id);
  }

  // Event methods
  async getEvent(id: number): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async getEvents(limit: number = 10): Promise<Event[]> {
    return Array.from(this.events.values())
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .slice(0, limit);
  }

  async createEvent(event: InsertEvent): Promise<Event> {
    const id = this.eventCurrentId++;
    const now = new Date();
    const newEvent: Event = { 
      ...event, 
      id, 
      createdAt: now 
    };
    this.events.set(id, newEvent);
    return newEvent;
  }

  async updateEvent(id: number, data: Partial<InsertEvent>): Promise<Event> {
    const event = await this.getEvent(id);
    if (!event) throw new Error(`Event not found: ${id}`);

    const updatedEvent: Event = {
      ...event,
      ...data
    };
    this.events.set(id, updatedEvent);
    return updatedEvent;
  }

  async deleteEvent(id: number): Promise<void> {
    if (!this.events.has(id)) throw new Error(`Event not found: ${id}`);
    this.events.delete(id);
  }

  // Review methods
  async getReviewsByBusiness(businessId: number): Promise<Review[]> {
    return Array.from(this.reviews.values())
      .filter(review => review.businessId === businessId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getBusinessAvgRating(businessId: number): Promise<number> {
    const reviews = await this.getReviewsByBusiness(businessId);
    if (reviews.length === 0) return 0;

    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / reviews.length;
  }

  async createReview(review: InsertReview): Promise<Review> {
    const id = this.reviewCurrentId++;
    const now = new Date();
    const newReview: Review = { 
      ...review, 
      id, 
      createdAt: now 
    };
    this.reviews.set(id, newReview);
    return newReview;
  }

  // Favorite methods
  async getFavoritesByUser(userId: number): Promise<Favorite[]> {
    return Array.from(this.favorites.values())
      .filter(favorite => favorite.userId === userId);
  }

  async getFavoriteBusinessesByUser(userId: number): Promise<Business[]> {
    const favorites = await this.getFavoritesByUser(userId);
    return Promise.all(
      favorites.map(async (favorite) => {
        const business = await this.getBusiness(favorite.businessId);
        if (!business) throw new Error(`Business not found: ${favorite.businessId}`);
        return business;
      })
    );
  }

  async checkFavorite(userId: number, businessId: number): Promise<boolean> {
    return Array.from(this.favorites.values())
      .some(favorite => favorite.userId === userId && favorite.businessId === businessId);
  }

  async createFavorite(favorite: InsertFavorite): Promise<Favorite> {
    const id = this.favoriteCurrentId++;
    const now = new Date();
    const newFavorite: Favorite = { 
      ...favorite, 
      id, 
      createdAt: now 
    };
    this.favorites.set(id, newFavorite);
    return newFavorite;
  }

  async deleteFavorite(userId: number, businessId: number): Promise<void> {
    const favorites = Array.from(this.favorites.entries());
    const favoriteToDelete = favorites.find(([_, favorite]) => 
      favorite.userId === userId && favorite.businessId === businessId
    );

    if (favoriteToDelete) {
      this.favorites.delete(favoriteToDelete[0]);
    }
  }

  // Notification methods
  async getNotificationSubscription(userId: number): Promise<NotificationSubscription | undefined> {
    return Array.from(this.notificationSubscriptions.values()).find(
      (subscription) => subscription.userId === userId
    );
  }

  async createNotificationSubscription(subscription: InsertNotificationSubscription & { userId: number }): Promise<NotificationSubscription> {
    const id = this.notificationSubscriptionCurrentId++;
    const now = new Date();
    const newSubscription: NotificationSubscription = {
      ...subscription,
      id,
      createdAt: now,
      expirationTime: subscription.expirationTime || null
    };
    this.notificationSubscriptions.set(id, newSubscription);
    return newSubscription;
  }

  async deleteNotificationSubscription(userId: number): Promise<void> {
    const subscriptions = Array.from(this.notificationSubscriptions.entries());
    const subscriptionToDelete = subscriptions.find(([_, subscription]) =>
      subscription.userId === userId
    );

    if (subscriptionToDelete) {
      this.notificationSubscriptions.delete(subscriptionToDelete[0]);
    }
  }

  async getNotificationPreferences(userId: number): Promise<NotificationPreference | undefined> {
    return Array.from(this.notificationPreferences.values()).find(
      (preference) => preference.userId === userId
    );
  }

  async updateNotificationPreferences(
    userId: number, 
    preferences: Partial<Omit<InsertNotificationPreference, 'userId'>>
  ): Promise<NotificationPreference> {
    // Check if preferences already exist for this user
    const existingPreferences = await this.getNotificationPreferences(userId);

    if (existingPreferences) {
      // Update existing preferences
      const updatedPreferences: NotificationPreference = {
        ...existingPreferences,
        ...preferences,
        updatedAt: new Date()
      };
      this.notificationPreferences.set(existingPreferences.id, updatedPreferences);
      return updatedPreferences;
    } else {
      // Create new preferences
      const id = this.notificationPreferenceCurrentId++;
      const now = new Date();
      const newPreferences: NotificationPreference = {
        id,
        userId,
        deals: preferences.deals ?? true,
        events: preferences.events ?? true,
        nearbyOffers: preferences.nearbyOffers ?? false,
        createdAt: now,
        updatedAt: now
      };
      this.notificationPreferences.set(id, newPreferences);
      return newPreferences;
    }
  }

  async getUsersSubscribedToDeals(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]> {
    const preferences = Array.from(this.notificationPreferences.values())
      .filter(pref => pref.deals);

    const subscriptions = await Promise.all(
      preferences.map(async (pref) => {
        const subscription = await this.getNotificationSubscription(pref.userId);
        if (subscription) {
          return {
            userId: pref.userId,
            endpoint: subscription.endpoint,
            p256dh: subscription.p256dh,
            auth: subscription.auth
          };
        }
        return null;
      })
    );

    return subscriptions.filter((sub): sub is { userId: number; endpoint: string; p256dh: string; auth: string; } => 
      sub !== null
    );
  }

  async getUsersSubscribedToEvents(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]> {
    const preferences = Array.from(this.notificationPreferences.values())
      .filter(pref => pref.events);

    const subscriptions = await Promise.all(
      preferences.map(async (pref) => {
        const subscription = await this.getNotificationSubscription(pref.userId);
        if (subscription) {
          return {
            userId: pref.userId,
            endpoint: subscription.endpoint,
            p256dh: subscription.p256dh,
            auth: subscription.auth
          };
        }
        return null;
      })
    );

    return subscriptions.filter((sub): sub is { userId: number; endpoint: string; p256dh: string; auth: string; } => 
      sub !== null
    );
  }

  // User Profile Methods - Payment Methods
  async getPaymentMethod(id: number): Promise<PaymentMethod | undefined> {
    return this.paymentMethods.get(id);
  }

  async getPaymentMethodsByUser(userId: number): Promise<PaymentMethod[]> {
    return Array.from(this.paymentMethods.values())
      .filter(method => method.userId === userId);
  }

  async getDefaultPaymentMethod(userId: number): Promise<PaymentMethod | undefined> {
    return Array.from(this.paymentMethods.values())
      .find(method => method.userId === userId && method.isDefault);
  }

  async createPaymentMethod(paymentMethod: InsertPaymentMethod): Promise<PaymentMethod> {
    const id = this.paymentMethodCurrentId++;
    const now = new Date();
    const newPaymentMethod: PaymentMethod = {
      ...paymentMethod,
      id,
      createdAt: now,
      updatedAt: now
    };

    // If this is the first payment method for the user, make it default
    const existingMethods = await this.getPaymentMethodsByUser(paymentMethod.userId);
    if (existingMethods.length === 0) {
      newPaymentMethod.isDefault = true;
    }

    this.paymentMethods.set(id, newPaymentMethod);
    return newPaymentMethod;
  }

  async updatePaymentMethod(id: number, data: Partial<InsertPaymentMethod>): Promise<PaymentMethod> {
    const paymentMethod = await this.getPaymentMethod(id);
    if (!paymentMethod) throw new Error(`Payment method not found: ${id}`);

    const updatedPaymentMethod: PaymentMethod = {
      ...paymentMethod,
      ...data,
      updatedAt: new Date()
    };
    this.paymentMethods.set(id, updatedPaymentMethod);
    return updatedPaymentMethod;
  }

  async setDefaultPaymentMethod(id: number, userId: number): Promise<void> {
    // Reset all payment methods for this user
    const userPaymentMethods = await this.getPaymentMethodsByUser(userId);
    for (const method of userPaymentMethods) {
      if (method.isDefault) {
        const updated = { ...method, isDefault: false, updatedAt: new Date() };
        this.paymentMethods.set(method.id, updated);
      }
    }

    // Set the selected one as default
    const paymentMethod = await this.getPaymentMethod(id);
    if (!paymentMethod) throw new Error(`Payment method not found: ${id}`);

    const updatedPaymentMethod: PaymentMethod = {
      ...paymentMethod,
      isDefault: true,
      updatedAt: new Date()
    };
    this.paymentMethods.set(id, updatedPaymentMethod);
  }

  async deletePaymentMethod(id: number): Promise<void> {
    const paymentMethod = await this.getPaymentMethod(id);
    if (!paymentMethod) throw new Error(`Payment method not found: ${id}`);

    this.paymentMethods.delete(id);

    // If this was the default payment method, set another one as default if available
    if (paymentMethod.isDefault) {
      const userPaymentMethods = await this.getPaymentMethodsByUser(paymentMethod.userId);
      if (userPaymentMethods.length > 0) {
        await this.setDefaultPaymentMethod(userPaymentMethods[0].id, paymentMethod.userId);
      }
    }
  }

  // User Profile Methods - Addresses
  async getAddress(id: number): Promise<Address | undefined> {
    return this.addresses.get(id);
  }

  async getAddressesByUser(userId: number): Promise<Address[]> {
    return Array.from(this.addresses.values())
      .filter(address => address.userId === userId);
  }

  async getDefaultAddress(userId: number): Promise<Address | undefined> {
    return Array.from(this.addresses.values())
      .find(address => address.userId === userId && address.isDefault);
  }

  async createAddress(address: InsertAddress): Promise<Address> {
    const id = this.addressCurrentId++;
    const now = new Date();
    const newAddress: Address = {
      ...address,
      id,
      createdAt: now,
      updatedAt: now
    };

    // If this is the first address for the user, make it default
    const existingAddresses = await this.getAddressesByUser(address.userId);
    if (existingAddresses.length === 0) {
      newAddress.isDefault = true;
    }

    this.addresses.set(id, newAddress);
    return newAddress;
  }

  async updateAddress(id: number, data: Partial<InsertAddress>): Promise<Address> {
    const address = await this.getAddress(id);
    if (!address) throw new Error(`Address not found: ${id}`);

    const updatedAddress: Address = {
      ...address,
      ...data,
      updatedAt: new Date()
    };
    this.addresses.set(id, updatedAddress);
    return updatedAddress;
  }

  async setDefaultAddress(id: number, userId: number): Promise<void> {
    // Reset all addresses for this user
    const userAddresses = await this.getAddressesByUser(userId);
    for (const addr of userAddresses) {
      if (addr.isDefault) {
        const updated = { ...addr, isDefault: false, updatedAt: new Date() };
        this.addresses.set(addr.id, updated);
      }
    }

    // Set the selected one as default
    const address = await this.getAddress(id);
    if (!address) throw new Error(`Address not found: ${id}`);

    const updatedAddress: Address = {
      ...address,
      isDefault: true,
      updatedAt: new Date()
    };
    this.addresses.set(id, updatedAddress);
  }

  async deleteAddress(id: number): Promise<void> {
    const address = await this.getAddress(id);
    if (!address) throw new Error(`Address not found: ${id}`);

    this.addresses.delete(id);

    // If this was the default address, set another one as default if available
    if (address.isDefault) {
      const userAddresses = await this.getAddressesByUser(address.userId);
      if (userAddresses.length > 0) {
        await this.setDefaultAddress(userAddresses[0].id, address.userId);
      }
    }
  }

  // User Profile Methods - Saved Events
  async getSavedEvent(id: number): Promise<SavedEvent | undefined> {
    return this.savedEvents.get(id);
  }

  async getSavedEventsByUser(userId: number): Promise<SavedEvent[]> {
    return Array.from(this.savedEvents.values())
      .filter(savedEvent => savedEvent.userId === userId);
  }

  async createSavedEvent(savedEvent: InsertSavedEvent): Promise<SavedEvent> {
    const id = this.savedEventCurrentId++;
    const now = new Date();
    const newSavedEvent: SavedEvent = {
      ...savedEvent,
      id,
      createdAt: now,
      updatedAt: now
    };

    this.savedEvents.set(id, newSavedEvent);
    return newSavedEvent;
  }

  async updateSavedEvent(id: number, data: Partial<InsertSavedEvent>): Promise<SavedEvent> {
    const savedEvent = await this.getSavedEvent(id);
    if (!savedEvent) throw new Error(`Saved event not found: ${id}`);

    const updatedSavedEvent: SavedEvent = {
      ...savedEvent,
      ...data,
      updatedAt: new Date()
    };
    this.savedEvents.set(id, updatedSavedEvent);
    return updatedSavedEvent;
  }

  async deleteSavedEvent(id: number): Promise<void> {
    if (!this.savedEvents.has(id)) throw new Error(`Saved event not found: ${id}`);
    this.savedEvents.delete(id);
  }

  // User Profile Methods - Shopping Cart
  async getShoppingCartItems(userId: number): Promise<ShoppingCartItem[]> {
    return Array.from(this.shoppingCartItems.values())
      .filter(item => item.userId === userId);
  }

  async getShoppingCartItemsByBusiness(userId: number, businessId: number): Promise<ShoppingCartItem[]> {
    return Array.from(this.shoppingCartItems.values())
      .filter(item => item.userId === userId && item.businessId === businessId);
  }

  async getShoppingCartItem(id: number): Promise<ShoppingCartItem | undefined> {
    return this.shoppingCartItems.get(id);
  }

  async addToCart(cartItem: InsertShoppingCartItem): Promise<ShoppingCartItem> {
    // Check if the same item is already in cart, if so, update quantity
    const existingItems = await this.getShoppingCartItems(cartItem.userId);
    const existingItem = existingItems.find(
      item => item.menuItemId === cartItem.menuItemId && 
              item.businessId === cartItem.businessId &&
              JSON.stringify(item.modifiers || {}) === JSON.stringify(cartItem.modifiers || {})
    );

    if (existingItem) {
      return this.updateCartItemQuantity(existingItem.id, existingItem.quantity + cartItem.quantity);
    }

    const id = this.shoppingCartItemCurrentId++;
    const now = new Date();
    const newCartItem: ShoppingCartItem = {
      ...cartItem,
      id,
      addedAt: now,
      updatedAt: now
    };

    this.shoppingCartItems.set(id, newCartItem);
    return newCartItem;
  }

  async updateCartItemQuantity(id: number, quantity: number): Promise<ShoppingCartItem> {
    const cartItem = await this.getShoppingCartItem(id);
    if (!cartItem) throw new Error(`Shopping cart item not found: ${id}`);

    if (quantity <= 0) {
      await this.removeFromCart(id);
      throw new Error('Item removed from cart due to quantity <= 0');
    }

    const updatedCartItem: ShoppingCartItem = {
      ...cartItem,
      quantity,
      updatedAt: new Date()
    };
    this.shoppingCartItems.set(id, updatedCartItem);
    return updatedCartItem;
  }

  async removeFromCart(id: number): Promise<void> {
    if (!this.shoppingCartItems.has(id)) throw new Error(`Shopping cart item not found: ${id}`);
    this.shoppingCartItems.delete(id);
  }

  async clearUserCart(userId: number): Promise<void> {
    const userCartItems = await this.getShoppingCartItems(userId);
    for (const item of userCartItems) {
      this.shoppingCartItems.delete(item.id);
    }
  }

  // User Authentication & Security Methods
  async createUserSession(session: InsertUserSession): Promise<UserSession> {
    const id = this.userSessionCurrentId++;
    const now = new Date();
    const newSession: UserSession = {
      ...session,
      id,
      createdAt: now,
      lastActive: now
    };

    this.userSessions.set(id, newSession);
    return newSession;
  }

  async getUserSessionByToken(token: string): Promise<UserSession | undefined> {
    return Array.from(this.userSessions.values())
      .find(session => 
        session.token === token && 
        !session.isRevoked && 
        new Date(session.expiresAt) > new Date()
      );
  }

  async getUserActiveSessions(userId: number): Promise<UserSession[]> {
    const now = new Date();
    return Array.from(this.userSessions.values())
      .filter(session => 
        session.userId === userId && 
        !session.isRevoked &&
        new Date(session.expiresAt) > now
      )
      .sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime());
  }

  async updateUserSession(id: number, data: Partial<InsertUserSession>): Promise<UserSession> {
    const session = this.userSessions.get(id);
    if (!session) throw new Error(`User session not found: ${id}`);

    const updatedSession: UserSession = {
      ...session,
      ...data,
      lastActive: new Date()
    };
    this.userSessions.set(id, updatedSession);
    return updatedSession;
  }

  async revokeUserSession(id: number): Promise<void> {
    const session = this.userSessions.get(id);
    if (!session) throw new Error(`User session not found: ${id}`);

    const updatedSession: UserSession = {
      ...session,
      isRevoked: true
    };
    this.userSessions.set(id, updatedSession);
  }

  async revokeAllUserSessions(userId: number): Promise<void> {
    const userSessions = await this.getUserActiveSessions(userId);
    for (const session of userSessions) {
      await this.revokeUserSession(session.id);
    }
  }

  async logSecurityEvent(log: InsertSecurityAuditLog): Promise<SecurityAuditLog> {
    const id = this.securityAuditLogCurrentId++;
    const now = new Date();
    const newLog: SecurityAuditLog = {
      ...log,
      id,
      timestamp: now
    };

    this.securityAuditLogs.set(id, newLog);
    return newLog;
  }

  async getSecurityAuditLogs(userId: number, limit: number = 50): Promise<SecurityAuditLog[]> {
    return Array.from(this.securityAuditLogs.values())
      .filter(log => log.userId === userId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }

  async verifyUserEmail(userId: number): Promise<User> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${id}`);

    const updatedUser: User = {
      ...user,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null
    };
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  async regenerateVerificationToken(userId: number): Promise<string | null> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${id}`);

    // Generate a verification token (in a real app, this would be more secure)
    const token = Math.random().toString(36).substring(2, 15);
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 24); // 24 hour expiry

    const updatedUser: User = {
      ...user,
      verificationToken: token,
      verificationTokenExpiry: expiry
    };
    this.users.set(userId, updatedUser);
    return token;
  }

  async verifyUserByToken(token: string): Promise<User | null> {
    const user = Array.from(this.users.values())
      .find(u => 
        u.verificationToken === token && 
        u.verificationTokenExpiry && 
        new Date(u.verificationTokenExpiry) > new Date()
      );

    if (!user) return null;

    const updatedUser: User = {
      ...user,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null
    };
    this.users.set(user.id, updatedUser);
    return updatedUser;
  }

  // User Profile Methods - Files
  async getUserFile(id: number): Promise<UserFile | undefined> {
    return this.userFiles.get(id);
  }

  async getUserFiles(userId: number): Promise<UserFile[]> {
    return Array.from(this.userFiles.values())
      .filter(file => file.userId === userId)
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  }

  async createUserFile(file: InsertUserFile): Promise<UserFile> {
    const id = this.userFileCurrentId++;
    const now = new Date();
    const newFile: UserFile = {
      ...file,
      id,
      uploadedAt: now
    };

    this.userFiles.set(id, newFile);
    return newFile;
  }

  async updateUserFile(id: number, data: Partial<InsertUserFile>): Promise<UserFile> {
    const file = await this.getUserFile(id);
    if (!file) throw new Error(`User file not found: ${id}`);

    const updatedFile: UserFile = {
      ...file,
      ...data
    };
    this.userFiles.set(id, updatedFile);
    return updatedFile;
  }

  async deleteUserFile(id: number): Promise<void> {
    if (!this.userFiles.has(id)) throw new Error(`User file not found: ${id}`);
    this.userFiles.delete(id);
  }

  // Account Deletion Process
  async requestAccountDeletion(request: InsertAccountDeletionRequest): Promise<AccountDeletionRequest> {
    const existingRequest = await this.getAccountDeletionRequest(request.userId);
    if (existingRequest) {
      throw new Error(`Deletion request already exists for user ${request.userId}`);
    }

    const id = this.accountDeletionRequestCurrentId++;
    const now = new Date();

    // Set scheduled deletion for 30 days from now
    const scheduledDate = new Date();
    scheduledDate.setDate(scheduledDate.getDate() + 30);

    const newRequest: AccountDeletionRequest = {
      ...request,
      id,
      requestedAt: now,
      scheduledForDeletion: scheduledDate,
      completedAt: null
    };

    this.accountDeletionRequests.set(id, newRequest);
    return newRequest;
  }

  async getAccountDeletionRequest(userId: number): Promise<AccountDeletionRequest | undefined> {
    return Array.from(this.accountDeletionRequests.values())
      .find(req => req.userId === userId && req.status !== "CANCELLED" && req.status !== "COMPLETED");
  }

  async cancelAccountDeletionRequest(userId: number): Promise<void> {
    const request = await this.getAccountDeletionRequest(userId);
    if (!request) throw new Error(`No active deletion request found for user ${userId}`);

    const updatedRequest: AccountDeletionRequest = {
      ...request,
      status: "CANCELLED"
    };
    this.accountDeletionRequests.set(request.id, updatedRequest);
  }

  async completeAccountDeletion(userId: number): Promise<void> {
    const request = await this.getAccountDeletionRequest(userId);
    if (!request) throw new Error(`No active deletion request found for user ${userId}`);

    // Mark the request as completed
    const updatedRequest: AccountDeletionRequest = {
      ...request,
      status: "COMPLETED",
      completedAt: new Date()
    };
    this.accountDeletionRequests.set(request.id, updatedRequest);

    // Delete the user account
    await this.deleteUser(userId);
  }

  // Messaging System - Conversations
  async getConversation(id: number): Promise<Conversation | undefined> {
    return this.conversations.get(id);
  }

  async getConversationByUsers(user1Id: number, user2Id: number): Promise<Conversation | undefined> {
    return Array.from(this.conversations.values())
      .find(conv => 
        (conv.user1Id === user1Id && conv.user2Id === user2Id) || 
        (conv.user1Id === user2Id && conv.user2Id === user1Id)
      );
  }

  async getUserConversations(userId: number): Promise<Conversation[]> {
    return Array.from(this.conversations.values())
      .filter(conv => conv.user1Id === userId || conv.user2Id === userId)
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    // Check if conversation already exists between these users
    const existingConv = await this.getConversationByUsers(
      conversation.user1Id, 
      conversation.user2Id
    );

    if (existingConv) {
      return existingConv;
    }

    const id = this.conversationCurrentId++;
    const now = new Date();
    const newConversation: Conversation = {
      ...conversation,
      id,
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
      user1UnreadCount: 0,
      user2UnreadCount: 0
    };

    this.conversations.set(id, newConversation);
    return newConversation;
  }

  async updateConversation(id: number, data: Partial<Omit<InsertConversation, 'user1Id' | 'user2Id'>>): Promise<Conversation> {
    const conversation = await this.getConversation(id);
    if (!conversation) throw new Error(`Conversation not found: ${id}`);

    const updatedConversation: Conversation = {
      ...conversation,
      ...data,
      updatedAt: new Date()
    };
    this.conversations.set(id, updatedConversation);
    return updatedConversation;
  }

  async updateConversationLastMessage(id: number, messageId: number): Promise<Conversation> {
    const conversation = await this.getConversation(id);
    if (!conversation) throw new Error(`Conversation not found: ${id}`);

    const now = new Date();
    const updatedConversation: Conversation = {
      ...conversation,
      lastMessageId: messageId,
      lastMessageAt: now,
      updatedAt: now
    };
    this.conversations.set(id, updatedConversation);
    return updatedConversation;
  }

  async incrementUnreadCount(conversationId: number, userId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    let updatedConversation: Conversation;

    if (conversation.user1Id === userId) {
      updatedConversation = {
        ...conversation,
        user1UnreadCount: conversation.user1UnreadCount + 1,
        updatedAt: new Date()
      };
    } else if (conversation.user2Id === userId) {
      updatedConversation = {
        ...conversation,
        user2UnreadCount: conversation.user2UnreadCount + 1,
        updatedAt: new Date()
      };
    } else {
      throw new Error(`User ${userId} is not part of conversation ${conversationId}`);
    }

    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  async resetUnreadCount(conversationId: number, userId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    let updatedConversation: Conversation;

    if (conversation.user1Id === userId) {
      updatedConversation = {
        ...conversation,
        user1UnreadCount: 0,
        updatedAt: new Date()
      };
    } else if (conversation.user2Id === userId) {
      updatedConversation = {
        ...conversation,
        user2UnreadCount: 0,
        updatedAt: new Date()
      };
    } else {
      throw new Error(`User ${userId} is not part of conversation ${conversationId}`);
    }

    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  async getUnreadConversationCount(userId: number): Promise<number> {
    const conversations = await this.getUserConversations(userId);

    return conversations.reduce((count, conv) => {
      if (conv.user1Id === userId && conv.user1UnreadCount > 0) {
        return count + 1;
      } else if (conv.user2Id === userId && conv.user2UnreadCount > 0) {
        return count + 1;
      }
      return count;
    }, 0);
  }

  // Enhanced Message methods
  async createMessage(message: InsertMessage): Promise<Message> {
    const id = this.messageCurrentId++;
    const now = new Date();
    const newMessage: Message = {
      ...message,
      id,
      createdAt: now,
      updatedAt: now
    };

    this.messages.set(id, newMessage);

    // Find or create conversation between sender and recipient
    let conversation = await this.getConversationByUsers(
      message.senderId, 
      message.recipientId
    );

    if (!conversation) {
      conversation = await this.createConversation({
        user1Id: message.senderId,
        user2Id: message.recipientId
      });
    }

    // Update conversation with last message
    await this.updateConversationLastMessage(conversation.id, id);

    // Increment unread count for recipient
    await this.incrementUnreadCount(conversation.id, message.recipientId);

    return newMessage;
  }

  async getConversationMessages(conversationId: number, limit: number = 50): Promise<Message[]> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    const { user1Id, user2Id } = conversation;

    return Array.from(this.messages.values())
      .filter(msg => 
        (msg.senderId === user1Id && msg.recipientId === user2Id) ||
        (msg.senderId === user2Id && msg.recipientId === user1Id)
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(-limit);
  }

  async markConversationAsRead(conversationId: number, userId: number): Promise<void> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    // Reset unread count
    await this.resetUnreadCount(conversationId, userId);

    // Mark all messages as read
    const messages = await this.getConversationMessages(conversationId);
    for (const message of messages) {
      if (message.recipientId === userId && !message.isRead) {
        await this.markMessageAsRead(message.id);
      }
    }
  }

  async pinConversation(conversationId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    const updatedConversation: Conversation = {
      ...conversation,
      isPinned: true,
      updatedAt: new Date()
    };
    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  async unpinConversation(conversationId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    const updatedConversation: Conversation = {
      ...conversation,
      isPinned: false,
      updatedAt: new Date()
    };
    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  async archiveConversation(conversationId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    const updatedConversation: Conversation = {
      ...conversation,
      isArchived: true,
      updatedAt: new Date()
    };
    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  async unarchiveConversation(conversationId: number): Promise<Conversation> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error(`Conversation not found: ${conversationId}`);

    const updatedConversation: Conversation = {
      ...conversation,
      isArchived: false,
      updatedAt: new Date()
    };
    this.conversations.set(conversationId, updatedConversation);
    return updatedConversation;
  }

  // Business Account methods (inBonairePro)
  async getBusinessAccount(id: number): Promise<BusinessAccount | undefined> {
    // Add mock business account
    const mockAccount: BusinessAccount = {
      id: 1,
      userId: 1,
      businessId: 1,
      acceptsOrders: true,
      deliveryAvailable: true,
      deliveryRadius: "5.0",
      minOrderAmount: "15.00",
      bankName: "MCB Bank",
      accountNumber: "****1234",
      routingNumber: "****5678",
      subscriptionTier: "premium",
      subscriptionExpiresAt: new Date("2025-12-31"),
      createdAt: new Date(),
      updatedAt: new Date(),
      balance: 2500.50,
      customerCount: 150,
      monthlyRevenue: 4800.75,
      plan: "Premium"
    };

    this.businessAccounts.set(1, mockAccount);
    return this.businessAccounts.get(id);
  }

  async createBusiness(business: InsertBusiness): Promise<Business> {
    // Add mock business
    const mockBusiness: Business = {
      id: 1,
      name: "Island Flavors Restaurant",
      description: "Authentic Caribbean cuisine with ocean views",
      address: "Kaya Grandi 15, Kralendijk",
      phone: "+599 123-4567",
      website: "www.islandflavors.com",
      email: "info@islandflavors.com",
      imageUrl: "/images/restaurant.jpg",
      businessType: "RESTAURANT",
      isPremium: true,
      createdAt: new Date()
    };

    this.businesses.set(1, mockBusiness);
    return mockBusiness;
  }

  async getBusinessAccountByUserId(userId: number): Promise<BusinessAccount | undefined> {
    return Array.from(this.businessAccounts.values()).find(
      (account) => account.userId === userId
    );
  }

  async getBusinessAccountByBusinessId(businessId: number): Promise<BusinessAccount | undefined> {
    return Array.from(this.businessAccounts.values()).find(
      (account) => account.businessId === businessId
    );
  }

  async createBusinessAccount(account: InsertBusinessAccount): Promise<BusinessAccount> {
    const id = this.businessAccountCurrentId++;
    const now = new Date();
    const newAccount: BusinessAccount = { 
      ...account, 
      id, 
      createdAt: now,
      updatedAt: now
    };
    this.businessAccounts.set(id, newAccount);
    return newAccount;
  }

  async updateBusinessAccount(id: number, data: Partial<InsertBusinessAccount>): Promise<BusinessAccount> {
    const account = await this.getBusinessAccount(id);
    if (!account) throw new Error(`Business account not found: ${id}`);

    const updatedAccount: BusinessAccount = {
      ...account,
      ...data,
      updatedAt: new Date()
    };
    this.businessAccounts.set(id, updatedAccount);
    return updatedAccount;
  }

  // Order methods (inBonairePro)
  async getOrder(id: number): Promise<Order | undefined> {
    return this.orders.get(id);
  }

  async getOrdersByBusiness(businessId: number, status?: string, limit: number = 20): Promise<Order[]> {
    let orders = Array.from(this.orders.values())
      .filter(order => order.businessId === businessId);

    if (status) {
      orders = orders.filter(order => order.status === status);
    }

    return orders
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async getOrdersByCustomer(customerId: number, limit: number = 20): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter(order => order.customerId === customerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const id = this.orderCurrentId++;
    const now = new Date();
    const newOrder: Order = { 
      ...order, 
      id, 
      createdAt: now,
      updatedAt: now
    };
    this.orders.set(id, newOrder);
    return newOrder;
  }

  async updateOrderStatus(id: number, status: string): Promise<Order> {
    const order = await this.getOrder(id);
    if (!order) throw new Error(`Order not found: ${id}`);

    const updatedOrder: Order = {
      ...order,
      status: status as any, // Cast to any as a workaround for type issues
      updatedAt: new Date()
    };
    this.orders.set(id, updatedOrder);
    return updatedOrder;
  }

  async updateOrderPaymentStatus(id: number, status: string): Promise<Order> {
    const order = await this.getOrder(id);
    if (!order) throw new Error(`Order not found: ${id}`);

    const updatedOrder: Order = {
      ...order,
      paymentStatus: status as any, // Cast to any as a workaround for type issues
      updatedAt: new Date()
    };
    this.orders.set(id, updatedOrder);
    return updatedOrder;
  }

  async getOrdersCountByBusiness(businessId: number): Promise<number> {
    return Array.from(this.orders.values())
      .filter(order => order.businessId === businessId)
      .length;
  }

  // Payment methods (inBonairePro)
  async getPayment(id: number): Promise<Payment | undefined> {
    return this.payments.get(id);
  }

  async getPaymentByOrderId(orderId: number): Promise<Payment | undefined> {
    return Array.from(this.payments.values()).find(
      (payment) => payment.orderId === orderId
    );
  }

  async getPaymentsByBusiness(businessId: number, limit: number = 20): Promise<Payment[]> {
    // Get all orders for this business
    const businessOrders = Array.from(this.orders.values())
      .filter(order => order.businessId === businessId)
      .map(order => order.id);

    // Find payments for these orders
    return Array.from(this.payments.values())
      .filter(payment => businessOrders.includes(payment.orderId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const id = this.paymentCurrentId++;
    const now = new Date();
    const newPayment: Payment = { 
      ...payment, 
      id, 
      createdAt: now,
      updatedAt: now
    };
    this.payments.set(id, newPayment);
    return newPayment;
  }

  async updatePayment(id: number, data: Partial<InsertPayment>): Promise<Payment> {
    const payment = await this.getPayment(id);
    if (!payment) throw new Error(`Payment not found: ${id}`);

    const updatedPayment: Payment = {
      ...payment,
      ...data,
      updatedAt: new Date()
    };
    this.payments.set(id, updatedPayment);
    return updatedPayment;
  }

  async getBusinessRevenue(businessId: number): Promise<{ totalRevenue: number; platformFees: number; merchantAmount: number; }> {
    // Get all orders for this business with completed payment status
    const businessOrders = Array.from(this.orders.values())
      .filter(order => order.businessId === businessId && order.paymentStatus === 'COMPLETED')
      .map(order => order.id);

    // Find payments for these orders
    const payments = Array.from(this.payments.values())
      .filter(payment => businessOrders.includes(payment.orderId) && payment.status === 'COMPLETED');

    // Calculate totals
    const totalRevenue = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const platformFees = payments.reduce((sum, payment) => sum + Number(payment.platformFee), 0);
    const merchantAmount = payments.reduce((sum, payment) => sum + Number(payment.merchantAmount), 0);

    return {
      totalRevenue,
      platformFees,
      merchantAmount
    };
  }

  // Message methods (inBonairePro)
  async getMessage(id: number): Promise<Message | undefined> {
    return this.messages.get(id);
  }

  async getMessagesByOrder(orderId: number): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.orderId === orderId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async getMessagesBySender(senderId: number, limit: number = 50): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.senderId === senderId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async getMessagesByRecipient(recipientId: number, limit: number = 50): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.recipientId === recipientId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async getUnreadMessageCountForUser(userId: number): Promise<number> {
    return Array.from(this.messages.values())
      .filter(message => message.recipientId === userId && !message.isRead)
      .length;
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const id = this.messageCurrentId++;
    const now = new Date();
    const newMessage: Message = { 
      ...message, 
      id, 
      createdAt: now 
    };
    this.messages.set(id, newMessage);
    return newMessage;
  }

  async markMessageAsRead(id: number): Promise<Message> {
    const message = await this.getMessage(id);
    if (!message) throw new Error(`Message not found: ${id}`);

    const updatedMessage: Message = {
      ...message,
      isRead: true
    };
    this.messages.set(id, updatedMessage);
    return updatedMessage;
  }

  // Business Analytics methods (inBonairePro)
  async getBusinessAnalytics(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytic[]> {
    return Array.from(this.businessAnalytics.values())
      .filter(analytic => 
        analytic.businessId === businessId && 
        analytic.date >= startDate && 
        analytic.date <= endDate
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getBusinessAnalytic(id: number): Promise<BusinessAnalytic | undefined> {
    return this.businessAnalytics.get(id);
  }

  async getBusinessAnalyticsSummary(businessId: number): Promise<BusinessAnalytic | undefined> {
    const analytics = Array.from(this.businessAnalytics.values())
      .filter(analytic => analytic.businessId === businessId);

    if (analytics.length === 0) return undefined;

    // Get the most recent entry
    return analytics.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  }

  async createBusinessAnalytics(analytics: InsertBusinessAnalytic): Promise<BusinessAnalytic> {
    const id = this.businessAnalyticCurrentId++;
    const now = new Date();
    const newAnalytic: BusinessAnalytic = { 
      ...analytics, 
      id, 
      createdAt: now,
      updatedAt: now
    };
    this.businessAnalytics.set(id, newAnalytic);
    return newAnalytic;
  }

  async updateBusinessAnalytics(id: number, data: Partial<InsertBusinessAnalytic>): Promise<BusinessAnalytic> {
    const analytic = await this.getBusinessAnalytic(id);
    if (!analytic) throw new Error(`Business analytic not found: ${id}`);

    const updatedAnalytic: BusinessAnalytic = {
      ...analytic,
      ...data,
      updatedAt: new Date()
    };
    this.businessAnalytics.set(id, updatedAnalytic);
    return updatedAnalytic;
  }

  async getBusinessAnalyticsByCategory(businessId: number): Promise<any> {
    const analytics = Array.from(this.businessAnalytics.values())
      .filter(a => a.businessId === businessId)
      .sort((a, b) => b.date.getTime() - a.date.getTime())[0];

    return analytics?.categoryPerformance || {};
  }

  // RBAC Permission methods
  async getPermission(id: number): Promise<Permission | undefined> {
    return this.permissions.get(id);
  }

  async getPermissionsByRole(role: string): Promise<Permission[]> {
    return Array.from(this.permissions.values())
      .filter(permission => permission.role === role);
  }

  async getAllPermissions(): Promise<Permission[]> {
    return Array.from(this.permissions.values());
  }

  async createPermission(permission: InsertPermission): Promise<Permission> {
    const id = this.permissionCurrentId++;
    const now = new Date();
    const newPermission: Permission = {
      ...permission,
      id,
      createdAt: now,
      updatedAt: now
    };
    this.permissions.set(id, newPermission);
    return newPermission;
  }

  async updatePermission(id: number, data: Partial<InsertPermission>): Promise<Permission> {
    const permission = this.permissions.get(id);
    if (!permission) throw new Error(`Permission not found: ${id}`);

    const updatedPermission: Permission = {
      ...permission,
      ...data,
      updatedAt: new Date()
    };
    this.permissions.set(id, updatedPermission);
    return updatedPermission;
  }

  async deletePermission(id: number): Promise<void> {
    if (!this.permissions.has(id)) {
      throw new Error(`Permission not found: ${id}`);
    }
    this.permissions.delete(id);
  }

  // Admin Biometric methods
  async getAdminBiometric(id: number): Promise<AdminBiometric | undefined> {
    return this.adminBiometrics.get(id);
  }

  async getAdminBiometricByUserId(userId: number): Promise<AdminBiometric | undefined> {
    return Array.from(this.adminBiometrics.values())
      .find(biometric => biometric.userId === userId);
  }

  async createAdminBiometric(biometric: InsertAdminBiometric): Promise<AdminBiometric> {
    const id = this.adminBiometricCurrentId++;
    const now = new Date();
    const newBiometric: AdminBiometric = {
      ...biometric,
      id,
      createdAt: now,
      updatedAt: now,
      lastVerified: biometric.lastVerified || now
    };
    this.adminBiometrics.set(id, newBiometric);
    return newBiometric;
  }

  async updateAdminBiometric(id: number, data: Partial<InsertAdminBiometric>): Promise<AdminBiometric> {
    const biometric = this.adminBiometrics.get(id);
    if (!biometric) throw new Error(`Admin biometric not found: ${id}`);

    const updatedBiometric: AdminBiometric = {
      ...biometric,
      ...data,
      updatedAt: new Date()
    };
    this.adminBiometrics.set(id, updatedBiometric);
    return updatedBiometric;
  }

  async verifyBiometric(userId: number, fingerprintHash: string): Promise<boolean> {
    const biometric = await this.getAdminBiometricByUserId(userId);
    if (!biometric) return false;
    if (!biometric.isEnabled) return false;

    const isMatch = biometric.fingerprintHash === fingerprintHash;
    if (isMatch) {
      // Update last verified timestamp
      await this.updateAdminBiometric(biometric.id, {
        lastVerified: new Date()
      });
    }

    return isMatch;
  }

  // System Health methods
  async getSystemHealth(limit: number = 24): Promise<SystemHealth[]> {
    return Array.from(this.systemHealth.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  async createSystemHealthMetric(metric: InsertSystemHealth): Promise<SystemHealth> {
    const id = this.systemHealthCurrentId++;
    const now = new Date();
    const newMetric: SystemHealth = {
      ...metric,
      id,
      timestamp: now
    };
    this.systemHealth.set(id, newMetric);
    return newMetric;
  }

  async getLatestSystemHealth(): Promise<SystemHealth | undefined> {
    return Array.from(this.systemHealth.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];
  }

  // Financial Summary methods
  async getFinancialSummary(id: number): Promise<FinancialSummary | undefined> {
    return this.financialSummaries.get(id);
  }

  async getFinancialSummaryByMonth(month: number, year: number): Promise<FinancialSummary | undefined> {
    return Array.from(this.financialSummaries.values())
      .find(summary => summary.month === month && summary.year === year);
  }

  async getFinancialSummaries(limit: number = 12): Promise<FinancialSummary[]> {
    return Array.from(this.financialSummaries.values())
      .sort((a, b) => {
        if (a.year !== b.year) return b.year - a.year;
        return b.month - a.month;
      })
      .slice(0, limit);
  }

  async createFinancialSummary(summary: InsertFinancialSummary): Promise<FinancialSummary> {
    const id = this.financialSummaryCurrentId++;
    const now = new Date();
    const newSummary: FinancialSummary = {
      ...summary,
      id,
      createdAt: now,
      updatedAt: now
    };
    this.financialSummaries.set(id, newSummary);
    return newSummary;
  }

  async updateFinancialSummary(id: number, data: Partial<InsertFinancialSummary>): Promise<FinancialSummary> {
    const summary = this.financialSummaries.get(id);
    if (!summary) throw new Error(`Financial summary not found: ${id}`);

    const updatedSummary: FinancialSummary = {
      ...summary,
      ...data,
      updatedAt: new Date()
    };
    this.financialSummaries.set(id, updatedSummary);
    return updatedSummary;
  }

  async getAnnualFinancialSummary(year: number): Promise<any> {
    const summaries = Array.from(this.financialSummaries.values())
      .filter(summary => summary.year === year);

    if (summaries.length === 0) {
      return {
        year,
        totalRevenue: 0,
        totalFees: 0,
        totalMerchantPayouts: 0,
        orderCount: 0,
        monthlyData: []
      };
    }

    const totalRevenue = summaries.reduce((sum, s) => sum + Number(s.totalRevenue), 0);
    const totalFees = summaries.reduce((sum, s) => sum + Number(s.totalFees), 0);
    const totalMerchantPayouts = summaries.reduce((sum, s) => sum + Number(s.totalMerchantPayouts), 0);
    const orderCount = summaries.reduce((sum, s) => sum + Number(s.orderCount), 0);

    return {
      year,
      totalRevenue,
      totalFees,
      totalMerchantPayouts,
      orderCount,
      monthlyData: summaries.sort((a, b) => a.month - b.month)
    };
  }

  // Business Media Gallery methods
  async getBusinessMedia(id: number): Promise<BusinessMedia | undefined> {
    return this.businessMedia.get(id);
  }

  async getBusinessMediaByBusiness(businessId: number): Promise<BusinessMedia[]> {
    return Array.from(this.businessMedia.values())
      .filter(media => media.businessId === businessId)
      .sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999));
  }

  async getBusinessMediaCount(businessId: number): Promise<number> {
    return Array.from(this.businessMedia.values())
      .filter(media => media.businessId === businessId)
      .length;
  }

  async createBusinessMedia(media: InsertBusinessMedia): Promise<BusinessMedia> {
    const id = this.businessMediaCurrentId++;
    const now = new Date();

    // Check if media limit exceeded (max 20 images per business)
    const mediaCount = await this.getBusinessMediaCount(media.businessId);
    if (mediaCount >= 20) {
      throw new Error(`Media limit exceeded for business: ${media.businessId}. Maximum 20 images allowed.`);
    }

    const newMedia: BusinessMedia = {
      ...media,
      id,
      createdAt: now,
      updatedAt: now,
      status: 'PENDING',
      displayOrder: media.displayOrder || 999
    };

    this.businessMedia.set(id, newMedia);
    return newMedia;
  }

  async updateBusinessMedia(id: number, data: Partial<InsertBusinessMedia>): Promise<BusinessMedia> {
    const media = await this.getBusinessMedia(id);
    if (!media) throw new Error(`Business media not found: ${id}`);

    const updatedMedia: BusinessMedia = {
      ...media,
      ...data,
      updatedAt: new Date()
    };

    this.businessMedia.set(id, updatedMedia);
    return updatedMedia;
  }

  async updateBusinessMediaStatus(id: number, status: string): Promise<BusinessMedia> {
    const media = await this.getBusinessMedia(id);
    if (!media) throw new Error(`Business media not found: ${id}`);

    const updatedMedia: BusinessMedia = {
      ...media,
      status: status as any, // type assertion to handle the string to enum conversion
      updatedAt: new Date()
    };

    this.businessMedia.set(id, updatedMedia);
    return updatedMedia;
  }

  async updateBusinessMediaOrder(mediaIds: number[], businessId: number): Promise<void> {
    // Validate all media belongs to the business
    for (const id of mediaIds) {
      const media = await this.getBusinessMedia(id);
      if (!media) throw new Error(`Business media not found: ${id}`);
      if (media.businessId !== businessId) throw new Error(`Media ${id} does not belong to business ${businessId}`);
    }

    // Update display order based on the array index
    mediaIds.forEach((id, index) => {
      const media = this.businessMedia.get(id);
      if (media) {
        this.businessMedia.set(id, {
          ...media,
          displayOrder: index,
          updatedAt: new Date()
        });
      }
    });
  }

  async deleteBusinessMedia(id: number): Promise<void> {
    if (!this.businessMedia.has(id)) throw new Error(`Business media not found: ${id}`);
    this.businessMedia.delete(id);
  }

  // Menu Category methods
  async getMenuCategory(id: number): Promise<MenuCategory | undefined> {
    return this.menuCategories.get(id);
  }

  async getMenuCategoriesByBusiness(businessId: number): Promise<MenuCategory[]> {
    return Array.from(this.menuCategories.values())
      .filter(category => category.businessId === businessId)
      .sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999));
  }

  async createMenuCategory(category: InsertMenuCategory): Promise<MenuCategory> {
    const id = this.menuCategoryCurrentId++;
    const now = new Date();

    const newCategory: MenuCategory = {
      ...category,
      id,
      createdAt: now,
      updatedAt: now,
      displayOrder: category.displayOrder || 999
    };

    this.menuCategories.set(id, newCategory);
    return newCategory;
  }

  async updateMenuCategory(id: number, data: Partial<InsertMenuCategory>): Promise<MenuCategory> {
    const category = await this.getMenuCategory(id);
    if (!category) throw new Error(`Menu category not found: ${id}`);

    const updatedCategory: MenuCategory = {
      ...category,
      ...data,
      updatedAt: new Date()
    };

    this.menuCategories.set(id, updatedCategory);
    return updatedCategory;
  }

  async updateMenuCategoryOrder(categoryIds: number[], businessId: number): Promise<void> {
    // Validate all categories belong to the business
    for (const id of categoryIds) {
      const category = await this.getMenuCategory(id);
      if (!category) throw new Error(`Menu category not found: ${id}`);
      if (category.businessId !== businessId) throw new Error(`Category ${id} does not belong to business ${businessId}`);
    }

    // Update display order based on the array index
    categoryIds.forEach((id, index) => {
      const category = this.menuCategories.get(id);
      if (category) {
        this.menuCategories.set(id, {
          ...category,
          displayOrder: index,
          updatedAt: new Date()
        });
      }
    });
  }

  async deleteMenuCategory(id: number): Promise<void> {
    if (!this.menuCategories.has(id)) throw new Error(`Menu category not found: ${id}`);

    // Check if there are menu items linked to this category
    const hasItems = Array.from(this.menuItems.values()).some(item => item.categoryId === id);
    if (hasItems) {
      throw new Error(`Cannot delete category with existing menu items. Delete items first.`);
    }

    this.menuCategories.delete(id);
  }

  // Menu Item methods
  async getMenuItem(id: number): Promise<MenuItem | undefined> {
    return this.menuItems.get(id);
  }

  async getMenuItemsByCategory(categoryId: number): Promise<MenuItem[]> {
    return Array.from(this.menuItems.values())
      .filter(item => item.categoryId === categoryId)
      .sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999));
  }

  async getMenuItemsByBusiness(businessId: number): Promise<MenuItem[]> {
    return Array.from(this.menuItems.values())
      .filter(item => item.businessId === businessId)
      .sort((a, b) => {
        // First sort by category order
        const categoryA = this.menuCategories.get(a.categoryId);
        const categoryB = this.menuCategories.get(b.categoryId);

        const catOrderA = categoryA?.displayOrder || 999;
        const catOrderB = categoryB?.displayOrder || 999;

        if (catOrderA !== catOrderB) {
          return catOrderA - catOrderB;
        }

        // Then by item order within category
        return (a.displayOrder || 999) - (b.displayOrder || 999);
      });
  }

  async getAvailableMenuItemsByBusiness(businessId: number): Promise<MenuItem[]> {
    return (await this.getMenuItemsByBusiness(businessId))
      .filter(item => item.isAvailable);
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const id = this.menuItemCurrentId++;
    const now = new Date();

    // Validate category exists and belongs to the business
    const category = await this.getMenuCategory(item.categoryId);
    if (!category) throw new Error(`Menu category not found: ${item.categoryId}`);
    if (category.businessId !== item.businessId) {
      throw new Error(`Menu category belongs to a different business`);
    }

    const newItem: MenuItem = {
      ...item,
      id,
      createdAt: now,
      updatedAt: now,
      isAvailable: item.isAvailable ?? true,
      displayOrder: item.displayOrder || 999
    };

    this.menuItems.set(id, newItem);
    return newItem;
  }

  async updateMenuItem(id: number, data: Partial<InsertMenuItem>): Promise<MenuItem> {
    const item = await this.getMenuItem(id);
    if (!item) throw new Error(`Menu item not found: ${id}`);

    // Validate category if it's changing
    if (data.categoryId && data.categoryId !== item.categoryId) {
      const category = await this.getMenuCategory(data.categoryId);
      if (!category) throw new Error(`Menu category not found: ${data.categoryId}`);
      if (category.businessId !== item.businessId) {
        throw new Error(`Menu category belongs to a different business`);
      }
    }

    const updatedItem: MenuItem = {
      ...item,
      ...data,
      updatedAt: new Date()
    };

    this.menuItems.set(id, updatedItem);
    return updatedItem;
  }

  async updateMenuItemAvailability(id: number, isAvailable: boolean): Promise<MenuItem> {
    const item = await this.getMenuItem(id);
    if (!item) throw newError(`Menu item not found: ${id}`);

    const updatedItem: MenuItem = {
      ...item,
      isAvailable,
      updatedAt: new Date()
    };

    this.menuItems.set(id, updatedItem);
    return updatedItem;
  }

  async updateMenuItemOrder(itemIds: number[], categoryId: number): Promise<void> {
    // Validate all items belong to the category
    for (const id of itemIds) {
      const item = await this.getMenuItem(id);
      if (!item) throw new Error(`Menu item not found: ${id}`);
      if (item.categoryId !== categoryId) throw new Error(`Item ${id} does not belong to category ${categoryId}`);
    }

    // Update display order based on the array index
    itemIds.forEach((id, index) => {
      const item = this.menuItems.get(id);
      if (item) {
        this.menuItems.set(id, {
          ...item,
          displayOrder: index,
          updatedAt: new Date()
        });
      }
    });
  }

  async deleteMenuItem(id: number): Promise<void> {
    if (!this.menuItems.has(id)) throw new Error(`Menu item not found: ${id}`);

    // Delete any associated dietary tags
    Array.from(this.menuItemDietaryTags.values())
      .filter(tag => tag.menuItemId === id)
      .forEach(tag => this.menuItemDietaryTags.delete(tag.id));

    this.menuItems.delete(id);
  }

  // Menu Item Dietary Tag methods
  async getMenuItemDietaryTags(menuItemId: number): Promise<MenuItemDietaryTag[]> {
    return Array.from(this.menuItemDietaryTags.values())
      .filter(tag => tag.menuItemId === menuItemId);
  }

  async createMenuItemDietaryTag(tag: InsertMenuItemDietaryTag): Promise<MenuItemDietaryTag> {
    const id = this.menuItemDietaryTagCurrentId++;
    const now = new Date();

    // Validate menu item exists
    const item = await this.getMenuItem(tag.menuItemId);
    if (!item) throw new Error(`Menu item not found: ${tag.menuItemId}`);

    // Check if tag already exists
    const existingTag = Array.from(this.menuItemDietaryTags.values()).find(
      t => t.menuItemId === tag.menuItemId && t.tag === tag.tag
    );

    if (existingTag) {
      return existingTag; // Return existing tag instead of creating duplicate
    }

    const newTag: MenuItemDietaryTag = {
      ...tag,
      id,
      createdAt: now
    };

    this.menuItemDietaryTags.set(id, newTag);
    return newTag;
  }

  async deleteMenuItemDietaryTag(menuItemId: number, tag: string): Promise<void> {
    const dietaryTag = Array.from(this.menuItemDietaryTags.entries()).find(
      ([_, t]) => t.menuItemId === menuItemId && t.tag === tag
    );

    if (dietaryTag) {
      this.menuItemDietaryTags.delete(dietaryTag[0]);
    }
  }

  // PDF Menu methods
  async getPdfMenu(id: number): Promise<PdfMenu | undefined> {
    return this.pdfMenus.get(id);
  }

  async getPdfMenusByBusiness(businessId: number): Promise<PdfMenu[]> {
    return Array.from(this.pdfMenus.values())
      .filter(menu => menu.businessId === businessId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getActivePdfMenu(businessId: number): Promise<PdfMenu | undefined> {
    return Array.from(this.pdfMenus.values())
      .filter(menu => menu.businessId === businessId && menu.isActive)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  }

  async createPdfMenu(menu: InsertPdfMenu): Promise<PdfMenu> {
    const id = this.pdfMenuCurrentId++;
    const now = new Date();

    // If setting this menu as active, deactivate all other menus
    if (menu.isActive) {
      await this.deactivateAllPdfMenus(menu.businessId);
    }

    const newMenu: PdfMenu = {
      ...menu,
      id,
      createdAt: now,
      updatedAt: now,
      downloads: 0,
      status: 'PENDING',
      scanStatus: null
    };

    this.pdfMenus.set(id, newMenu);
    return newMenu;
  }

  async updatePdfMenu(id: number, data: Partial<InsertPdfMenu>): Promise<PdfMenu> {
    const menu = await this.getPdfMenu(id);
    if (!menu) throw new Error(`PDF menu not found: ${id}`);

    // If setting this menu as active, deactivate all other menus
    if (data.isActive && !menu.isActive) {
      await this.deactivateAllPdfMenus(menu.businessId);
    }

    const updatedMenu: PdfMenu = {
      ...menu,
      ...data,
      updatedAt: new Date()
    };

    this.pdfMenus.set(id, updatedMenu);
    return updatedMenu;
  }

  async setActivePdfMenu(id: number, businessId: number): Promise<void> {
    const menu = await this.getPdfMenu(id);
    if (!menu) throw new Error(`PDF menu not found: ${id}`);

    if (menu.businessId !== businessId) {
      throw new Error(`PDF menu ${id} does not belong to business ${businessId}`);
    }

    // Deactivate all other menus
    await this.deactivateAllPdfMenus(businessId);

    // Set this menu as active
    this.pdfMenus.set(id, {
      ...menu,
      isActive: true,
      updatedAt: new Date()
    });
  }

  private async deactivateAllPdfMenus(businessId: number): Promise<void> {
    const activeMenus = Array.from(this.pdfMenus.values())
      .filter(menu => menu.businessId === businessId && menu.isActive);

    for (const menu of activeMenus) {
      this.pdfMenus.set(menu.id, {
        ...menu,
        isActive: false,
        updatedAt: new Date()
      });
    }
  }

  async updatePdfMenuStatus(id: number, status: string): Promise<PdfMenu> {
    const menu = await this.getPdfMenu(id);
    if (!menu) throw new Error(`PDF menu not found: ${id}`);

    const updatedMenu: PdfMenu = {
      ...menu,
      status: status as any, // type assertion to handle the string to enum conversion
      updatedAt: new Date()
    };

    this.pdfMenus.set(id, updatedMenu);
    return updatedMenu;
  }

  async updatePdfMenuScanStatus(id: number, scanStatus: string): Promise<PdfMenu> {
    const menu = await this.getPdfMenu(id);
    if (!menu) throw new Error(`PDF menu not found: ${id}`);

    const updatedMenu: PdfMenu = {
      ...menu,
      scanStatus,
      updatedAt: new Date()
    };

    this.pdfMenus.set(id, updatedMenu);
    return updatedMenu;
  }

  async incrementPdfDownloads(id: number): Promise<void> {
    const menu = await this.getPdfMenu(id);
    if (!menu) throw new Error(`PDF menu not found: ${id}`);

    const updatedMenu: PdfMenu = {
      ...menu,
      downloads: (menu.downloads || 0) + 1,
      updatedAt: new Date()
    };

    this.pdfMenus.set(id, updatedMenu);

    // Also record analytics for this download
    await this.logMediaInteraction(id, 'PDF', 'DOWNLOAD');
  }

  async deletePdfMenu(id: number): Promise<void> {
    if (!this.pdfMenus.has(id)) throw new Error(`PDF menu not found: ${id}`);
    this.pdfMenus.delete(id);
  }

  // Media Analytics methods
  private async logMediaInteraction(mediaId: number, mediaType: string, action: string): Promise<void> {
    const id = this.mediaAnalyticsCurrentId++;
    const now = new Date();

    const analytic: MediaAnalytic = {
      id,
      mediaId,
      mediaType: mediaType as any,
      action,
      timestamp: now
    };

    this.mediaAnalytics.set(id, analytic);
  }

  async getMediaAnalytics(mediaId: number): Promise<MediaAnalytic[]> {
    return Array.from(this.mediaAnalytics.values())
      .filter(analytic => analytic.mediaId === mediaId && analytic.mediaType === 'IMAGE')
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async getPdfAnalytics(pdfId: number): Promise<MediaAnalytic[]> {
    return Array.from(this.mediaAnalytics.values())
      .filter(analytic => analytic.mediaId === pdfId && analytic.mediaType === 'PDF')
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async incrementMediaViews(mediaId: number): Promise<void> {
    // Check if media exists
    const media = await this.getBusinessMedia(mediaId);
    if (!media) throw new Error(`Business media not found: ${mediaId}`);

    // Log the view interaction
    await this.logMediaInteraction(mediaId, 'IMAGE', 'VIEW');
  }

  async incrementMediaDownloads(mediaId: number): Promise<void> {
    // Check if media exists
    const media = await this.getBusinessMedia(mediaId);
    if (!media) throw new Error(`Business media not found: ${mediaId}`);

    // Log the download interaction
    await this.logMediaInteraction(mediaId, 'IMAGE', 'DOWNLOAD');
  }

  async incrementMediaShares(mediaId: number): Promise<void> {
    // Check if media exists
    const media = await this.getBusinessMedia(mediaId);
    if (!media) throw new Error(`Business media not found: ${mediaId}`);

    // Log the share interaction
    await this.logMediaInteraction(mediaId, 'IMAGE', 'SHARE');
  }

  async incrementPdfViews(pdfId: number): Promise<void> {
    // Check if PDF exists
    const pdf = await this.getPdfMenu(pdfId);
    if (!pdf) throw new Error(`PDF menu not found: ${pdfId}`);

    // Log the view interaction
    await this.logMediaInteraction(pdfId, 'PDF', 'VIEW');
  }

  async getBusinessMediaAnalytics(businessId: number): Promise<any[]> {
    // Get all media for this business
    const images = await this.getBusinessMediaByBusiness(businessId);
    const pdfMenus = await this.getPdfMenusByBusiness(businessId);

    // Gather all media IDs
    const mediaIds = [
      ...images.map(img => ({ id: img.id, type: 'IMAGE' })),
      ...pdfMenus.map(pdf => ({ id: pdf.id, type: 'PDF' }))
    ];

    // Get analytics for each media item
    const analytics = [];

    for (const { id, type } of mediaIds) {
      // Count views, shares, and other interactions
      const mediaActions = Array.from(this.mediaAnalytics.values())
        .filter(a => a.mediaId === id && a.mediaType === type);

      const views = mediaActions.filter(a => a.action === 'VIEW').length;
      const downloads = mediaActions.filter(a => a.action === 'DOWNLOAD').length;
      const shares = mediaActions.filter(a => a.action === 'SHARE').length;

      // Get the media item details
      let mediaItem;
      let title = '';

      if (type === 'IMAGE') {
        mediaItem = await this.getBusinessMedia(id);
        title = mediaItem?.title || `Image ${id}`;
      } else if (type === 'PDF') {
        mediaItem = await this.getPdfMenu(id);
        title = mediaItem?.title || `PDF Menu ${id}`;
      }

      analytics.push({
        id,
        type,
        title,
        views,
        downloads,
        shares,
        totalInteractions: views + downloads + shares,
        createdAt: mediaItem?.createdAt
      });
    }

    // Sort by total interactions (descending)
    return analytics.sort((a, b) => b.totalInteractions - a.totalInteractions);
  }

  // Superadmin Analytics Methods
  async getPlatformAnalytics(startDate: Date, endDate: Date): Promise<PlatformAnalytic[]> {
    return Array.from(this.platformAnalytics.values())
      .filter(analytic => 
        analytic.date >= startDate && 
        analytic.date <= endDate
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getLatestPlatformAnalytics(): Promise<PlatformAnalytic | undefined> {
    const analytics = Array.from(this.platformAnalytics.values());
    if (analytics.length === 0) return undefined;

    return analytics.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  }

  async createPlatformAnalytics(analytics: InsertPlatformAnalytic): Promise<PlatformAnalytic> {
    const id = this.platformAnalyticCurrentId++;
    const now = new Date();

    const newAnalytic: PlatformAnalytic = {
      id,
      ...analytics,
      createdAt: now,
      updatedAt: now
    };

    this.platformAnalytics.set(id, newAnalytic);
    return newAnalytic;
  }

  async updatePlatformAnalytics(id: number, data: Partial<InsertPlatformAnalytic>): Promise<PlatformAnalytic> {
    const analytic = this.platformAnalytics.get(id);
    if (!analytic) throw new Error(`Platform analytic not found: ${id}`);

    const updatedAnalytic: PlatformAnalytic = {
      ...analytic,
      ...data,
      updatedAt: new Date()
    };

    this.platformAnalytics.set(id, updatedAnalytic);
    return updatedAnalytic;
  }

  async getBestsellersReport(startDate: Date, endDate: Date): Promise<any> {
    // Collect order items during the date range to determine bestsellers
    const orders = Array.from(this.orders.values())
      .filter(order => 
        order.createdAt >= startDate && 
        order.createdAt <= endDate &&
        order.status === 'COMPLETED'
      );

    // Track bestsellers
    const productCounts = new Map<number, { count: number, revenue: number, name: string, businessId: number }>();

    // Process all orders
    for (const order of orders) {
      if (order.items) {
        for (const item of order.items) {
          const menuItem = await this.getMenuItem(item.menuItemId);
          if (menuItem) {
            // Count total sales per product
            const current = productCounts.get(item.menuItemId) || { 
              count: 0, 
              revenue: 0, 
              name: menuItem.name,
              businessId: menuItem.businessId
            };

            current.count += item.quantity;
            current.revenue += item.price * item.quantity;
            productCounts.set(item.menuItemId, current);
          }
        }
      }
    }

    // Convert to array and sort by count (highest first)
    const bestsellers = Array.from(productCounts.entries())
      .map(([id, data]) => ({
        id,
        name: data.name,
        businessId: data.businessId,
        totalSold: data.count,
        totalRevenue: data.revenue
      }))
      .sort((a, b) => b.totalSold - a.totalSold);

    return {
      startDate,
      endDate,
      bestsellers,
      totalOrders: orders.length
    };
  }

  async getTrendingProductsReport(limit: number = 20): Promise<any> {
    // Calculate trending products based on recent order growth
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    // Get orders from last week
    const lastWeekOrders = Array.from(this.orders.values())
      .filter(order => 
        order.createdAt >= oneWeekAgo && 
        order.createdAt <= now &&
        order.status === 'COMPLETED'
      );

    // Get orders from the week before
    const previousWeekOrders = Array.from(this.orders.values())
      .filter(order => 
        order.createdAt >= twoWeeksAgo && 
        order.createdAt < oneWeekAgo &&
        order.status === 'COMPLETED'
      );

    // Count product sales for both periods
    const lastWeekCounts = new Map<number, number>();
    const previousWeekCounts = new Map<number, number>();
    const productInfo = new Map<number, { name: string, businessId: number }>();

    // Process last week orders
    for (const order of lastWeekOrders) {
      if (order.items) {
        for (const item of order.items) {
          const menuItem = await this.getMenuItem(item.menuItemId);
          if (menuItem) {
            lastWeekCounts.set(
              item.menuItemId, 
              (lastWeekCounts.get(item.menuItemId) || 0) + item.quantity
            );

            if (!productInfo.has(item.menuItemId)) {
              productInfo.set(item.menuItemId, {
                name: menuItem.name,
                businessId: menuItem.businessId
              });
            }
          }
        }
      }
    }

    // Process previous week orders
    for (const order of previousWeekOrders) {
      if (order.items) {
        for (const item of order.items) {
          const menuItem = await this.getMenuItem(item.menuItemId);
          if (menuItem) {
            previousWeekCounts.set(
              item.menuItemId, 
              (previousWeekCounts.get(item.menuItemId) || 0) + item.quantity
            );

            if (!productInfo.has(item.menuItemId)) {
              productInfo.set(item.menuItemId, {
                name: menuItem.name,
                businessId: menuItem.businessId
              });
            }
          }
        }
      }
    }

    // Calculate trending score (growth rate)
    const trendingProducts = Array.from(lastWeekCounts.entries())
      .map(([id, lastWeekCount]) => {
        const previousWeekCount = previousWeekCounts.get(id) || 0;
        const growthRate = previousWeekCount > 0 
          ? (lastWeekCount - previousWeekCount) / previousWeekCount 
          : lastWeekCount > 0 ? 1 : 0; // New products get 100% growth rate

        const info = productInfo.get(id) || { name: 'Unknown', businessId: 0 };

        return {
          id,
          name: info.name,
          businessId: info.businessId,
          lastWeekSales: lastWeekCount,
          previousWeekSales: previousWeekCount,
          growthRate: growthRate,
          growthPercentage: Math.round(growthRate * 100)
        };
      })
      .sort((a, b) => b.growthRate - a.growthRate)
      .slice(0, limit);

    return {
      period: {
        current: { start: oneWeekAgo, end: now },
        previous: { start: twoWeeksAgo, end: oneWeekAgo }
      },
      trendingProducts
    };
  }

  async getMerchantPerformanceReport(startDate: Date, endDate: Date, limit: number = 20): Promise<any> {
    // Get all businesses
    const businesses = Array.from(this.businesses.values());

    // Get completed orders in date range
    const orders = Array.from(this.orders.values())
      .filter(order => 
        order.createdAt >= startDate && 
        order.createdAt <= endDate &&
        order.status === 'COMPLETED'
      );

    // Get payments in date range
    const payments = Array.from(this.payments.values())
      .filter(payment => 
        payment.createdAt >= startDate && 
        payment.createdAt <= endDate &&
        payment.status === 'COMPLETED'
      );

    // Calculate performance metrics for each business
    const merchantPerformance = businesses.map(business => {
      // Get orders for this business
      const businessOrders = orders.filter(order => order.businessId === business.id);

      // Get payments for this business
      const businessPayments = payments.filter(payment => 
        // Find orders with this business ID
        businessOrders.find(order => order.id === payment.orderId) !== undefined
      );

      // Calculate performance metrics
      const totalOrders = businessOrders.length;
      const totalRevenue = businessPayments.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
      const platformFees = businessPayments.reduce((sum, payment) => sum + parseFloat(payment.fee as string), 0);
      const merchantEarnings = totalRevenue - platformFees;

      // Get reviews for this business in this period
      const businessReviews = Array.from(this.reviews.values())
        .filter(review => 
          review.businessId === business.id &&
          review.createdAt >= startDate &&
          review.createdAt <= endDate
        );

      const reviewCount = businessReviews.length;
      const avgRating = reviewCount > 0 
        ? businessReviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount 
        : 0;

      return {
        id: business.id,
        name: business.name,
        type: business.businessType,
        totalOrders,
        totalRevenue,
        platformFees,
        merchantEarnings,
        avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
        reviewCount,
        avgRating
      };
    })
    .filter(merchant => merchant.totalOrders > 0) // Only include merchants with orders
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, limit);

    return {
      period: { start: startDate, end: endDate },
      merchantPerformance,
      totalMerchants: merchantPerformance.length,
      totalRevenue: merchantPerformance.reduce((sum, merchant) => sum + merchant.totalRevenue, 0),
      totalPlatformFees: merchantPerformance.reduce((sum, merchant) => sum + merchant.platformFees, 0)
    };
  }

  // Superadmin Payment Analytics Methods
  async getPaymentAnalytics(startDate: Date, endDate: Date): Promise<PaymentAnalytic[]> {
    return Array.from(this.paymentAnalytics.values())
      .filter(analytic => 
        analytic.date >= startDate && 
        analytic.date <= endDate
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getLatestPaymentAnalytics(): Promise<PaymentAnalytic | undefined> {
    const analytics = Array.from(this.paymentAnalytics.values());
    if (analytics.length === 0) return undefined;

    return analytics.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  }

  async createPaymentAnalytics(analytics: InsertPaymentAnalytic): Promise<PaymentAnalytic> {
    const id = this.paymentAnalyticCurrentId++;
    const now = new Date();

    const newAnalytic: PaymentAnalytic = {
      id,
      ...analytics,
      createdAt: now,
      updatedAt: now
    };

    this.paymentAnalytics.set(id, newAnalytic);
    return newAnalytic;
  }

  async updatePaymentAnalytics(id: number, data: Partial<InsertPaymentAnalytic>): Promise<PaymentAnalytic> {
    const analytic = this.paymentAnalytics.get(id);
    if (!analytic) throw new Error(`Payment analytic not found: ${id}`);

    const updatedAnalytic: PaymentAnalytic = {
      ...analytic,
      ...data,
      updatedAt: new Date()
    };

    this.paymentAnalytics.set(id, updatedAnalytic);
    return updatedAnalytic;
  }

  async getPaymentMethodBreakdown(): Promise<any> {
    // Get all payments
    const payments = Array.from(this.payments.values())
      .filter(payment => payment.status === 'COMPLETED');

    // Calculate payment method breakdown
    const methodCounts = {
      creditCard: 0,
      debitCard: 0,
      wallet: 0,
      mobilePayment: 0,
      bankTransfer: 0,
      other: 0
    };

    const methodAmounts = {
      creditCard: 0,
      debitCard: 0,
      wallet: 0,
      mobilePayment: 0,
      bankTransfer: 0,
      other: 0
    };

    for (const payment of payments) {
      const amount = parseFloat(payment.amount as string);

      switch (payment.paymentMethod) {
        case 'CREDIT_CARD':
          methodCounts.creditCard++;
          methodAmounts.creditCard += amount;
          break;
        case 'DEBIT_CARD':
          methodCounts.debitCard++;
          methodAmounts.debitCard += amount;
          break;
        case 'WALLET':
          methodCounts.wallet++;
          methodAmounts.wallet += amount;
          break;
        case 'MOBILE_PAYMENT':
          methodCounts.mobilePayment++;
          methodAmounts.mobilePayment += amount;
          break;
        case 'BANK_TRANSFER':
          methodCounts.bankTransfer++;
          methodAmounts.bankTransfer += amount;
          break;
        default:
          methodCounts.other++;
          methodAmounts.other += amount;
      }
    }

    const totalCount = Object.values(methodCounts).reduce((sum, count) => sum + count, 0);
    const totalAmount = Object.values(methodAmounts).reduce((sum, amount) => sum + amount, 0);

    // Calculate percentages
    const result = {
      byCount: {},
      byAmount: {},
      totalCount,
      totalAmount
    };

    if (totalCount > 0) {
      result.byCount = {
        creditCard: { count: methodCounts.creditCard, percentage: (methodCounts.creditCard / totalCount * 100).toFixed(2) },
        debitCard: { count: methodCounts.debitCard, percentage: (methodCounts.debitCard / totalCount * 100).toFixed(2) },
        wallet: { count: methodCounts.wallet, percentage: (methodCounts.wallet / totalCount * 100).toFixed(2) },
        mobilePayment: { count: methodCounts.mobilePayment, percentage: (methodCounts.mobilePayment / totalCount * 100).toFixed(2) },
        bankTransfer: { count: methodCounts.bankTransfer, percentage: (methodCounts.bankTransfer / totalCount * 100).toFixed(2) },
        other: { count: methodCounts.other, percentage: (methodCounts.other / totalCount * 100).toFixed(2) }
      };
    }

    if (totalAmount > 0) {
      result.byAmount = {
        creditCard: { amount: methodAmounts.creditCard, percentage: (methodAmounts.creditCard / totalAmount * 100).toFixed(2) },
        debitCard: { amount: methodAmounts.debitCard, percentage: (methodAmounts.debitCard / totalAmount * 100).toFixed(2) },
        wallet: { amount: methodAmounts.wallet, percentage: (methodAmounts.wallet / totalAmount * 100).toFixed(2) },
        mobilePayment: { amount: methodAmounts.mobilePayment, percentage: (methodAmounts.mobilePayment / totalAmount * 100).toFixed(2) },
        bankTransfer: { amount: methodAmounts.bankTransfer, percentage: (methodAmounts.bankTransfer / totalAmount * 100).toFixed(2) },
        other: { amount: methodAmounts.other, percentage: (methodAmounts.other / totalAmount * 100).toFixed(2) }
      };
    }

    return result;
  }

  async getSubscriptionRevenue(year: number): Promise<any> {
    // Get all users with subscription data
    const users = Array.from(this.users.values())
      .filter(user => user.stripeSubscriptionId !== null && user.stripeSubscriptionId !== undefined);

    // Get all subscription payments in the specified year
    const startDate = new Date(year, 0, 1); // January 1st of the specified year
    const endDate = new Date(year + 1, 0, 1); // January 1st of the next year

    // Payments with subscription type
    const subscriptionPayments = Array.from(this.payments.values())
      .filter(payment => 
        payment.createdAt >= startDate &&
        payment.createdAt < endDate &&
        payment.paymentType === 'SUBSCRIPTION' &&
        payment.status === 'COMPLETED'
      );

    // Group payments by month
    const monthlyRevenue = Array(12).fill(0);
    const monthlyCount = Array(12).fill(0);

    for (const payment of subscriptionPayments) {
      const month = payment.createdAt.getMonth();
      monthlyRevenue[month] += parseFloat(payment.amount as string);
      monthlyCount[month]++;
    }

    // Format the monthly data
    const monthlyData = monthlyRevenue.map((revenue, index) => ({
      month: index + 1,
      monthName: new Date(year, index, 1).toLocaleString('default', { month: 'long' }),
      revenue,
      count: monthlyCount[index],
      avgSubscriptionValue: monthlyCount[index] > 0 ? revenue / monthlyCount[index] : 0
    }));

    return {
      year,
      monthlyData,
      totalRevenue: monthlyRevenue.reduce((sum, revenue) => sum + revenue, 0),
      totalSubscriptions: monthlyCount.reduce((sum, count) => sum + count, 0),
      activeSubscribers: users.length
    };
  }

  async getTransactionReport(startDate: Date, endDate: Date): Promise<any> {
    // Get payments in date range
    const payments = Array.from(this.payments.values())
      .filter(payment => 
        payment.createdAt >= startDate && 
        payment.createdAt <= endDate
      );

    // Categorize payments
    const completed = payments.filter(payment => payment.status === 'COMPLETED');
    const pending = payments.filter(payment => payment.status === 'PENDING');
    const failed = payments.filter(payment => payment.status === 'FAILED');
    const refunded = payments.filter(payment => payment.status === 'REFUNDED');

    // Calculate totals
    const totalCompleted = completed.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalPending = pending.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalFailed = failed.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalRefunded = refunded.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);

    const platformFees = completed.reduce((sum, payment) => sum + parseFloat(payment.fee as string), 0);
    const netRevenue = totalCompleted - totalRefunded;

    // Calculate daily transaction data
    const dailyData = [];
    let currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dayStart = new Date(currentDate);
      const dayEnd = new Date(currentDate);
      dayEnd.setDate(dayEnd.getDate() + 1);

      const dayPayments = payments.filter(payment => 
        payment.createdAt >= dayStart && 
        payment.createdAt < dayEnd
      );

      const dayCompleted = dayPayments
        .filter(payment => payment.status === 'COMPLETED')
        .reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);

      dailyData.push({
        date: new Date(currentDate),
        totalTransactions: dayPayments.length,
        completedAmount: dayCompleted,
        failedCount: dayPayments.filter(payment => payment.status === 'FAILED').length
      });

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return {
      period: { start: startDate, end: endDate },
      transactionCounts: {
        total: payments.length,
        completed: completed.length,
        pending: pending.length,
        failed: failed.length,
        refunded: refunded.length
      },
      amounts: {
        totalProcessed: totalCompleted + totalPending,
        totalCompleted,
        totalPending,
        totalFailed,
        totalRefunded,
        platformFees,
        netRevenue
      },
      successRate: payments.length > 0 ? completed.length / payments.length * 100 : 0,
      failureRate: payments.length > 0 ? failed.length / payments.length * 100 : 0,
      dailyData
    };
  }

  async getDisputeReport(startDate: Date, endDate: Date): Promise<any> {
    // In a real implementation, this would track payment disputes
    // For this implementation, we'll return a placeholder report
    return {
      period: { start: startDate, end: endDate },
      totalDisputes: 0,
      resolvedDisputes: 0,
      disputeRate: 0,
      amountDisputed: 0,
      amountRefunded: 0,
      disputes: []
    };
  }

  // Business Story methods
  async getBusinessStories(businessId: number): Promise<BusinessStory[]> {
    const stories = Array.from(this.businessStories.values())
      .filter(story => story.businessId === businessId)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    return stories;
  }

  async getBusinessStory(storyId: number): Promise<BusinessStory | undefined> {
    return this.businessStories.get(storyId);
  }

  async createBusinessStory(story: InsertBusinessStory): Promise<BusinessStory> {
    const id = this.businessStoryCurrentId++;
    const now = new Date();
    
    // Set displayOrder to the highest order + 1 if not provided
    if (!story.displayOrder) {
      const existingStories = await this.getBusinessStories(story.businessId);
      const maxOrder = existingStories.length > 0 
        ? Math.max(...existingStories.map(s => s.displayOrder)) 
        : 0;
      story.displayOrder = maxOrder + 1;
    }
    
    const newStory: BusinessStory = {
      id,
      createdAt: now,
      updatedAt: now,
      viewCount: 0,
      isActive: true,
      ...story
    };
    
    this.businessStories.set(id, newStory);
    return newStory;
  }

  async updateBusinessStory(storyId: number, story: Partial<InsertBusinessStory>): Promise<BusinessStory | undefined> {
    const existingStory = this.businessStories.get(storyId);
    
    if (!existingStory) {
      return undefined;
    }
    
    const updatedStory: BusinessStory = {
      ...existingStory,
      ...story,
      updatedAt: new Date()
    };
    
    this.businessStories.set(storyId, updatedStory);
    return updatedStory;
  }

  async deleteBusinessStory(storyId: number): Promise<boolean> {
    const exists = this.businessStories.has(storyId);
    
    if (exists) {
      // Also delete any collection items containing this story
      const collectionItems = Array.from(this.businessStoryCollectionItems.values())
        .filter(item => item.storyId === storyId);
        
      for (const item of collectionItems) {
        this.businessStoryCollectionItems.delete(item.id);
      }
      
      // Delete the story
      this.businessStories.delete(storyId);
    }
    
    return exists;
  }

  async updateBusinessStoryOrder(businessId: number, storyIds: number[]): Promise<boolean> {
    const stories = await this.getBusinessStories(businessId);
    const storyMap = new Map(stories.map(story => [story.id, story]));
    
    // Verify that all story IDs belong to this business
    for (const id of storyIds) {
      if (!storyMap.has(id)) {
        return false;
      }
    }
    
    // Update the display order of each story
    storyIds.forEach((id, index) => {
      const story = storyMap.get(id);
      if (story) {
        story.displayOrder = index + 1;
        story.updatedAt = new Date();
        this.businessStories.set(id, story);
      }
    });
    
    return true;
  }

  async incrementStoryViewCount(storyId: number): Promise<boolean> {
    const story = this.businessStories.get(storyId);
    
    if (!story) {
      return false;
    }
    
    story.viewCount += 1;
    this.businessStories.set(storyId, story);
    return true;
  }
  
  // Business Story Collection methods
  async getBusinessStoryCollections(businessId: number): Promise<BusinessStoryCollection[]> {
    return Array.from(this.businessStoryCollections.values())
      .filter(collection => collection.businessId === businessId)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  async getBusinessStoryCollection(collectionId: number): Promise<BusinessStoryCollection | undefined> {
    return this.businessStoryCollections.get(collectionId);
  }

  async createBusinessStoryCollection(collection: InsertBusinessStoryCollection): Promise<BusinessStoryCollection> {
    const id = this.businessStoryCollectionCurrentId++;
    const now = new Date();
    
    // Set displayOrder to the highest order + 1 if not provided
    if (!collection.displayOrder) {
      const existingCollections = await this.getBusinessStoryCollections(collection.businessId);
      const maxOrder = existingCollections.length > 0 
        ? Math.max(...existingCollections.map(c => c.displayOrder)) 
        : 0;
      collection.displayOrder = maxOrder + 1;
    }
    
    const newCollection: BusinessStoryCollection = {
      id,
      createdAt: now,
      updatedAt: now,
      storyCount: 0,
      isActive: true,
      ...collection
    };
    
    this.businessStoryCollections.set(id, newCollection);
    return newCollection;
  }

  async updateBusinessStoryCollection(collectionId: number, collection: Partial<InsertBusinessStoryCollection>): Promise<BusinessStoryCollection | undefined> {
    const existingCollection = this.businessStoryCollections.get(collectionId);
    
    if (!existingCollection) {
      return undefined;
    }
    
    const updatedCollection: BusinessStoryCollection = {
      ...existingCollection,
      ...collection,
      updatedAt: new Date()
    };
    
    this.businessStoryCollections.set(collectionId, updatedCollection);
    return updatedCollection;
  }

  async deleteBusinessStoryCollection(collectionId: number): Promise<boolean> {
    const exists = this.businessStoryCollections.has(collectionId);
    
    if (exists) {
      // Delete all collection items first
      const collectionItems = Array.from(this.businessStoryCollectionItems.values())
        .filter(item => item.collectionId === collectionId);
        
      for (const item of collectionItems) {
        this.businessStoryCollectionItems.delete(item.id);
      }
      
      // Delete the collection
      this.businessStoryCollections.delete(collectionId);
    }
    
    return exists;
  }
  
  // Business Story Collection Item methods
  async addStoryToCollection(collectionId: number, storyId: number, displayOrder?: number): Promise<BusinessStoryCollectionItem> {
    // Check if collection and story exist
    const collection = this.businessStoryCollections.get(collectionId);
    const story = this.businessStories.get(storyId);
    
    if (!collection || !story) {
      throw new Error('Collection or story not found');
    }
    
    // Check if story already exists in collection
    const existingItems = Array.from(this.businessStoryCollectionItems.values())
      .filter(item => item.collectionId === collectionId);
      
    const existingItem = existingItems.find(item => item.storyId === storyId);
    if (existingItem) {
      return existingItem;
    }
    
    // Determine display order
    let newDisplayOrder = displayOrder;
    if (!newDisplayOrder) {
      newDisplayOrder = existingItems.length > 0 
        ? Math.max(...existingItems.map(item => item.displayOrder)) + 1 
        : 1;
    }
    
    // Create new collection item
    const id = this.businessStoryCollectionItemCurrentId++;
    const now = new Date();
    
    const newItem: BusinessStoryCollectionItem = {
      id,
      collectionId,
      storyId,
      displayOrder: newDisplayOrder,
      createdAt: now,
      updatedAt: now
    };
    
    this.businessStoryCollectionItems.set(id, newItem);
    
    // Update the story count in the collection
    collection.storyCount = existingItems.length + 1;
    collection.updatedAt = now;
    this.businessStoryCollections.set(collectionId, collection);
    
    return newItem;
  }

  async removeStoryFromCollection(collectionId: number, storyId: number): Promise<boolean> {
    // Find the collection item
    const item = Array.from(this.businessStoryCollectionItems.values())
      .find(item => item.collectionId === collectionId && item.storyId === storyId);
      
    if (!item) {
      return false;
    }
    
    // Remove the item
    this.businessStoryCollectionItems.delete(item.id);
    
    // Update the collection
    const collection = this.businessStoryCollections.get(collectionId);
    if (collection) {
      collection.storyCount = Math.max(0, collection.storyCount - 1);
      collection.updatedAt = new Date();
      this.businessStoryCollections.set(collectionId, collection);
    }
    
    return true;
  }

  async getStoriesInCollection(collectionId: number): Promise<BusinessStory[]> {
    // Get all collection items for this collection
    const collectionItems = Array.from(this.businessStoryCollectionItems.values())
      .filter(item => item.collectionId === collectionId)
      .sort((a, b) => a.displayOrder - b.displayOrder);
      
    // Get the stories
    const stories: BusinessStory[] = [];
    
    for (const item of collectionItems) {
      const story = this.businessStories.get(item.storyId);
      if (story) {
        stories.push(story);
      }
    }
    
    return stories;
  }
  
  // Business Story View tracking
  async recordStoryView(view: InsertBusinessStoryView): Promise<BusinessStoryView> {
    const id = this.businessStoryViewCurrentId++;
    const now = new Date();
    
    const newView: BusinessStoryView = {
      id,
      createdAt: now,
      ...view
    };
    
    this.businessStoryViews.set(id, newView);
    
    // Increment the view count on the story
    await this.incrementStoryViewCount(view.storyId);
    
    return newView;
  }
}

export const storage = new MemStorage();