import { logger } from "./logger";
import crypto from 'crypto';
import {
  users, User, InsertUser,
  businesses, Business, InsertBusiness,
  businessCategories, BusinessCategory, InsertBusinessCategory,
  businessHours, BusinessHours, InsertBusinessHours,
  deals, Deal, InsertDeal,
  events, Event, InsertEvent,
  reviews, Review, InsertReview,
  favorites, Favorite, InsertFavorite,
  adCampaigns, insertAdCampaignSchema,
  notificationSubscriptions, NotificationSubscription, InsertNotificationSubscription,
  notificationPreferences, NotificationPreference, InsertNotificationPreference,
  userNotifications, UserNotification, InsertUserNotification,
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
  // Booking system types
  bookings, Booking, InsertBooking,
  businessServices, BusinessService, InsertBusinessService,
  businessStaff, BusinessStaff, InsertBusinessStaff,
  businessAvailability, BusinessAvailability, InsertBusinessAvailability,
  businessBookingSettings, BusinessBookingSettings, InsertBusinessBookingSettings,
  // Floor plan tables
  floorPlanTables, FloorPlanTable, InsertFloorPlanTable,
  // inBonairePro types
  businessAccounts, BusinessAccount, InsertBusinessAccount,
  orders, Order, InsertOrder,
  payments, Payment, InsertPayment,
  newOrders,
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
  financialSummaries, FinancialSummary, InsertFinancialSummary,
  // Superadmin analytics and financial tracking
  platformAnalytics, PlatformAnalytic, InsertPlatformAnalytic,
  paymentAnalytics, PaymentAnalytic, InsertPaymentAnalytic,
  // Inventory management
  inventoryItems, InventoryItem, InsertInventoryItem,
  inventoryTransactions, InventoryTransaction, InsertInventoryTransaction,
  // Friend system
  friendships, InsertFriendship,
  friendGifts, InsertFriendGift,
  // Products (retail)
  products, Product, InsertProduct,
  productCategories, ProductCategory, InsertProductCategory,
  // Event Tickets
  eventTicketTypes, EventTicketType, InsertEventTicketType,
  tickets, Ticket, InsertTicket,
  // Community Challenge Board
  communityChallenges, CommunityChallenge, InsertCommunityChallenge,
  challengeParticipations, ChallengeParticipation, InsertChallengeParticipation,
  challengeComments, ChallengeComment, InsertChallengeComment,
  challengeLikes, ChallengeLike, InsertChallengeLike,
  challengeLeaderboards, ChallengeLeaderboard, InsertChallengeLeaderboard,
  challengeSteps, ChallengeStep, InsertChallengeStep,
  userChallengeProgress,
  // Vibes Feature
  eventAlbums, EventAlbum, InsertEventAlbum,
  eventPhotos, EventPhoto, InsertEventPhoto,
  eventRatings, EventRating, InsertEventRating,
  photoLikes, PhotoLike, InsertPhotoLike,
  photoFlags, PhotoFlag, InsertPhotoFlag,
  // Wishlist
  wishlists, Wishlist, InsertWishlist,
  // Pool Shares
  poolShares, PoolShare, InsertPoolShare,
  poolParticipants, PoolParticipant, InsertPoolParticipant,
  poolItems, PoolItem, InsertPoolItem,
  poolInvites, PoolInvite, InsertPoolInvite,
  eventInvites, EventInvite, InsertEventInvite,
  // Feedback and Support
  userFeedback, UserFeedback, InsertUserFeedback,
  supportTickets, SupportTicket, InsertSupportTicket,
  knowledgeBaseArticles, KnowledgeBaseArticle, InsertKnowledgeBaseArticle,
  supportChatMessages, SupportChatMessage, InsertSupportChatMessage,
  // Business Credits
  businessCredits, BusinessCredit, InsertBusinessCredit,
  businessCreditTransactions, BusinessCreditTransaction, InsertBusinessCreditTransaction,
  // Gift Order System
  giftOrders, GiftOrder, InsertGiftOrder,
  giftCards, GiftCard, InsertGiftCard,
  giftCardRedemptions, GiftCardRedemption, InsertGiftCardRedemption,
  walletHolds, WalletHold, InsertWalletHold,
  walletTransactions, WalletTransaction, InsertWalletTransaction,
  giftNotifications, GiftNotification, InsertGiftNotification,
  // Review Media
  reviewMedia, ReviewMedia, InsertReviewMedia,
  // Review Reports
  reviewReports, ReviewReport, InsertReviewReport,
  userReports, UserReport, InsertUserReport,
  // Review Responses
  reviewResponses, ReviewResponse, InsertReviewResponse,
  // Admin Dashboard Tables
  disputes, Dispute, InsertDispute,
  disputeMessages, DisputeMessage, InsertDisputeMessage,
  systemHealthMetrics, SystemHealthMetric, InsertSystemHealthMetric,
  adminActivityLog, AdminActivityLog, InsertAdminActivityLog,
  // Trading/Marketplace
  tradingItems, tradingItemUserViews, TradingItem, InsertTradingItem,
  // QR Tokens
  qrTokens, QrToken, InsertQrToken,
  // Tour Listings
  tourListings, TourListing, InsertTourListing,
  tourListingReviews, TourListingReview, InsertTourListingReview,
  // Staff Management
  businessEmployees, BusinessEmployee, InsertBusinessEmployee,
  employeeTimeRecords, EmployeeTimeRecord, InsertEmployeeTimeRecord,
  employeeSchedules, EmployeeSchedule, InsertEmployeeSchedule,
  businessStaffSettings, BusinessStaffSettings, InsertBusinessStaffSettings,
  // Delivery Tracking
  orderDeliveries, OrderDelivery, InsertOrderDelivery,
  // Employee Clock Sessions (inBonaireTeams)
  employeeClockSessions, EmployeeClockSession, InsertEmployeeClockSession,
  // Time-off Requests
  timeOffRequests, TimeOffRequest, InsertTimeOffRequest,
  // Team Chat Messages
  teamChatMessages, TeamChatMessage, InsertTeamChatMessage,
  // QR Payment Intents
  qrPaymentIntents, QrPaymentIntent, InsertQrPaymentIntent,
  // Payment Pools (Open Tabs)
  paymentPools, PaymentPool, InsertPaymentPool,
  // Modifier Groups and Modifiers
  modifierGroups, ModifierGroup, InsertModifierGroup,
  modifiers, Modifier, InsertModifier,
  menuItemModifierGroups, MenuItemModifierGroup, InsertMenuItemModifierGroup,
  // Held/Parked Orders
  heldOrders, HeldOrder, InsertHeldOrder,
  // Tip Allocations
  tipAllocations, TipAllocation, InsertTipAllocation,
  // Promo Codes
  promoCodes, PromoCode, InsertPromoCode,
  promoCodeUsage, PromoCodeUsage, InsertPromoCodeUsage,
  // Saved Carts
  savedCarts, SavedCart, InsertSavedCart,
  // Advertisements
  advertisements, Advertisement, InsertAdvertisement,
  // Happy Hour Listings
  happyHourListings, HappyHourListing, InsertHappyHourListing,
  // Support Canned Responses
  supportCannedResponses,
  // POS Transactions
  posTransactions,
  // Inventory Suppliers and Barcodes
  inventorySuppliers,
  inventoryBarcodes,
  rentalListings, RentalListing, InsertRentalListing,
  rentalBookings, RentalBooking, InsertRentalBooking,
  posterGenerationUsage, PosterGenerationUsage, InsertPosterGenerationUsage,
  posterGenerationSettings, PosterGenerationSettings, InsertPosterGenerationSettings,
  posReturns, PosReturn, InsertPosReturn,
  storeCredits, StoreCredit, InsertStoreCredit,
  purchaseOrders, PurchaseOrder, InsertPurchaseOrder,
  purchaseOrderItems, PurchaseOrderItem, InsertPurchaseOrderItem,
  businessLocations, BusinessLocation, InsertBusinessLocation,
  loyaltyPrograms, LoyaltyProgram, InsertLoyaltyProgram,
  customerLoyalty, CustomerLoyalty, InsertCustomerLoyalty,
  rewardRedemptions, RewardRedemption, InsertRewardRedemption,
  payouts, Payout, InsertPayout,
} from "@workspace/db";
import expressSession from "express-session";
import createMemoryStore from "memorystore";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const MemoryStore = createMemoryStore(expressSession);
const PostgresSessionStore = connectPg(expressSession);

export interface IStorage {
  // Database reset method
  clearAllData(): Promise<void>;

  // File Upload
  uploadFile(filePath: string, buffer: Buffer, contentType?: string): Promise<string>;

  // User methods - using user.id as the sole identifier
  getUser(id: number): Promise<User | undefined>;
  getUserCount(): Promise<number>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAccountId(accountId: string): Promise<User | undefined>;
  getUserByProfileQrToken(token: string): Promise<User | undefined>;
  getUserByAuthProviderId(authProviderId: string): Promise<User | undefined>;
  getUsers(role?: string, limit?: number): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  createUserWithId(id: number, user: InsertUser): Promise<User>;
  resetUserIdSequence(nextId: number): Promise<void>;
  updateUser(id: number, data: Partial<Omit<typeof users.$inferSelect, 'id' | 'createdAt' | 'updatedAt' | 'email' | 'username'>>): Promise<User>;
  deleteUser(id: number): Promise<void>;
  
  // Password reset methods
  setResetPasswordToken(userId: number, token: string, expiry: Date): Promise<void>;
  getUserByResetToken(token: string): Promise<User | undefined>;
  clearResetPasswordToken(userId: number): Promise<void>;


  // Business methods
  getBusiness(id: number): Promise<Business | undefined>;
  getBusinessById(id: number): Promise<Business | undefined>;
  getBusinessesByType(type: string, limit?: number): Promise<Business[]>;
  getBusinessesByOwner(ownerId: number): Promise<Business[]>;
  getBusinessByOwner(ownerId: number): Promise<Business | undefined>;
  getBusinessCategories(businessId: number): Promise<BusinessCategory[]>;
  deleteBusinessCategoriesByBusiness(businessId: number): Promise<void>;
  getBusinessHours(businessId: number): Promise<BusinessHours[]>;
  createBusiness(business: InsertBusiness): Promise<Business>;
  updateBusiness(id: number, data: Partial<InsertBusiness>): Promise<Business>;
  createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory>;
  createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours>;
  updateBusinessHours(id: number, data: Partial<InsertBusinessHours>): Promise<BusinessHours>;
  getBusinessesWithExpiringSubscriptions(beforeDate: Date): Promise<Business[]>;
  getBusinessesInSubscriptionGracePeriod(now: Date): Promise<Business[]>;

  // Business Location methods (multi-location support)
  getBusinessLocations(businessId: number): Promise<BusinessLocation[]>;
  getBusinessLocation(id: number): Promise<BusinessLocation | undefined>;
  createBusinessLocation(location: InsertBusinessLocation): Promise<BusinessLocation>;
  updateBusinessLocation(id: number, data: Partial<InsertBusinessLocation>): Promise<BusinessLocation>;
  deleteBusinessLocation(id: number): Promise<void>;

  // Deal methods
  getDeal(id: number): Promise<Deal | undefined>;
  getDeals(limit?: number): Promise<Deal[]>;
  getDealsByBusiness(businessId: number): Promise<Deal[]>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: number, data: Partial<InsertDeal>): Promise<Deal>;
  deleteDeal(id: number): Promise<void>;

  // Advertisement methods
  getAdvertisement(id: number): Promise<Advertisement | undefined>;
  getAdvertisements(limit?: number): Promise<Advertisement[]>;
  getAdvertisementsByCategory(category: string): Promise<Advertisement[]>;
  getAdvertisementsByBusiness(businessId: number): Promise<Advertisement[]>;
  getActiveAdvertisementsByCategory(category: string): Promise<Advertisement[]>;
  createAdvertisement(ad: InsertAdvertisement): Promise<Advertisement>;
  updateAdvertisement(id: number, data: Partial<InsertAdvertisement>): Promise<Advertisement>;
  deleteAdvertisement(id: number): Promise<void>;

  // Premium status check - checks if business has any active paid content
  checkBusinessPremiumStatus(businessId: number): Promise<boolean>;
  getBusinessesWithActivePaidContent(): Promise<number[]>;
  getVibesByBusiness(businessId: number): Promise<any[]>;

  // Event methods
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(limit?: number): Promise<Event[]>;
  getEventsByBusiness(businessId: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, data: Partial<InsertEvent>): Promise<Event>;
  deleteEvent(id: number): Promise<void>;

  // Happy Hour Listing methods
  getHappyHourListings(): Promise<HappyHourListing[]>;
  getHappyHourListingsByBusiness(businessId: number): Promise<HappyHourListing[]>;
  getHappyHourListing(id: number): Promise<HappyHourListing | undefined>;
  createHappyHourListing(listing: InsertHappyHourListing): Promise<HappyHourListing>;
  updateHappyHourListing(id: number, data: Partial<InsertHappyHourListing>): Promise<HappyHourListing>;
  deleteHappyHourListing(id: number): Promise<void>;

  // Event Ticket Type methods
  getEventTicketTypes(eventId: number): Promise<EventTicketType[]>;
  getEventTicketType(id: number): Promise<EventTicketType | undefined>;
  createEventTicketType(ticketType: InsertEventTicketType): Promise<EventTicketType>;
  updateEventTicketType(id: number, data: Partial<InsertEventTicketType>): Promise<EventTicketType>;
  deleteEventTicketType(id: number): Promise<void>;
  incrementTicketSoldCount(ticketTypeId: number, count: number): Promise<void>;

  // Ticket purchase and management methods
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  getTicket(id: number): Promise<Ticket | undefined>;
  getTicketByQRCode(qrCode: string): Promise<Ticket | undefined>;
  getTicketByNumber(ticketNumber: string): Promise<Ticket | undefined>;
  getUserTickets(userId: number): Promise<Ticket[]>;
  getEventTickets(eventId: number): Promise<Ticket[]>;
  updateTicketStatus(ticketId: number, status: string): Promise<Ticket>;
  markTicketAsUsed(ticketId: number): Promise<Ticket>;
  giftTicket(ticketId: number, senderId: number, receiverId: number, message?: string): Promise<Ticket>;

  // Review methods
  getReviewsByBusiness(businessId: number): Promise<Review[]>;
  getBusinessAvgRating(businessId: number): Promise<number>;
  createReview(review: InsertReview): Promise<Review>;
  createReviewResponse(reviewResponse: InsertReviewResponse): Promise<ReviewResponse>;

  // Favorite methods
  getFavoritesByUser(userId: number): Promise<Favorite[]>;
  getFavoriteBusinessesByUser(userId: number): Promise<Business[]>;
  checkFavorite(userId: number, businessId: number): Promise<boolean>;
  createFavorite(favorite: InsertFavorite): Promise<Favorite>;
  deleteFavorite(userId: number, businessId: number): Promise<void>;

  // Wishlist methods
  getWishlistsByUser(userId: number): Promise<Wishlist[]>;
  getWishlistItem(id: number): Promise<Wishlist | undefined>;
  createWishlistItem(item: InsertWishlist): Promise<Wishlist>;
  updateWishlistItem(id: number, data: Partial<InsertWishlist>): Promise<Wishlist | undefined>;
  deleteWishlistItem(id: number, userId: number): Promise<void>;

  // Pool Share methods
  getPoolShare(id: number): Promise<PoolShare | undefined>;
  getPoolShareByCode(poolCode: string): Promise<PoolShare | undefined>;
  getPoolShareByQRCode(qrCode: string): Promise<PoolShare | undefined>;
  getPoolSharesByUser(userId: number): Promise<PoolShare[]>;
  getActivePoolSharesByUser(userId: number): Promise<PoolShare[]>;
  getActivePoolsCreatedByUser(userId: number): Promise<PoolShare[]>;
  countActivePoolParticipation(userId: number): Promise<number>;
  createPoolShare(pool: InsertPoolShare): Promise<PoolShare>;
  updatePoolShare(id: number, data: Partial<InsertPoolShare> & { collectedAmount?: string }): Promise<PoolShare>;
  deletePoolShare(poolId: number): Promise<void>;

  // Pool Participant methods
  getPoolParticipants(poolId: number): Promise<PoolParticipant[]>;
  getPoolParticipant(poolId: number, userId: number): Promise<PoolParticipant | undefined>;
  addPoolParticipant(participant: InsertPoolParticipant): Promise<PoolParticipant>;
  updatePoolParticipant(id: number, data: Partial<InsertPoolParticipant>): Promise<PoolParticipant>;
  
  // Pool Item methods
  getPoolItems(poolId: number): Promise<PoolItem[]>;
  addPoolItem(item: InsertPoolItem): Promise<PoolItem>;
  removePoolItem(id: number): Promise<void>;
  
  // Pool Invite methods
  getPoolInvites(poolId: number): Promise<PoolInvite[]>;
  getPendingPoolInvitesForUser(userId: number): Promise<PoolInvite[]>;
  createPoolInvite(invite: InsertPoolInvite): Promise<PoolInvite>;
  updatePoolInviteStatus(id: number, status: string): Promise<PoolInvite>;

  // Event Invite methods
  getEventInvitesForEvent(eventId: number): Promise<EventInvite[]>;
  getPendingEventInvitesForUser(userId: number): Promise<EventInvite[]>;
  createEventInvite(invite: InsertEventInvite): Promise<EventInvite>;
  updateEventInviteStatus(id: number, status: string): Promise<EventInvite>;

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

  // User Notifications
  getUserNotifications(userId: number): Promise<UserNotification[]>;
  createUserNotification(notification: InsertUserNotification): Promise<UserNotification>;
  markNotificationRead(id: number, userId: number): Promise<UserNotification>;
  markAllNotificationsRead(userId: number): Promise<void>;

  // User Profile Methods - Saved Events
  getSavedEvent(id: number): Promise<SavedEvent | undefined>;
  getSavedEventsByUser(userId: number): Promise<SavedEvent[]>;
  createSavedEvent(savedEvent: InsertSavedEvent): Promise<SavedEvent>;
  updateSavedEvent(id: number, data: Partial<InsertSavedEvent>): Promise<SavedEvent>;
  deleteSavedEvent(userId: number, eventId: number): Promise<void>;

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

  // Trading/Marketplace Items methods
  getTradingItems(userId?: number): Promise<TradingItem[]>;
  getTradingItem(id: number): Promise<TradingItem | undefined>;
  createTradingItem(item: InsertTradingItem): Promise<TradingItem>;
  updateTradingItem(id: number, data: Partial<InsertTradingItem>): Promise<TradingItem>;
  deleteTradingItem(id: number): Promise<void>;
  incrementTradingItemViews(id: number): Promise<void>;
  incrementTradingItemInterest(id: number): Promise<void>;
  /** Records a view. Returns true if first time this user viewed this item (viewCount incremented). */
  recordTradingItemView(itemId: number, userId: number): Promise<boolean>;
  /** Returns SOLD items whose soldAt (or updatedAt) is older than the cutoff. */
  getExpiredSoldTradingItems(cutoff: Date): Promise<TradingItem[]>;

  // QR Token methods - secure backend-validated QR codes
  getQrToken(token: string): Promise<QrToken | undefined>;
  getQrTokenById(id: number): Promise<QrToken | undefined>;
  getQrTokenByTypeAndRef(qrType: string, referenceId: number): Promise<QrToken | undefined>;
  createQrToken(token: InsertQrToken): Promise<QrToken>;
  validateAndUseQrToken(token: string, usedByUserId: number): Promise<{ valid: boolean; qrToken?: QrToken; error?: string }>;
  revokeQrToken(token: string): Promise<void>;
  generateSecureToken(prefix?: string): string;

  // Rental methods
  getRentalListing(id: number): Promise<RentalListing | undefined>;
  getRentalListings(businessId?: number, category?: string): Promise<RentalListing[]>;
  createRentalListing(listing: InsertRentalListing): Promise<RentalListing>;
  updateRentalListing(id: number, data: Partial<InsertRentalListing>): Promise<RentalListing>;
  deleteRentalListing(id: number): Promise<void>;
  getRentalBookingsByUser(userId: number): Promise<RentalBooking[]>;
  getRentalBookingsByBusiness(businessId: number): Promise<RentalBooking[]>;
  getRentalBookingsByListing(listingId: number): Promise<RentalBooking[]>;
  getRentalBookings(businessId?: number, userId?: number, status?: string): Promise<RentalBooking[]>;
  getRentalBooking(id: number): Promise<RentalBooking | undefined>;
  createRentalBooking(booking: InsertRentalBooking): Promise<RentalBooking>;
  updateRentalBooking(id: number, data: Partial<InsertRentalBooking>): Promise<RentalBooking>;

  // POS Returns
  createPosReturn(data: InsertPosReturn): Promise<PosReturn>;
  getPosReturnsByBusiness(businessId: number): Promise<PosReturn[]>;
  getPosReturnsByOrderId(originalOrderId: number): Promise<PosReturn[]>;
  getPosReturn(id: number): Promise<PosReturn | undefined>;

  // Store Credits
  createStoreCredit(data: InsertStoreCredit): Promise<StoreCredit>;
  getStoreCreditsByUser(businessId: number, userId: number): Promise<StoreCredit[]>;
  getStoreCreditBalance(businessId: number, userId: number): Promise<number>;

  // Purchase Orders
  createPurchaseOrder(data: InsertPurchaseOrder): Promise<PurchaseOrder>;
  getPurchaseOrdersByBusiness(businessId: number): Promise<PurchaseOrder[]>;
  getPurchaseOrder(id: number): Promise<PurchaseOrder | undefined>;
  updatePurchaseOrder(id: number, data: Partial<InsertPurchaseOrder>): Promise<PurchaseOrder>;
  createPurchaseOrderItem(data: InsertPurchaseOrderItem): Promise<PurchaseOrderItem>;
  getPurchaseOrderItems(poId: number): Promise<PurchaseOrderItem[]>;
  updatePurchaseOrderItem(id: number, data: Partial<InsertPurchaseOrderItem>): Promise<PurchaseOrderItem>;
  receivePurchaseOrder(poId: number, receivedItems: { itemId: number; receivedQty: number }[]): Promise<PurchaseOrder>;

  // CRP (Loyalty Program) methods
  getLoyaltyProgram(businessId: number): Promise<LoyaltyProgram | undefined>;
  upsertLoyaltyProgram(data: InsertLoyaltyProgram): Promise<LoyaltyProgram>;
  getCustomerLoyalty(userId: number, businessId: number): Promise<CustomerLoyalty | undefined>;
  getCustomerLoyaltiesByUser(userId: number): Promise<CustomerLoyalty[]>;
  getCustomerLoyaltiesByBusiness(businessId: number): Promise<CustomerLoyalty[]>;
  upsertCustomerLoyalty(data: InsertCustomerLoyalty): Promise<CustomerLoyalty>;
  awardLoyaltyPoints(userId: number, businessId: number, orderAmount: number): Promise<{ pointsAwarded: number; punchAwarded: boolean; newTier?: string } | null>;
  createRewardRedemption(data: InsertRewardRedemption): Promise<RewardRedemption>;
  getRewardRedemptionsByBusiness(businessId: number): Promise<RewardRedemption[]>;
  getRewardRedemptionsByUser(userId: number, businessId?: number): Promise<RewardRedemption[]>;
  getLoyaltyDashboard(businessId: number): Promise<{ memberCount: number; totalPointsIssued: number; totalRedemptions: number; topCustomers: any[] }>;

  // Payout methods
  getPayouts(businessId: number): Promise<Payout[]>;
  getPayout(id: number): Promise<Payout | undefined>;
  createPayout(data: InsertPayout): Promise<Payout>;
  updatePayout(id: number, data: Partial<InsertPayout>): Promise<Payout>;
  getPendingPayoutOrderIds(businessId: number): Promise<number[]>;

  // Order methods (inBonairePro)
  getOrder(id: number): Promise<Order | undefined>;
  getOrdersByBusiness(businessId: number, status?: string, limit?: number): Promise<Order[]>;
  getOrdersByCustomer(customerId: number, limit?: number): Promise<Order[]>;
  getOrdersByUserId(userId: number): Promise<Order[]>;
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
  markMessagesAsReadBatch(ids: number[], recipientId?: number): Promise<void>;

  // Financial Analytics methods (Admin)
  getWalletBalances(limit?: number, offset?: number): Promise<any[]>;
  getRecentTransactions(limit?: number): Promise<any[]>;
  getActivityLog(limit?: number, offset?: number): Promise<any[]>;
  getSupportStats(): Promise<any>;

  // Business Analytics methods (inBonairePro)
  getBusinessAnalytics(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytic[]>;
  getBusinessAnalyticsSummary(businessId: number): Promise<BusinessAnalytic | undefined>;
  createBusinessAnalytics(analytics: InsertBusinessAnalytic): Promise<BusinessAnalytic>;
  updateBusinessAnalytics(id: number, data: Partial<InsertBusinessAnalytic>): Promise<BusinessAnalytic>;
  getBusinessAnalyticsByCategory(businessId: number): Promise<any>;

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
  getSystemHealth(limit?: number): Promise<SystemHealthMetric[]>;
  createSystemHealthMetric(metric: InsertSystemHealthMetric): Promise<SystemHealthMetric>;
  getLatestSystemHealth(): Promise<SystemHealthMetric | undefined>;

  // Financial Summary methods
  getFinancialSummaryById(id: number): Promise<FinancialSummary | undefined>;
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

  // ============================================================================
  // VIBES FEATURE - Event Photo Albums (Minimal Version - View Only)
  // ============================================================================
  listEventAlbums(): Promise<any[]>;
  getEventAlbum(albumId: number): Promise<EventAlbum | undefined>;
  getEventAlbumByEventId(eventId: number): Promise<any>;
  listEventPhotos(albumId: number): Promise<EventPhoto[]>;
  createEventAlbum(album: InsertEventAlbum): Promise<EventAlbum>;
  createEventPhoto(photo: InsertEventPhoto): Promise<EventPhoto>;
  createEventRating(rating: InsertEventRating): Promise<EventRating>;
  togglePhotoLike(photoId: number, userId: number): Promise<{ liked: boolean; likeCount: number }>;
  createPhotoFlag(flag: InsertPhotoFlag): Promise<PhotoFlag>;
  deleteEventPhoto(photoId: number, userId: number): Promise<void>;
  getEventsNeedingAlbum(): Promise<Event[]>;
  getExpiredAlbums(): Promise<EventAlbum[]>;
  getAlbumsToArchive(): Promise<Array<{ album: EventAlbum; event: Event }>>;
  archiveAlbum(albumId: number): Promise<void>;
  deleteAlbumAndPhotos(albumId: number): Promise<string[]>;
  finalizeAlbumDeletion(albumId: number): Promise<void>;
  
  // Feedback and Support
  createUserFeedback(feedback: InsertUserFeedback): Promise<UserFeedback>;
  createSupportTicket(ticket: InsertSupportTicket): Promise<SupportTicket>;
  
  // Business Credits (Ad-only credits for signup bonus)
  getBusinessCredit(businessId: number): Promise<BusinessCredit | undefined>;
  getAllBusinessCredits(): Promise<BusinessCredit[]>;
  createBusinessCredit(credit: InsertBusinessCredit): Promise<BusinessCredit>;
  updateBusinessCreditBalance(businessId: number, newBalance: string): Promise<BusinessCredit>;
  addBusinessCredit(businessId: number, amount: number, description: string, origin?: 'SIGNUP_BONUS' | 'PROMOTION' | 'REFUND' | 'MANUAL'): Promise<BusinessCreditTransaction>;
  deductBusinessCredit(businessId: number, amount: number, description: string, referenceId?: number, referenceType?: string): Promise<BusinessCreditTransaction>;
  getBusinessCreditTransactions(businessId: number, limit?: number): Promise<BusinessCreditTransaction[]>;
  searchBusinesses(query: string): Promise<Array<{ businessId: number; businessName: string; ownerName: string; creditBalance: string }>>;
  
  getTransactionReport(startDate: Date, endDate: Date): Promise<any>;
  getDisputeReport(startDate: Date, endDate: Date): Promise<any>;

  // Promo Codes methods
  getPromoCodeByCode(code: string): Promise<PromoCode | undefined>;
  getPromoCodeById(id: number): Promise<PromoCode | undefined>;
  getPromoCodesByBusiness(businessId: number): Promise<PromoCode[]>;
  createPromoCode(promoCode: InsertPromoCode): Promise<PromoCode>;
  updatePromoCode(id: number, data: Partial<InsertPromoCode>): Promise<PromoCode>;
  incrementPromoCodeUsage(id: number): Promise<void>;
  deletePromoCode(id: number): Promise<void>;
  getPromoCodeUserUsageCount(promoCodeId: number, userId: number): Promise<number>;
  recordPromoCodeUsage(usage: InsertPromoCodeUsage): Promise<PromoCodeUsage>;

  // Saved Carts methods
  getSavedCartsByUser(userId: number): Promise<SavedCart[]>;
  getSavedCartById(id: number): Promise<SavedCart | undefined>;
  createSavedCart(cart: InsertSavedCart): Promise<SavedCart>;
  updateSavedCart(id: number, data: Partial<InsertSavedCart>): Promise<SavedCart>;
  deleteSavedCart(id: number): Promise<void>;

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
  getBusinessPriceRange(businessId: number): Promise<{ min: number, max: number } | null>;
  incrementMenuItemOrderCount(menuItemId: number, quantity: number): Promise<void>;
  incrementServiceRequestCount(serviceId: number): Promise<void>;
  recalculatePopularItems(businessId: number): Promise<void>;

  // Product methods (for retail businesses)
  getProduct(businessId: number, productId: number): Promise<Product | undefined>;
  getProducts(businessId: number): Promise<Product[]>;
  getProductsByCategory(businessId: number, category: string): Promise<Product[]>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: number, data: Partial<InsertProduct>): Promise<Product>;
  deleteProduct(businessId: number, productId: number): Promise<boolean>;
  
  // Product Category methods (for retail businesses - max 4 per business)
  getProductCategories(businessId: number): Promise<ProductCategory[]>;
  createProductCategory(category: InsertProductCategory): Promise<ProductCategory>;
  updateProductCategory(categoryId: number, businessId: number, data: Partial<InsertProductCategory>): Promise<ProductCategory | undefined>;
  deleteProductCategory(categoryId: number, businessId: number): Promise<boolean>;
  clearProductCategoryAssignments(categoryId: number, businessId: number): Promise<void>;
  updateProductCategoryAssignment(productId: number, categoryId: number | null): Promise<Product | undefined>;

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
  getMediaAnalytics(mediaId: number): Promise<MediaAnalytic[]>;
  getPdfAnalytics(pdfId: number): Promise<MediaAnalytic[]>;
  incrementMediaViews(mediaId: number): Promise<void>;
  incrementMediaDownloads(mediaId: number): Promise<void>;
  incrementMediaShares(mediaId: number): Promise<void>;
  incrementPdfViews(pdfId: number): Promise<void>;
  incrementPdfDownloads(pdfId: number): Promise<void>;
  getBusinessMediaAnalytics(businessId: number): Promise<any[]>;

  // Inventory Management methods
  getInventoryItems(businessId: number): Promise<InventoryItem[]>;
  getInventoryItem(businessId: number, itemId: number): Promise<InventoryItem | undefined>;
  createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem>;
  updateInventoryItem(itemId: number, data: Partial<InsertInventoryItem>): Promise<InventoryItem>;
  deleteInventoryItem(businessId: number, itemId: number): Promise<boolean>;
  getInventoryTransactions(businessId: number, itemId: number): Promise<InventoryTransaction[]>;
  getInventoryTransactionsByBusiness(businessId: number, since?: Date): Promise<InventoryTransaction[]>;
  createInventoryTransaction(transaction: InsertInventoryTransaction): Promise<InventoryTransaction>;
  
  // Menu-Inventory Sync methods
  getMenuItemsByInventoryItem(inventoryItemId: number): Promise<MenuItem[]>;
  linkMenuItemToInventory(menuItemId: number, inventoryItemId: number): Promise<MenuItem>;
  unlinkMenuItemFromInventory(menuItemId: number): Promise<MenuItem>;
  syncMenuItemsFromInventory(inventoryItemId: number, newStock: number): Promise<void>;
  
  // Product-Inventory Sync methods
  syncProductStockFromInventory(inventoryItemId: number, newStock: number): Promise<void>;

  // Community Challenge Board methods
  getChallenges(status?: string, type?: string): Promise<CommunityChallenge[]>;
  getChallenge(id: number): Promise<CommunityChallenge | undefined>;
  getChallengesByBusiness(businessId: number): Promise<CommunityChallenge[]>;
  createChallenge(challenge: InsertCommunityChallenge): Promise<CommunityChallenge>;
  updateChallenge(id: number, data: Partial<InsertCommunityChallenge>): Promise<CommunityChallenge>;
  deleteChallenge(id: number): Promise<void>;
  participateInChallenge(participation: InsertChallengeParticipation): Promise<ChallengeParticipation>;
  getChallengeParticipation(challengeId: number, userId: number): Promise<ChallengeParticipation | undefined>;
  getChallengeParticipants(challengeId: number): Promise<ChallengeParticipation[]>;
  getUserChallengeParticipations(userId: number): Promise<ChallengeParticipation[]>;
  updateChallengeParticipation(id: number, data: Partial<InsertChallengeParticipation>): Promise<ChallengeParticipation>;
  
  // Challenge Steps methods
  createChallengeStep(step: any): Promise<any>;
  getChallengeSteps(challengeId: number): Promise<any[]>;
  getChallengeParticipations(challengeId: number): Promise<ChallengeParticipation[]>;
  getUserChallengeProgress(challengeId: number, userId: number): Promise<any[]>;

  // Booking system methods
  createBooking(booking: InsertBooking): Promise<Booking>;
  getBooking(id: number): Promise<Booking | undefined>;
  getBookingsByBusiness(businessId: number): Promise<Booking[]>;
  getBookingsByCustomer(customerId: number): Promise<Booking[]>;
  updateBookingStatus(id: number, status: string): Promise<Booking>;
  
  // Dine-in waitlist methods
  getDineInWaitlist(businessId: number): Promise<any[]>;
  getWaitlistByUser(userId: number): Promise<any[]>;
  addToWaitlist(entry: any): Promise<any>;
  updateWaitlistEntry(id: number, data: any): Promise<any>;
  removeFromWaitlist(id: number): Promise<void>;
  
  // Floor plan table methods
  getFloorPlanTables(businessId: number): Promise<FloorPlanTable[]>;
  getFloorPlanTable(id: number): Promise<FloorPlanTable | undefined>;
  createFloorPlanTable(table: InsertFloorPlanTable): Promise<FloorPlanTable>;
  updateFloorPlanTable(id: number, data: Partial<InsertFloorPlanTable>): Promise<FloorPlanTable>;
  deleteFloorPlanTable(id: number): Promise<void>;
  updateFloorPlanTableStatus(id: number, status: string): Promise<FloorPlanTable>;
  
  createBusinessService(service: InsertBusinessService): Promise<BusinessService>;
  getBusinessServices(businessId: number): Promise<BusinessService[]>;
  getBusinessService(id: number): Promise<BusinessService | undefined>;

  // Business Staff methods
  getBusinessStaff(businessId: number): Promise<BusinessStaff[]>;
  getBusinessStaffMember(id: number): Promise<BusinessStaff | undefined>;
  getStaffMemberByUserId(userId: number): Promise<BusinessStaff | undefined>;
  getStaffMemberByLinkedEmployee(linkedEmployeeId: number): Promise<BusinessStaff | undefined>;
  getOrphanedStaffByEmail(email: string): Promise<BusinessStaff[]>;
  getBookingsByStaffMember(staffId: number): Promise<any[]>;
  createBusinessStaff(staff: InsertBusinessStaff): Promise<BusinessStaff>;
  updateBusinessStaff(id: number, data: Partial<InsertBusinessStaff>): Promise<BusinessStaff>;
  deleteBusinessStaff(id: number): Promise<void>;

  // Order processing methods
  createOrder(order: any): Promise<any>;
  getOrder(id: number): Promise<any>;
  updateOrder(id: number, data: any): Promise<any>;
  getUserOrders(userId: number): Promise<any[]>;
  getOrdersByBusinessId(businessId: number): Promise<any[]>;
  getOrderByGroupToken(token: string): Promise<any>;
  getGroupOrderMembers(mainOrderId: number): Promise<any[]>;
  createOrderItem(orderItem: any): Promise<any>;
  createPayment(payment: any): Promise<any>;

  // ============================================================================
  // GIFT ORDER SYSTEM - Send Gift Workflow
  // ============================================================================
  
  // Gift Order methods
  createGiftOrder(giftOrder: any): Promise<any>;
  getGiftOrder(id: number): Promise<any>;
  getGiftOrderByCode(giftCode: string): Promise<any>;
  getGiftOrdersByBusiness(businessId: number): Promise<any[]>;
  getGiftOrdersBySender(senderUserId: number): Promise<any[]>;
  getGiftOrdersForRecipient(recipientUserId: number): Promise<any[]>;
  getPendingGiftOrders(): Promise<any[]>;
  getExpiredGiftOrders(): Promise<any[]>;
  updateGiftOrder(id: number, data: any): Promise<any>;
  updateGiftOrderStatus(id: number, status: string): Promise<any>;
  
  // Gift Card methods (store-value cards)
  createGiftCard(data: any): Promise<any>;
  getGiftCard(id: number): Promise<any>;
  getGiftCardByCode(code: string): Promise<any>;
  getGiftCardsByPurchaser(userId: number): Promise<any[]>;
  getGiftCardsByRecipient(userId: number): Promise<any[]>;
  getGiftCardsByBusiness(businessId: number): Promise<any[]>;
  updateGiftCard(id: number, data: any): Promise<any>;
  createGiftCardRedemption(data: any): Promise<any>;
  getGiftCardRedemptions(giftCardId: number): Promise<any[]>;

  // Wallet Hold methods
  createWalletHold(hold: any): Promise<any>;
  getWalletHold(id: number): Promise<any>;
  getWalletHoldsByUser(userId: number): Promise<any[]>;
  getActiveWalletHolds(userId: number): Promise<any[]>;
  releaseWalletHold(id: number): Promise<any>;
  deductWalletHold(id: number): Promise<any>;
  
  // Wallet Transaction methods
  createWalletTransaction(transaction: any): Promise<any>;
  getWalletTransactionsByUser(userId: number): Promise<any[]>;
  getUserAvailableBalance(userId: number): Promise<number>;
  getWalletTransactionByDescription(userId: number, searchText: string): Promise<any | null>;
  updateWalletTransactionBalance(id: number, balanceBefore: string, balanceAfter: string): Promise<any>;
  getUsersWithAutoTopUpDue(dayOfMonth: number): Promise<any[]>;

  // Poster Generation Usage methods
  getPosterUsage(userId: number, monthYear: string): Promise<PosterGenerationUsage | undefined>;
  upsertPosterUsage(userId: number, monthYear: string, data: Partial<PosterGenerationUsage>): Promise<PosterGenerationUsage>;
  getPlatformPosterStats(monthYear: string): Promise<{ totalGenerations: number; paidGenerations: number; totalRevenue: number; uniqueUsers: number }>;
  getAllPosterUsageForMonth(monthYear: string): Promise<PosterGenerationUsage[]>;

  // Poster Generation Settings methods
  getPosterSettings(): Promise<PosterGenerationSettings>;
  updatePosterSettings(data: Partial<PosterGenerationSettings>): Promise<PosterGenerationSettings>;

  // Gift Notification methods
  createGiftNotification(notification: any): Promise<any>;
  getGiftNotifications(userId: number): Promise<any[]>;
  getUnreadGiftNotifications(userId: number): Promise<any[]>;
  markGiftNotificationAsRead(id: number): Promise<any>;
  
  // Friendship methods for gift recipient selection
  getUserFriends(userId: number): Promise<any[]>;
  searchUsersByPhone(phone: string): Promise<any[]>;
  
  // Extended friendship methods
  getPendingFriendRequests(userId: number): Promise<any[]>;
  getSentFriendRequests(userId: number): Promise<any[]>;
  getFriendship(id: number): Promise<any>;
  getFriendshipBetweenUsers(userId1: number, userId2: number): Promise<any>;
  createFriendship(friendship: any): Promise<any>;
  updateFriendshipStatus(id: number, status: string): Promise<any>;
  removeFriendship(userId: number, friendId: number): Promise<void>;
  areFriends(userId1: number, userId2: number): Promise<boolean>;
  
  // Friend gifts methods
  getFriendGiftsByReceiver(userId: number): Promise<any[]>;
  createFriendGift(gift: any): Promise<any>;
  
  // Public profile methods - using user.id as the sole identifier
  getPublicProfile(userId: number): Promise<{
    id: number;
    displayName: string | null;
    username: string;
    profilePicture: string | null;
    bannerImage: string | null;
    bio: string | null;
    profileVisibility: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE' | null;
    shareFavorites: boolean | null;
    shareWishlist: boolean | null;
    shareChallenges: boolean | null;
    shareConfirmedEvents: boolean | null;
  } | undefined>;
  searchUsers(query: string, currentUserId?: number): Promise<Array<{
    id: number;
    displayName: string | null;
    username: string;
    profilePicture: string | null;
    profileVisibility: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE' | null;
  }>>;
  checkFriendship(userId1: number, userId2: number): Promise<boolean>;
  checkActiveFriendshipRecord(userId1: number, userId2: number): Promise<any | null>;

  // Big Fix 1 - Additional methods
  // Ad Campaign methods
  getAdCampaigns(businessId: number): Promise<any[]>;
  getAdCampaign(id: number): Promise<any>;
  createAdCampaign(campaign: any): Promise<any>;
  updateAdCampaign(id: number, data: any): Promise<any>;
  deleteAdCampaign(id: number): Promise<void>;

  // Business Availability methods
  getBusinessAvailability(businessId: number, startDate?: Date, endDate?: Date): Promise<any[]>;
  createBusinessAvailability(availability: any): Promise<any>;
  updateBusinessAvailability(id: number, data: any): Promise<any>;
  deleteBusinessAvailability(id: number): Promise<void>;

  // Wallet enhancements
  getWalletTransactions(userId: number, startDate?: Date, endDate?: Date): Promise<any[]>;

  // Support enhancements
  getAllSupportTickets(filters?: { status?: string; priority?: string; assignedTo?: number }): Promise<any[]>;
  getCannedResponses(): Promise<any[]>;
  createCannedResponse(response: any): Promise<any>;
  updateCannedResponse(id: number, data: any): Promise<any>;
  deleteCannedResponse(id: number): Promise<void>;
  incrementCannedResponseUsage(id: number): Promise<void>;

  // POS Transaction methods
  createPosTransaction(transaction: any): Promise<any>;
  getPosTransactionsByBusiness(businessId: number): Promise<any[]>;
  getPosTransaction(id: number): Promise<any>;
  updatePosTransactionStatus(id: number, status: string): Promise<any>;

  // Inventory enhancements
  getInventoryItemByBarcode(barcode: string): Promise<any>;
  getBusinessSuppliers(businessId: number): Promise<any[]>;
  createBusinessSupplier(supplier: any): Promise<any>;
  updateBusinessSupplier(id: number, data: any): Promise<any>;
  deleteBusinessSupplier(id: number): Promise<void>;
  getInventoryBarcodes(businessId: number): Promise<any[]>;
  createInventoryBarcode(barcode: any): Promise<any>;
  deleteInventoryBarcode(id: number): Promise<void>;

  // Review enhancements
  getReview(id: number): Promise<any>;
  updateReview(id: number, data: any): Promise<any>;
  deleteReview(id: number): Promise<void>;
  getReviewsByUser(userId: number): Promise<any[]>;

  // Review Media methods
  getReviewMedia(reviewId: number): Promise<any[]>;
  createReviewMedia(media: any): Promise<any>;
  deleteReviewMedia(id: number): Promise<void>;
  deleteReviewMediaByReview(reviewId: number): Promise<void>;

  // Review Report methods
  createReviewReport(report: InsertReviewReport): Promise<ReviewReport>;
  getReviewReportByReviewAndUser(reviewId: number, reporterId: number): Promise<ReviewReport | undefined>;
  getReviewReportCountByReview(reviewId: number): Promise<number>;
  getPendingReviewReports(limit: number, offset: number): Promise<{ reports: any[]; total: number }>;
  updateReviewReportStatus(id: number, status: 'pending' | 'dismissed' | 'actioned'): Promise<ReviewReport>;
  dismissReviewReportsByReview(reviewId: number): Promise<void>;
  getReviewReport(id: number): Promise<ReviewReport | undefined>;
  getUserReportedReviewIds(userId: number, reviewIds: number[]): Promise<number[]>;

  // User Report methods
  createUserReport(report: InsertUserReport): Promise<UserReport>;
  getUserReportByReporterAndTarget(reporterId: number, reportedUserId: number): Promise<UserReport | undefined>;

  // Order enhancements
  getOrdersByBusinessAndDateRange(businessId: number, startDate: Date, endDate: Date): Promise<any[]>;

  // ========== Admin Dashboard Methods ==========
  
  // User Management (Admin)
  getAllUsers(filters?: { role?: string; search?: string; limit?: number; offset?: number }): Promise<any[]>;
  getUsersCount(filters?: { role?: string; search?: string }): Promise<number>;
  suspendUser(userId: number, reason: string): Promise<void>;
  unsuspendUser(userId: number): Promise<void>;

  // Business Management (Admin)
  getAllBusinesses(filters?: { status?: string; type?: string; search?: string; limit?: number; offset?: number }): Promise<any[]>;
  getBusinessesCount(filters?: { status?: string; type?: string; search?: string }): Promise<number>;
  approveBusiness(businessId: number): Promise<void>;
  rejectBusiness(businessId: number, reason: string): Promise<void>;

  // Financial Oversight (Admin)
  getFinancialSummary(): Promise<any>;
  getAllWalletBalances(limit?: number, offset?: number): Promise<any[]>;
  getAllTransactions(filters?: { type?: string; startDate?: Date; endDate?: Date; limit?: number; offset?: number }): Promise<any[]>;

  // System Monitoring (Admin)
  recordSystemMetric(metric: any): Promise<any>;
  getSystemMetrics(metricType?: string, hours?: number): Promise<any[]>;
  getSystemHealth(): Promise<any>;

  // Dispute Resolution (Admin)
  createDispute(dispute: any): Promise<any>;
  getDispute(id: number): Promise<any>;
  getAllDisputes(filters?: { status?: string; type?: string; priority?: string; assignedTo?: number; limit?: number; offset?: number }): Promise<any[]>;
  getDisputesCount(filters?: { status?: string; type?: string; priority?: string }): Promise<number>;
  updateDispute(id: number, data: any): Promise<any>;
  assignDispute(disputeId: number, adminId: number): Promise<any>;
  resolveDispute(disputeId: number, resolution: string, refundAmount?: number): Promise<any>;
  unassignDispute(id: number): Promise<any>;
  getDisputeMessages(disputeId: number): Promise<any[]>;
  createDisputeMessage(message: any): Promise<any>;
  getDisputesNeedingEscalation(): Promise<any[]>;
  escalateDispute(id: number, data: { escalationLevel: number; priority: string; escalatedToUserId: number | null; escalationHistory: any[] }): Promise<any>;
  getSuperAdminUsers(): Promise<any[]>;

  // Admin Activity Log
  logAdminActivity(activity: any): Promise<any>;
  getAdminActivityLog(adminId?: number, limit?: number): Promise<any[]>;

  // Tour Listings methods
  getTourListing(id: number): Promise<TourListing | undefined>;
  getTourListings(activeOnly?: boolean): Promise<TourListing[]>;
  getTourListingsByBusiness(businessId: number): Promise<TourListing[]>;
  getTourListingsByUser(userId: number): Promise<TourListing[]>;
  createTourListing(listing: InsertTourListing): Promise<TourListing>;
  updateTourListing(id: number, data: Partial<InsertTourListing>): Promise<TourListing>;
  deleteTourListing(id: number): Promise<void>;
  getTourListingReviews(tourListingId: number): Promise<TourListingReview[]>;
  createTourListingReview(review: InsertTourListingReview): Promise<TourListingReview>;
  deleteTourListingReview(reviewId: number, userId: number): Promise<void>;

  // ============================================================================
  // DELIVERY TRACKING SYSTEM
  // ============================================================================
  
  // Order Delivery methods
  getOrderDelivery(orderId: number): Promise<OrderDelivery | undefined>;
  getOrderDeliveryById(id: number): Promise<OrderDelivery | undefined>;
  getDeliveryOrdersByBusiness(businessId: number): Promise<OrderDelivery[]>;
  getDeliveryOrdersByDriver(driverId: number): Promise<OrderDelivery[]>;
  createOrderDelivery(delivery: InsertOrderDelivery): Promise<OrderDelivery>;
  updateOrderDelivery(orderId: number, data: Partial<InsertOrderDelivery>): Promise<OrderDelivery>;
  assignDeliveryDriver(orderId: number, driverId: number, driverUserId: number): Promise<OrderDelivery>;
  updateDeliveryStatus(orderId: number, status: string, timestamp?: Date): Promise<OrderDelivery>;
  setDeliveryPickupQr(orderId: number, qrTokenId: number): Promise<OrderDelivery>;
  setDeliveryDropoffQr(orderId: number, qrTokenId: number): Promise<OrderDelivery>;

  // ============================================================================
  // QR PAYMENT INTENTS (Scan-to-Pay)
  // ============================================================================
  createQrPaymentIntent(intent: InsertQrPaymentIntent): Promise<QrPaymentIntent>;
  getQrPaymentIntent(id: number): Promise<QrPaymentIntent | undefined>;
  getQrPaymentIntentByCode(qrCode: string): Promise<QrPaymentIntent | undefined>;
  getQrPaymentIntentsByBusiness(businessId: number, limit?: number): Promise<QrPaymentIntent[]>;
  updateQrPaymentIntent(id: number, data: Partial<QrPaymentIntent>): Promise<QrPaymentIntent>;
  completeQrPayment(id: number, payerId: number, paymentMethod: string, transactionId: string): Promise<QrPaymentIntent>;
  expireQrPaymentIntent(id: number): Promise<QrPaymentIntent>;
  cancelQrPaymentIntent(id: number): Promise<QrPaymentIntent>;
  setQrPaymentScanSession(intentId: number, userId: number, sessionToken: string): Promise<QrPaymentIntent>;
  validateQrPaymentSession(qrCode: string, sessionToken: string, userId: number): Promise<{ valid: boolean; intent?: QrPaymentIntent; error?: string }>;
  atomicWalletDebit(userId: number, amount: number): Promise<{ success: boolean; newBalance: string; error?: string }>;

  // ============================================================================
  // PAYMENT POOLS (Open Tabs)
  // ============================================================================
  createPaymentPool(pool: InsertPaymentPool): Promise<PaymentPool>;
  getPaymentPool(id: number): Promise<PaymentPool | undefined>;
  getActivePoolForUser(userId: number, businessId: number): Promise<PaymentPool | undefined>;
  getActivePoolsForBusiness(businessId: number): Promise<PaymentPool[]>;
  getPoolsForUser(userId: number): Promise<PaymentPool[]>;
  updatePaymentPool(id: number, data: Partial<PaymentPool>): Promise<PaymentPool>;
  addOrderToPool(poolId: number, orderId: number): Promise<void>;
  updatePoolTotal(poolId: number): Promise<PaymentPool>;
  closePaymentPool(id: number): Promise<PaymentPool>;
  completePaymentPool(id: number, paymentMethod: string, transactionId: string): Promise<PaymentPool>;
  cancelPaymentPool(id: number): Promise<PaymentPool>;
  getPoolOrders(poolId: number): Promise<any[]>;

  // ============================================================================
  // TIP ALLOCATIONS
  // ============================================================================
  getBusinessTipsSummary(businessId: number): Promise<{ today: string; thisWeek: string; thisMonth: string }>;
  getEmployeeTipsSummary(businessId: number): Promise<Array<{
    employeeId: number;
    employeeName: string;
    position: string;
    today: string;
    thisWeek: string;
    thisMonth: string;
  }>>;
  createTipAllocation(data: InsertTipAllocation): Promise<TipAllocation>;
  getTipAllocations(businessId: number): Promise<TipAllocation[]>;
  attributeOrderTip(orderId: number): Promise<void>;

  // Employee Clock Session methods
  getActiveClockSession(userId: number): Promise<EmployeeClockSession | undefined>;
  getActiveClockSessionForBusiness(userId: number, businessId: number): Promise<EmployeeClockSession | undefined>;
  getClockSessionsByBusiness(businessId: number, activeOnly?: boolean): Promise<EmployeeClockSession[]>;
  createClockSession(session: InsertEmployeeClockSession): Promise<EmployeeClockSession>;
  endClockSession(sessionId: number): Promise<EmployeeClockSession>;
  updateClockSession(sessionId: number, updates: Partial<{
    isOnBreak: boolean;
    breakStartTime: Date | null;
    totalBreakMinutes: number;
    clockInTime: Date;
    clockOutTime: Date | null;
    totalMinutes: number | null;
    notes: string | null;
  }>): Promise<EmployeeClockSession>;
  getClockSession(sessionId: number): Promise<EmployeeClockSession | undefined>;

  // Time-off request methods
  getTimeOffRequest(id: number): Promise<TimeOffRequest | undefined>;
  getTimeOffRequests(businessId: number): Promise<TimeOffRequest[]>;
  getTimeOffRequestsByEmployee(employeeId: number): Promise<TimeOffRequest[]>;
  createTimeOffRequest(request: InsertTimeOffRequest): Promise<TimeOffRequest>;
  updateTimeOffRequest(id: number, data: Partial<{ status: string; reviewedBy: number; reviewedAt: Date; reviewNote: string }>): Promise<TimeOffRequest>;
  getApprovedTimeOffForDate(businessId: number, date: string): Promise<TimeOffRequest[]>;
  getApprovedTimeOffForEmployee(employeeId: number): Promise<TimeOffRequest[]>;

  // Team chat message methods
  getTeamChatMessages(businessId: number, limit?: number): Promise<TeamChatMessage[]>;
  createTeamChatMessage(message: InsertTeamChatMessage): Promise<TeamChatMessage>;

  // Knowledge Base methods
  getKnowledgeBaseArticle(id: number): Promise<KnowledgeBaseArticle | undefined>;
  getKnowledgeBaseArticles(category?: string, publishedOnly?: boolean): Promise<KnowledgeBaseArticle[]>;
  searchKnowledgeBase(searchTerm: string): Promise<KnowledgeBaseArticle[]>;
  createKnowledgeBaseArticle(article: InsertKnowledgeBaseArticle): Promise<KnowledgeBaseArticle>;
  updateKnowledgeBaseArticle(id: number, data: Partial<InsertKnowledgeBaseArticle>): Promise<KnowledgeBaseArticle>;
  deleteKnowledgeBaseArticle(id: number): Promise<void>;
}

/** @deprecated Legacy in-memory storage — NOT used in production. The app uses DatabaseStorage (PostgreSQL). Retained only for potential test use. */
export class MemStorage {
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
  private systemHealthMap: Map<number, SystemHealthMetric>;
  private financialSummaries: Map<number, FinancialSummary>;
  // Superadmin analytics and financial tracking
  private platformAnalytics: Map<number, PlatformAnalytic>;
  private paymentAnalytics: Map<number, PaymentAnalytic>;
  private inventoryItems: Map<number, InventoryItem>;
  private inventoryTransactions: Map<number, InventoryTransaction>;
  // Product management maps
  private products: Map<number, Product>;

  // Event Ticket system maps
  private eventTicketTypes: Map<number, EventTicketType>;
  private tickets: Map<number, Ticket>;

  // Booking system maps
  private bookings: Map<number, Booking>;
  private businessServices: Map<number, BusinessService>;
  private businessStaffMap: Map<number, BusinessStaff>;

  // Order system maps
  private orderItems: Map<number, any>;

  // Vibes Feature maps
  private eventAlbumsMap: Map<number, EventAlbum>;
  private eventPhotosMap: Map<number, EventPhoto>;
  private eventRatingsMap: Map<number, EventRating>;

  // Business Credits maps
  private businessCreditsMap: Map<number, BusinessCredit>;
  private businessCreditTransactionsMap: Map<number, BusinessCreditTransaction>;

  // Happy Hour Listings
  private happyHourListingsMap: Map<number, HappyHourListing>;

  private tradingItemsMap: Map<number, TradingItem>;
  private qrTokensMap: Map<number, QrToken>;
  private orderDeliveriesMap: Map<number, OrderDelivery>;
  private knowledgeBaseArticlesMap: Map<number, KnowledgeBaseArticle>;
  private posReturnsMap: Map<number, PosReturn>;
  private storeCreditsMap: Map<number, StoreCredit>;
  private purchaseOrdersMap: Map<number, PurchaseOrder>;
  private purchaseOrderItemsMap: Map<number, PurchaseOrderItem>;
  private walletTransactionsMap: Map<number, any>;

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
  // Inventory management IDs
  private inventoryItemCurrentId: number;
  private inventoryTransactionCurrentId: number;
  // Product management IDs
  private productCurrentId: number;

  // Event Ticket system IDs
  private eventTicketTypeCurrentId: number;
  private ticketCurrentId: number;

  // Booking system IDs
  private bookingCurrentId: number;
  private businessServiceCurrentId: number;
  private businessStaffCurrentId: number;

  // Vibes Feature IDs
  private eventAlbumCurrentId: number;
  private eventPhotoCurrentId: number;
  private eventRatingCurrentId: number;

  // Order system IDs
  private orderItemCurrentId: number;

  // Business Credits IDs
  private businessCreditCurrentId: number;
  private businessCreditTransactionCurrentId: number;

  // Happy Hour Listings ID
  private happyHourListingCurrentId: number;

  private tradingItemCurrentId: number;
  private qrTokenCurrentId: number;
  private orderDeliveryCurrentId: number;
  private knowledgeBaseArticleCurrentId: number;
  private posReturnCurrentId: number;
  private storeCreditCurrentId: number;
  private purchaseOrderCurrentId: number;
  private purchaseOrderItemCurrentId: number;
  private walletTransactionCurrentId: number;

  constructor() {
    // Use PostgreSQL for persistent session storage
    this.sessionStore = new PostgresSessionStore({
      pool: pool as any,
      createTableIfMissing: true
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
    this.systemHealthMap = new Map();
    this.financialSummaries = new Map();
    // Superadmin analytics and financial tracking maps
    this.platformAnalytics = new Map();
    this.paymentAnalytics = new Map();

    // Inventory management maps
    this.inventoryItems = new Map();
    this.inventoryTransactions = new Map();
    // Product management maps
    this.products = new Map();

    // Event Ticket system maps
    this.eventTicketTypes = new Map();
    this.tickets = new Map();

    // Booking system maps
    this.bookings = new Map();
    this.businessServices = new Map();
    this.businessStaffMap = new Map();

    // Order system maps
    this.orderItems = new Map();

    // Vibes Feature maps
    this.eventAlbumsMap = new Map();
    this.eventPhotosMap = new Map();
    this.eventRatingsMap = new Map();

    // Business Credits maps
    this.businessCreditsMap = new Map();
    this.businessCreditTransactionsMap = new Map();

    // Happy Hour Listings
    this.happyHourListingsMap = new Map();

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

    // Inventory management IDs
    this.inventoryItemCurrentId = 1;
    this.inventoryTransactionCurrentId = 1;
    // Product management IDs
    this.productCurrentId = 1;

    // Event Ticket system IDs
    this.eventTicketTypeCurrentId = 1;
    this.ticketCurrentId = 1;

    // Booking system IDs
    this.bookingCurrentId = 1;
    this.businessServiceCurrentId = 1;
    this.businessStaffCurrentId = 1;

    // Vibes Feature IDs
    this.eventAlbumCurrentId = 1;
    this.eventPhotoCurrentId = 1;
    this.eventRatingCurrentId = 1;

    // Order system IDs
    this.orderItemCurrentId = 1;

    // Business Credits IDs
    this.businessCreditCurrentId = 1;
    this.businessCreditTransactionCurrentId = 1;

    // Happy Hour Listings ID
    this.happyHourListingCurrentId = 1;

    this.tradingItemsMap = new Map();
    this.qrTokensMap = new Map();
    this.orderDeliveriesMap = new Map();
    this.knowledgeBaseArticlesMap = new Map();
    this.posReturnsMap = new Map();
    this.storeCreditsMap = new Map();
    this.purchaseOrdersMap = new Map();
    this.purchaseOrderItemsMap = new Map();
    this.walletTransactionsMap = new Map();

    this.tradingItemCurrentId = 1;
    this.qrTokenCurrentId = 1;
    this.orderDeliveryCurrentId = 1;
    this.knowledgeBaseArticleCurrentId = 1;
    this.posReturnCurrentId = 1;
    this.storeCreditCurrentId = 1;
    this.purchaseOrderCurrentId = 1;
    this.purchaseOrderItemCurrentId = 1;
    this.walletTransactionCurrentId = 1;

    // Sample initialization with default data will happen in routes.ts
  }

  async clearAllData(): Promise<void> {
    // Store the superadmin user, if it exists
    let superadmin: User | undefined = Array.from(this.users.values()).find(user => user.role === 'SUPERADMIN');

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
    this.systemHealthMap = new Map();
    this.financialSummaries = new Map();
    this.platformAnalytics = new Map();
    this.paymentAnalytics = new Map();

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

    this.tradingItemsMap = new Map();
    this.qrTokensMap = new Map();
    this.orderDeliveriesMap = new Map();
    this.knowledgeBaseArticlesMap = new Map();
    this.posReturnsMap = new Map();
    this.storeCreditsMap = new Map();
    this.purchaseOrdersMap = new Map();
    this.purchaseOrderItemsMap = new Map();
    this.walletTransactionsMap = new Map();
    this.tradingItemCurrentId = 1;
    this.qrTokenCurrentId = 1;
    this.orderDeliveryCurrentId = 1;
    this.knowledgeBaseArticleCurrentId = 1;
    this.posReturnCurrentId = 1;
    this.storeCreditCurrentId = 1;
    this.purchaseOrderCurrentId = 1;
    this.purchaseOrderItemCurrentId = 1;
    this.walletTransactionCurrentId = 1;

    // Restore the superadmin user
    if (superadmin) {
      this.users.set(this.userCurrentId++, superadmin);
    }
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserCount(): Promise<number> {
    return this.users.size;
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

  async getUserByAccountId(accountId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.accountId === accountId,
    );
  }

  async getUserByProfileQrToken(token: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.profileQrToken === token,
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

  async setResetPasswordToken(userId: number, token: string, expiry: Date): Promise<void> {
    const user = this.users.get(userId);
    if (!user) throw new Error(`User not found: ${userId}`);
    user.resetPasswordToken = token;
    user.resetPasswordExpiry = expiry;
    this.users.set(userId, user);
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    for (const user of this.users.values()) {
      if (user.resetPasswordToken === token) {
        return user;
      }
    }
    return undefined;
  }

  async clearResetPasswordToken(userId: number): Promise<void> {
    const user = this.users.get(userId);
    if (!user) throw new Error(`User not found: ${userId}`);
    user.resetPasswordToken = null;
    user.resetPasswordExpiry = null;
    this.users.set(userId, user);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const now = new Date();
    
    const user: User = {
      ...insertUser,
      id,
      createdAt: now,
      authProvider: insertUser.authProvider || 'LOCAL',
      password: insertUser.password || null,
      fullName: insertUser.fullName || null,
      profilePicture: insertUser.profilePicture || null,
      profilePictureType: insertUser.profilePictureType || null,
      authProviderId: insertUser.authProviderId || null,
      role: insertUser.role || 'CUSTOMER',
      emailVerified: insertUser.emailVerified || false,
      lastLogin: null,
      lastActive: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      preferredLanguage: insertUser.preferredLanguage || 'en',
      shareFavorites: true,
      allowGiftsFromFriends: true,
      walletBalance: (insertUser as any).walletBalance || '0.00',
      verificationToken: null,
      verificationTokenExpiry: null,
      updatedAt: now
    } as any;
    this.users.set(id, user);
    return user;
  }

  async createUserWithId(explicitId: number, insertUser: InsertUser): Promise<User> {
    const now = new Date();
    const user: User = {
      ...insertUser,
      id: explicitId,
      createdAt: now,
      authProvider: insertUser.authProvider || 'LOCAL',
      password: insertUser.password || null,
      fullName: insertUser.fullName || null,
      profilePicture: insertUser.profilePicture || null,
      profilePictureType: insertUser.profilePictureType || null,
      authProviderId: insertUser.authProviderId || null,
      role: insertUser.role || 'CUSTOMER',
      emailVerified: insertUser.emailVerified || false,
      lastLogin: null,
      lastActive: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      preferredLanguage: insertUser.preferredLanguage || 'en',
      shareFavorites: true,
      allowGiftsFromFriends: true,
      walletBalance: (insertUser as any).walletBalance || '0.00',
      verificationToken: null,
      verificationTokenExpiry: null,
      updatedAt: now
    } as any;
    this.users.set(explicitId, user);
    if (explicitId >= this.userCurrentId) {
      this.userCurrentId = explicitId + 1;
    }
    return user;
  }

  async resetUserIdSequence(nextId: number): Promise<void> {
    this.userCurrentId = nextId;
  }

  async updateUser(id: number, data: Partial<Omit<typeof users.$inferSelect, 'id' | 'createdAt' | 'updatedAt' | 'email' | 'username'>>): Promise<User> {
    const user = await this.getUser(id);
    if (!user) throw new Error(`User not found: ${id}`);

    const updatedUser: User = {
      ...user,
      ...data
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // Business methods
  async getBusiness(id: number): Promise<Business | undefined> {
    return this.businesses.get(id);
  }

  async getBusinessById(id: number): Promise<Business | undefined> {
    return this.getBusiness(id);
  }

  async getBusinessByOwnerId(ownerId: number): Promise<Business | undefined> {
    return Array.from(this.businesses.values()).find(
      (business) => business.ownerId === ownerId,
    );
  }

  async getBusinessesByType(type: string, limit: number = 100): Promise<Business[]> {
    return Array.from(this.businesses.values())
      .filter(business => business.businessType === type)
      .slice(0, limit);
  }

  async getBusinessesByOwner(ownerId: number): Promise<Business[]> {
    return Array.from(this.businesses.values())
      .filter(business => business.ownerId === ownerId);
  }

  async getBusinessByOwner(ownerId: number): Promise<Business | undefined> {
    const byOwner = Array.from(this.businesses.values())
      .find(business => business.ownerId === ownerId);
    if (byOwner) return byOwner;
    const bizAccount = await this.getBusinessAccountByUserId(ownerId);
    if (bizAccount) {
      return Array.from(this.businesses.values())
        .find(b => b.id === bizAccount.businessId);
    }
    return undefined;
  }

  async getBusinessesWithExpiringSubscriptions(beforeDate: Date): Promise<Business[]> {
    const now = new Date();
    return Array.from(this.businesses.values()).filter(b =>
      b.subscriptionStatus === 'active' &&
      b.subscriptionType && b.subscriptionType !== 'NONE' &&
      b.nextBillingDate &&
      new Date(b.nextBillingDate) >= now &&
      new Date(b.nextBillingDate) <= beforeDate
    );
  }

  async getBusinessesInSubscriptionGracePeriod(now: Date): Promise<Business[]> {
    return Array.from(this.businesses.values()).filter(b =>
      b.subscriptionStatus === 'past_due' &&
      b.subscriptionGracePeriodEnd && new Date(b.subscriptionGracePeriodEnd) <= now
    );
  }

  async getBusinessCategories(businessId: number): Promise<BusinessCategory[]> {
    return Array.from(this.businessCategories.values())
      .filter(category => category.businessId === businessId);
  }

  async deleteBusinessCategoriesByBusiness(businessId: number): Promise<void> {
    for (const [id, category] of this.businessCategories.entries()) {
      if (category.businessId === businessId) {
        this.businessCategories.delete(id);
      }
    }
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
      createdAt: now,
    } as any;
    this.businesses.set(id, newBusiness);
    return newBusiness;
  }

  async updateBusiness(id: number, data: Partial<InsertBusiness>): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) throw new Error(`Business not found: ${id}`);

    const updatedBusiness: Business = {
      ...business,
      ...data,
    } as any;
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
    const newHours: BusinessHours = { ...hours, id } as any;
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

  async getDeals(limit: number = 200): Promise<Deal[]> {
    return Array.from(this.deals.values())
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async getDealsByBusiness(businessId: number): Promise<Deal[]> {
    return Array.from(this.deals.values())
      .filter(deal => deal.businessId === businessId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }

  async createDeal(deal: InsertDeal): Promise<Deal> {
    const id = this.dealCurrentId++;
    const now = new Date();
    const newDeal: Deal = {
      ...deal,
      id,
      createdAt: now
    } as any;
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

  // Advertisement methods
  private advertisements = new Map<number, Advertisement>();
  private advertisementCurrentId = 1;

  async getAdvertisement(id: number): Promise<Advertisement | undefined> {
    return this.advertisements.get(id);
  }

  async getAdvertisements(limit: number = 10): Promise<Advertisement[]> {
    return Array.from(this.advertisements.values())
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      .slice(0, limit);
  }

  async getAdvertisementsByCategory(category: string): Promise<Advertisement[]> {
    return Array.from(this.advertisements.values())
      .filter(ad => ad.category === category);
  }

  async getAdvertisementsByBusiness(businessId: number): Promise<Advertisement[]> {
    return Array.from(this.advertisements.values())
      .filter(ad => ad.businessId === businessId);
  }

  async getActiveAdvertisementsByCategory(category: string): Promise<Advertisement[]> {
    const now = new Date();
    return Array.from(this.advertisements.values())
      .filter(ad => 
        ad.category === category && 
        ad.isActive && 
        ad.paymentStatus === 'PAID' &&
        ad.startDate <= now && 
        ad.endDate >= now
      );
  }

  async createAdvertisement(ad: InsertAdvertisement): Promise<Advertisement> {
    const id = this.advertisementCurrentId++;
    const now = new Date();
    const newAd: Advertisement = {
      ...ad,
      id,
      createdAt: now,
      updatedAt: now
    } as any;
    this.advertisements.set(id, newAd);
    return newAd;
  }

  async updateAdvertisement(id: number, data: Partial<InsertAdvertisement>): Promise<Advertisement> {
    const ad = await this.getAdvertisement(id);
    if (!ad) throw new Error(`Advertisement not found: ${id}`);

    const updatedAd: Advertisement = {
      ...ad,
      ...data,
      updatedAt: new Date()
    };
    this.advertisements.set(id, updatedAd);
    return updatedAd;
  }

  async deleteAdvertisement(id: number): Promise<void> {
    if (!this.advertisements.has(id)) throw new Error(`Advertisement not found: ${id}`);
    this.advertisements.delete(id);
  }

  // Premium status check - checks if business has any active paid content
  async checkBusinessPremiumStatus(businessId: number): Promise<boolean> {
    const now = new Date();
    
    // Check for active paid advertisements
    const hasActiveAds = Array.from(this.advertisements.values()).some(ad =>
      ad.businessId === businessId &&
      ad.isActive &&
      ad.paymentStatus === 'PAID' &&
      ad.startDate <= now &&
      ad.endDate >= now
    );
    if (hasActiveAds) return true;

    // Check for active paid deals/special offers
    const hasActiveDeals = Array.from(this.deals.values()).some(deal =>
      deal.businessId === businessId &&
      deal.isActive &&
      deal.paymentStatus === 'PAID' &&
      (!deal.validUntil || deal.validUntil >= now)
    );
    if (hasActiveDeals) return true;

    return false;
  }

  async getBusinessesWithActivePaidContent(): Promise<number[]> {
    const now = new Date();
    const businessIds = new Set<number>();

    // Get businesses with active paid advertisements
    Array.from(this.advertisements.values()).forEach(ad => {
      if (ad.isActive && ad.paymentStatus === 'PAID' && ad.startDate <= now && ad.endDate >= now) {
        businessIds.add(ad.businessId);
      }
    });

    // Get businesses with active paid deals
    Array.from(this.deals.values()).forEach(deal => {
      if (deal.isActive && deal.paymentStatus === 'PAID' && (!deal.validUntil || deal.validUntil >= now)) {
        businessIds.add(deal.businessId);
      }
    });

    return Array.from(businessIds);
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
    } as any;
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

  async getEventsByBusiness(businessId: number): Promise<Event[]> {
    return Array.from(this.events.values())
      .filter(e => e.businessId === businessId)
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }

  // Happy Hour Listing methods
  async getHappyHourListings(): Promise<HappyHourListing[]> {
    return Array.from(this.happyHourListingsMap.values())
      .filter(l => l.status === 'active');
  }

  async getHappyHourListingsByBusiness(businessId: number): Promise<HappyHourListing[]> {
    return Array.from(this.happyHourListingsMap.values())
      .filter(l => l.businessId === businessId);
  }

  async getHappyHourListing(id: number): Promise<HappyHourListing | undefined> {
    return this.happyHourListingsMap.get(id);
  }

  async createHappyHourListing(listing: InsertHappyHourListing): Promise<HappyHourListing> {
    const id = this.happyHourListingCurrentId++;
    const now = new Date();
    const newListing: HappyHourListing = {
      ...listing,
      id,
      description: listing.description || null,
      imageUrl: listing.imageUrl || null,
      drinkSpecials: listing.drinkSpecials || null,
      foodSpecials: listing.foodSpecials || null,
      discountPercentage: listing.discountPercentage || null,
      location: listing.location || null,
      status: listing.status || 'active',
      validFrom: listing.validFrom || null,
      validUntil: listing.validUntil || null,
      createdAt: now,
      updatedAt: now
    };
    this.happyHourListingsMap.set(id, newListing);
    return newListing;
  }

  async updateHappyHourListing(id: number, data: Partial<InsertHappyHourListing>): Promise<HappyHourListing> {
    const listing = this.happyHourListingsMap.get(id);
    if (!listing) throw new Error(`Happy hour listing not found: ${id}`);
    const updated: HappyHourListing = {
      ...listing,
      ...data,
      updatedAt: new Date()
    };
    this.happyHourListingsMap.set(id, updated);
    return updated;
  }

  async deleteHappyHourListing(id: number): Promise<void> {
    if (!this.happyHourListingsMap.has(id)) throw new Error(`Happy hour listing not found: ${id}`);
    this.happyHourListingsMap.delete(id);
  }

  // Event Ticket Type methods
  async getEventTicketTypes(eventId: number): Promise<EventTicketType[]> {
    return Array.from(this.eventTicketTypes.values())
      .filter(ticketType => ticketType.eventId === eventId);
  }

  async getEventTicketType(id: number): Promise<EventTicketType | undefined> {
    return this.eventTicketTypes.get(id);
  }

  async createEventTicketType(ticketType: InsertEventTicketType): Promise<EventTicketType> {
    const id = this.eventTicketTypeCurrentId++;
    const now = new Date();
    const newTicketType: EventTicketType = {
      ...ticketType,
      id,
      soldCount: 0,
      description: ticketType.description || null,
      maxPerUser: ticketType.maxPerUser || null,
      createdAt: now
    };
    this.eventTicketTypes.set(id, newTicketType);
    return newTicketType;
  }

  async updateEventTicketType(id: number, data: Partial<InsertEventTicketType>): Promise<EventTicketType> {
    const ticketType = await this.getEventTicketType(id);
    if (!ticketType) throw new Error(`Event ticket type not found: ${id}`);

    const updatedTicketType: EventTicketType = {
      ...ticketType,
      ...data
    };
    this.eventTicketTypes.set(id, updatedTicketType);
    return updatedTicketType;
  }

  async deleteEventTicketType(id: number): Promise<void> {
    this.eventTicketTypes.delete(id);
  }

  async incrementTicketSoldCount(ticketTypeId: number, count: number): Promise<void> {
    const ticketType = await this.getEventTicketType(ticketTypeId);
    if (!ticketType) throw new Error(`Event ticket type not found: ${ticketTypeId}`);

    const updatedTicketType: EventTicketType = {
      ...ticketType,
      soldCount: (ticketType.soldCount || 0) + count
    };
    this.eventTicketTypes.set(ticketTypeId, updatedTicketType);
  }

  // Ticket purchase and management methods
  async createTicket(ticket: InsertTicket): Promise<Ticket> {
    const id = this.ticketCurrentId++;
    const now = new Date();
    const newTicket: Ticket = {
      ...ticket,
      id,
      status: ticket.status || 'ACTIVE',
      isGift: ticket.isGift || false,
      senderId: ticket.senderId || null,
      receiverId: ticket.receiverId || null,
      giftMessage: ticket.giftMessage || null,
      giftSentAt: ticket.giftSentAt || null,
      giftAcceptedAt: ticket.giftAcceptedAt || null,
      usedAt: ticket.usedAt || null,
      paymentMethod: ticket.paymentMethod || null,
      paymentIntentId: ticket.paymentIntentId || null,
      purchasedAt: ticket.purchasedAt || now,
      createdAt: now
    };
    this.tickets.set(id, newTicket);
    return newTicket;
  }

  async getTicket(id: number): Promise<Ticket | undefined> {
    return this.tickets.get(id);
  }

  async getTicketByQRCode(qrCode: string): Promise<Ticket | undefined> {
    return Array.from(this.tickets.values())
      .find(ticket => ticket.qrCode === qrCode);
  }

  async getTicketByNumber(ticketNumber: string): Promise<Ticket | undefined> {
    return Array.from(this.tickets.values())
      .find(ticket => ticket.ticketNumber === ticketNumber);
  }

  async getUserTickets(userId: number): Promise<Ticket[]> {
    return Array.from(this.tickets.values())
      .filter(ticket => ticket.userId === userId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() || 0;
        const bTime = b.createdAt?.getTime() || 0;
        return bTime - aTime;
      });
  }

  async getEventTickets(eventId: number): Promise<Ticket[]> {
    return Array.from(this.tickets.values())
      .filter(ticket => ticket.eventId === eventId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() || 0;
        const bTime = b.createdAt?.getTime() || 0;
        return bTime - aTime;
      });
  }

  async updateTicketStatus(ticketId: number, status: string): Promise<Ticket> {
    const ticket = await this.getTicket(ticketId);
    if (!ticket) throw new Error(`Ticket not found: ${ticketId}`);

    const updatedTicket: Ticket = {
      ...ticket,
      status: status as any
    };
    this.tickets.set(ticketId, updatedTicket);
    return updatedTicket;
  }

  async markTicketAsUsed(ticketId: number): Promise<Ticket> {
    const ticket = await this.getTicket(ticketId);
    if (!ticket) throw new Error(`Ticket not found: ${ticketId}`);

    const now = new Date();
    const updatedTicket: Ticket = {
      ...ticket,
      status: 'USED',
      usedAt: now
    };
    this.tickets.set(ticketId, updatedTicket);
    return updatedTicket;
  }

  async giftTicket(ticketId: number, senderId: number, receiverId: number, message?: string): Promise<Ticket> {
    const ticket = await this.getTicket(ticketId);
    if (!ticket) throw new Error(`Ticket not found: ${ticketId}`);

    const now = new Date();
    const updatedTicket: Ticket = {
      ...ticket,
      status: 'GIFTED',
      isGift: true,
      senderId,
      receiverId,
      giftMessage: message || null,
      giftSentAt: now,
      userId: receiverId
    };
    this.tickets.set(ticketId, updatedTicket);
    return updatedTicket;
  }

  // Review methods
  async getReviewsByBusiness(businessId: number): Promise<Review[]> {
    return Array.from(this.reviews.values())
      .filter(review => review.businessId === businessId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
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
    } as any;
    this.reviews.set(id, newReview);
    return newReview;
  }

  async createReviewResponse(reviewResponse: InsertReviewResponse): Promise<ReviewResponse> {
    // MemStorage doesn't support this advanced feature - should use database
    return {} as ReviewResponse;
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

  // Wishlist methods (MemStorage)
  private wishlists = new Map<number, Wishlist>();
  private wishlistCurrentId = 1;

  async getWishlistsByUser(userId: number): Promise<Wishlist[]> {
    return Array.from(this.wishlists.values()).filter(w => w.userId === userId);
  }

  async getWishlistItem(id: number): Promise<Wishlist | undefined> {
    return this.wishlists.get(id);
  }

  async createWishlistItem(item: InsertWishlist): Promise<Wishlist> {
    const id = this.wishlistCurrentId++;
    const newItem: Wishlist = { ...item, id, createdAt: new Date() } as any;
    this.wishlists.set(id, newItem);
    return newItem;
  }

  async updateWishlistItem(id: number, data: Partial<InsertWishlist>): Promise<Wishlist | undefined> {
    const existing = this.wishlists.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...data };
    this.wishlists.set(id, updated);
    return updated;
  }

  async deleteWishlistItem(id: number, userId: number): Promise<void> {
    const item = this.wishlists.get(id);
    if (item && item.userId === userId) {
      this.wishlists.delete(id);
    }
  }

  // Pool Share methods (MemStorage)
  private poolShares = new Map<number, PoolShare>();
  private poolShareCurrentId = 1;
  private poolParticipants = new Map<number, PoolParticipant>();
  private poolParticipantCurrentId = 1;
  private poolItems = new Map<number, PoolItem>();
  private poolItemCurrentId = 1;
  private poolInvites = new Map<number, PoolInvite>();
  private poolInviteCurrentId = 1;

  async getPoolShare(id: number): Promise<PoolShare | undefined> {
    return this.poolShares.get(id);
  }

  async getPoolShareByCode(poolCode: string): Promise<PoolShare | undefined> {
    return Array.from(this.poolShares.values()).find(p => p.poolCode === poolCode);
  }

  async getPoolShareByQRCode(qrCode: string): Promise<PoolShare | undefined> {
    return Array.from(this.poolShares.values()).find(p => p.qrCode === qrCode);
  }

  async getPoolSharesByUser(userId: number): Promise<PoolShare[]> {
    const creatorPools = Array.from(this.poolShares.values()).filter(p => p.creatorId === userId);
    const participantPoolIds = Array.from(this.poolParticipants.values())
      .filter(p => p.userId === userId)
      .map(p => p.poolId);
    const participantPools = Array.from(this.poolShares.values())
      .filter(p => participantPoolIds.includes(p.id));
    const allPools = [...creatorPools, ...participantPools];
    return allPools.filter((pool, index, self) => index === self.findIndex(p => p.id === pool.id));
  }

  async getActivePoolSharesByUser(userId: number): Promise<PoolShare[]> {
    const allPools = await this.getPoolSharesByUser(userId);
    return allPools.filter(p => p.status === 'OPEN' || p.status === 'COLLECTING');
  }

  async getActivePoolsCreatedByUser(userId: number): Promise<PoolShare[]> {
    return Array.from(this.poolShares.values()).filter(
      p => p.creatorId === userId && (p.status === 'OPEN' || p.status === 'COLLECTING')
    );
  }

  async countActivePoolParticipation(userId: number): Promise<number> {
    // Count all active pools where user is involved (host or participant)
    // This is used for the "max 2 total pools" limit
    const activePools = await this.getActivePoolSharesByUser(userId);
    return activePools.length;
  }

  async createPoolShare(pool: InsertPoolShare): Promise<PoolShare> {
    const id = this.poolShareCurrentId++;
    const newPool: PoolShare = { ...pool, id, collectedAmount: '0', createdAt: new Date(), updatedAt: new Date() } as any;
    this.poolShares.set(id, newPool);
    return newPool;
  }

  async updatePoolShare(id: number, data: Partial<InsertPoolShare> & { collectedAmount?: string }): Promise<PoolShare> {
    const existing = this.poolShares.get(id);
    if (!existing) throw new Error('Pool not found');
    const updated = { ...existing, ...data, updatedAt: new Date() };
    this.poolShares.set(id, updated);
    return updated;
  }

  async deletePoolShare(poolId: number): Promise<void> {
    for (const [id, p] of this.poolParticipants.entries()) {
      if (p.poolId === poolId) this.poolParticipants.delete(id);
    }
    this.poolShares.delete(poolId);
  }

  async getPoolParticipants(poolId: number): Promise<PoolParticipant[]> {
    return Array.from(this.poolParticipants.values()).filter(p => p.poolId === poolId);
  }

  async getPoolParticipant(poolId: number, userId: number): Promise<PoolParticipant | undefined> {
    return Array.from(this.poolParticipants.values())
      .find(p => p.poolId === poolId && p.userId === userId);
  }

  async addPoolParticipant(participant: InsertPoolParticipant): Promise<PoolParticipant> {
    const id = this.poolParticipantCurrentId++;
    const newParticipant: PoolParticipant = { ...participant, id, joinedAt: new Date() } as any;
    this.poolParticipants.set(id, newParticipant);
    return newParticipant;
  }

  async updatePoolParticipant(id: number, data: Partial<InsertPoolParticipant>): Promise<PoolParticipant> {
    const existing = this.poolParticipants.get(id);
    if (!existing) throw new Error('Participant not found');
    const updated = { ...existing, ...data };
    this.poolParticipants.set(id, updated);
    return updated;
  }

  async getPoolItems(poolId: number): Promise<PoolItem[]> {
    return Array.from(this.poolItems.values()).filter(i => i.poolId === poolId);
  }

  async addPoolItem(item: InsertPoolItem): Promise<PoolItem> {
    const id = this.poolItemCurrentId++;
    const newItem: PoolItem = { ...item, id, createdAt: new Date() } as any;
    this.poolItems.set(id, newItem);
    return newItem;
  }

  async removePoolItem(id: number): Promise<void> {
    this.poolItems.delete(id);
  }

  async getPoolInvites(poolId: number): Promise<PoolInvite[]> {
    return Array.from(this.poolInvites.values()).filter(i => i.poolId === poolId);
  }

  async getPendingPoolInvitesForUser(userId: number): Promise<PoolInvite[]> {
    return Array.from(this.poolInvites.values())
      .filter(i => i.inviteeId === userId && i.status === 'PENDING');
  }

  async createPoolInvite(invite: InsertPoolInvite): Promise<PoolInvite> {
    const id = this.poolInviteCurrentId++;
    const newInvite: PoolInvite = { ...invite, id, createdAt: new Date() } as any;
    this.poolInvites.set(id, newInvite);
    return newInvite;
  }

  async updatePoolInviteStatus(id: number, status: string): Promise<PoolInvite> {
    const existing = this.poolInvites.get(id);
    if (!existing) throw new Error('Invite not found');
    const updated = { ...existing, status: status as any, respondedAt: new Date() };
    this.poolInvites.set(id, updated);
    return updated;
  }

  private eventInvites = new Map<number, EventInvite>();
  private eventInviteCurrentId = 1;

  async getEventInvitesForEvent(eventId: number): Promise<EventInvite[]> {
    return Array.from(this.eventInvites.values()).filter(i => i.eventId === eventId);
  }

  async getPendingEventInvitesForUser(userId: number): Promise<EventInvite[]> {
    return Array.from(this.eventInvites.values())
      .filter(i => i.inviteeId === userId && i.status === 'PENDING');
  }

  async createEventInvite(invite: InsertEventInvite): Promise<EventInvite> {
    const id = this.eventInviteCurrentId++;
    const newInvite: EventInvite = { ...invite, id, createdAt: new Date(), respondedAt: null } as any;
    this.eventInvites.set(id, newInvite);
    return newInvite;
  }

  async updateEventInviteStatus(id: number, status: string): Promise<EventInvite> {
    const existing = this.eventInvites.get(id);
    if (!existing) throw new Error('Event invite not found');
    const updated = { ...existing, status: status as any, respondedAt: new Date() };
    this.eventInvites.set(id, updated);
    return updated;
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
      } as any;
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
    } as any;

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
    } as any;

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
    } as any;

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

  async deleteSavedEvent(userId: number, eventId: number): Promise<void> {
    const entry = Array.from(this.savedEvents.values()).find(e => e.userId === userId && e.eventId === eventId);
    if (entry) this.savedEvents.delete(entry.id);
  }

  // User Notifications - MemStorage
  private userNotificationsMap = new Map<number, UserNotification>();
  private userNotificationCounter = 0;

  async getUserNotifications(userId: number): Promise<UserNotification[]> {
    return Array.from(this.userNotificationsMap.values())
      .filter(n => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async createUserNotification(notification: InsertUserNotification): Promise<UserNotification> {
    const id = ++this.userNotificationCounter;
    const newNotification: UserNotification = {
      ...notification,
      id,
      icon: notification.icon || 'bell',
      isRead: notification.isRead ?? false,
      createdAt: new Date(),
    } as any;
    this.userNotificationsMap.set(id, newNotification);
    return newNotification;
  }

  async markNotificationRead(id: number, userId: number): Promise<UserNotification> {
    const notification = this.userNotificationsMap.get(id);
    if (!notification || notification.userId !== userId) {
      throw new Error(`Notification not found: ${id}`);
    }
    const updated = { ...notification, isRead: true };
    this.userNotificationsMap.set(id, updated);
    return updated;
  }

  async markAllNotificationsRead(userId: number): Promise<void> {
    for (const [id, notification] of this.userNotificationsMap.entries()) {
      if (notification.userId === userId) {
        this.userNotificationsMap.set(id, { ...notification, isRead: true });
      }
    }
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
      return this.updateCartItemQuantity(existingItem.id, (existingItem.quantity || 0) + (cartItem.quantity || 1));
    }

    const id = this.shoppingCartItemCurrentId++;
    const now = new Date();
    const newCartItem: ShoppingCartItem = {
      ...cartItem,
      id,
      addedAt: now,
      updatedAt: now
    } as any;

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
    } as any;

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
      .sort((a, b) => (b.lastActive?.getTime() ?? 0) - (a.lastActive?.getTime() ?? 0));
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
    } as any;

    this.securityAuditLogs.set(id, newLog);
    return newLog;
  }

  async getSecurityAuditLogs(userId: number, limit: number = 50): Promise<SecurityAuditLog[]> {
    return Array.from(this.securityAuditLogs.values())
      .filter(log => log.userId === userId)
      .sort((a: any, b: any) => (b.timestamp?.getTime() ?? 0) - (a.timestamp?.getTime() ?? 0))
      .slice(0, limit);
  }

  async verifyUserEmail(userId: number): Promise<User> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${userId}`);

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
    if (!user) throw new Error(`User not found: ${userId}`);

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
      .sort((a, b) => (b.uploadedAt?.getTime() ?? 0) - (a.uploadedAt?.getTime() ?? 0));
  }

  async createUserFile(file: InsertUserFile): Promise<UserFile> {
    const id = this.userFileCurrentId++;
    const now = new Date();
    const newFile: UserFile = {
      ...file,
      id,
      uploadedAt: now
    } as any;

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
    } as any;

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
      .sort((a, b) => (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0));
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
    } as any;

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
        user1UnreadCount: (conversation.user1UnreadCount || 0) + 1,
        updatedAt: new Date()
      };
    } else if (conversation.user2Id === userId) {
      updatedConversation = {
        ...conversation,
        user2UnreadCount: (conversation.user2UnreadCount || 0) + 1,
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
      if (conv.user1Id === userId && (conv.user1UnreadCount ?? 0) > 0) {
        return count + 1;
      } else if (conv.user2Id === userId && (conv.user2UnreadCount ?? 0) > 0) {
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
    } as any;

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
      .sort((a, b) => (new Date(a.createdAt as any).getTime() ?? 0) - (new Date(b.createdAt as any).getTime() ?? 0))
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
    return this.businessAccounts.get(id);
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
    } as any;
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
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async getOrdersByCustomer(customerId: number, limit: number = 20): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter(order => order.userId === customerId || order.userId === customerId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      .slice(0, limit);
  }

  async getOrdersByUserId(userId: number): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter(order => order.userId === userId || order.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const id = this.orderCurrentId++;
    const now = new Date();
    const newOrder: Order = {
      ...order,
      id,
      createdAt: now,
      updatedAt: now
    } as any;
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
      .filter(payment => payment.orderId != null && businessOrders.includes(payment.orderId))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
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
    } as any;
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
      .filter(order => order.businessId === businessId && order.paymentStatus === ('PAID' as any))
      .map(order => order.id);

    // Find payments for these orders
    const payments = Array.from(this.payments.values())
      .filter(payment => payment.orderId != null && businessOrders.includes(payment.orderId) && payment.status === 'PAID');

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
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  }

  async getMessagesBySender(senderId: number, limit: number = 50): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.senderId === senderId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async getMessagesByRecipient(userId: number, limit: number = 50): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.recipientId === userId || message.senderId === userId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async getUnreadMessageCountForUser(userId: number): Promise<number> {
    return Array.from(this.messages.values())
      .filter(message => message.recipientId === userId && !message.isRead)
      .length;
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

  async markMessagesAsReadBatch(ids: number[], recipientId?: number): Promise<void> {
    for (const id of ids) {
      const message = this.messages.get(id);
      if (message && (recipientId === undefined || message.recipientId === recipientId)) {
        this.messages.set(id, { ...message, isRead: true });
      }
    }
  }

  // Business Analytics methods (inBonairePro)
  async getBusinessAnalytics(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytic[]> {
    return Array.from(this.businessAnalytics.values())
      .filter(analytic =>
        analytic.businessId === businessId &&
        (analytic.date?.getTime() ?? 0) >= startDate.getTime() &&
        (analytic.date?.getTime() ?? 0) <= endDate.getTime()
      )
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
  }

  async getBusinessAnalytic(id: number): Promise<BusinessAnalytic | undefined> {
    return this.businessAnalytics.get(id);
  }

  async getBusinessAnalyticsSummary(businessId: number): Promise<BusinessAnalytic | undefined> {
    const analytics = Array.from(this.businessAnalytics.values())
      .filter(analytic => analytic.businessId === businessId);

    if (analytics.length === 0) return undefined;

    // Get the most recent entry
    return analytics.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))[0];
  }

  async createBusinessAnalytics(analytics: InsertBusinessAnalytic): Promise<BusinessAnalytic> {
    const id = this.businessAnalyticCurrentId++;
    const now = new Date();
    const newAnalytic = {
      ...analytics,
      id,
      createdAt: now,
      updatedAt: now
    } as any;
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
    const ordersList = await db.select({
      items: orders.items
    })
    .from(orders)
    .where(and(eq(orders.businessId, businessId), eq(orders.status, 'COMPLETED')));
    
    const categoryPerformance: Record<string, { count: number, revenue: number }> = {};
    
    for (const order of ordersList) {
      const items = order.items as any[];
      if (!Array.isArray(items)) continue;
      
      for (const item of items) {
        // Try to find the item in menuItems to get its category
        const [menuItem] = await db.select({
          categoryId: menuItems.categoryId
        })
        .from(menuItems)
        .where(eq(menuItems.id, item.id));

        if (menuItem) {
          const [category] = await db.select({
            name: menuCategories.name
          })
          .from(menuCategories)
          .where(eq(menuCategories.id, menuItem.categoryId));

          const categoryName = category?.name || 'Uncategorized';
          
          if (!categoryPerformance[categoryName]) {
            categoryPerformance[categoryName] = { count: 0, revenue: 0 };
          }
          
          const quantity = item.quantity || 1;
          const price = parseFloat(item.price?.toString() || '0');
          
          categoryPerformance[categoryName].count += quantity;
          categoryPerformance[categoryName].revenue += quantity * price;
        }
      }
    }
    
    return categoryPerformance;
  }

  // Financial Analytics methods (Admin)
  async getWalletBalances(limit?: number, offset?: number): Promise<any[]> {
    let query = db.select({
      userId: users.id,
      username: users.username,
      walletBalance: users.walletBalance
    })
    .from(users)
    .where(sql`CAST(${users.walletBalance} AS DECIMAL) > 0`)
    .orderBy(desc(users.walletBalance));

    if (limit) query = query.limit(limit) as any;
    if (offset) query = query.offset(offset) as any;

    return query;
  }

  async getRecentTransactions(limit: number = 50): Promise<any[]> {
    return await db.select({
      id: walletTransactions.id,
      userId: walletTransactions.userId,
      amount: walletTransactions.amount,
      type: walletTransactions.type,
      description: walletTransactions.description,
      balanceBefore: walletTransactions.balanceBefore,
      balanceAfter: walletTransactions.balanceAfter,
      createdAt: walletTransactions.createdAt,
      username: users.username
    })
    .from(walletTransactions)
    .leftJoin(users, eq(walletTransactions.userId, users.id))
    .orderBy(desc(walletTransactions.createdAt))
    .limit(limit);
  }

  async getActivityLog(limit: number = 100, offset: number = 0): Promise<any[]> {
    // If adminActivityLog table exists, use it
    return await db.select().from(adminActivityLog)
      .orderBy(desc(adminActivityLog.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getSupportStats(): Promise<any> {
    const allTickets = await db.select().from(supportTickets);
    
    const open = allTickets.filter(t => t.status === 'OPEN').length;
    const resolved = allTickets.filter(t => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
    const pending = allTickets.filter(t => t.status === 'IN_PROGRESS' || t.status === 'PENDING').length;

    const resolvedTickets = allTickets.filter(t => (t.status === 'RESOLVED' || t.status === 'CLOSED') && t.updatedAt);
    const avgResponseTime = resolvedTickets.length > 0
      ? resolvedTickets.reduce((acc, t) => {
          const diff = new Date(t.updatedAt!).getTime() - new Date(t.createdAt!).getTime();
          return acc + diff;
        }, 0) / resolvedTickets.length
      : 0;

    return {
      open,
      resolved,
      pending,
      avgResponseTimeMs: avgResponseTime,
      total: allTickets.length
    };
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
    const newBiometric = {
      ...biometric,
      id,
      createdAt: now,
      updatedAt: now,
      lastVerified: biometric.lastVerified || now
    } as any;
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
  async getSystemHealth(limit: number = 24): Promise<SystemHealthMetric[]> {
    return Array.from(this.systemHealthMap.values())
      .sort((a: any, b: any) => (b.recordedAt?.getTime() ?? 0) - (a.recordedAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async createSystemHealthMetric(metric: InsertSystemHealthMetric): Promise<SystemHealthMetric> {
    const id = this.systemHealthCurrentId++;
    const now = new Date();
    const newMetric = {
      ...metric,
      id,
      recordedAt: now
    } as any;
    this.systemHealthMap.set(id, newMetric);
    return newMetric;
  }

  async getLatestSystemHealth(): Promise<SystemHealthMetric | undefined> {
    return Array.from(this.systemHealthMap.values())
      .sort((a: any, b: any) => (b.recordedAt?.getTime() ?? 0) - (a.recordedAt?.getTime() ?? 0))[0];
  }

  // Financial Summary methods
  async getFinancialSummaryById(id: number): Promise<FinancialSummary | undefined> {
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
    const newSummary = {
      ...summary,
      id,
      createdAt: now,
      updatedAt: now
    } as any;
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

    const newMedia = {
      ...media,
      id,
      createdAt: now,
      updatedAt: now,
      status: 'PENDING',
      displayOrder: media.displayOrder || 999
    } as any;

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

    const newCategory = {
      ...category,
      id,
      createdAt: now,
      updatedAt: now,
      displayOrder: category.displayOrder || 999
    } as any;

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

    const newItem = {
      ...item,
      id,
      createdAt: now,
      updatedAt: now,
      isAvailable: item.isAvailable ?? true,
      displayOrder: item.displayOrder || 999
    } as any;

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
    if (!item) throw new Error(`Menu item not found: ${id}`);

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

  async getBusinessPriceRange(businessId: number): Promise<{ min: number, max: number } | null> {
    const menuItems = await this.getMenuItemsByBusiness(businessId);

    if (menuItems.length === 0) {
      return null;
    }

    const prices = menuItems.map(item => parseFloat(item.price.toString()));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    return {
      min: Math.round(minPrice),
      max: Math.round(maxPrice)
    };
  }

  async incrementMenuItemOrderCount(menuItemId: number, quantity: number): Promise<void> {
    const item = this.menuItems.get(menuItemId);
    if (item) {
      item.orderCount = (item.orderCount || 0) + quantity;
      this.menuItems.set(menuItemId, item);
    }
  }

  async incrementServiceRequestCount(serviceId: number): Promise<void> {
    const service = this.businessServices.get(serviceId);
    if (service) {
      service.requestCount = (service.requestCount || 0) + 1;
      this.businessServices.set(serviceId, service);
    }
  }

  async recalculatePopularItems(businessId: number): Promise<void> {
    const items = await this.getMenuItemsByBusiness(businessId);
    const servicesList = Array.from(this.businessServices.values()).filter(s => s.businessId === businessId);
    
    if (items.length === 0 && servicesList.length === 0) return;

    let maxCount = -1;
    let mostPopularId: { type: 'item' | 'service', id: number } | null = null;

    for (const item of items) {
      const count = item.orderCount || 0;
      if (count > maxCount) {
        maxCount = count;
        mostPopularId = { type: 'item', id: item.id };
      }
    }

    for (const service of servicesList) {
      const count = service.requestCount || 0;
      if (count > maxCount) {
        maxCount = count;
        mostPopularId = { type: 'service', id: service.id };
      }
    }

    // Reset items
    for (const item of items) {
      const shouldBePopular = mostPopularId?.type === 'item' && item.id === mostPopularId.id && maxCount > 0;
      if (item.isPopular !== shouldBePopular) {
        item.isPopular = shouldBePopular;
        this.menuItems.set(item.id, item);
      }
    }

    // Reset services
    for (const service of servicesList) {
      const shouldBePopular = mostPopularId?.type === 'service' && service.id === mostPopularId.id && maxCount > 0;
      if (service.isPopular !== shouldBePopular) {
        service.isPopular = shouldBePopular;
        this.businessServices.set(service.id, service);
      }
    }
  }

  // Product methods (for retail businesses)
  async getProduct(businessId: number, productId: number): Promise<Product | undefined> {
    const product = this.products.get(productId);
    if (product && product.businessId === businessId) {
      return product;
    }
    return undefined;
  }

  async getProducts(businessId: number): Promise<Product[]> {
    return Array.from(this.products.values())
      .filter(product => product.businessId === businessId)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }

  async getProductsByCategory(businessId: number, category: string): Promise<Product[]> {
    return Array.from(this.products.values())
      .filter(product => product.businessId === businessId && product.category === category)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const id = this.productCurrentId++;
    const now = new Date();
    const newProduct = {
      ...product,
      id,
      createdAt: now,
      updatedAt: now
    } as any;
    this.products.set(id, newProduct);
    return newProduct;
  }

  async updateProduct(id: number, data: Partial<InsertProduct>): Promise<Product> {
    const product = this.products.get(id);
    if (!product) throw new Error(`Product not found: ${id}`);

    const updatedProduct: Product = {
      ...product,
      ...data,
      updatedAt: new Date()
    };
    this.products.set(id, updatedProduct);
    return updatedProduct;
  }

  async deleteProduct(businessId: number, productId: number): Promise<boolean> {
    const product = await this.getProduct(businessId, productId);
    if (!product) {
      return false;
    }
    this.products.delete(productId);
    return true;
  }

  // Product Category methods (max 4 per business)
  private productCategories: Map<number, ProductCategory> = new Map();
  private productCategoryCurrentId = 1;

  async getProductCategories(businessId: number): Promise<ProductCategory[]> {
    return Array.from(this.productCategories.values())
      .filter(cat => cat.businessId === businessId)
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  async createProductCategory(category: InsertProductCategory): Promise<ProductCategory> {
    const id = this.productCategoryCurrentId++;
    const now = new Date();
    const newCategory: ProductCategory = {
      id,
      businessId: category.businessId,
      name: category.name,
      displayOrder: category.displayOrder ?? 0,
      isAgeRestricted: category.isAgeRestricted ?? false,
      minimumAge: category.minimumAge ?? 18,
      createdAt: now,
      updatedAt: now,
    };
    this.productCategories.set(id, newCategory);
    return newCategory;
  }

  async updateProductCategory(categoryId: number, businessId: number, data: Partial<InsertProductCategory>): Promise<ProductCategory | undefined> {
    const category = this.productCategories.get(categoryId);
    if (!category || category.businessId !== businessId) {
      return undefined;
    }
    const updatedCategory: ProductCategory = {
      ...category,
      ...data,
      updatedAt: new Date(),
    };
    this.productCategories.set(categoryId, updatedCategory);
    return updatedCategory;
  }

  async deleteProductCategory(categoryId: number, businessId: number): Promise<boolean> {
    const category = this.productCategories.get(categoryId);
    if (!category || category.businessId !== businessId) {
      return false;
    }
    this.productCategories.delete(categoryId);
    return true;
  }

  async clearProductCategoryAssignments(categoryId: number, businessId: number): Promise<void> {
    for (const [id, product] of this.products) {
      if (product.businessId === businessId && product.productCategoryId === categoryId) {
        this.products.set(id, { ...product, productCategoryId: null });
      }
    }
  }

  async updateProductCategoryAssignment(productId: number, categoryId: number | null): Promise<Product | undefined> {
    const product = this.products.get(productId);
    if (!product) {
      return undefined;
    }
    const updatedProduct = { ...product, productCategoryId: categoryId };
    this.products.set(productId, updatedProduct);
    return updatedProduct;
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
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }

  async getActivePdfMenu(businessId: number): Promise<PdfMenu | undefined> {
    return Array.from(this.pdfMenus.values())
      .filter(menu => menu.businessId === businessId && menu.isActive)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))[0];
  }

  async createPdfMenu(menu: InsertPdfMenu): Promise<PdfMenu> {
    const id = this.pdfMenuCurrentId++;
    const now = new Date();

    // If setting this menu as active, deactivate all other menus
    if (menu.isActive) {
      await this.deactivateAllPdfMenus(menu.businessId);
    }

    const newMenu = {
      ...menu,
      id,
      createdAt: now,
      updatedAt: now,
      downloads: 0,
      status: 'PENDING',
      scanStatus: null
    } as any;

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

    const updatedMenu = {
      ...menu,
      status: status,
      updatedAt: new Date()
    } as any;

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

    const updatedMenu = {
      ...menu,
      downloads: ((menu as any).downloadCount || 0) + 1,
      updatedAt: new Date()
    } as any;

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

    const analytic = {
      id,
      mediaId,
      mediaType: mediaType as any,
      action,
      timestamp: now
    } as any;

    this.mediaAnalytics.set(id, analytic);
  }

  async getMediaAnalytics(mediaId: number): Promise<MediaAnalytic[]> {
    return Array.from(this.mediaAnalytics.values())
      .filter((analytic: any) => analytic.mediaId === mediaId && analytic.mediaType === 'IMAGE')
      .sort((a: any, b: any) => (b.timestamp?.getTime() ?? 0) - (a.timestamp?.getTime() ?? 0));
  }

  async getPdfAnalytics(pdfId: number): Promise<MediaAnalytic[]> {
    return Array.from(this.mediaAnalytics.values())
      .filter((analytic: any) => analytic.mediaId === pdfId && analytic.mediaType === 'PDF')
      .sort((a: any, b: any) => (b.timestamp?.getTime() ?? 0) - (a.timestamp?.getTime() ?? 0));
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
        .filter((a: any) => a.mediaId === id && a.mediaType === type);

      const views = mediaActions.filter((a: any) => a.action === 'VIEW').length;
      const downloads = mediaActions.filter((a: any) => a.action === 'DOWNLOAD').length;
      const shares = mediaActions.filter((a: any) => a.action === 'SHARE').length;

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
        (analytic.date?.getTime() ?? 0) >= startDate.getTime() &&
        (analytic.date?.getTime() ?? 0) <= endDate.getTime()
      )
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
  }

  async getLatestPlatformAnalytics(): Promise<PlatformAnalytic | undefined> {
    const analytics = Array.from(this.platformAnalytics.values());
    if (analytics.length === 0) return undefined;

    return analytics.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))[0];
  }

  async createPlatformAnalytics(analytics: InsertPlatformAnalytic): Promise<PlatformAnalytic> {
    const id = this.platformAnalyticCurrentId++;
    const now = new Date();

    const newAnalytic = {
      id,
      ...analytics,
      createdAt: now,
      updatedAt: now
    } as any;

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
        order.createdAt! >= startDate &&
        order.createdAt! <= endDate &&
        order.status === 'COMPLETED'
      );

    // Track bestsellers
    const productCounts = new Map<number, { count: number, revenue: number, name: string, businessId: number }>();

    // Process all orders
    for (const order of orders) {
      if (order.items) {
        for (const item of (order.items as any[])) {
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
        order.createdAt! >= oneWeekAgo &&
        order.createdAt! <= now &&
        order.status === 'COMPLETED'
      );

    // Get orders from the week before
    const previousWeekOrders = Array.from(this.orders.values())
      .filter(order =>
        order.createdAt! >= twoWeeksAgo &&
        order.createdAt! < oneWeekAgo &&
        order.status === 'COMPLETED'
      );

    // Count product sales for both periods
    const lastWeekCounts = new Map<number, number>();
    const previousWeekCounts = new Map<number, number>();
    const productInfo = new Map<number, { name: string, businessId: number }>();

    // Process last week orders
    for (const order of lastWeekOrders) {
      if (order.items) {
        for (const item of (order.items as any[])) {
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
        for (const item of (order.items as any[])) {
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
        order.createdAt! >= startDate &&
        order.createdAt! <= endDate &&
        order.status === 'COMPLETED'
      );

    // Get payments in date range
    const payments = Array.from(this.payments.values())
      .filter(payment =>
        payment.createdAt! >= startDate &&
        payment.createdAt! <= endDate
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
      const platformFees = businessPayments.reduce((sum, payment) => sum + parseFloat((payment.platformFee || '0') as string), 0);
      const merchantEarnings = totalRevenue - platformFees;

      // Get reviews for this business in this period
      const businessReviews = Array.from(this.reviews.values())
        .filter(review =>
          review.businessId === business.id &&
          review.createdAt! >= startDate &&
          review.createdAt! <= endDate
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
        (analytic.date?.getTime() ?? 0) >= startDate.getTime() &&
        (analytic.date?.getTime() ?? 0) <= endDate.getTime()
      )
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
  }

  async getLatestPaymentAnalytics(): Promise<PaymentAnalytic | undefined> {
    const analytics = Array.from(this.paymentAnalytics.values());
    if (analytics.length === 0) return undefined;

    return analytics.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))[0];
  }

  async createPaymentAnalytics(analytics: InsertPaymentAnalytic): Promise<PaymentAnalytic> {
    const id = this.paymentAnalyticCurrentId++;
    const now = new Date();

    const newAnalytic = {
      id,
      ...analytics,
      createdAt: now,
      updatedAt: now
    } as any;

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
      .filter(payment => payment.status === 'PAID');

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
        case 'Wallet':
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
    const activeBusinesses = Array.from(this.businesses.values())
      .filter(b => b.subscriptionType && b.subscriptionType !== 'NONE');

    // Get all subscription payments in the specified year
    const startDate = new Date(year, 0, 1); // January 1st of the specified year
    const endDate = new Date(year + 1, 0, 1); // January 1st of the next year

    // Payments with subscription type
    const subscriptionPayments = Array.from(this.payments.values())
      .filter(payment =>
        payment.createdAt &&
        payment.createdAt! >= startDate &&
        payment.createdAt < endDate &&
        (payment as any).paymentType === 'SUBSCRIPTION' &&
        payment.status === 'PAID'
      );

    // Group payments by month
    const monthlyRevenue = Array(12).fill(0);
    const monthlyCount = Array(12).fill(0);

    for (const payment of subscriptionPayments) {
      const month = payment.createdAt!.getMonth();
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
      activeSubscribers: activeBusinesses.length
    };
  }

  async getTransactionReport(startDate: Date, endDate: Date): Promise<any> {
    // Get payments in date range
    const payments = Array.from(this.payments.values())
      .filter(payment =>
        payment.createdAt &&
        payment.createdAt! >= startDate &&
        payment.createdAt! <= endDate
      );

    // Categorize payments
    const completed = payments.filter(payment => payment.status === 'PAID');
    const pending = payments.filter(payment => payment.status === 'PENDING');
    const failed = payments.filter(payment => payment.status === 'FAILED');
    const refunded = payments.filter(payment => payment.status === 'REFUNDED');

    // Calculate totals
    const totalCompleted = completed.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalPending = pending.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalFailed = failed.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);
    const totalRefunded = refunded.reduce((sum, payment) => sum + parseFloat(payment.amount as string), 0);

    const platformFees = completed.reduce((sum, payment) => sum + parseFloat((payment.platformFee || (payment as any).transactionFee || '0') as string), 0);
    const netRevenue = totalCompleted - totalRefunded;

    // Calculate daily transaction data
    const dailyData = [];
    let currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dayStart = new Date(currentDate);
      const dayEnd = new Date(currentDate);
      dayEnd.setDate(dayEnd.getDate() + 1);

      const dayPayments = payments.filter(payment =>
        payment.createdAt &&
        payment.createdAt >= dayStart &&
        payment.createdAt < dayEnd
      );

      const dayCompleted = dayPayments
        .filter(payment => payment.status === 'PAID')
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
    const allPayments: any[] = Array.from((this.payments as any).values()).filter((p: any) => {
      const created = new Date(p.createdAt);
      return created >= startDate && created <= endDate;
    });
    const disputed = allPayments.filter(p => p.isDisputed === true);
    const resolved = disputed.filter(p => p.disputeResolvedAt != null);
    const amountDisputed = disputed.reduce((sum, p) => sum + parseFloat(String(p.amount || '0')), 0);
    const refunded = allPayments.filter(p => p.status === 'REFUNDED');
    const amountRefunded = refunded.reduce((sum, p) => sum + parseFloat(String(p.amount || '0')), 0);

    return {
      period: { start: startDate, end: endDate },
      totalDisputes: disputed.length,
      resolvedDisputes: resolved.length,
      disputeRate: allPayments.length > 0 ? (disputed.length / allPayments.length) * 100 : 0,
      amountDisputed: Math.round(amountDisputed * 100) / 100,
      amountRefunded: Math.round(amountRefunded * 100) / 100,
      disputes: disputed.map(d => ({
        id: d.id,
        amount: d.amount,
        status: d.disputeResolvedAt ? 'resolved' : (d.disputeStatus || 'open'),
        reason: d.disputeReason,
        createdAt: d.createdAt,
        resolvedAt: d.disputeResolvedAt,
        orderId: d.orderId,
      }))
    };
  }

  async uploadFile(filePath: string, buffer: Buffer, contentType?: string): Promise<string> {
    try {
      const { uploadToFirebaseStorage } = require('./firebase');
      return await uploadToFirebaseStorage(filePath, buffer, contentType || 'application/octet-stream');
    } catch (error: any) {
      logger.error(`Error in storage.uploadFile: ${error.message}`);
      throw new Error(`File upload failed: ${error.message}`);
    }
  }

  // Inventory Management Methods
  async getInventoryItems(businessId: number): Promise<InventoryItem[]> {
    return Array.from(this.inventoryItems.values()).filter(
      (item) => item.businessId === businessId
    );
  }

  async getInventoryItem(businessId: number, itemId: number): Promise<InventoryItem | undefined> {
    const item = this.inventoryItems.get(itemId);
    if (item && item.businessId === businessId) {
      return item;
    }
    return undefined;
  }

  async createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    const id = this.inventoryItemCurrentId++;
    const now = new Date();
    const newItem: InventoryItem = {
      ...item,
      id,
      createdAt: now,
      updatedAt: now,
      lastRestockDate: null
    } as any;
    this.inventoryItems.set(id, newItem);
    return newItem;
  }

  async updateInventoryItem(itemId: number, data: Partial<InsertInventoryItem>): Promise<InventoryItem> {
    const item = this.inventoryItems.get(itemId);
    if (!item) {
      throw new Error(`Inventory item with ID ${itemId} not found`);
    }

    const updatedItem: InventoryItem = {
      ...item,
      ...data,
      updatedAt: new Date()
    };

    this.inventoryItems.set(itemId, updatedItem);
    return updatedItem;
  }

  async deleteInventoryItem(businessId: number, itemId: number): Promise<boolean> {
    const item = this.inventoryItems.get(itemId);
    if (!item || item.businessId !== businessId) {
      return false;
    }
    return this.inventoryItems.delete(itemId);
  }

  async getInventoryTransactions(businessId: number, itemId: number): Promise<InventoryTransaction[]> {
    return Array.from(this.inventoryTransactions.values()).filter(
      (transaction) => transaction.itemId === itemId && transaction.businessId === businessId
    );
  }

  async getInventoryTransactionsByBusiness(businessId: number, since?: Date): Promise<InventoryTransaction[]> {
    return Array.from(this.inventoryTransactions.values()).filter(
      (transaction) => {
        if (transaction.businessId !== businessId) return false;
        if (since) {
          const effectiveDate = transaction.transactionDate
            ? new Date(transaction.transactionDate)
            : (transaction.createdAt ? new Date(transaction.createdAt) : null);
          if (effectiveDate && effectiveDate < since) return false;
        }
        return true;
      }
    );
  }

  async createInventoryTransaction(transaction: InsertInventoryTransaction): Promise<InventoryTransaction> {
    const id = this.inventoryTransactionCurrentId++;
    const now = new Date();
    const newTransaction: InventoryTransaction = {
      id,
      businessId: transaction.businessId,
      itemId: transaction.itemId,
      quantity: transaction.quantity,
      transactionType: transaction.transactionType,
      notes: transaction.notes || null,
      transactionDate: transaction.transactionDate || null,
      performedBy: transaction.performedBy || null,
      reference: transaction.reference || null,
      createdAt: now
    };

    this.inventoryTransactions.set(id, newTransaction);

    // Update the item's current stock based on the transaction type
    const item = this.inventoryItems.get(transaction.itemId);
    if (item) {
      const currentStock = item.currentStock || 0;
      let newStock = currentStock;

      switch (transaction.transactionType) {
        case 'RESTOCK':
          newStock = currentStock + transaction.quantity;
          // Update the last restock date
          this.updateInventoryItem(item.id, {
            currentStock: newStock,
            lastRestockDate: now
          });
          break;
        case 'CONSUMPTION':
        case 'WASTE':
          newStock = Math.max(0, currentStock - transaction.quantity);
          this.updateInventoryItem(item.id, { currentStock: newStock });
          break;
        case 'ADJUSTMENT':
          // For adjustment, the quantity could be positive or negative
          newStock = Math.max(0, currentStock + transaction.quantity);
          this.updateInventoryItem(item.id, { currentStock: newStock });
          break;
      }
    }

    return newTransaction;
  }

  // Product-Inventory Sync method (MemStorage)
  async syncProductStockFromInventory(inventoryItemId: number, newStock: number): Promise<void> {
    // Find products linked to this inventory item and update their inStock status
    for (const [productId, product] of this.products.entries()) {
      if (product.inventoryItemId === inventoryItemId) {
        const inStock = newStock > 0;
        this.products.set(productId, {
          ...product,
          stockQuantity: newStock,
          inStock: inStock,
          updatedAt: new Date()
        });
      }
    }
  }

  // Menu-Inventory Sync method (MemStorage)
  async syncMenuItemsFromInventory(inventoryItemId: number, newStock: number): Promise<void> {
    for (const [itemId, item] of this.menuItems.entries()) {
      if (item.inventoryItemId === inventoryItemId) {
        this.menuItems.set(itemId, {
          ...item,
          availableQuantity: newStock,
          inStock: newStock > 0,
          updatedAt: new Date()
        });
      }
    }
  }

  // Vibes Feature methods (Event Photo Albums)
  async getEventAlbums(limit: number = 10): Promise<EventAlbum[]> {
    return Array.from(this.eventAlbumsMap.values())
      .filter(a => a.status !== 'DELETED')
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, limit);
  }

  async listEventAlbums(): Promise<EventAlbum[]> {
    return this.getEventAlbums();
  }

  async getEventAlbum(albumId: number): Promise<EventAlbum | undefined> {
    const album = this.eventAlbumsMap.get(albumId);
    return album && album.status !== 'DELETED' ? album : undefined;
  }

  async getEventAlbumByEventId(eventId: number): Promise<EventAlbum | undefined> {
    return Array.from(this.eventAlbumsMap.values()).find(album => album.eventId === eventId && album.status !== 'DELETED');
  }

  async listEventPhotos(albumId: number): Promise<EventPhoto[]> {
    return Array.from(this.eventPhotosMap.values())
      .filter(photo => photo.albumId === albumId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }

  async createEventAlbum(album: InsertEventAlbum): Promise<EventAlbum> {
    const id = this.eventAlbumCurrentId++;
    const now = new Date();
    const newAlbum: EventAlbum = {
      ...album,
      photoCount: (album as any).photoCount || 0,
      createdAt: now,
      updatedAt: now,
      id
    } as any;
    this.eventAlbumsMap.set(id, newAlbum);
    return newAlbum;
  }

  async createEventPhoto(photo: InsertEventPhoto): Promise<EventPhoto> {
    const id = this.eventPhotoCurrentId++;
    const now = new Date();
    const newPhoto: EventPhoto = {
      ...photo,
      id,
      caption: photo.caption || null,
      uploadedBy: (photo as any).uploadedBy || null,
      likeCount: (photo as any).likeCount || 0,
      flaggedCount: (photo as any).flaggedCount || 0,
      createdAt: now
    } as any;
    this.eventPhotosMap.set(id, newPhoto);

    // Increment album photo count
    const album = this.eventAlbumsMap.get(photo.albumId);
    if (album) {
      album.photoCount = (album.photoCount || 0) + 1;
      album.updatedAt = now;
      this.eventAlbumsMap.set(album.id, album);
    }

    return newPhoto;
  }

  async createEventRating(rating: InsertEventRating): Promise<EventRating> {
    const id = this.eventRatingCurrentId++;
    const now = new Date();
    const newRating: EventRating = {
      ...rating,
      id,
      comment: rating.comment || null,
      createdAt: now
    };
    this.eventRatingsMap.set(id, newRating);
    return newRating;
  }

  async getEventsNeedingAlbum(): Promise<Event[]> {
    const now = new Date();
    const albumEventIds = new Set(Array.from(this.eventAlbumsMap.values()).map(a => a.eventId));
    return Array.from(this.events.values()).filter(e => new Date(e.startDate) <= now && !albumEventIds.has(e.id));
  }

  async getExpiredAlbums(): Promise<EventAlbum[]> {
    const now = new Date();
    return Array.from(this.eventAlbumsMap.values()).filter(a => a.autoDeleteAt && new Date(a.autoDeleteAt) <= now && a.status !== 'DELETED');
  }

  async getAlbumsToArchive(): Promise<Array<{ album: EventAlbum; event: Event }>> {
    const now = new Date();
    const results: Array<{ album: EventAlbum; event: Event }> = [];
    for (const album of this.eventAlbumsMap.values()) {
      if (album.status !== 'LIVE') continue;
      const event = this.events.get(album.eventId);
      if (event && event.endDate && new Date(event.endDate) <= now) {
        results.push({ album, event });
      }
    }
    return results;
  }

  async archiveAlbum(albumId: number): Promise<void> {
    const album = this.eventAlbumsMap.get(albumId);
    if (album) {
      album.status = 'ARCHIVED';
      album.closedAt = new Date();
      album.updatedAt = new Date();
      this.eventAlbumsMap.set(albumId, album);
    }
  }

  async deleteAlbumAndPhotos(albumId: number): Promise<string[]> {
    const photos = Array.from(this.eventPhotosMap.values()).filter(p => p.albumId === albumId);
    const storageKeys = photos.map(p => p.storageKey).filter(Boolean) as string[];
    return storageKeys;
  }

  async finalizeAlbumDeletion(albumId: number): Promise<void> {
    const photos = Array.from(this.eventPhotosMap.values()).filter(p => p.albumId === albumId);
    for (const photo of photos) {
      this.eventPhotosMap.delete(photo.id);
    }
    const album = this.eventAlbumsMap.get(albumId);
    if (album) {
      album.status = 'DELETED';
      album.photoCount = 0;
      album.updatedAt = new Date();
      this.eventAlbumsMap.set(albumId, album);
    }
  }

  // Business Credits methods (MemStorage implementation)
  async getBusinessCredit(businessId: number): Promise<BusinessCredit | undefined> {
    return Array.from(this.businessCreditsMap.values()).find(credit => credit.businessId === businessId);
  }

  async createBusinessCredit(credit: InsertBusinessCredit): Promise<BusinessCredit> {
    const id = this.businessCreditCurrentId++;
    const now = new Date();
    const newCredit: BusinessCredit = {
      ...credit,
      id,
      balance: credit.balance || '0',
      creditType: credit.creditType || 'AD_ONLY',
      expiresAt: credit.expiresAt || null,
      createdAt: now,
      updatedAt: now
    };
    this.businessCreditsMap.set(id, newCredit);
    return newCredit;
  }

  async updateBusinessCreditBalance(businessId: number, newBalance: string): Promise<BusinessCredit> {
    const credit = await this.getBusinessCredit(businessId);
    if (!credit) throw new Error(`Business credit not found for business: ${businessId}`);
    
    const updatedCredit: BusinessCredit = {
      ...credit,
      balance: newBalance,
      updatedAt: new Date()
    };
    this.businessCreditsMap.set(credit.id, updatedCredit);
    return updatedCredit;
  }

  async deductBusinessCredit(businessId: number, amount: number, description: string, referenceId?: number, referenceType?: string): Promise<BusinessCreditTransaction> {
    const credit = await this.getBusinessCredit(businessId);
    if (!credit) throw new Error(`Business credit not found for business: ${businessId}`);
    
    const currentBalance = parseFloat(credit.balance || '0');
    if (currentBalance < amount) {
      throw new Error(`Insufficient credit balance. Available: ${currentBalance}, Required: ${amount}`);
    }
    
    const newBalance = (currentBalance - amount).toFixed(2);
    await this.updateBusinessCreditBalance(businessId, newBalance);
    
    const transactionId = this.businessCreditTransactionCurrentId++;
    const transaction: BusinessCreditTransaction = {
      id: transactionId,
      businessCreditId: credit.id,
      businessId,
      amount: amount.toString(),
      transactionType: 'DEBIT',
      origin: 'MANUAL',
      description,
      referenceId: referenceId || null,
      referenceType: referenceType || null,
      createdAt: new Date()
    };
    this.businessCreditTransactionsMap.set(transactionId, transaction);
    return transaction;
  }

  async getBusinessCreditTransactions(businessId: number, limit?: number): Promise<BusinessCreditTransaction[]> {
    const transactions = Array.from(this.businessCreditTransactionsMap.values())
      .filter(t => t.businessId === businessId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
    
    return limit ? transactions.slice(0, limit) : transactions;
  }

  async getAllBusinessCredits(): Promise<BusinessCredit[]> {
    return Array.from(this.businessCreditsMap.values());
  }

  async addBusinessCredit(businessId: number, amount: number, description: string, origin: 'SIGNUP_BONUS' | 'PROMOTION' | 'REFUND' | 'MANUAL' = 'MANUAL'): Promise<BusinessCreditTransaction> {
    let credit = await this.getBusinessCredit(businessId);
    
    // Create credit record if it doesn't exist
    if (!credit) {
      credit = await this.createBusinessCredit({
        businessId,
        balance: '0',
        creditType: 'AD_ONLY'
      });
    }
    
    const currentBalance = parseFloat(credit.balance || '0');
    const newBalance = (currentBalance + amount).toFixed(2);
    await this.updateBusinessCreditBalance(businessId, newBalance);
    
    const transactionId = this.businessCreditTransactionCurrentId++;
    const transaction: BusinessCreditTransaction = {
      id: transactionId,
      businessCreditId: credit.id,
      businessId,
      amount: amount.toString(),
      transactionType: 'CREDIT',
      origin,
      description,
      referenceId: null,
      referenceType: null,
      createdAt: new Date()
    };
    this.businessCreditTransactionsMap.set(transactionId, transaction);
    return transaction;
  }

  async searchBusinesses(query: string): Promise<Array<{ businessId: number; businessName: string; ownerName: string; creditBalance: string }>> {
    const results: Array<{ businessId: number; businessName: string; ownerName: string; creditBalance: string }> = [];
    const lowerQuery = query.toLowerCase();
    
    for (const business of this.businesses.values()) {
      if (business.name.toLowerCase().includes(lowerQuery)) {
        const owner = business.ownerId ? this.users.get(business.ownerId) : undefined;
        const credit = await this.getBusinessCredit(business.id);
        results.push({
          businessId: business.id,
          businessName: business.name,
          ownerName: owner?.fullName || owner?.username || 'Unknown',
          creditBalance: credit?.balance || '0.00'
        });
      }
    }
    
    return results;
  }

  // Trading Items
  async getTradingItems(userId?: number): Promise<TradingItem[]> {
    let items = Array.from(this.tradingItemsMap.values());
    if (userId != null) items = items.filter(i => i.userId === userId);
    return items;
  }

  async getTradingItem(id: number): Promise<TradingItem | undefined> {
    return this.tradingItemsMap.get(id);
  }

  async createTradingItem(item: InsertTradingItem): Promise<TradingItem> {
    const id = this.tradingItemCurrentId++;
    const newItem: TradingItem = {
      ...item,
      id,
      viewCount: 0,
      interestedParties: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any;
    this.tradingItemsMap.set(id, newItem);
    return newItem;
  }

  async updateTradingItem(id: number, data: Partial<InsertTradingItem>): Promise<TradingItem> {
    const existing = this.tradingItemsMap.get(id);
    if (!existing) throw new Error("Trading item not found");
    const updated = { ...existing, ...data, updatedAt: new Date() } as any;
    this.tradingItemsMap.set(id, updated);
    return updated;
  }

  async deleteTradingItem(id: number): Promise<void> {
    this.tradingItemsMap.delete(id);
  }

  async incrementTradingItemViews(id: number): Promise<void> {
    const item = this.tradingItemsMap.get(id);
    if (item) {
      item.viewCount = (item.viewCount || 0) + 1;
      this.tradingItemsMap.set(id, item);
    }
  }

  async incrementTradingItemInterest(id: number): Promise<void> {
    const item = this.tradingItemsMap.get(id);
    if (item) {
      item.interestedParties = (item.interestedParties || 0) + 1;
      this.tradingItemsMap.set(id, item);
    }
  }

  private tradingViewsSet = new Set<string>();
  async recordTradingItemView(itemId: number, userId: number): Promise<boolean> {
    const key = `${itemId}:${userId}`;
    if (this.tradingViewsSet.has(key)) return false;
    this.tradingViewsSet.add(key);
    // Increment unique viewer count (not total viewCount)
    const item = this.tradingItemsMap.get(itemId);
    if (item) {
      item.uniqueViewerCount = (item.uniqueViewerCount || 0) + 1;
      this.tradingItemsMap.set(itemId, item);
    }
    return true;
  }

  async getExpiredSoldTradingItems(cutoff: Date): Promise<TradingItem[]> {
    return Array.from(this.tradingItemsMap.values()).filter(item => {
      if (item.status !== 'SOLD') return false;
      const ref = item.soldAt || item.updatedAt;
      return ref && new Date(ref) < cutoff;
    });
  }

  // QR Token
  async getQrToken(token: string): Promise<QrToken | undefined> {
    return Array.from(this.qrTokensMap.values()).find(t => t.token === token);
  }

  async getQrTokenById(id: number): Promise<QrToken | undefined> {
    return this.qrTokensMap.get(id);
  }

  async getQrTokenByTypeAndRef(qrType: string, referenceId: number): Promise<QrToken | undefined> {
    return Array.from(this.qrTokensMap.values()).find(
      t => t.qrType === qrType && t.referenceId === referenceId
    );
  }

  async createQrToken(token: InsertQrToken): Promise<QrToken> {
    const id = this.qrTokenCurrentId++;
    const newToken: QrToken = {
      ...token,
      id,
      status: 'ACTIVE',
      usedAt: null,
      usedByUserId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      expiresAt: token.expiresAt || null,
    } as any;
    this.qrTokensMap.set(id, newToken);
    return newToken;
  }

  async validateAndUseQrToken(token: string, usedByUserId: number): Promise<{ valid: boolean; qrToken?: QrToken; error?: string }> {
    const qrToken = Array.from(this.qrTokensMap.values()).find(t => t.token === token);
    if (!qrToken) return { valid: false, error: "QR code not found" };
    if (qrToken.status === 'REVOKED') return { valid: false, error: "QR code has been revoked" };
    if (qrToken.status === 'USED' && qrToken.singleUse) return { valid: false, error: "QR code has already been used" };
    if (qrToken.status === 'EXPIRED') return { valid: false, error: "QR code has expired" };
    if (qrToken.expiresAt && new Date() > new Date(qrToken.expiresAt)) {
      const expired = { ...qrToken, status: 'EXPIRED', updatedAt: new Date() } as any;
      this.qrTokensMap.set(qrToken.id, expired);
      return { valid: false, error: "QR code has expired" };
    }

    const updated = { ...qrToken, status: 'USED', usedAt: new Date(), usedByUserId, updatedAt: new Date() } as any;
    this.qrTokensMap.set(qrToken.id, updated);
    return { valid: true, qrToken: updated };
  }

  async revokeQrToken(token: string): Promise<void> {
    const qrToken = Array.from(this.qrTokensMap.values()).find(t => t.token === token);
    if (qrToken) {
      const updated = { ...qrToken, status: 'REVOKED', updatedAt: new Date() } as any;
      this.qrTokensMap.set(qrToken.id, updated);
    }
  }

  generateSecureToken(prefix: string = 'qr'): string {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}`;
  }

  // Order Deliveries
  async getOrderDelivery(orderId: number): Promise<OrderDelivery | undefined> {
    return Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
  }

  async getOrderDeliveryById(id: number): Promise<OrderDelivery | undefined> {
    return this.orderDeliveriesMap.get(id);
  }

  async getDeliveryOrdersByBusiness(businessId: number): Promise<OrderDelivery[]> {
    return Array.from(this.orderDeliveriesMap.values()).filter(d => d.businessId === businessId);
  }

  async getDeliveryOrdersByDriver(driverId: number): Promise<OrderDelivery[]> {
    return Array.from(this.orderDeliveriesMap.values()).filter(d => d.driverId === driverId);
  }

  async createOrderDelivery(delivery: InsertOrderDelivery): Promise<OrderDelivery> {
    const id = this.orderDeliveryCurrentId++;
    const newDelivery: OrderDelivery = {
      ...delivery,
      id,
      deliveryStatus: delivery.deliveryStatus || 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any;
    this.orderDeliveriesMap.set(id, newDelivery);
    return newDelivery;
  }

  async updateOrderDelivery(orderId: number, data: Partial<InsertOrderDelivery>): Promise<OrderDelivery> {
    const existing = Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
    if (!existing) throw new Error("Order delivery not found");
    const updated = { ...existing, ...data, updatedAt: new Date() } as any;
    this.orderDeliveriesMap.set(existing.id, updated);
    return updated;
  }

  async assignDeliveryDriver(orderId: number, driverId: number, driverUserId: number): Promise<OrderDelivery> {
    const existing = Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
    if (!existing) throw new Error("Order delivery not found");
    const updated = { ...existing, driverId, driverUserId, driverAssignedAt: new Date(), updatedAt: new Date() } as any;
    this.orderDeliveriesMap.set(existing.id, updated);
    return updated;
  }

  async updateDeliveryStatus(orderId: number, status: string, timestamp?: Date): Promise<OrderDelivery> {
    const existing = Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
    if (!existing) throw new Error("Order delivery not found");
    const updateData: any = { ...existing, deliveryStatus: status, updatedAt: new Date() };
    if (status === 'OUT_FOR_DELIVERY' || status === 'PICKED_UP') {
      updateData.pickedUpAt = timestamp || new Date();
    } else if (status === 'DELIVERED') {
      updateData.deliveredAt = timestamp || new Date();
    }
    this.orderDeliveriesMap.set(existing.id, updateData);
    return updateData;
  }

  async setDeliveryPickupQr(orderId: number, qrTokenId: number): Promise<OrderDelivery> {
    const existing = Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
    if (!existing) throw new Error("Order delivery not found");
    const updated = { ...existing, pickupQrTokenId: qrTokenId, updatedAt: new Date() } as any;
    this.orderDeliveriesMap.set(existing.id, updated);
    return updated;
  }

  async setDeliveryDropoffQr(orderId: number, qrTokenId: number): Promise<OrderDelivery> {
    const existing = Array.from(this.orderDeliveriesMap.values()).find(d => d.orderId === orderId);
    if (!existing) throw new Error("Order delivery not found");
    const updated = { ...existing, dropoffQrTokenId: qrTokenId, updatedAt: new Date() } as any;
    this.orderDeliveriesMap.set(existing.id, updated);
    return updated;
  }

  // Wallet Transaction helpers
  async getWalletTransactionByDescription(userId: number, searchText: string): Promise<any | null> {
    return Array.from(this.walletTransactionsMap.values()).find(
      t => t.userId === userId && t.description && t.description.includes(searchText)
    ) || null;
  }

  async updateWalletTransactionBalance(id: number, balanceBefore: string, balanceAfter: string): Promise<any> {
    const existing = this.walletTransactionsMap.get(id);
    if (!existing) throw new Error("Wallet transaction not found");
    const updated = { ...existing, balanceBefore, balanceAfter };
    this.walletTransactionsMap.set(id, updated);
    return updated;
  }

  async getUsersWithAutoTopUpDue(dayOfMonth: number): Promise<any[]> {
    return Array.from(this.users.values()).filter(
      u => u.autoTopUpEnabled === true && u.autoTopUpDay === dayOfMonth
    );
  }

  // Knowledge Base
  async getKnowledgeBaseArticle(id: number): Promise<KnowledgeBaseArticle | undefined> {
    return this.knowledgeBaseArticlesMap.get(id);
  }

  async getKnowledgeBaseArticles(category?: string, publishedOnly?: boolean): Promise<KnowledgeBaseArticle[]> {
    let articles = Array.from(this.knowledgeBaseArticlesMap.values());
    if (category) articles = articles.filter(a => (a as any).category === category);
    if (publishedOnly) articles = articles.filter(a => (a as any).published === true || (a as any).isPublished === true);
    return articles;
  }

  async searchKnowledgeBase(searchTerm: string): Promise<KnowledgeBaseArticle[]> {
    const term = searchTerm.toLowerCase();
    return Array.from(this.knowledgeBaseArticlesMap.values()).filter(a => {
      const title = ((a as any).title || '').toLowerCase();
      const content = ((a as any).content || '').toLowerCase();
      return title.includes(term) || content.includes(term);
    });
  }

  async createKnowledgeBaseArticle(article: InsertKnowledgeBaseArticle): Promise<KnowledgeBaseArticle> {
    const id = this.knowledgeBaseArticleCurrentId++;
    const newArticle: KnowledgeBaseArticle = {
      ...article,
      id,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any;
    this.knowledgeBaseArticlesMap.set(id, newArticle);
    return newArticle;
  }

  async updateKnowledgeBaseArticle(id: number, data: Partial<InsertKnowledgeBaseArticle>): Promise<KnowledgeBaseArticle> {
    const existing = this.knowledgeBaseArticlesMap.get(id);
    if (!existing) throw new Error("Knowledge base article not found");
    const updated = { ...existing, ...data, updatedAt: new Date() } as any;
    this.knowledgeBaseArticlesMap.set(id, updated);
    return updated;
  }

  async deleteKnowledgeBaseArticle(id: number): Promise<void> {
    this.knowledgeBaseArticlesMap.delete(id);
  }

  async incrementArticleViewCount(id: number): Promise<void> {
    const article = this.knowledgeBaseArticlesMap.get(id);
    if (article) {
      const updated = { ...article, viewCount: ((article as any).viewCount || 0) + 1 } as any;
      this.knowledgeBaseArticlesMap.set(id, updated);
    }
  }

  async getStaffMemberByUserId(userId: number): Promise<BusinessStaff | undefined> {
    return Array.from(this.businessStaffMap.values())
      .find(staff => (staff as any).userId === userId);
  }

  async getUserFavorites(userId: number): Promise<Favorite[]> {
    return this.getFavoritesByUser(userId);
  }

  async createPosReturn(data: InsertPosReturn): Promise<PosReturn> {
    const id = this.posReturnCurrentId++;
    const newReturn: PosReturn = { ...data, id, createdAt: new Date() } as any;
    this.posReturnsMap.set(id, newReturn);
    return newReturn;
  }

  async getPosReturnsByBusiness(businessId: number): Promise<PosReturn[]> {
    return Array.from(this.posReturnsMap.values()).filter(r => r.businessId === businessId);
  }

  async getPosReturnsByOrderId(originalOrderId: number): Promise<PosReturn[]> {
    return Array.from(this.posReturnsMap.values()).filter(r => r.originalOrderId === originalOrderId);
  }

  async getPosReturn(id: number): Promise<PosReturn | undefined> {
    return this.posReturnsMap.get(id);
  }

  async createStoreCredit(data: InsertStoreCredit): Promise<StoreCredit> {
    const id = this.storeCreditCurrentId++;
    const credit: StoreCredit = { ...data, id, createdAt: new Date(), usedAmount: data.usedAmount ?? '0' } as any;
    this.storeCreditsMap.set(id, credit);
    return credit;
  }

  async getStoreCreditsByUser(businessId: number, userId: number): Promise<StoreCredit[]> {
    return Array.from(this.storeCreditsMap.values()).filter(
      c => (c as any).businessId === businessId && c.userId === userId
    );
  }

  async getStoreCreditBalance(businessId: number, userId: number): Promise<number> {
    const credits = await this.getStoreCreditsByUser(businessId, userId);
    return credits.reduce((sum, c) => {
      const available = parseFloat(c.amount) - parseFloat(c.usedAmount || '0');
      return sum + Math.max(0, available);
    }, 0);
  }

  async createPurchaseOrder(data: InsertPurchaseOrder): Promise<PurchaseOrder> {
    const id = this.purchaseOrderCurrentId++;
    const newPO: PurchaseOrder = { ...data, id, createdAt: new Date(), updatedAt: new Date() } as any;
    this.purchaseOrdersMap.set(id, newPO);
    return newPO;
  }

  async getPurchaseOrdersByBusiness(businessId: number): Promise<PurchaseOrder[]> {
    return Array.from(this.purchaseOrdersMap.values()).filter(po => po.businessId === businessId);
  }

  async getPurchaseOrder(id: number): Promise<PurchaseOrder | undefined> {
    return this.purchaseOrdersMap.get(id);
  }

  async updatePurchaseOrder(id: number, data: Partial<InsertPurchaseOrder>): Promise<PurchaseOrder> {
    const existing = this.purchaseOrdersMap.get(id);
    if (!existing) throw new Error("Purchase order not found");
    const updated = { ...existing, ...data, updatedAt: new Date() } as any;
    this.purchaseOrdersMap.set(id, updated);
    return updated;
  }

  async createPurchaseOrderItem(data: InsertPurchaseOrderItem): Promise<PurchaseOrderItem> {
    const id = this.purchaseOrderItemCurrentId++;
    const newItem: PurchaseOrderItem = { ...data, id, createdAt: new Date() } as any;
    this.purchaseOrderItemsMap.set(id, newItem);
    return newItem;
  }

  async getPurchaseOrderItems(poId: number): Promise<PurchaseOrderItem[]> {
    return Array.from(this.purchaseOrderItemsMap.values()).filter(item => item.purchaseOrderId === poId);
  }

  async updatePurchaseOrderItem(id: number, data: Partial<InsertPurchaseOrderItem>): Promise<PurchaseOrderItem> {
    const existing = this.purchaseOrderItemsMap.get(id);
    if (!existing) throw new Error("Purchase order item not found");
    const updated = { ...existing, ...data } as any;
    this.purchaseOrderItemsMap.set(id, updated);
    return updated;
  }

  async receivePurchaseOrder(poId: number, receivedItems: { itemId: number; receivedQty: number }[]): Promise<PurchaseOrder> {
    const po = this.purchaseOrdersMap.get(poId);
    if (!po) throw new Error("Purchase order not found");
    const poItems = Array.from(this.purchaseOrderItemsMap.values()).filter(
      item => item.purchaseOrderId === poId
    );
    for (const ri of receivedItems) {
      const item = poItems.find(i => i.id === ri.itemId);
      if (item) {
        const updated = { ...item, receivedQuantity: ri.receivedQty } as any;
        this.purchaseOrderItemsMap.set(ri.itemId, updated);
      }
    }
    const updatedPoItems = Array.from(this.purchaseOrderItemsMap.values()).filter(
      item => item.purchaseOrderId === poId
    );
    const allFullyReceived = updatedPoItems.every(
      item => (item.receivedQuantity || 0) >= (item.quantity || 0)
    );
    const newStatus = allFullyReceived ? 'RECEIVED' : 'PARTIAL';
    const updatedPO = { ...po, status: newStatus, receivedAt: new Date(), updatedAt: new Date() } as any;
    this.purchaseOrdersMap.set(poId, updatedPO);
    return updatedPO;
  }
}

import session from "express-session";
import { db } from "./db";
import { eq, and, or, desc, asc, gt, lt, gte, lte, inArray, not, ne, like, ilike, sql, count, sum, avg, isNull, isNotNull } from "drizzle-orm";

export class BookingCapacityError extends Error {
  constructor(message = "That slot just filled up — please choose another time.") {
    super(message);
    this.name = "BookingCapacityError";
  }
}

export class DatabaseStorage {
  sessionStore: any;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool: pool as any,
      createTableIfMissing: true
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserCount(): Promise<number> {
    const [result] = await db.select({ value: count() }).from(users);
    return Number(result.value);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByAccountId(accountId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.accountId, accountId));
    return user || undefined;
  }

  async getUserByProfileQrToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.profileQrToken, token));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async createUserWithId(id: number, insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values({ ...insertUser, id }).returning();
    return user;
  }

  async resetUserIdSequence(nextId: number): Promise<void> {
    await db.execute(sql`SELECT setval('users_id_seq', ${nextId - 1}, true)`);
  }

  async updateUser(id: number, data: Partial<Omit<typeof users.$inferSelect, 'id' | 'createdAt' | 'updatedAt' | 'email' | 'username'>>): Promise<User> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async setResetPasswordToken(userId: number, token: string, expiry: Date): Promise<void> {
    await db.update(users).set({
      resetPasswordToken: token,
      resetPasswordExpiry: expiry
    }).where(eq(users.id, userId));
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.resetPasswordToken, token));
    return user;
  }

  async clearResetPasswordToken(userId: number): Promise<void> {
    await db.update(users).set({
      resetPasswordToken: null,
      resetPasswordExpiry: null
    }).where(eq(users.id, userId));
  }

  // Business methods
  async getBusiness(id: number): Promise<Business | undefined> {
    const [business] = await db.select().from(businesses).where(eq(businesses.id, id));
    return business || undefined;
  }

  async getBusinessById(id: number): Promise<Business | undefined> {
    return this.getBusiness(id);
  }

  async getBusinessByOwnerId(ownerId: number): Promise<Business | undefined> {
    return this.getBusinessByOwner(ownerId);
  }

  async getBusinesses(): Promise<Business[]> {
    return await db.select().from(businesses).orderBy(desc(businesses.createdAt));
  }

  async getBusinessesByType(type: string, limit: number = 100): Promise<Business[]> {
    return await db.select().from(businesses).where(eq(businesses.businessType, type as any)).limit(limit);
  }

  async getBusinessesByOwner(ownerId: number): Promise<Business[]> {
    return await db.select().from(businesses).where(eq(businesses.ownerId, ownerId));
  }

  async getBusinessByOwner(ownerId: number): Promise<Business | undefined> {
    const [business] = await db.select().from(businesses).where(eq(businesses.ownerId, ownerId)).limit(1);
    if (business) return business;
    const bizAccount = await this.getBusinessAccountByUserId(ownerId);
    if (bizAccount) {
      const [biz] = await db.select().from(businesses).where(eq(businesses.id, bizAccount.businessId)).limit(1);
      return biz;
    }
    return undefined;
  }

  async getBusinessesWithExpiringSubscriptions(beforeDate: Date): Promise<Business[]> {
    const now = new Date();
    return await db.select().from(businesses).where(
      and(
        eq(businesses.subscriptionStatus, 'active'),
        not(eq(businesses.subscriptionType, 'NONE')),
        isNotNull(businesses.nextBillingDate),
        gte(businesses.nextBillingDate, now),
        lte(businesses.nextBillingDate, beforeDate)
      )
    );
  }

  async getBusinessesInSubscriptionGracePeriod(now: Date): Promise<Business[]> {
    return await db.select().from(businesses).where(
      and(
        eq(businesses.subscriptionStatus, 'past_due'),
        isNotNull(businesses.subscriptionGracePeriodEnd),
        lte(businesses.subscriptionGracePeriodEnd, now)
      )
    );
  }

  async createBusiness(business: InsertBusiness): Promise<Business> {
    const businessData = {
      ...business,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const [newBusiness] = await db
      .insert(businesses)
      .values(businessData)
      .returning();
    return newBusiness;
  }

  async updateBusiness(id: number, data: Partial<InsertBusiness>): Promise<Business> {
    const { updatedAt, ...updateData } = data as any;
    const [business] = await db.update(businesses).set({
      ...updateData,
    }).where(eq(businesses.id, id)).returning();
    return business;
  }

  async deleteBusiness(id: number): Promise<void> {
    await db.delete(businesses).where(eq(businesses.id, id));
  }

  // Business Location methods (multi-location support)
  async getBusinessLocations(businessId: number): Promise<BusinessLocation[]> {
    return await db.select().from(businessLocations).where(eq(businessLocations.businessId, businessId)).orderBy(businessLocations.isPrimary);
  }

  async getBusinessLocation(id: number): Promise<BusinessLocation | undefined> {
    const [location] = await db.select().from(businessLocations).where(eq(businessLocations.id, id));
    return location || undefined;
  }

  async createBusinessLocation(location: InsertBusinessLocation): Promise<BusinessLocation> {
    const [newLocation] = await db.insert(businessLocations).values({
      ...location,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    return newLocation;
  }

  async updateBusinessLocation(id: number, data: Partial<InsertBusinessLocation>): Promise<BusinessLocation> {
    const [updated] = await db.update(businessLocations).set({
      ...data,
      updatedAt: new Date(),
    }).where(eq(businessLocations.id, id)).returning();
    return updated;
  }

  async deleteBusinessLocation(id: number): Promise<void> {
    await db.delete(businessLocations).where(eq(businessLocations.id, id));
  }

  // Deal methods
  async getDeal(id: number): Promise<Deal | undefined> {
    const [deal] = await db.select().from(deals).where(eq(deals.id, id));
    return deal || undefined;
  }

  async getDeals(limit: number = 200): Promise<Deal[]> {
    return await db.select().from(deals).orderBy(desc(deals.createdAt)).limit(limit);
  }

  async getDealsByBusiness(businessId: number): Promise<Deal[]> {
    return await db.select().from(deals).where(eq(deals.businessId, businessId)).orderBy(desc(deals.createdAt));
  }

  async createDeal(deal: InsertDeal): Promise<Deal> {
    const [newDeal] = await db.insert(deals).values({
      ...deal,
      createdAt: new Date()
    }).returning();
    return newDeal;
  }

  async updateDeal(id: number, data: Partial<InsertDeal>): Promise<Deal> {
    const [deal] = await db.update(deals).set(data).where(eq(deals.id, id)).returning();
    return deal;
  }

  async deleteDeal(id: number): Promise<void> {
    await db.delete(deals).where(eq(deals.id, id));
  }

  // Advertisement methods
  async getAdvertisement(id: number): Promise<Advertisement | undefined> {
    const [ad] = await db.select().from(advertisements).where(eq(advertisements.id, id));
    return ad || undefined;
  }

  async getAdvertisements(limit: number = 10): Promise<Advertisement[]> {
    return await db.select().from(advertisements).orderBy(desc(advertisements.createdAt)).limit(limit);
  }

  async getAdvertisementsByCategory(category: string): Promise<Advertisement[]> {
    return await db.select().from(advertisements).where(eq(advertisements.category, category as any));
  }

  async getAdvertisementsByBusiness(businessId: number): Promise<Advertisement[]> {
    return await db.select().from(advertisements).where(eq(advertisements.businessId, businessId));
  }

  async getActiveAdvertisementsByCategory(category: string): Promise<Advertisement[]> {
    const now = new Date();
    return await db.select().from(advertisements).where(
      and(
        eq(advertisements.category, category as any),
        eq(advertisements.isActive, true),
        eq(advertisements.paymentStatus, 'PAID'),
        lte(advertisements.startDate, now),
        gte(advertisements.endDate, now)
      )
    );
  }

  async createAdvertisement(ad: InsertAdvertisement): Promise<Advertisement> {
    const [newAd] = await db.insert(advertisements).values({
      ...ad,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newAd;
  }

  async updateAdvertisement(id: number, data: Partial<InsertAdvertisement>): Promise<Advertisement> {
    const [ad] = await db.update(advertisements).set({
      ...data,
      updatedAt: new Date()
    }).where(eq(advertisements.id, id)).returning();
    return ad;
  }

  async deleteAdvertisement(id: number): Promise<void> {
    await db.delete(advertisements).where(eq(advertisements.id, id));
  }

  // Premium status check - checks if business has any active paid content
  async checkBusinessPremiumStatus(businessId: number): Promise<boolean> {
    const now = new Date();
    
    // Check for active paid advertisements
    const [activeAd] = await db.select().from(advertisements).where(
      and(
        eq(advertisements.businessId, businessId),
        eq(advertisements.isActive, true),
        eq(advertisements.paymentStatus, 'PAID'),
        lte(advertisements.startDate, now),
        gte(advertisements.endDate, now)
      )
    ).limit(1);
    
    if (activeAd) return true;

    // Check for active paid deals/special offers
    const [activeDeal] = await db.select().from(deals).where(
      and(
        eq(deals.businessId, businessId),
        eq(deals.isActive, true),
        eq(deals.paymentStatus, 'PAID'),
        or(
          isNull(deals.validUntil),
          gte(deals.validUntil, now)
        )
      )
    ).limit(1);
    
    if (activeDeal) return true;

    return false;
  }

  async getBusinessesWithActivePaidContent(): Promise<number[]> {
    const now = new Date();
    const businessIds = new Set<number>();

    // Get businesses with active paid advertisements
    const adsWithActivePaid = await db.select({ businessId: advertisements.businessId })
      .from(advertisements)
      .where(
        and(
          eq(advertisements.isActive, true),
          eq(advertisements.paymentStatus, 'PAID'),
          lte(advertisements.startDate, now),
          gte(advertisements.endDate, now)
        )
      );
    adsWithActivePaid.forEach(ad => businessIds.add(ad.businessId));

    // Get businesses with active paid deals
    const dealsWithActivePaid = await db.select({ businessId: deals.businessId })
      .from(deals)
      .where(
        and(
          eq(deals.isActive, true),
          eq(deals.paymentStatus, 'PAID'),
          or(
            isNull(deals.validUntil),
            gte(deals.validUntil, now)
          )
        )
      );
    dealsWithActivePaid.forEach(deal => businessIds.add(deal.businessId));

    return Array.from(businessIds);
  }

  // Clear all data method for seeding
  async clearAllData(): Promise<void> {
    // Clear tables in dependency order
    await db.delete(deals);
    await db.delete(businessCategories);
    await db.delete(businessHours);
    await db.delete(businesses);
    await db.delete(users);
  }

  // Business category methods
  async createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory> {
    const [newCategory] = await db.insert(businessCategories).values(category).returning();
    return newCategory;
  }

  async getBusinessCategories(businessId: number): Promise<BusinessCategory[]> {
    return await db.select().from(businessCategories).where(eq(businessCategories.businessId, businessId));
  }

  async deleteBusinessCategoriesByBusiness(businessId: number): Promise<void> {
    await db.delete(businessCategories).where(eq(businessCategories.businessId, businessId));
  }

  // Business hours methods
  async createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours> {
    const [newHours] = await db.insert(businessHours).values(hours).returning();
    return newHours;
  }

  async updateBusinessHours(id: number, data: Partial<InsertBusinessHours>): Promise<BusinessHours> {
    const [hours] = await db.update(businessHours).set(data).where(eq(businessHours.id, id)).returning();
    return hours;
  }

  // Event methods
  async getEvent(id: number): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getEvents(limit: number = 10): Promise<Event[]> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return await db.select().from(events)
      .where(
        or(
          isNull(events.endDate),
          gte(events.endDate, thirtyDaysAgo)
        )
      )
      .orderBy(desc(events.createdAt))
      .limit(limit);
  }

  async createEvent(event: InsertEvent): Promise<Event> {
    const [newEvent] = await db.insert(events).values({
      ...event,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newEvent;
  }

  async updateEvent(id: number, data: Partial<InsertEvent>): Promise<Event> {
    const [event] = await db.update(events).set({
      ...data,
      updatedAt: new Date()
    }).where(eq(events.id, id)).returning();
    return event;
  }

  async deleteEvent(id: number): Promise<void> {
    await db.delete(events).where(eq(events.id, id));
  }

  async getEventsByBusiness(businessId: number): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.businessId, businessId)).orderBy(desc(events.startDate));
  }

  // Happy Hour Listing methods
  async getHappyHourListings(): Promise<HappyHourListing[]> {
    return await db.select().from(happyHourListings).where(
      and(
        eq(happyHourListings.status, 'active'),
        or(isNull(happyHourListings.validUntil), gte(happyHourListings.validUntil, new Date()))
      )
    ).orderBy(desc(happyHourListings.createdAt));
  }

  async getHappyHourListingsByBusiness(businessId: number): Promise<HappyHourListing[]> {
    return await db.select().from(happyHourListings).where(eq(happyHourListings.businessId, businessId)).orderBy(desc(happyHourListings.createdAt));
  }

  async getHappyHourListing(id: number): Promise<HappyHourListing | undefined> {
    const [listing] = await db.select().from(happyHourListings).where(eq(happyHourListings.id, id));
    return listing || undefined;
  }

  async createHappyHourListing(listing: InsertHappyHourListing): Promise<HappyHourListing> {
    const [newListing] = await db.insert(happyHourListings).values({
      ...listing,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newListing;
  }

  async updateHappyHourListing(id: number, data: Partial<InsertHappyHourListing>): Promise<HappyHourListing> {
    const [listing] = await db.update(happyHourListings).set({
      ...data,
      updatedAt: new Date()
    }).where(eq(happyHourListings.id, id)).returning();
    return listing;
  }

  async deleteHappyHourListing(id: number): Promise<void> {
    await db.delete(happyHourListings).where(eq(happyHourListings.id, id));
  }

  // Event Ticket Type methods
  async getEventTicketTypes(eventId: number): Promise<EventTicketType[]> {
    return await db.select().from(eventTicketTypes).where(eq(eventTicketTypes.eventId, eventId));
  }

  async getEventTicketType(id: number): Promise<EventTicketType | undefined> {
    const [ticketType] = await db.select().from(eventTicketTypes).where(eq(eventTicketTypes.id, id));
    return ticketType || undefined;
  }

  async createEventTicketType(ticketType: InsertEventTicketType): Promise<EventTicketType> {
    const [newTicketType] = await db.insert(eventTicketTypes).values({
      ...ticketType,
      soldCount: 0,
      createdAt: new Date()
    }).returning();
    return newTicketType;
  }

  async updateEventTicketType(id: number, data: Partial<InsertEventTicketType>): Promise<EventTicketType> {
    const [ticketType] = await db.update(eventTicketTypes).set(data).where(eq(eventTicketTypes.id, id)).returning();
    return ticketType;
  }

  async deleteEventTicketType(id: number): Promise<void> {
    await db.delete(eventTicketTypes).where(eq(eventTicketTypes.id, id));
  }

  async incrementTicketSoldCount(ticketTypeId: number, count: number): Promise<void> {
    await db.update(eventTicketTypes)
      .set({ soldCount: sql`${eventTicketTypes.soldCount} + ${count}` })
      .where(eq(eventTicketTypes.id, ticketTypeId));
  }

  // Ticket purchase and management methods
  async createTicket(ticket: InsertTicket): Promise<Ticket> {
    const [newTicket] = await db.insert(tickets).values({
      ...ticket,
      purchasedAt: ticket.purchasedAt || new Date(),
      createdAt: new Date()
    }).returning();
    return newTicket;
  }

  async getTicket(id: number): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id));
    return ticket || undefined;
  }

  async getTicketByQRCode(qrCode: string): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.qrCode, qrCode));
    return ticket || undefined;
  }

  async getTicketByNumber(ticketNumber: string): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.ticketNumber, ticketNumber));
    return ticket || undefined;
  }

  async getUserTickets(userId: number): Promise<Ticket[]> {
    return await db.select().from(tickets).where(eq(tickets.userId, userId)).orderBy(desc(tickets.createdAt));
  }

  async getEventTickets(eventId: number): Promise<Ticket[]> {
    return await db.select().from(tickets).where(eq(tickets.eventId, eventId)).orderBy(desc(tickets.createdAt));
  }

  async updateTicketStatus(ticketId: number, status: string): Promise<Ticket> {
    const [ticket] = await db.update(tickets).set({ status: status as any }).where(eq(tickets.id, ticketId)).returning();
    return ticket;
  }

  async markTicketAsUsed(ticketId: number): Promise<Ticket> {
    const [ticket] = await db.update(tickets).set({
      status: 'USED',
      usedAt: new Date()
    }).where(eq(tickets.id, ticketId)).returning();
    return ticket;
  }

  async giftTicket(ticketId: number, senderId: number, receiverId: number, message?: string): Promise<Ticket> {
    const [ticket] = await db.update(tickets).set({
      status: 'GIFTED',
      isGift: true,
      senderId,
      receiverId,
      giftMessage: message || null,
      giftSentAt: new Date(),
      userId: receiverId
    }).where(eq(tickets.id, ticketId)).returning();
    return ticket;
  }

  // Review methods
  async getReviewsByBusiness(businessId: number): Promise<Review[]> {
    return await db.select().from(reviews).where(eq(reviews.businessId, businessId)).orderBy(desc(reviews.createdAt));
  }

  async getBusinessAvgRating(businessId: number): Promise<number> {
    const result = await db.select({
      avg: sql<number>`avg(${reviews.rating})`
    }).from(reviews).where(eq(reviews.businessId, businessId));

    return result[0]?.avg || 0;
  }

  async createReview(review: InsertReview): Promise<Review> {
    const [newReview] = await db.insert(reviews).values({
      ...review,
      createdAt: new Date()
    }).returning();
    return newReview;
  }

  async createReviewResponse(reviewResponse: InsertReviewResponse): Promise<ReviewResponse> {
    const [newResponse] = await db.insert(reviewResponses).values({
      ...reviewResponse,
      createdAt: new Date()
    }).returning();
    return newResponse;
  }

  // Favorite methods
  async getFavoritesByUser(userId: number): Promise<Favorite[]> {
    return await db.select().from(favorites).where(eq(favorites.userId, userId));
  }

  async getFavoriteBusinessesByUser(userId: number): Promise<Business[]> {
    const favoriteBusinesses = await db
      .select({ business: businesses })
      .from(favorites)
      .innerJoin(businesses, eq(favorites.businessId, businesses.id))
      .where(eq(favorites.userId, userId));

    return favoriteBusinesses.map(fb => fb.business);
  }

  async checkFavorite(userId: number, businessId: number): Promise<boolean> {
    const [favorite] = await db.select().from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.businessId, businessId)));
    return !!favorite;
  }

  async createFavorite(favorite: InsertFavorite): Promise<Favorite> {
    const [newFavorite] = await db.insert(favorites).values({
      ...favorite,
      createdAt: new Date()
    }).returning();
    return newFavorite;
  }

  async deleteFavorite(userId: number, businessId: number): Promise<void> {
    await db.delete(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.businessId, businessId)));
  }

  // Wishlist methods (DatabaseStorage)
  async getWishlistsByUser(userId: number): Promise<Wishlist[]> {
    return await db.select().from(wishlists).where(eq(wishlists.userId, userId));
  }

  async getWishlistItem(id: number): Promise<Wishlist | undefined> {
    const [item] = await db.select().from(wishlists).where(eq(wishlists.id, id)).limit(1);
    return item;
  }

  async createWishlistItem(item: InsertWishlist): Promise<Wishlist> {
    const [newItem] = await db.insert(wishlists).values({
      ...item,
      createdAt: new Date()
    }).returning();
    return newItem;
  }

  async updateWishlistItem(id: number, data: Partial<InsertWishlist>): Promise<Wishlist | undefined> {
    const [updated] = await db.update(wishlists).set(data).where(eq(wishlists.id, id)).returning();
    return updated;
  }

  async deleteWishlistItem(id: number, userId: number): Promise<void> {
    await db.delete(wishlists).where(and(eq(wishlists.id, id), eq(wishlists.userId, userId)));
  }

  // Pool Share methods (DatabaseStorage)
  async getPoolShare(id: number): Promise<PoolShare | undefined> {
    const [pool] = await db.select().from(poolShares).where(eq(poolShares.id, id)).limit(1);
    return pool;
  }

  async getPoolShareByCode(poolCode: string): Promise<PoolShare | undefined> {
    const [pool] = await db.select().from(poolShares).where(eq(poolShares.poolCode, poolCode)).limit(1);
    return pool;
  }

  async getPoolShareByQRCode(qrCode: string): Promise<PoolShare | undefined> {
    const [pool] = await db.select().from(poolShares).where(eq(poolShares.qrCode, qrCode)).limit(1);
    return pool;
  }

  async getPoolSharesByUser(userId: number): Promise<PoolShare[]> {
    // Get pools where user is creator or participant
    const creatorPools = await db.select().from(poolShares).where(eq(poolShares.creatorId, userId));
    const participantPools = await db
      .select({ pool: poolShares })
      .from(poolParticipants)
      .innerJoin(poolShares, eq(poolParticipants.poolId, poolShares.id))
      .where(eq(poolParticipants.userId, userId));
    
    const allPools = [...creatorPools, ...participantPools.map(p => p.pool)];
    // Remove duplicates by ID
    const uniquePools = allPools.filter((pool, index, self) => 
      index === self.findIndex(p => p.id === pool.id)
    );
    return uniquePools;
  }

  async getActivePoolSharesByUser(userId: number): Promise<PoolShare[]> {
    const allPools = await this.getPoolSharesByUser(userId);
    return allPools.filter(pool => pool.status === 'OPEN' || pool.status === 'COLLECTING');
  }

  async getActivePoolsCreatedByUser(userId: number): Promise<PoolShare[]> {
    return await db.select().from(poolShares).where(
      and(
        eq(poolShares.creatorId, userId),
        or(eq(poolShares.status, 'OPEN'), eq(poolShares.status, 'COLLECTING'))
      )
    );
  }

  async countActivePoolParticipation(userId: number): Promise<number> {
    // Count all active pools where user is involved (host or participant)
    // This is used for the "max 2 total pools" limit
    const activePools = await this.getActivePoolSharesByUser(userId);
    return activePools.length;
  }

  async createPoolShare(pool: InsertPoolShare): Promise<PoolShare> {
    const [newPool] = await db.insert(poolShares).values({
      ...pool,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newPool;
  }

  async updatePoolShare(id: number, data: Partial<InsertPoolShare> & { collectedAmount?: string }): Promise<PoolShare> {
    const [updated] = await db.update(poolShares)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(poolShares.id, id))
      .returning();
    return updated;
  }

  async deletePoolShare(poolId: number): Promise<void> {
    await db.delete(poolParticipants).where(eq(poolParticipants.poolId, poolId));
    await db.delete(poolShares).where(eq(poolShares.id, poolId));
  }

  // Pool Participant methods (DatabaseStorage)
  async getPoolParticipants(poolId: number): Promise<PoolParticipant[]> {
    return await db.select().from(poolParticipants).where(eq(poolParticipants.poolId, poolId));
  }

  async getPoolParticipant(poolId: number, userId: number): Promise<PoolParticipant | undefined> {
    const [participant] = await db.select().from(poolParticipants)
      .where(and(eq(poolParticipants.poolId, poolId), eq(poolParticipants.userId, userId)))
      .limit(1);
    return participant;
  }

  async addPoolParticipant(participant: InsertPoolParticipant): Promise<PoolParticipant> {
    const [newParticipant] = await db.insert(poolParticipants).values({
      ...participant,
      joinedAt: new Date()
    }).returning();
    return newParticipant;
  }

  async updatePoolParticipant(id: number, data: Partial<InsertPoolParticipant>): Promise<PoolParticipant> {
    const [updated] = await db.update(poolParticipants)
      .set(data)
      .where(eq(poolParticipants.id, id))
      .returning();
    return updated;
  }

  // Pool Item methods (DatabaseStorage)
  async getPoolItems(poolId: number): Promise<PoolItem[]> {
    return await db.select().from(poolItems).where(eq(poolItems.poolId, poolId));
  }

  async addPoolItem(item: InsertPoolItem): Promise<PoolItem> {
    const [newItem] = await db.insert(poolItems).values({
      ...item,
      createdAt: new Date()
    }).returning();
    return newItem;
  }

  async removePoolItem(id: number): Promise<void> {
    await db.delete(poolItems).where(eq(poolItems.id, id));
  }

  // Pool Invite methods (DatabaseStorage)
  async getPoolInvites(poolId: number): Promise<PoolInvite[]> {
    return await db.select().from(poolInvites).where(eq(poolInvites.poolId, poolId));
  }

  async getPendingPoolInvitesForUser(userId: number): Promise<PoolInvite[]> {
    return await db.select().from(poolInvites)
      .where(and(eq(poolInvites.inviteeId, userId), eq(poolInvites.status, 'PENDING')));
  }

  async createPoolInvite(invite: InsertPoolInvite): Promise<PoolInvite> {
    const [newInvite] = await db.insert(poolInvites).values({
      ...invite,
      createdAt: new Date()
    }).returning();
    return newInvite;
  }

  async updatePoolInviteStatus(id: number, status: string): Promise<PoolInvite> {
    const [updated] = await db.update(poolInvites)
      .set({ status: status as any, respondedAt: new Date() })
      .where(eq(poolInvites.id, id))
      .returning();
    return updated;
  }

  // Event Invite methods (DatabaseStorage)
  async getEventInvitesForEvent(eventId: number): Promise<EventInvite[]> {
    return await db.select().from(eventInvites).where(eq(eventInvites.eventId, eventId));
  }

  async getPendingEventInvitesForUser(userId: number): Promise<EventInvite[]> {
    return await db.select().from(eventInvites)
      .where(and(eq(eventInvites.inviteeId, userId), eq(eventInvites.status, 'PENDING')));
  }

  async createEventInvite(invite: InsertEventInvite): Promise<EventInvite> {
    const [newInvite] = await db.insert(eventInvites).values({
      ...invite,
      createdAt: new Date()
    }).returning();
    return newInvite;
  }

  async updateEventInviteStatus(id: number, status: string): Promise<EventInvite> {
    const [updated] = await db.update(eventInvites)
      .set({ status: status as any, respondedAt: new Date() })
      .where(eq(eventInvites.id, id))
      .returning();
    return updated;
  }

  async getMenuItem(id: number): Promise<MenuItem | undefined> {
    const [item] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
    return item;
  }

  async getMenuItemsByCategory(categoryId: number): Promise<MenuItem[]> {
    return await db.select().from(menuItems)
      .where(eq(menuItems.categoryId, categoryId))
      .orderBy(menuItems.displayOrder);
  }

  async getMenuItemsByBusiness(businessId: number): Promise<MenuItem[]> {
    const items = await db
      .select({
        item: menuItems,
        categoryOrder: menuCategories.displayOrder
      })
      .from(menuItems)
      .leftJoin(menuCategories, eq(menuItems.categoryId, menuCategories.id))
      .where(eq(menuItems.businessId, businessId));
    
    return items
      .sort((a, b) => {
        const catOrderA = a.categoryOrder || 999;
        const catOrderB = b.categoryOrder || 999;
        if (catOrderA !== catOrderB) return catOrderA - catOrderB;
        return (a.item.displayOrder || 999) - (b.item.displayOrder || 999);
      })
      .map(r => r.item);
  }

  async getAvailableMenuItemsByBusiness(businessId: number): Promise<MenuItem[]> {
    const allItems = await this.getMenuItemsByBusiness(businessId);
    return allItems.filter(item => item.isAvailable);
  }

  async getBusinessPriceRange(businessId: number): Promise<{ min: number, max: number } | null> {
    // Try menu items first (restaurants / shops)
    const items = await db.select().from(menuItems).where(eq(menuItems.businessId, businessId));
    if (items.length > 0) {
      const prices = items.map(item => parseFloat(item.price.toString())).filter(p => !isNaN(p) && p > 0);
      if (prices.length > 0) {
        return { min: Math.round(Math.min(...prices)), max: Math.round(Math.max(...prices)) };
      }
    }

    // Fall back to service items (service businesses list individual services with prices)
    const svcs = await db.select().from(businessServices).where(eq(businessServices.businessId, businessId));
    const svcPrices = svcs
      .map(s => s.price != null ? parseFloat(s.price.toString()) : NaN)
      .filter(p => !isNaN(p) && p > 0);
    if (svcPrices.length > 0) {
      return { min: Math.round(Math.min(...svcPrices)), max: Math.round(Math.max(...svcPrices)) };
    }

    return null;
  }

  async incrementMenuItemOrderCount(menuItemId: number, quantity: number): Promise<void> {
    await db.update(menuItems)
      .set({ 
        orderCount: sql`COALESCE(${menuItems.orderCount}, 0) + ${quantity}`,
        updatedAt: new Date()
      })
      .where(eq(menuItems.id, menuItemId));
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const [newItem] = await db.insert(menuItems).values(item).returning();
    return newItem;
  }

  async updateMenuItem(id: number, data: Partial<InsertMenuItem>): Promise<MenuItem> {
    const [updatedItem] = await db.update(menuItems)
      .set({ ...data, updatedAt: new Date() } as any)
      .where(eq(menuItems.id, id))
      .returning();
    if (!updatedItem) throw new Error(`MenuItem ${id} not found`);
    return updatedItem;
  }

  async deleteMenuItem(id: number): Promise<void> {
    await db.delete(menuItems).where(eq(menuItems.id, id));
  }

  async incrementServiceRequestCount(serviceId: number): Promise<void> {
    await db.update(businessServices)
      .set({ 
        requestCount: sql`COALESCE(${businessServices.requestCount}, 0) + 1`,
        updatedAt: new Date()
      })
      .where(eq(businessServices.id, serviceId));
  }

  async recalculatePopularItems(businessId: number): Promise<void> {
    const items = await db.select().from(menuItems).where(eq(menuItems.businessId, businessId));
    const services = await db.select().from(businessServices).where(eq(businessServices.businessId, businessId));
    
    if (items.length === 0 && services.length === 0) return;

    let maxCount = -1;
    let mostPopularId: { type: 'item' | 'service', id: number } | null = null;

    // Check menu items
    for (const item of items) {
      const count = item.orderCount || 0;
      if (count > maxCount) {
        maxCount = count;
        mostPopularId = { type: 'item', id: item.id };
      }
    }

    // Check services
    for (const service of services) {
      const count = service.requestCount || 0;
      if (count > maxCount) {
        maxCount = count;
        mostPopularId = { type: 'service', id: service.id };
      }
    }

    // Reset everything for this business
    await db.update(menuItems)
      .set({ isPopular: false })
      .where(eq(menuItems.businessId, businessId));
    
    await db.update(businessServices)
      .set({ isPopular: false })
      .where(eq(businessServices.businessId, businessId));

    // Only set one as popular if maxCount > 0
    if (mostPopularId && maxCount > 0) {
      if (mostPopularId.type === 'item') {
        await db.update(menuItems)
          .set({ isPopular: true })
          .where(eq(menuItems.id, mostPopularId.id));
      } else {
        await db.update(businessServices)
          .set({ isPopular: true })
          .where(eq(businessServices.id, mostPopularId.id));
      }
    }
  }

  async getMenuItemDietaryTags(menuItemId: number): Promise<MenuItemDietaryTag[]> {
    return await db.select().from(menuItemDietaryTags).where(eq(menuItemDietaryTags.menuItemId, menuItemId));
  }

  async createMenuItemDietaryTag(tag: InsertMenuItemDietaryTag): Promise<MenuItemDietaryTag> {
    const [newTag] = await db.insert(menuItemDietaryTags).values(tag).returning();
    return newTag;
  }

  async deleteMenuItemDietaryTag(menuItemId: number, tag: string): Promise<void> {
    await db.delete(menuItemDietaryTags)
      .where(and(eq(menuItemDietaryTags.menuItemId, menuItemId), eq(menuItemDietaryTags.tag, tag as any)));
  }

  async getBusinessHours(businessId: number): Promise<BusinessHours[]> {
    return await db.select().from(businessHours).where(eq(businessHours.businessId, businessId));
  }

  async getNotificationSubscription(userId: number): Promise<NotificationSubscription | undefined> {
    const [sub] = await db.select().from(notificationSubscriptions).where(eq(notificationSubscriptions.userId, userId)).limit(1);
    return sub;
  }

  async createNotificationSubscription(subscription: InsertNotificationSubscription & { userId: number }): Promise<NotificationSubscription> {
    const [newSub] = await db
      .insert(notificationSubscriptions)
      .values({
        ...subscription,
        createdAt: new Date()
      })
      .returning();
    return newSub;
  }

  async deleteNotificationSubscription(userId: number): Promise<void> {
    await db.delete(notificationSubscriptions).where(eq(notificationSubscriptions.userId, userId));
  }

  async getNotificationPreferences(userId: number): Promise<NotificationPreference | undefined> {
    const [prefs] = await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, userId)).limit(1);
    return prefs;
  }

  async updateNotificationPreferences(userId: number, preferences: Partial<Omit<InsertNotificationPreference, 'userId'>>): Promise<NotificationPreference> {
    // Check if preferences exist
    const existing = await this.getNotificationPreferences(userId);
    
    if (existing) {
      // Update existing
      const [updated] = await db
        .update(notificationPreferences)
        .set({ ...preferences, updatedAt: new Date() })
        .where(eq(notificationPreferences.userId, userId))
        .returning();
      return updated;
    } else {
      // Create new with defaults
      const [newPrefs] = await db
        .insert(notificationPreferences)
        .values({
          userId,
          deals: preferences.deals ?? true,
          events: preferences.events ?? true,
          nearbyOffers: preferences.nearbyOffers ?? false,
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();
      return newPrefs;
    }
  }

  async getUsersSubscribedToDeals(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]> {
    // Get all preferences where deals = true
    const preferences = await db.select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.deals, true));
    
    // Get subscriptions for those users
    const results: { userId: number; endpoint: string; p256dh: string; auth: string; }[] = [];
    for (const pref of preferences) {
      const subscription = await this.getNotificationSubscription(pref.userId);
      if (subscription) {
        results.push({
          userId: pref.userId,
          endpoint: subscription.endpoint,
          p256dh: subscription.p256dh,
          auth: subscription.auth
        });
      }
    }
    return results;
  }

  async getUsersSubscribedToEvents(): Promise<{ userId: number; endpoint: string; p256dh: string; auth: string; }[]> {
    // Get all preferences where events = true
    const preferences = await db.select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.events, true));
    
    // Get subscriptions for those users
    const results: { userId: number; endpoint: string; p256dh: string; auth: string; }[] = [];
    for (const pref of preferences) {
      const subscription = await this.getNotificationSubscription(pref.userId);
      if (subscription) {
        results.push({
          userId: pref.userId,
          endpoint: subscription.endpoint,
          p256dh: subscription.p256dh,
          auth: subscription.auth
        });
      }
    }
    return results;
  }

  // Payment Methods - Real database implementation
  async getPaymentMethod(id: number): Promise<PaymentMethod | undefined> {
    const [method] = await db.select().from(paymentMethods).where(eq(paymentMethods.id, id));
    return method || undefined;
  }

  async getPaymentMethodsByUser(userId: number): Promise<PaymentMethod[]> {
    return await db.select().from(paymentMethods)
      .where(eq(paymentMethods.userId, userId))
      .orderBy(desc(paymentMethods.isDefault), desc(paymentMethods.createdAt));
  }

  async getDefaultPaymentMethod(userId: number): Promise<PaymentMethod | undefined> {
    const [method] = await db.select().from(paymentMethods)
      .where(and(eq(paymentMethods.userId, userId), eq(paymentMethods.isDefault, true)));
    return method || undefined;
  }

  async createPaymentMethod(paymentMethod: InsertPaymentMethod): Promise<PaymentMethod> {
    // If this is the first payment method, make it default
    const existing = await this.getPaymentMethodsByUser(paymentMethod.userId);
    const shouldBeDefault = existing.length === 0 ? true : paymentMethod.isDefault;

    // If new method should be default, clear existing defaults first
    if (shouldBeDefault && existing.length > 0) {
      await db.update(paymentMethods)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(paymentMethods.userId, paymentMethod.userId));
    }

    const [newMethod] = await db.insert(paymentMethods).values({
      ...paymentMethod,
      isDefault: shouldBeDefault,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newMethod;
  }

  async updatePaymentMethod(id: number, data: Partial<InsertPaymentMethod>): Promise<PaymentMethod> {
    // If setting as default, clear existing defaults first
    if (data.isDefault === true) {
      const method = await this.getPaymentMethod(id);
      if (method) {
        await db.update(paymentMethods)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(eq(paymentMethods.userId, method.userId));
      }
    }
    
    const [updated] = await db.update(paymentMethods)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(paymentMethods.id, id))
      .returning();
    return updated;
  }

  async setDefaultPaymentMethod(id: number, userId: number): Promise<void> {
    // Clear existing defaults for user
    await db.update(paymentMethods)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(eq(paymentMethods.userId, userId));
    // Set new default
    await db.update(paymentMethods)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(eq(paymentMethods.id, id));
  }

  async deletePaymentMethod(id: number): Promise<void> {
    const method = await this.getPaymentMethod(id);
    await db.delete(paymentMethods).where(eq(paymentMethods.id, id));
    // If deleted method was default, make another one default
    if (method?.isDefault) {
      const remaining = await this.getPaymentMethodsByUser(method.userId);
      if (remaining.length > 0) {
        await this.setDefaultPaymentMethod(remaining[0].id, method.userId);
      }
    }
  }

  // Addresses - Real database implementation
  async getAddress(id: number): Promise<Address | undefined> {
    const [addr] = await db.select().from(addresses).where(eq(addresses.id, id));
    return addr || undefined;
  }

  async getAddressesByUser(userId: number): Promise<Address[]> {
    return await db.select().from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  }

  async getDefaultAddress(userId: number): Promise<Address | undefined> {
    const [addr] = await db.select().from(addresses)
      .where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true)));
    return addr || undefined;
  }

  async createAddress(address: InsertAddress): Promise<Address> {
    // If this is the first address, make it default
    const existing = await this.getAddressesByUser(address.userId);
    const shouldBeDefault = existing.length === 0 ? true : address.isDefault;

    // If new address should be default, clear existing defaults first
    if (shouldBeDefault && existing.length > 0) {
      await db.update(addresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(addresses.userId, address.userId));
    }

    const [newAddr] = await db.insert(addresses).values({
      ...address,
      isDefault: shouldBeDefault,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newAddr;
  }

  async updateAddress(id: number, data: Partial<InsertAddress>): Promise<Address> {
    // If setting as default, clear existing defaults first
    if (data.isDefault === true) {
      const addr = await this.getAddress(id);
      if (addr) {
        await db.update(addresses)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(eq(addresses.userId, addr.userId));
      }
    }
    
    const [updated] = await db.update(addresses)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(addresses.id, id))
      .returning();
    return updated;
  }

  async setDefaultAddress(id: number, userId: number): Promise<void> {
    // Clear existing defaults for user
    await db.update(addresses)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(eq(addresses.userId, userId));
    // Set new default
    await db.update(addresses)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(eq(addresses.id, id));
  }

  async deleteAddress(id: number): Promise<void> {
    const addr = await this.getAddress(id);
    await db.delete(addresses).where(eq(addresses.id, id));
    // If deleted address was default, make another one default
    if (addr?.isDefault) {
      const remaining = await this.getAddressesByUser(addr.userId);
      if (remaining.length > 0) {
        await this.setDefaultAddress(remaining[0].id, addr.userId);
      }
    }
  }

  async getSavedEventsByUser(userId: number): Promise<SavedEvent[]> {
    return await db.select().from(savedEvents)
      .where(eq(savedEvents.userId, userId))
      .orderBy(desc(savedEvents.createdAt));
  }

  async createSavedEvent(savedEvent: InsertSavedEvent): Promise<SavedEvent> {
    const [newEvent] = await db.insert(savedEvents).values({
      ...savedEvent,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newEvent;
  }

  async deleteSavedEvent(userId: number, eventId: number): Promise<void> {
    await db.delete(savedEvents)
      .where(and(eq(savedEvents.userId, userId), eq(savedEvents.eventId, eventId)));
  }

  async deleteSavedEventById(id: number): Promise<void> {
    await db.delete(savedEvents).where(eq(savedEvents.id, id));
  }

  // User Notifications - DatabaseStorage
  async getUserNotifications(userId: number): Promise<UserNotification[]> {
    return await db.select().from(userNotifications)
      .where(eq(userNotifications.userId, userId))
      .orderBy(desc(userNotifications.createdAt))
      .limit(100);
  }

  async createUserNotification(notification: InsertUserNotification): Promise<UserNotification> {
    const [newNotification] = await db.insert(userNotifications).values({
      ...notification,
      icon: notification.icon || 'bell',
      isRead: notification.isRead ?? false,
      createdAt: new Date(),
    }).returning();
    return newNotification;
  }

  async markNotificationRead(id: number, userId: number): Promise<UserNotification> {
    const [updated] = await db.update(userNotifications)
      .set({ isRead: true })
      .where(and(eq(userNotifications.id, id), eq(userNotifications.userId, userId)))
      .returning();
    if (!updated) throw new Error(`Notification not found: ${id}`);
    return updated;
  }

  async markAllNotificationsRead(userId: number): Promise<void> {
    await db.update(userNotifications)
      .set({ isRead: true })
      .where(eq(userNotifications.userId, userId));
  }

  async getShoppingCartByUser(userId: number): Promise<ShoppingCartItem[]> {
    return await db.select().from(shoppingCartItems)
      .where(eq(shoppingCartItems.userId, userId))
      .orderBy(desc(shoppingCartItems.addedAt));
  }

  async addToCart(item: InsertShoppingCartItem): Promise<ShoppingCartItem> {
    const [newItem] = await db.insert(shoppingCartItems).values({
      ...item,
      addedAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newItem;
  }

  async updateCartItem(id: number, data: Partial<InsertShoppingCartItem>): Promise<ShoppingCartItem> {
    const [updated] = await db.update(shoppingCartItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(shoppingCartItems.id, id))
      .returning();
    return updated;
  }

  async removeFromCart(id: number): Promise<void> {
    await db.delete(shoppingCartItems).where(eq(shoppingCartItems.id, id));
  }

  async clearCart(userId: number): Promise<void> {
    await db.delete(shoppingCartItems).where(eq(shoppingCartItems.userId, userId));
  }

  async getUserSessions(userId: number): Promise<UserSession[]> {
    return await db.select().from(userSessions)
      .where(eq(userSessions.userId, userId))
      .orderBy(desc(userSessions.lastActive));
  }

  async createUserSession(session: InsertUserSession): Promise<UserSession> {
    const [newSession] = await db.insert(userSessions).values({
      ...session,
      createdAt: new Date(),
      lastActive: new Date()
    }).returning();
    return newSession;
  }

  async updateUserSession(id: number, data: Partial<InsertUserSession>): Promise<UserSession> {
    const [updated] = await db.update(userSessions)
      .set({ ...data, lastActive: new Date() })
      .where(eq(userSessions.id, id))
      .returning();
    return updated;
  }

  async deleteUserSession(id: number): Promise<void> {
    await db.delete(userSessions).where(eq(userSessions.id, id));
  }

  async deleteUserSessions(userId: number): Promise<void> {
    await db.delete(userSessions).where(eq(userSessions.userId, userId));
  }

  async getSecurityAuditLogs(userId: number, limit: number = 50): Promise<SecurityAuditLog[]> {
    return await db.select().from(securityAuditLogs)
      .where(eq(securityAuditLogs.userId, userId))
      .orderBy(desc(securityAuditLogs.timestamp))
      .limit(limit);
  }

  async createSecurityAuditLog(log: InsertSecurityAuditLog): Promise<SecurityAuditLog> {
    const [newLog] = await db.insert(securityAuditLogs).values({
      ...log,
      timestamp: new Date()
    } as any).returning();
    return newLog;
  }

  async getUserFiles(userId: number): Promise<UserFile[]> {
    return await db.select().from(userFiles)
      .where(eq(userFiles.userId, userId))
      .orderBy(desc(userFiles.uploadedAt));
  }

  async getUserFile(id: number): Promise<UserFile | undefined> {
    const [file] = await db.select().from(userFiles).where(eq(userFiles.id, id));
    return file;
  }

  async createUserFile(file: InsertUserFile): Promise<UserFile> {
    const [newFile] = await db.insert(userFiles).values({
      ...file,
      uploadedAt: new Date()
    } as any).returning();
    return newFile;
  }

  async deleteUserFile(id: number): Promise<void> {
    await db.delete(userFiles).where(eq(userFiles.id, id));
  }

  async getAccountDeletionRequest(userId: number): Promise<AccountDeletionRequest | undefined> {
    const [request] = await db.select().from(accountDeletionRequests)
      .where(eq(accountDeletionRequests.userId, userId));
    return request;
  }

  async createAccountDeletionRequest(request: InsertAccountDeletionRequest): Promise<AccountDeletionRequest> {
    const [newRequest] = await db.insert(accountDeletionRequests).values({
      ...request,
      createdAt: new Date()
    } as any).returning();
    return newRequest;
  }

  async updateAccountDeletionRequest(id: number, data: Partial<InsertAccountDeletionRequest>): Promise<AccountDeletionRequest> {
    const [updated] = await db.update(accountDeletionRequests)
      .set(data)
      .where(eq(accountDeletionRequests.id, id))
      .returning();
    return updated;
  }

  async deleteAccountDeletionRequest(id: number): Promise<void> {
    await db.delete(accountDeletionRequests).where(eq(accountDeletionRequests.id, id));
  }

  async getBooking(id: number): Promise<Booking | undefined> {
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, id));
    return booking || undefined;
  }

  async getBookingsByBusiness(businessId: number): Promise<Booking[]> {
    return await db.select().from(bookings).where(eq(bookings.businessId, businessId));
  }

  async getBookingsByCustomer(userId: number): Promise<Booking[]> {
    return await db.select().from(bookings).where(eq(bookings.userId, userId));
  }

  async createBooking(booking: InsertBooking): Promise<Booking> {
    return await db.transaction(async (tx) => {
      // Lock the floor plan rows for this business so concurrent inserts
      // for the same slot are serialised — only one transaction proceeds
      // through the capacity check at a time.
      const tables = await tx
        .select({ id: floorPlanTables.id })
        .from(floorPlanTables)
        .where(eq(floorPlanTables.businessId, booking.businessId))
        .for("update");

      const tableCount = tables.length;

      // Only enforce capacity when the business has a floor plan configured.
      // Service businesses with no floor plan have no table capacity to check.
      if (tableCount > 0) {
        const overlapping = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(
            and(
              eq(bookings.businessId, booking.businessId),
              lt(bookings.startTime, booking.endTime as Date),
              gt(bookings.endTime, booking.startTime as Date),
              not(eq(bookings.status, "CANCELLED"))
            )
          );

        if (overlapping.length >= tableCount) {
          throw new BookingCapacityError();
        }
      }

      // When a specific staff member is requested, prevent double-booking.
      // Lock the staff row first to serialise concurrent requests targeting
      // the same staff member, then check for any overlapping active bookings.
      if (booking.staffId) {
        await tx
          .select({ id: businessStaff.id })
          .from(businessStaff)
          .where(eq(businessStaff.id, booking.staffId))
          .for("update");

        const staffOverlapping = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(
            and(
              eq(bookings.staffId, booking.staffId),
              eq(bookings.businessId, booking.businessId),
              lt(bookings.startTime, booking.endTime as Date),
              gt(bookings.endTime, booking.startTime as Date),
              not(eq(bookings.status, "CANCELLED"))
            )
          );

        if (staffOverlapping.length > 0) {
          throw new BookingCapacityError();
        }
      }

      const [newBooking] = await tx.insert(bookings).values({
        ...booking,
        createdAt: new Date(),
        updatedAt: new Date(),
      }).returning();
      return newBooking;
    });
  }

  async updateBookingStatus(id: number, status: string): Promise<Booking> {
    const [updated] = await db.update(bookings)
      .set({ status: status as any, updatedAt: new Date() })
      .where(eq(bookings.id, id))
      .returning();
    return updated;
  }

  // Order processing methods
  async createOrder(orderData: any): Promise<any> {
    const [created] = await db.insert(orders).values({
      ...orderData,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return created;
  }

  async getOrder(id: number): Promise<any> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order || undefined;
  }

  async updateOrder(id: number, data: any): Promise<any> {
    const [updated] = await db.update(orders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    if (!updated) throw new Error("Order not found");
    if (updated.status === 'COMPLETED') {
      try {
        await this.attributeOrderTip(updated.id);
      } catch (tipErr) {
        logger.warn(`Failed to attribute tip for order ${updated.id}:`, tipErr);
      }
    }
    return updated;
  }

  async getUserOrders(userId: number): Promise<any[]> {
    return await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
  }

  async getOrdersByUserId(userId: number): Promise<Order[]> {
    return await this.getUserOrders(userId);
  }

  async getOrdersByBusinessId(businessId: number): Promise<any[]> {
    return await db.select().from(orders).where(eq(orders.businessId, businessId)).orderBy(desc(orders.createdAt));
  }

  async getOrderByGroupToken(token: string): Promise<any> {
    const [order] = await db.select().from(orders).where(eq(orders.groupOrderToken, token));
    return order || undefined;
  }

  async getGroupOrderMembers(mainOrderId: number): Promise<any[]> {
    const mainOrder = await this.getOrder(mainOrderId);
    if (!mainOrder || !mainOrder.groupOrderToken) return [];

    return await db.select().from(orders)
      .where(and(
        eq(orders.groupOrderToken, mainOrder.groupOrderToken),
        sql`${orders.id} != ${mainOrderId}`
      ));
  }

  async createOrderItem(orderItem: any): Promise<any> {
    // Order items are tracked via the menu item order counts for Popular tag calculation
    // Items are stored inline with orders as JSON in the checkout flow
    // This method returns a success object to maintain compatibility
    return {
      id: Date.now(),
      ...orderItem,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  async createPayment(payment: any): Promise<any> {
    try {
      const [created] = await db.insert(payments).values({
        orderId: payment.orderId,
        amount: String(payment.amount),
        platformFee: String(payment.platformFee || '3.50'),
        merchantAmount: String(payment.merchantAmount || payment.amount),
        paymentMethod: payment.paymentMethod || 'wallet',
        transactionId: payment.transactionId || null,
        status: payment.status || 'PENDING',
      }).returning();
      return created;
    } catch (error: any) {
      if (error.code === '23505') {
        const existing = await db.select().from(payments).where(eq(payments.orderId, payment.orderId)).limit(1);
        if (existing.length > 0) return existing[0];
      }
      logger.error('createPayment failed:', error);
      throw new Error(`Failed to create payment for order ${payment.orderId}: ${error.message}`);
    }
  }

  // Menu Category methods
  async getMenuCategory(id: number): Promise<MenuCategory | undefined> {
    const [category] = await db.select().from(menuCategories).where(eq(menuCategories.id, id)).limit(1);
    return category;
  }

  async getMenuCategoriesByBusiness(businessId: number): Promise<MenuCategory[]> {
    return await db.select().from(menuCategories)
      .where(eq(menuCategories.businessId, businessId))
      .orderBy(menuCategories.displayOrder);
  }

  async createMenuCategory(category: InsertMenuCategory): Promise<MenuCategory> {
    const [newCategory] = await db.insert(menuCategories).values({
      ...category,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newCategory;
  }

  async updateMenuCategory(id: number, data: Partial<InsertMenuCategory>): Promise<MenuCategory> {
    const [updated] = await db.update(menuCategories)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(menuCategories.id, id))
      .returning();
    if (!updated) throw new Error(`Menu category not found: ${id}`);
    return updated;
  }

  async updateMenuCategoryOrder(categoryIds: number[], businessId: number): Promise<void> {
    for (let i = 0; i < categoryIds.length; i++) {
      await db.update(menuCategories)
        .set({ displayOrder: i, updatedAt: new Date() })
        .where(and(
          eq(menuCategories.id, categoryIds[i]),
          eq(menuCategories.businessId, businessId)
        ));
    }
  }

  async deleteMenuCategory(id: number): Promise<void> {
    await db.delete(menuCategories).where(eq(menuCategories.id, id));
  }

  // Business account methods
  async getBusinessAccount(businessId: number): Promise<BusinessAccount | undefined> {
    const [account] = await db.select().from(businessAccounts).where(eq(businessAccounts.id, businessId)).limit(1);
    return account;
  }

  async getBusinessAccountByUserId(userId: number): Promise<BusinessAccount | undefined> {
    const [account] = await db.select().from(businessAccounts).where(eq(businessAccounts.userId, userId)).limit(1);
    return account;
  }

  async getBusinessAccountByBusinessId(businessId: number): Promise<BusinessAccount | undefined> {
    const [account] = await db.select().from(businessAccounts).where(eq(businessAccounts.businessId, businessId)).limit(1);
    return account;
  }

  async createBusinessAccount(account: InsertBusinessAccount): Promise<BusinessAccount> {
    const [newAccount] = await db.insert(businessAccounts).values(account).returning();
    return newAccount;
  }

  async updateBusinessAccount(id: number, data: Partial<InsertBusinessAccount>): Promise<BusinessAccount> {
    const [updatedAccount] = await db
      .update(businessAccounts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(businessAccounts.id, id))
      .returning();
    if (!updatedAccount) throw new Error(`Business account not found: ${id}`);
    return updatedAccount;
  }

  // Trading/Marketplace Items methods
  async getTradingItems(userId?: number): Promise<TradingItem[]> {
    if (userId != null) {
      return await db.select().from(tradingItems).where(eq(tradingItems.userId, userId)).orderBy(desc(tradingItems.createdAt));
    }
    return await db.select().from(tradingItems).orderBy(desc(tradingItems.createdAt));
  }

  async getTradingItem(id: number): Promise<TradingItem | undefined> {
    const [item] = await db.select().from(tradingItems).where(eq(tradingItems.id, id)).limit(1);
    return item;
  }

  async createTradingItem(item: InsertTradingItem): Promise<TradingItem> {
    const [newItem] = await db.insert(tradingItems).values({
      ...item,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newItem;
  }

  async updateTradingItem(id: number, data: Partial<InsertTradingItem>): Promise<TradingItem> {
    const [updated] = await db.update(tradingItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(tradingItems.id, id))
      .returning();
    if (!updated) throw new Error(`Trading item not found: ${id}`);
    return updated;
  }

  async deleteTradingItem(id: number): Promise<void> {
    await db.delete(tradingItems).where(eq(tradingItems.id, id));
  }

  async incrementTradingItemViews(id: number): Promise<void> {
    await db.update(tradingItems)
      .set({ viewCount: sql`${tradingItems.viewCount} + 1` })
      .where(eq(tradingItems.id, id));
  }

  async incrementTradingItemInterest(id: number): Promise<void> {
    await db.update(tradingItems)
      .set({ interestedParties: sql`${tradingItems.interestedParties} + 1` })
      .where(eq(tradingItems.id, id));
  }

  async recordTradingItemView(itemId: number, userId: number): Promise<boolean> {
    const inserted = await db.insert(tradingItemUserViews)
      .values({ itemId, userId })
      .onConflictDoNothing()
      .returning({ id: tradingItemUserViews.id });
    if (inserted.length > 0) {
      // Increment unique viewer count (once per user per item)
      await db.update(tradingItems)
        .set({ uniqueViewerCount: sql`${tradingItems.uniqueViewerCount} + 1` })
        .where(eq(tradingItems.id, itemId));
      return true;
    }
    return false;
  }

  async getExpiredSoldTradingItems(cutoff: Date): Promise<TradingItem[]> {
    const items = await db.select().from(tradingItems).where(eq(tradingItems.status, 'SOLD' as any));
    return items.filter(item => {
      const ref = item.soldAt ?? item.updatedAt;
      return ref && new Date(ref) < cutoff;
    });
  }

  // QR Token methods - secure backend-validated QR codes
  async getQrToken(token: string): Promise<QrToken | undefined> {
    const [qrToken] = await db.select().from(qrTokens).where(eq(qrTokens.token, token)).limit(1);
    return qrToken;
  }

  async getQrTokenById(id: number): Promise<QrToken | undefined> {
    const [qrToken] = await db.select().from(qrTokens).where(eq(qrTokens.id, id)).limit(1);
    return qrToken;
  }

  async getQrTokenByTypeAndRef(qrType: string, referenceId: number): Promise<QrToken | undefined> {
    const [qrToken] = await db.select().from(qrTokens)
      .where(and(
        eq(qrTokens.qrType, qrType as any),
        eq(qrTokens.referenceId, referenceId)
      ))
      .limit(1);
    return qrToken;
  }

  async getQrTokenByBusinessAndType(businessId: number, qrType: string): Promise<QrToken | undefined> {
    const [qrToken] = await db.select().from(qrTokens)
      .where(and(
        eq(qrTokens.businessId, businessId),
        eq(qrTokens.qrType, qrType as any),
        eq(qrTokens.status, 'ACTIVE' as any)
      ))
      .limit(1);
    return qrToken;
  }

  async createQrToken(tokenData: InsertQrToken): Promise<QrToken> {
    const secureToken = tokenData.token || this.generateSecureToken();
    const [newToken] = await db.insert(qrTokens).values({
      ...tokenData,
      token: secureToken,
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date()
    } as any).returning();
    return newToken;
  }

  async validateAndUseQrToken(token: string, usedByUserId: number): Promise<{ valid: boolean; qrToken?: QrToken; error?: string }> {
    const qrToken = await this.getQrToken(token);
    
    if (!qrToken) {
      return { valid: false, error: 'QR code not found' };
    }
    
    if (qrToken.status === 'REVOKED') {
      return { valid: false, error: 'QR code has been revoked' };
    }
    
    if (qrToken.status === 'USED' && qrToken.singleUse) {
      return { valid: false, error: 'QR code has already been used' };
    }
    
    if (qrToken.status === 'EXPIRED') {
      return { valid: false, error: 'QR code has expired' };
    }
    
    if (qrToken.expiresAt && new Date() > qrToken.expiresAt) {
      await db.update(qrTokens)
        .set({ status: 'EXPIRED', updatedAt: new Date() })
        .where(eq(qrTokens.id, qrToken.id));
      return { valid: false, error: 'QR code has expired' };
    }
    
    // Mark as used if single-use
    if (qrToken.singleUse) {
      const [updatedToken] = await db.update(qrTokens)
        .set({ 
          status: 'USED', 
          usedAt: new Date(), 
          usedByUserId,
          updatedAt: new Date() 
        })
        .where(eq(qrTokens.id, qrToken.id))
        .returning();
      return { valid: true, qrToken: updatedToken };
    }
    
    return { valid: true, qrToken };
  }

  async revokeQrToken(token: string): Promise<void> {
    await db.update(qrTokens)
      .set({ status: 'REVOKED', updatedAt: new Date() })
      .where(eq(qrTokens.token, token));
  }

  generateSecureToken(prefix: string = 'qr'): string {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}`;
  }

  // Rental methods (DatabaseStorage)
  async getRentalListing(id: number): Promise<RentalListing | undefined> {
    const [listing] = await db.select().from(rentalListings).where(eq(rentalListings.id, id)).limit(1);
    return listing;
  }

  async getRentalListings(businessId?: number, category?: string): Promise<RentalListing[]> {
    let query = db.select().from(rentalListings);
    const conditions = [];
    if (businessId) conditions.push(eq(rentalListings.businessId, businessId));
    if (category) conditions.push(eq(rentalListings.category, category));
    
    if (conditions.length > 0) {
      return await query.where(and(...conditions));
    }
    return await query;
  }

  async createRentalListing(listing: InsertRentalListing): Promise<RentalListing> {
    const [newListing] = await db.insert(rentalListings).values({
      ...listing,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newListing;
  }

  async updateRentalListing(id: number, data: Partial<InsertRentalListing>): Promise<RentalListing> {
    const [updated] = await db.update(rentalListings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(rentalListings.id, id))
      .returning();
    if (!updated) throw new Error("Rental listing not found");
    return updated;
  }

  async deleteRentalListing(id: number): Promise<void> {
    await db.delete(rentalListings).where(eq(rentalListings.id, id));
  }

  async getRentalBookingsByUser(userId: number): Promise<RentalBooking[]> {
    return await db.select().from(rentalBookings).where(eq(rentalBookings.userId, userId)).orderBy(desc(rentalBookings.createdAt));
  }

  async getRentalBookingsByBusiness(businessId: number): Promise<RentalBooking[]> {
    return await db.select().from(rentalBookings).where(eq(rentalBookings.businessId, businessId)).orderBy(desc(rentalBookings.createdAt));
  }

  async getRentalBookingsByListing(listingId: number): Promise<RentalBooking[]> {
    return await db.select().from(rentalBookings).where(eq(rentalBookings.rentalListingId, listingId)).orderBy(desc(rentalBookings.createdAt));
  }

  async getRentalBookings(businessId?: number, userId?: number, status?: string): Promise<RentalBooking[]> {
    let query = db.select().from(rentalBookings);
    const conditions = [];
    if (businessId) conditions.push(eq(rentalBookings.businessId, businessId));
    if (userId != null) conditions.push(eq(rentalBookings.userId, userId));
    if (status) conditions.push(eq(rentalBookings.status, status as any));
    
    if (conditions.length > 0) {
      return await query.where(and(...conditions)).orderBy(desc(rentalBookings.createdAt));
    }
    return await query.orderBy(desc(rentalBookings.createdAt));
  }

  async getRentalBooking(id: number): Promise<RentalBooking | undefined> {
    const [booking] = await db.select().from(rentalBookings).where(eq(rentalBookings.id, id)).limit(1);
    return booking;
  }

  async createRentalBooking(booking: InsertRentalBooking): Promise<RentalBooking> {
    const [newBooking] = await db.insert(rentalBookings).values({
      ...booking,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newBooking;
  }

  async updateRentalBooking(id: number, data: Partial<InsertRentalBooking>): Promise<RentalBooking> {
    const [updated] = await db.update(rentalBookings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(rentalBookings.id, id))
      .returning();
    if (!updated) throw new Error("Rental booking not found");
    return updated;
  }

  // Vibes Feature methods (Event Photo Albums)
  async listEventAlbums(): Promise<Array<EventAlbum & { event: Event; photoCount: number; averageRating: number }>> {
    const results = await db
      .select({
        album: eventAlbums,
        event: events,
        averageRating: sql<number>`coalesce(avg(${eventRatings.rating}), 0)`
      })
      .from(eventAlbums)
      .innerJoin(events, eq(eventAlbums.eventId, events.id))
      .leftJoin(eventRatings, eq(eventRatings.eventId, eventAlbums.eventId))
      .where(not(eq(eventAlbums.status, 'DELETED')))
      .groupBy(eventAlbums.id, events.id)
      .orderBy(desc(eventAlbums.createdAt));

    return results.map(row => ({
      ...row.album,
      event: row.event,
      photoCount: row.album.photoCount ?? 0,
      averageRating: Number(row.averageRating) || 0
    }));
  }

  async getEventAlbums(limit: number = 10): Promise<EventAlbum[]> {
    return await db.select().from(eventAlbums).where(not(eq(eventAlbums.status, 'DELETED'))).orderBy(desc(eventAlbums.createdAt)).limit(limit);
  }

  async getEventAlbum(albumId: number): Promise<EventAlbum | undefined> {
    const [album] = await db.select().from(eventAlbums).where(and(eq(eventAlbums.id, albumId), not(eq(eventAlbums.status, 'DELETED')))).limit(1);
    return album;
  }

  async getEventAlbumByEventId(eventId: number): Promise<any> {
    const [album] = await db.select().from(eventAlbums).where(and(eq(eventAlbums.eventId, eventId), not(eq(eventAlbums.status, 'DELETED')))).limit(1);
    return album;
  }

  async listEventPhotos(albumId: number): Promise<EventPhoto[]> {
    return await db.select().from(eventPhotos).where(eq(eventPhotos.albumId, albumId)).orderBy(desc(eventPhotos.createdAt));
  }

  async createEventAlbum(album: InsertEventAlbum): Promise<EventAlbum> {
    const [newAlbum] = await db.insert(eventAlbums).values(album).returning();
    return newAlbum;
  }

  async createEventPhoto(photo: InsertEventPhoto): Promise<EventPhoto> {
    const [newPhoto] = await db.insert(eventPhotos).values(photo).returning();

    // Update photo count in album
    await db
      .update(eventAlbums)
      .set({ photoCount: sql`${eventAlbums.photoCount} + 1` })
      .where(eq(eventAlbums.id, photo.albumId));

    // Seed album cover with the first uploaded photo when no cover is set yet (photos only — videos can't render as cover)
    if (!photo.isVideo) {
      try {
        await db
          .update(eventAlbums)
          .set({ coverPhotoUrl: newPhoto.storageKey })
          .where(and(eq(eventAlbums.id, photo.albumId), isNull(eventAlbums.coverPhotoUrl)));
      } catch (err) {
        logger.warn('[vibes] Failed to seed album cover on photo upload', { err, albumId: photo.albumId });
      }
    }

    return newPhoto;
  }

  async createEventRating(rating: InsertEventRating): Promise<EventRating> {
    const [newRating] = await db.insert(eventRatings).values(rating).returning();
    return newRating;
  }

  async togglePhotoLike(photoId: number, userId: number): Promise<{ liked: boolean; likeCount: number }> {
    const existingLike = await db
      .select()
      .from(photoLikes)
      .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.userId, userId)))
      .limit(1);

    let updatedPhoto: typeof eventPhotos.$inferSelect;

    if (existingLike.length > 0) {
      await db.delete(photoLikes).where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.userId, userId)));
      
      const [photo] = await db
        .update(eventPhotos)
        .set({ likeCount: sql`${eventPhotos.likeCount} - 1` })
        .where(eq(eventPhotos.id, photoId))
        .returning();

      updatedPhoto = photo;
    } else {
      await db.insert(photoLikes).values({ photoId, userId });
      
      const [photo] = await db
        .update(eventPhotos)
        .set({ likeCount: sql`${eventPhotos.likeCount} + 1` })
        .where(eq(eventPhotos.id, photoId))
        .returning();

      updatedPhoto = photo;
    }

    // Sync album cover: most-liked non-hidden photo with >= 3 likes becomes the cover
    await this.syncAlbumCover(updatedPhoto.albumId, 'like toggle');

    return { liked: existingLike.length === 0, likeCount: updatedPhoto.likeCount };
  }

  /**
   * Recomputes and persists the cover photo for an album.
   * The most-liked non-hidden, non-video photo with >= 3 likes wins.
   * If no qualifying photo exists, coverPhotoUrl is cleared to null
   * (frontend falls back to the event banner image).
   */
  private async syncAlbumCover(albumId: number, context: string): Promise<void> {
    try {
      const [topPhoto] = await db
        .select({ storageKey: eventPhotos.storageKey })
        .from(eventPhotos)
        .where(
          and(
            eq(eventPhotos.albumId, albumId),
            eq(eventPhotos.isHidden, false),
            eq(eventPhotos.isVideo, false),
            sql`${eventPhotos.likeCount} >= 3`
          )
        )
        .orderBy(desc(eventPhotos.likeCount))
        .limit(1);

      await db
        .update(eventAlbums)
        .set({ coverPhotoUrl: topPhoto ? topPhoto.storageKey : null })
        .where(eq(eventAlbums.id, albumId));
    } catch (err) {
      logger.warn(`[vibes] Failed to sync album cover after ${context}`, { err, albumId });
    }
  }

  async createPhotoFlag(flag: InsertPhotoFlag): Promise<PhotoFlag> {
    const [newFlag] = await db.insert(photoFlags).values(flag).returning();
    
    const [photo] = await db
      .update(eventPhotos)
      .set({ flaggedCount: sql`${eventPhotos.flaggedCount} + 1` })
      .where(eq(eventPhotos.id, flag.photoId))
      .returning();

    if ((photo as any).flaggedCount >= 10) {
      await db
        .update(eventPhotos)
        .set({ 
          isHidden: true,
          hiddenReason: 'FLAGGED'
        })
        .where(eq(eventPhotos.id, flag.photoId));

      // Photo was auto-hidden — recompute album cover in case it was the cover
      await this.syncAlbumCover(photo.albumId, 'photo auto-hidden by flags');
    }

    return newFlag;
  }

  async deleteEventPhoto(photoId: number, userId: number): Promise<void> {
    const [photo] = await db
      .select()
      .from(eventPhotos)
      .where(eq(eventPhotos.id, photoId))
      .limit(1);

    if (!photo) {
      throw new Error('Photo not found');
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new Error('User not found');
    }

    const isUploader = photo.userId === userId;

    if (!isUploader) {
      throw new Error('Unauthorized: Only the uploader can delete this photo');
    }

    await db.delete(eventPhotos).where(eq(eventPhotos.id, photoId));

    await db
      .update(eventAlbums)
      .set({ photoCount: sql`GREATEST(COALESCE(${eventAlbums.photoCount}, 0) - 1, 0)` })
      .where(eq(eventAlbums.id, photo.albumId));

    // Recompute album cover in case the deleted photo was the cover
    await this.syncAlbumCover(photo.albumId, 'photo deleted');
  }

  async getEventsNeedingAlbum(): Promise<Event[]> {
    const now = new Date();
    const existingAlbumEventIds = db
      .select({ eventId: eventAlbums.eventId })
      .from(eventAlbums);
    return await db
      .select()
      .from(events)
      .where(
        and(
          lte(events.startDate, now),
          not(inArray(events.id, existingAlbumEventIds))
        )
      );
  }

  async getExpiredAlbums(): Promise<EventAlbum[]> {
    const now = new Date();
    return await db
      .select()
      .from(eventAlbums)
      .where(
        and(
          lte(eventAlbums.autoDeleteAt, now),
          not(eq(eventAlbums.status, 'DELETED'))
        )
      );
  }

  async getAlbumsToArchive(): Promise<Array<{ album: EventAlbum; event: Event }>> {
    const now = new Date();
    const results = await db
      .select({ album: eventAlbums, event: events })
      .from(eventAlbums)
      .innerJoin(events, eq(eventAlbums.eventId, events.id))
      .where(
        and(
          eq(eventAlbums.status, 'LIVE'),
          lte(events.endDate, now)
        )
      );
    return results;
  }

  async archiveAlbum(albumId: number): Promise<void> {
    await db
      .update(eventAlbums)
      .set({ status: 'ARCHIVED', closedAt: new Date(), updatedAt: new Date() })
      .where(eq(eventAlbums.id, albumId));
  }

  async deleteAlbumAndPhotos(albumId: number): Promise<string[]> {
    const photos = await db
      .select()
      .from(eventPhotos)
      .where(eq(eventPhotos.albumId, albumId));
    const storageKeys = photos.map(p => p.storageKey).filter(Boolean) as string[];
    return storageKeys;
  }

  async finalizeAlbumDeletion(albumId: number): Promise<void> {
    await db.delete(eventPhotos).where(eq(eventPhotos.albumId, albumId));
    await db
      .update(eventAlbums)
      .set({ status: 'DELETED', photoCount: 0, updatedAt: new Date() })
      .where(eq(eventAlbums.id, albumId));
  }

  // Feedback and Support methods
  async createUserFeedback(feedback: InsertUserFeedback): Promise<UserFeedback> {
    const [newFeedback] = await db.insert(userFeedback).values(feedback).returning();
    return newFeedback;
  }

  async createSupportTicket(ticket: InsertSupportTicket): Promise<SupportTicket> {
    const [newTicket] = await db.insert(supportTickets).values(ticket).returning();
    return newTicket;
  }

  async getSupportTicket(id: number): Promise<SupportTicket | undefined> {
    const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, id));
    return ticket || undefined;
  }

  async getSupportTickets(status?: string): Promise<SupportTicket[]> {
    if (status) {
      return await db.select().from(supportTickets)
        .where(eq(supportTickets.status, status))
        .orderBy(desc(supportTickets.createdAt));
    }
    return await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt));
  }

  async getSupportTicketsByUser(userId: number): Promise<SupportTicket[]> {
    return await db.select().from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt));
  }

  async updateSupportTicket(id: number, data: Partial<SupportTicket>): Promise<SupportTicket> {
    const [updated] = await db.update(supportTickets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(supportTickets.id, id))
      .returning();
    return updated;
  }

  async updateSupportTicketStatus(id: number, status: string): Promise<SupportTicket> {
    const [updated] = await db.update(supportTickets)
      .set({ status, updatedAt: new Date() })
      .where(eq(supportTickets.id, id))
      .returning();
    return updated;
  }

  async deleteSupportTicket(id: number): Promise<void> {
    await db.delete(supportTickets).where(eq(supportTickets.id, id));
  }

  // Knowledge Base methods
  async getKnowledgeBaseArticle(id: number): Promise<KnowledgeBaseArticle | undefined> {
    const [article] = await db.select().from(knowledgeBaseArticles).where(eq(knowledgeBaseArticles.id, id));
    return article || undefined;
  }

  async getKnowledgeBaseArticles(category?: string, publishedOnly: boolean = true): Promise<KnowledgeBaseArticle[]> {
    let query = db.select().from(knowledgeBaseArticles);
    
    if (publishedOnly && category) {
      return await db.select().from(knowledgeBaseArticles)
        .where(and(
          eq(knowledgeBaseArticles.isPublished, true),
          eq(knowledgeBaseArticles.category, category)
        ))
        .orderBy(desc(knowledgeBaseArticles.viewCount));
    } else if (publishedOnly) {
      return await db.select().from(knowledgeBaseArticles)
        .where(eq(knowledgeBaseArticles.isPublished, true))
        .orderBy(desc(knowledgeBaseArticles.viewCount));
    } else if (category) {
      return await db.select().from(knowledgeBaseArticles)
        .where(eq(knowledgeBaseArticles.category, category))
        .orderBy(desc(knowledgeBaseArticles.createdAt));
    }
    
    return await db.select().from(knowledgeBaseArticles).orderBy(desc(knowledgeBaseArticles.createdAt));
  }

  async searchKnowledgeBase(searchTerm: string): Promise<KnowledgeBaseArticle[]> {
    return await db.select().from(knowledgeBaseArticles)
      .where(and(
        eq(knowledgeBaseArticles.isPublished, true),
        sql`(${knowledgeBaseArticles.title} ILIKE ${'%' + searchTerm + '%'} OR ${knowledgeBaseArticles.content} ILIKE ${'%' + searchTerm + '%'})`
      ))
      .orderBy(desc(knowledgeBaseArticles.viewCount));
  }

  async createKnowledgeBaseArticle(article: InsertKnowledgeBaseArticle): Promise<KnowledgeBaseArticle> {
    const [newArticle] = await db.insert(knowledgeBaseArticles).values({
      ...article,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newArticle;
  }

  async updateKnowledgeBaseArticle(id: number, data: Partial<InsertKnowledgeBaseArticle>): Promise<KnowledgeBaseArticle> {
    const [updated] = await db.update(knowledgeBaseArticles)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(knowledgeBaseArticles.id, id))
      .returning();
    return updated;
  }

  async incrementArticleViewCount(id: number): Promise<void> {
    await db.update(knowledgeBaseArticles)
      .set({ viewCount: sql`COALESCE(${knowledgeBaseArticles.viewCount}, 0) + 1` })
      .where(eq(knowledgeBaseArticles.id, id));
  }

  async markArticleHelpful(id: number, helpful: boolean): Promise<void> {
    if (helpful) {
      await db.update(knowledgeBaseArticles)
        .set({ helpfulCount: sql`COALESCE(${knowledgeBaseArticles.helpfulCount}, 0) + 1` })
        .where(eq(knowledgeBaseArticles.id, id));
    } else {
      await db.update(knowledgeBaseArticles)
        .set({ notHelpfulCount: sql`COALESCE(${knowledgeBaseArticles.notHelpfulCount}, 0) + 1` })
        .where(eq(knowledgeBaseArticles.id, id));
    }
  }

  async deleteKnowledgeBaseArticle(id: number): Promise<void> {
    await db.delete(knowledgeBaseArticles).where(eq(knowledgeBaseArticles.id, id));
  }

  // Support Chat Messages methods
  async getSupportChatMessages(ticketId: number): Promise<SupportChatMessage[]> {
    return await db.select().from(supportChatMessages)
      .where(eq(supportChatMessages.ticketId, ticketId))
      .orderBy(asc(supportChatMessages.createdAt));
  }

  async createSupportChatMessage(message: InsertSupportChatMessage): Promise<SupportChatMessage> {
    const [newMessage] = await db.insert(supportChatMessages).values({
      ...message,
      createdAt: new Date()
    }).returning();
    return newMessage;
  }

  async markSupportChatMessagesAsRead(ticketId: number, readerRole: string): Promise<void> {
    // Mark messages as read where the reader is not the sender
    await db.update(supportChatMessages)
      .set({ isRead: true })
      .where(and(
        eq(supportChatMessages.ticketId, ticketId),
        sql`${supportChatMessages.senderRole} != ${readerRole}`
      ));
  }

  async getUnreadSupportMessageCount(ticketId: number, forRole: string): Promise<number> {
    const result = await db.select({ count: sql<number>`cast(count(*) as integer)` })
      .from(supportChatMessages)
      .where(and(
        eq(supportChatMessages.ticketId, ticketId),
        eq(supportChatMessages.isRead, false),
        sql`${supportChatMessages.senderRole} != ${forRole}`
      ));
    return Number(result[0]?.count) || 0;
  }

  async getAllPermissions(): Promise<Permission[]> {
    return await db.select().from(permissions);
  }

  async createPermission(permission: InsertPermission): Promise<Permission> {
    const [newPermission] = await db.insert(permissions).values(permission).returning();
    return newPermission;
  }

  async updatePermission(id: number, data: Partial<InsertPermission>): Promise<Permission> {
    const [updatedPermission] = await db
      .update(permissions)
      .set(data)
      .where(eq(permissions.id, id))
      .returning();

    if (!updatedPermission) {
      throw new Error(`Permission not found: ${id}`);
    }

    return updatedPermission;
  }

  async deletePermission(id: number): Promise<void> {
    await db.delete(permissions).where(eq(permissions.id, id));
  }

  async getPermissionsByRole(role: string): Promise<Permission[]> {
    return await db.select().from(permissions).where(eq(permissions.role, role as any));
  }

  // Business Credits methods (DatabaseStorage implementation)
  async getBusinessCredit(businessId: number): Promise<BusinessCredit | undefined> {
    const [credit] = await db.select().from(businessCredits).where(eq(businessCredits.businessId, businessId));
    return credit || undefined;
  }

  async createBusinessCredit(credit: InsertBusinessCredit): Promise<BusinessCredit> {
    const [newCredit] = await db.insert(businessCredits).values({
      ...credit,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newCredit;
  }

  async updateBusinessCreditBalance(businessId: number, newBalance: string): Promise<BusinessCredit> {
    const [updatedCredit] = await db
      .update(businessCredits)
      .set({ balance: newBalance, updatedAt: new Date() })
      .where(eq(businessCredits.businessId, businessId))
      .returning();
    
    if (!updatedCredit) {
      throw new Error(`Business credit not found for business: ${businessId}`);
    }
    return updatedCredit;
  }

  async deductBusinessCredit(businessId: number, amount: number, description: string, referenceId?: number, referenceType?: string): Promise<BusinessCreditTransaction> {
    const credit = await this.getBusinessCredit(businessId);
    if (!credit) throw new Error(`Business credit not found for business: ${businessId}`);
    
    const currentBalance = parseFloat(credit.balance || '0');
    if (currentBalance < amount) {
      throw new Error(`Insufficient credit balance. Available: ${currentBalance}, Required: ${amount}`);
    }
    
    const newBalance = (currentBalance - amount).toFixed(2);
    await this.updateBusinessCreditBalance(businessId, newBalance);
    
    const [transaction] = await db.insert(businessCreditTransactions).values({
      businessCreditId: credit.id,
      businessId,
      amount: amount.toString(),
      transactionType: 'DEBIT',
      origin: 'MANUAL',
      description,
      referenceId: referenceId || null,
      referenceType: referenceType || null,
      createdAt: new Date()
    }).returning();
    
    return transaction;
  }

  async getBusinessCreditTransactions(businessId: number, limit?: number): Promise<BusinessCreditTransaction[]> {
    let query = db.select().from(businessCreditTransactions)
      .where(eq(businessCreditTransactions.businessId, businessId))
      .orderBy(desc(businessCreditTransactions.createdAt));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async addBusinessCredit(businessId: number, amount: number, description: string, origin: 'SIGNUP_BONUS' | 'PROMOTION' | 'REFUND' | 'MANUAL' = 'MANUAL'): Promise<BusinessCreditTransaction> {
    let credit = await this.getBusinessCredit(businessId);
    
    // Create credit record if it doesn't exist
    if (!credit) {
      credit = await this.createBusinessCredit({
        businessId,
        balance: '0',
        creditType: 'AD_ONLY'
      });
    }
    
    const currentBalance = parseFloat(credit.balance || '0');
    const newBalance = (currentBalance + amount).toFixed(2);
    await this.updateBusinessCreditBalance(businessId, newBalance);
    
    const [transaction] = await db.insert(businessCreditTransactions).values({
      businessCreditId: credit.id,
      businessId,
      amount: amount.toString(),
      transactionType: 'CREDIT',
      origin,
      description,
      referenceId: null,
      referenceType: null,
      createdAt: new Date()
    }).returning();
    
    return transaction;
  }

  async searchBusinesses(query: string): Promise<Array<{ businessId: number; businessName: string; ownerName: string; creditBalance: string }>> {
    const searchPattern = `%${query.toLowerCase()}%`;
    
    const results = await db.select({
      businessId: businesses.id,
      businessName: businesses.name,
      ownerName: users.fullName,
      ownerUsername: users.username
    })
    .from(businesses)
    .leftJoin(users, eq(businesses.ownerId, users.id))
    .where(sql`LOWER(${businesses.name}) LIKE ${searchPattern}`);
    
    // Get credit balances for each business
    const enrichedResults = await Promise.all(results.map(async (r) => {
      const credit = await this.getBusinessCredit(r.businessId);
      return {
        businessId: r.businessId,
        businessName: r.businessName,
        ownerName: r.ownerName || r.ownerUsername || 'Unknown',
        creditBalance: credit?.balance || '0.00'
      };
    }));
    
    return enrichedResults;
  }

  // ============================================================================
  // GIFT ORDER SYSTEM - DatabaseStorage Implementation
  // ============================================================================

  async createGiftOrder(giftOrder: any): Promise<any> {
    const [order] = await db.insert(giftOrders).values({
      giftCode: giftOrder.giftCode,
      businessId: giftOrder.businessId,
      senderUserId: giftOrder.senderUserId || null,
      recipientUserId: giftOrder.recipientUserId || null,
      subtotal: giftOrder.subtotal,
      tipAmount: giftOrder.tipAmount || '0.00',
      transactionFee: giftOrder.transactionFee || '0.00',
      total: giftOrder.total,
      giftMessage: giftOrder.giftMessage || null,
      items: giftOrder.items,
      status: giftOrder.status || 'INITIATED',
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return order;
  }

  async getGiftOrder(id: number): Promise<any> {
    const [order] = await db.select().from(giftOrders).where(eq(giftOrders.id, id));
    return order || undefined;
  }

  async getGiftOrderByCode(giftCode: string): Promise<any> {
    const [order] = await db.select().from(giftOrders).where(eq(giftOrders.giftCode, giftCode));
    return order || undefined;
  }

  async getGiftOrdersByBusiness(businessId: number): Promise<any[]> {
    return await db.select().from(giftOrders)
      .where(eq(giftOrders.businessId, businessId))
      .orderBy(desc(giftOrders.createdAt));
  }

  async getGiftOrdersBySender(senderUserId: number): Promise<any[]> {
    return await db.select().from(giftOrders)
      .where(eq(giftOrders.senderUserId, senderUserId))
      .orderBy(desc(giftOrders.createdAt));
  }

  async getGiftOrdersForRecipient(recipientUserId: number): Promise<any[]> {
    return await db.select().from(giftOrders)
      .where(and(
        eq(giftOrders.recipientUserId, recipientUserId),
        eq(giftOrders.status, 'PENDING_RECIPIENT')
      ))
      .orderBy(desc(giftOrders.createdAt));
  }

  async getPendingGiftOrders(): Promise<any[]> {
    return await db.select().from(giftOrders)
      .where(eq(giftOrders.status, 'PENDING_RECIPIENT'))
      .orderBy(desc(giftOrders.createdAt));
  }

  async getExpiredGiftOrders(): Promise<any[]> {
    const now = new Date();
    return await db.select().from(giftOrders)
      .where(and(
        eq(giftOrders.status, 'PENDING_RECIPIENT'),
        sql`${giftOrders.expiresAt} < ${now}`
      ))
      .orderBy(desc(giftOrders.createdAt));
  }

  async updateGiftOrder(id: number, data: any): Promise<any> {
    const [updated] = await db.update(giftOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(giftOrders.id, id))
      .returning();
    return updated;
  }

  async updateGiftOrderStatus(id: number, status: string): Promise<any> {
    const updateData: any = { status, updatedAt: new Date() };
    if (status === 'ACCEPTED' || status === 'REJECTED') {
      updateData.respondedAt = new Date();
    }
    const [updated] = await db.update(giftOrders)
      .set(updateData)
      .where(eq(giftOrders.id, id))
      .returning();
    return updated;
  }

  // ============================================================================
  // GIFT CARDS SYSTEM - Store-value gift cards
  // ============================================================================

  async createGiftCard(data: any): Promise<any> {
    const [card] = await db.insert(giftCards).values({
      code: data.code,
      businessId: data.businessId,
      purchaserUserId: data.purchaserUserId,
      recipientUserId: data.recipientUserId || null,
      recipientEmail: data.recipientEmail || null,
      denomination: data.denomination,
      balance: data.denomination,
      status: 'ACTIVE',
      purchaseMethod: data.purchaseMethod || 'wallet',
      giftMessage: data.giftMessage || null,
      expiresAt: data.expiresAt || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    return card;
  }

  async getGiftCard(id: number): Promise<any> {
    const [card] = await db.select().from(giftCards).where(eq(giftCards.id, id));
    return card || undefined;
  }

  async getGiftCardByCode(code: string): Promise<any> {
    const [card] = await db.select().from(giftCards).where(eq(giftCards.code, code));
    return card || undefined;
  }

  async getGiftCardsByPurchaser(userId: number): Promise<any[]> {
    return await db.select().from(giftCards)
      .where(eq(giftCards.purchaserUserId, userId))
      .orderBy(desc(giftCards.createdAt));
  }

  async getGiftCardsByRecipient(userId: number): Promise<any[]> {
    return await db.select().from(giftCards)
      .where(eq(giftCards.recipientUserId, userId))
      .orderBy(desc(giftCards.createdAt));
  }

  async getGiftCardsByBusiness(businessId: number): Promise<any[]> {
    return await db.select().from(giftCards)
      .where(eq(giftCards.businessId, businessId))
      .orderBy(desc(giftCards.createdAt));
  }

  async updateGiftCard(id: number, data: any): Promise<any> {
    const [updated] = await db.update(giftCards)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(giftCards.id, id))
      .returning();
    return updated;
  }

  async createGiftCardRedemption(data: any): Promise<any> {
    const [redemption] = await db.insert(giftCardRedemptions).values({
      giftCardId: data.giftCardId,
      orderId: data.orderId || null,
      userId: data.userId,
      amount: data.amount,
      balanceBefore: data.balanceBefore,
      balanceAfter: data.balanceAfter,
      createdAt: new Date(),
    }).returning();
    return redemption;
  }

  async getGiftCardRedemptions(giftCardId: number): Promise<any[]> {
    return await db.select().from(giftCardRedemptions)
      .where(eq(giftCardRedemptions.giftCardId, giftCardId))
      .orderBy(desc(giftCardRedemptions.createdAt));
  }

  // Wallet Hold methods
  async createWalletHold(hold: any): Promise<any> {
    const [newHold] = await db.insert(walletHolds).values({
      userId: hold.userId,
      giftId: hold.giftId || null,
      tradingItemId: hold.tradingItemId || null,
      amount: hold.amount,
      reason: hold.reason,
      status: 'ACTIVE',
      expiresAt: hold.expiresAt || null,
      createdAt: new Date()
    }).returning();
    return newHold;
  }

  async getWalletHold(id: number): Promise<any> {
    const [hold] = await db.select().from(walletHolds).where(eq(walletHolds.id, id));
    return hold || undefined;
  }

  async getWalletHoldsByUser(userId: number): Promise<any[]> {
    return await db.select().from(walletHolds)
      .where(eq(walletHolds.userId, userId))
      .orderBy(desc(walletHolds.createdAt));
  }

  async getActiveWalletHolds(userId: number): Promise<any[]> {
    return await db.select().from(walletHolds)
      .where(and(
        eq(walletHolds.userId, userId),
        eq(walletHolds.status, 'ACTIVE')
      ))
      .orderBy(desc(walletHolds.createdAt));
  }

  async releaseWalletHold(id: number): Promise<any> {
    // Get the hold first
    const hold = await this.getWalletHold(id);
    if (!hold || hold.status !== 'ACTIVE') {
      throw new Error('Hold not found or not active');
    }

    // Update hold status
    const [updated] = await db.update(walletHolds)
      .set({ status: 'RELEASED', releasedAt: new Date() })
      .where(eq(walletHolds.id, id))
      .returning();

    const user = await this.getUser(hold.userId);
    const currentBalance = user ? parseFloat(user.walletBalance || '0') : 0;

    await this.createWalletTransaction({
      userId: hold.userId,
      type: 'RELEASE',
      amount: hold.amount,
      balanceBefore: currentBalance.toFixed(2),
      balanceAfter: currentBalance.toFixed(2),
      description: 'Wallet hold released',
      holdId: id,
      giftId: hold.giftId
    });

    return updated;
  }

  async deductWalletHold(id: number): Promise<any> {
    // Get the hold first
    const hold = await this.getWalletHold(id);
    if (!hold || hold.status !== 'ACTIVE') {
      throw new Error('Hold not found or not active');
    }

    // Get user's current balance
    const user = await this.getUser(hold.userId);
    if (!user) throw new Error('User not found');

    const currentBalance = parseFloat(user.walletBalance || '0');
    const holdAmount = parseFloat(hold.amount);
    const newBalance = currentBalance - holdAmount;

    // Update user's wallet balance
    await db.update(users)
      .set({ walletBalance: newBalance.toFixed(2) })
      .where(eq(users.id, hold.userId));

    // Update hold status
    const [updated] = await db.update(walletHolds)
      .set({ status: 'APPLIED', releasedAt: new Date() })
      .where(eq(walletHolds.id, id))
      .returning();

    // Create deduction transaction
    await this.createWalletTransaction({
      userId: hold.userId,
      type: 'GIFT_SENT',
      amount: hold.amount,
      balanceBefore: currentBalance.toFixed(2),
      balanceAfter: newBalance.toFixed(2),
      description: 'Gift payment deducted',
      holdId: id,
      giftId: hold.giftId
    });

    return updated;
  }

  // Wallet Transaction methods
  async createWalletTransaction(transaction: any): Promise<any> {
    const [newTx] = await db.insert(walletTransactions).values({
      userId: transaction.userId,
      type: transaction.type,
      amount: transaction.amount,
      balanceBefore: transaction.balanceBefore,
      balanceAfter: transaction.balanceAfter,
      description: transaction.description || null,
      giftId: transaction.giftId || null,
      holdId: transaction.holdId || null,
      createdAt: new Date()
    }).returning();
    return newTx;
  }

  async getWalletTransactionsByUser(userId: number): Promise<any[]> {
    return await db.select().from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt));
  }

  async getUserAvailableBalance(userId: number): Promise<number> {
    // Get user's total balance
    const user = await this.getUser(userId);
    if (!user) return 0;
    
    const totalBalance = parseFloat(user.walletBalance || '0');
    
    // Get active holds
    const activeHolds = await this.getActiveWalletHolds(userId);
    const heldAmount = activeHolds.reduce((sum, hold) => sum + parseFloat(hold.amount), 0);
    
    return Math.max(0, totalBalance - heldAmount);
  }

  async getWalletTransactionByDescription(userId: number, searchText: string): Promise<any | null> {
    const results = await db.select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(50);
    return results.find(tx => tx.description && tx.description.includes(searchText)) || null;
  }

  async updateWalletTransactionBalance(id: number, balanceBefore: string, balanceAfter: string): Promise<any> {
    const [updated] = await db.update(walletTransactions)
      .set({ balanceBefore, balanceAfter })
      .where(eq(walletTransactions.id, id))
      .returning();
    return updated;
  }

  async getUsersWithAutoTopUpDue(dayOfMonth: number): Promise<any[]> {
    return await db.select()
      .from(users)
      .where(
        and(
          eq(users.autoTopUpEnabled, true),
          eq(users.autoTopUpDay, dayOfMonth)
        )
      );
  }

  // Gift Notification methods
  async createGiftNotification(notification: any): Promise<any> {
    const [newNotification] = await db.insert(giftNotifications).values({
      giftId: notification.giftId,
      userId: notification.userId,
      type: notification.type,
      message: notification.message || null,
      isRead: false,
      createdAt: new Date()
    }).returning();
    return newNotification;
  }

  async getGiftNotifications(userId: number): Promise<any[]> {
    return await db.select().from(giftNotifications)
      .where(eq(giftNotifications.userId, userId))
      .orderBy(desc(giftNotifications.createdAt));
  }

  async getUnreadGiftNotifications(userId: number): Promise<any[]> {
    return await db.select().from(giftNotifications)
      .where(and(
        eq(giftNotifications.userId, userId),
        eq(giftNotifications.isRead, false)
      ))
      .orderBy(desc(giftNotifications.createdAt));
  }

  async markGiftNotificationAsRead(id: number): Promise<any> {
    const [updated] = await db.update(giftNotifications)
      .set({ isRead: true })
      .where(eq(giftNotifications.id, id))
      .returning();
    return updated;
  }

  async getMessagesByRecipient(userId: number, limit: number = 50): Promise<any[]> {
    // Fetch ALL chat messages where user is sender OR recipient (full conversation history).
    // SYSTEM messages (e.g., welcome messages) are only included when user is the recipient
    // to prevent flooding the sender's (inBonaire id=1) inbox with system messages.
    const messageList = await db.select().from(messages)
      .where(and(
        or(
          eq(messages.recipientId, userId),
          and(
            eq(messages.senderId, userId),
            sql`${messages.messageType} != 'SYSTEM'`
          )
        ),
        // Treat NULL is_deleted as not-deleted (NULL != false in PostgreSQL)
        or(eq(messages.isDeleted, false), isNull(messages.isDeleted)),
        // Exclude self-messages (where sender === recipient) to prevent bogus conversations
        sql`${messages.senderId} != ${messages.recipientId}`
      ))
      .orderBy(desc(messages.createdAt))
      .limit(limit * 2);

    const filtered = messageList.filter(msg => {
      const meta = (msg.metadata as any);
      if (meta?.deletedBy && Array.isArray(meta.deletedBy) && meta.deletedBy.includes(userId)) {
        return false;
      }
      return true;
    }).slice(0, limit);
    
    // Batch-fetch all unique user IDs to avoid N+1 queries
    const uniqueUserIds = Array.from(new Set(
      filtered.flatMap(msg => [msg.senderId, msg.recipientId]).filter((id): id is number => id !== null && id !== undefined)
    ));
    const userRows = uniqueUserIds.length > 0
      ? await db.select().from(users).where(inArray(users.id, uniqueUserIds))
      : [];
    const userMap = new Map<number, any>(userRows.map(u => [u.id, u]));

    // Batch-fetch any business IDs referenced in message metadata
    const uniqueBusinessIds = Array.from(new Set(
      filtered.map(msg => (msg.metadata as any)?.businessId).filter((id): id is number => typeof id === 'number')
    ));
    const businessRows = uniqueBusinessIds.length > 0
      ? await db.select({ id: businesses.id, name: businesses.name }).from(businesses).where(inArray(businesses.id, uniqueBusinessIds))
      : [];
    const businessMap = new Map<number, string>(businessRows.map(b => [b.id, b.name]));

    const enrichedMessages = filtered.map((msg) => {
      let senderName = 'inBonaire';
      let recipientName: string | null = null;
      let recipientDisplayName: string | null = null;
      let businessName: string | null = null;
      let senderProfilePicture: string | null = null;
      let recipientProfilePicture: string | null = null;
      
      if (msg.senderId !== null && msg.senderId !== undefined) {
        const sender = userMap.get(msg.senderId);
        if (sender) {
          // Only show "inBonaire" for the official inBonaire account (id=1)
          senderName = sender.id === 1 ? 'inBonaire' : (sender.fullName || sender.username || 'User');
          senderProfilePicture = sender.profilePicture || null;
        }
      }

      if (msg.recipientId !== null && msg.recipientId !== undefined) {
        const recipient = userMap.get(msg.recipientId);
        if (recipient) {
          recipientProfilePicture = recipient.profilePicture || null;
          recipientName = recipient.id === 1 ? 'inBonaire' : (recipient.fullName || recipient.username || 'User');
          recipientDisplayName = recipientName;
        }
      }
      
      const metaBusinessId = (msg.metadata as any)?.businessId;
      if (metaBusinessId && businessMap.has(metaBusinessId)) {
        businessName = businessMap.get(metaBusinessId) || null;
        if (businessName) senderName = businessName;
      }
      
      return {
        ...msg,
        senderName,
        recipientName,
        recipientDisplayName,
        businessName,
        senderProfilePicture,
        recipientProfilePicture,
      };
    });
    
    return enrichedMessages;
  }

  async getUnreadMessageCountForUser(userId: number): Promise<number> {
    const result = await db.select({ count: sql<number>`cast(count(*) as integer)` })
      .from(messages)
      .where(and(
        eq(messages.recipientId, userId),
        eq(messages.isRead, false)
      ));
    return Number(result[0]?.count) || 0;
  }

  async markMessageAsRead(id: number): Promise<Message> {
    const [updated] = await db.update(messages)
      .set({ isRead: true })
      .where(eq(messages.id, id))
      .returning();
    return updated;
  }

  async markMessagesAsReadBatch(ids: number[], recipientId?: number): Promise<void> {
    if (ids.length === 0) return;
    const condition = recipientId !== undefined
      ? and(inArray(messages.id, ids), eq(messages.recipientId, recipientId))
      : inArray(messages.id, ids);
    await db.update(messages).set({ isRead: true }).where(condition);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages).values({
      ...message,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newMessage;
  }

  async getMessage(id: number): Promise<Message | undefined> {
    const [message] = await db.select().from(messages).where(eq(messages.id, id));
    return message || undefined;
  }

  async getMessagesByOrder(orderId: number): Promise<Message[]> {
    return await db.select().from(messages)
      .where(eq(messages.orderId, orderId))
      .orderBy(messages.createdAt);
  }

  async getMessagesBySender(senderId: number, limit: number = 50): Promise<Message[]> {
    return await db.select().from(messages)
      .where(eq(messages.senderId, senderId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
  }

  // Friendship methods for gift recipient selection
  async getUserFriends(userId: number): Promise<any[]> {
    // Get all accepted friendships where user is either sender or receiver
    const friendshipRecords = await db.select().from(friendships)
      .where(and(
        sql`(${userId} = ${friendships.requesterId} OR ${userId} = ${friendships.addresseeId})`,
        eq(friendships.status, 'ACCEPTED')
      ));

    if (friendshipRecords.length === 0) return [];

    // Build a map from friendUserId -> friendshipId
    const friendshipMap = new Map<number, number>();
    for (const f of friendshipRecords) {
      const friendId = f.requesterId === userId ? f.addresseeId : f.requesterId;
      friendshipMap.set(friendId, f.id);
    }

    const friendIds = Array.from(friendshipMap.keys());

    // Get friend user details including birthday, shareBirthday, and shareWishlist
    const friendUsers = await db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      profilePicture: users.profilePicture,
      allowGiftsFromFriends: users.allowGiftsFromFriends,
      phoneNumber: users.phoneNumber,
      email: users.email,
      dateOfBirth: users.dateOfBirth,
      shareBirthday: users.shareBirthday,
      shareWishlist: users.shareWishlist,
    }).from(users)
      .where(inArray(users.id, friendIds));

    // Batch-fetch wishlist items for friends who share their wishlist
    const wishlistFriendIds = friendUsers
      .filter((u: any) => u.shareWishlist)
      .map((u: any) => u.id);
    const wishlistMap = new Map<number, any[]>();
    if (wishlistFriendIds.length > 0) {
      const wishlistRows = await db.select({
        id: wishlists.id,
        userId: wishlists.userId,
        itemName: wishlists.itemName,
        itemPrice: wishlists.itemPrice,
        itemImageUrl: wishlists.itemImageUrl,
        itemType: wishlists.itemType,
        itemId: wishlists.itemId,
        businessId: wishlists.businessId,
        notes: wishlists.notes,
        isPublic: wishlists.isPublic,
      }).from(wishlists)
        .where(and(
          inArray(wishlists.userId, wishlistFriendIds),
          eq(wishlists.isPublic, true)
        ));
      for (const row of wishlistRows) {
        if (!wishlistMap.has(row.userId)) wishlistMap.set(row.userId, []);
        wishlistMap.get(row.userId)!.push({
          id: row.id,
          name: row.itemName,
          price: row.itemPrice,
          imageUrl: row.itemImageUrl,
          type: row.itemType,
          businessId: row.businessId,
          notes: row.notes,
        });
      }
    }

    return friendUsers.map((u: any) => {
      const { dateOfBirth, shareBirthday, shareWishlist, ...rest } = u;
      return {
        ...rest,
        shareBirthday,
        shareWishlist,
        friendshipId: friendshipMap.get(u.id),
        // Only expose birthday/DOB if the friend has shareBirthday enabled
        ...(shareBirthday ? { birthday: dateOfBirth, dateOfBirth } : { birthday: null }),
        // Only expose wishlist if the friend has shareWishlist enabled
        wishlist: shareWishlist ? (wishlistMap.get(u.id) || []) : [],
      };
    });
  }

  async searchUsersByPhone(phone: string): Promise<any[]> {
    const results = await db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      profilePicture: users.profilePicture,
      phoneNumber: users.phoneNumber,
    }).from(users).where(eq(users.phoneNumber, phone));
    return results;
  }

  // Extended friendship methods
  async getPendingFriendRequests(userId: number): Promise<any[]> {
    // Get pending requests where user is the addressee
    const requests = await db.select({
      id: friendships.id,
      requesterId: friendships.requesterId,
      status: friendships.status,
      requestedAt: friendships.requestedAt,
      requesterUsername: users.username,
      requesterFullName: users.fullName,
      requesterProfilePicture: users.profilePicture,
    })
    .from(friendships)
    .leftJoin(users, eq(friendships.requesterId, users.id))
    .where(and(
      eq(friendships.addresseeId, userId),
      eq(friendships.status, 'PENDING')
    ))
    .orderBy(desc(friendships.requestedAt));
    
    return requests;
  }

  async getSentFriendRequests(userId: number): Promise<any[]> {
    // Get requests where user is the requester
    const requests = await db.select({
      id: friendships.id,
      addresseeId: friendships.addresseeId,
      status: friendships.status,
      requestedAt: friendships.requestedAt,
      addresseeUsername: users.username,
      addresseeFullName: users.fullName,
      addresseeProfilePicture: users.profilePicture,
    })
    .from(friendships)
    .leftJoin(users, eq(friendships.addresseeId, users.id))
    .where(and(
      eq(friendships.requesterId, userId),
      eq(friendships.status, 'PENDING')
    ))
    .orderBy(desc(friendships.requestedAt));
    
    return requests;
  }

  async getFriendship(id: number): Promise<any> {
    const [friendship] = await db.select().from(friendships).where(eq(friendships.id, id));
    return friendship || null;
  }

  async getFriendshipBetweenUsers(userId1: number, userId2: number): Promise<any> {
    const [friendship] = await db.select().from(friendships).where(
      or(
        and(eq(friendships.requesterId, userId1), eq(friendships.addresseeId, userId2)),
        and(eq(friendships.requesterId, userId2), eq(friendships.addresseeId, userId1))
      )
    );
    return friendship || null;
  }

  async createFriendship(friendship: any): Promise<any> {
    const [newFriendship] = await db.insert(friendships).values({
      requesterId: friendship.requesterId,
      addresseeId: friendship.addresseeId,
      status: friendship.status || 'PENDING',
      requestedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newFriendship;
  }

  async updateFriendshipStatus(id: number, status: string): Promise<any> {
    const updateData: any = { 
      status, 
      updatedAt: new Date() 
    };
    
    if (status === 'ACCEPTED') {
      updateData.acceptedAt = new Date();
    } else if (status === 'BLOCKED') {
      updateData.blockedAt = new Date();
    }
    
    const [updated] = await db.update(friendships)
      .set(updateData)
      .where(eq(friendships.id, id))
      .returning();
    return updated;
  }

  async removeFriendship(userId: number, friendId: number): Promise<void> {
    await db.delete(friendships).where(
      or(
        and(eq(friendships.requesterId, userId), eq(friendships.addresseeId, friendId)),
        and(eq(friendships.requesterId, friendId), eq(friendships.addresseeId, userId))
      )
    );
  }

  async areFriends(userId1: number, userId2: number): Promise<boolean> {
    const [friendship] = await db.select().from(friendships).where(
      and(
        or(
          and(eq(friendships.requesterId, userId1), eq(friendships.addresseeId, userId2)),
          and(eq(friendships.requesterId, userId2), eq(friendships.addresseeId, userId1))
        ),
        eq(friendships.status, 'ACCEPTED')
      )
    );
    return !!friendship;
  }

  async getFriendGiftsByReceiver(userId: number): Promise<any[]> {
    return await db.select({
      id: friendGifts.id,
      senderId: friendGifts.senderId,
      senderUsername: users.username,
      senderFullName: users.fullName,
      giftType: friendGifts.giftType,
      giftValue: friendGifts.giftValue,
      giftDescription: friendGifts.giftDescription,
      message: friendGifts.message,
      isRedeemed: friendGifts.isRedeemed,
      redeemedAt: friendGifts.redeemedAt,
      expiresAt: friendGifts.expiresAt,
      createdAt: friendGifts.createdAt,
    })
    .from(friendGifts)
    .leftJoin(users, eq(friendGifts.senderId, users.id))
    .where(eq(friendGifts.receiverId, userId))
    .orderBy(desc(friendGifts.createdAt));
  }

  async createFriendGift(gift: any): Promise<any> {
    const [newGift] = await db.insert(friendGifts).values({
      senderId: gift.senderId,
      receiverId: gift.receiverId,
      giftType: gift.giftType,
      giftValue: gift.giftValue,
      giftDescription: gift.giftDescription,
      message: gift.message,
      subtotal: gift.subtotal,
      transactionFee: gift.transactionFee,
      totalAmount: gift.totalAmount,
      paymentStatus: gift.paymentStatus || 'PENDING',
      createdAt: new Date()
    }).returning();
    return newGift;
  }

  async updateBooking(id: number, data: Partial<InsertBooking>): Promise<Booking> {
    const [updated] = await db.update(bookings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(bookings.id, id))
      .returning();
    return updated;
  }

  async cancelBooking(id: number, reason?: string): Promise<Booking> {
    const [updated] = await db.update(bookings)
      .set({ 
        status: 'CANCELLED' as any, 
        notes: reason || null,
        updatedAt: new Date() 
      })
      .where(eq(bookings.id, id))
      .returning();
    return updated;
  }

  async deleteBooking(id: number): Promise<void> {
    await db.delete(bookings).where(eq(bookings.id, id));
  }

  // Dine-in waitlist methods - Real database implementation
  async getDineInWaitlist(businessId: number): Promise<any[]> {
    const result = await db.execute(sql`
      SELECT * FROM dine_in_waitlist 
      WHERE business_id = ${businessId} 
      ORDER BY position ASC, created_at ASC
    `);
    return result.rows || [];
  }

  async getWaitlistByUser(userId: number): Promise<any[]> {
    const result = await db.execute(sql`
      SELECT w.*, b.name as business_name 
      FROM dine_in_waitlist w
      LEFT JOIN businesses b ON b.id = w.business_id
      WHERE w.user_id = ${userId} AND w.status IN ('WAITING', 'NOTIFIED')
      ORDER BY w.created_at DESC
    `);
    return result.rows || [];
  }

  async addToWaitlist(entry: any): Promise<any> {
    const positionResult = await db.execute(sql`
      SELECT COALESCE(MAX(position), 0) + 1 as next_position 
      FROM dine_in_waitlist 
      WHERE business_id = ${entry.businessId} AND status = 'WAITING'
    `);
    const nextPosition = (positionResult.rows?.[0] as any)?.next_position || 1;
    
    const result = await db.execute(sql`
      INSERT INTO dine_in_waitlist (business_id, user_id, customer_name, customer_phone, customer_email, party_size, preferred_date, preferred_time_slot, notes, status, position, created_at)
      VALUES (${entry.businessId}, ${entry.userId || null}, ${entry.customerName}, ${entry.customerPhone || null}, ${entry.customerEmail || null}, ${entry.partySize || 2}, ${entry.preferredDate}, ${entry.preferredTimeSlot || null}, ${entry.notes || null}, 'WAITING', ${nextPosition}, NOW())
      RETURNING *
    `);
    return result.rows?.[0];
  }

  async updateWaitlistEntry(id: number, data: any): Promise<any> {
    const updates: string[] = [];
    if (data.status) updates.push(`status = '${data.status}'`);
    if (data.position !== undefined) updates.push(`position = ${data.position}`);
    if (data.notifiedAt) updates.push(`notified_at = NOW()`);
    if (data.seatedAt) updates.push(`seated_at = NOW()`);
    
    const result = await db.execute(sql`
      UPDATE dine_in_waitlist 
      SET ${sql.raw(updates.join(', '))}
      WHERE id = ${id}
      RETURNING *
    `);
    return result.rows?.[0];
  }

  async removeFromWaitlist(id: number): Promise<void> {
    await db.execute(sql`DELETE FROM dine_in_waitlist WHERE id = ${id}`);
  }

  // Floor plan table methods - Real database implementation
  async getFloorPlanTables(businessId: number): Promise<FloorPlanTable[]> {
    return await db.select().from(floorPlanTables)
      .where(eq(floorPlanTables.businessId, businessId))
      .orderBy(floorPlanTables.tableNumber);
  }

  async getFloorPlanTable(id: number): Promise<FloorPlanTable | undefined> {
    const [table] = await db.select().from(floorPlanTables).where(eq(floorPlanTables.id, id));
    return table || undefined;
  }

  async createFloorPlanTable(table: InsertFloorPlanTable): Promise<FloorPlanTable> {
    const [newTable] = await db.insert(floorPlanTables).values({
      ...table,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newTable;
  }

  async updateFloorPlanTable(id: number, data: Partial<InsertFloorPlanTable>): Promise<FloorPlanTable> {
    const [updated] = await db.update(floorPlanTables)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(floorPlanTables.id, id))
      .returning();
    return updated;
  }

  async deleteFloorPlanTable(id: number): Promise<void> {
    await db.delete(floorPlanTables).where(eq(floorPlanTables.id, id));
  }

  async updateFloorPlanTableStatus(id: number, status: string): Promise<FloorPlanTable> {
    const [updated] = await db.update(floorPlanTables)
      .set({ status: status as any, updatedAt: new Date() })
      .where(eq(floorPlanTables.id, id))
      .returning();
    return updated;
  }

  // Business Services methods - Real database implementation
  async getBusinessServices(businessId: number): Promise<BusinessService[]> {
    return await db.select().from(businessServices)
      .where(eq(businessServices.businessId, businessId));
  }

  async getBusinessService(id: number): Promise<BusinessService | undefined> {
    const [service] = await db.select().from(businessServices).where(eq(businessServices.id, id));
    return service || undefined;
  }

  async createBusinessService(service: InsertBusinessService): Promise<BusinessService> {
    const [newService] = await db.insert(businessServices).values({
      ...service,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newService;
  }

  async updateBusinessService(id: number, data: Partial<InsertBusinessService>): Promise<BusinessService> {
    const [updated] = await db.update(businessServices)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(businessServices.id, id))
      .returning();
    return updated;
  }

  async deleteBusinessService(id: number): Promise<void> {
    await db.delete(businessServices).where(eq(businessServices.id, id));
  }

  // Business Staff methods - Real database implementation
  async getBusinessStaff(businessId: number): Promise<BusinessStaff[]> {
    return await db.select().from(businessStaff)
      .where(eq(businessStaff.businessId, businessId));
  }

  async getBusinessStaffMember(id: number): Promise<BusinessStaff | undefined> {
    const [staff] = await db.select().from(businessStaff).where(eq(businessStaff.id, id));
    return staff || undefined;
  }

  async createBusinessStaff(staff: InsertBusinessStaff): Promise<BusinessStaff> {
    const [newStaff] = await db.insert(businessStaff).values({
      ...staff,
      createdAt: new Date()
    }).returning();
    return newStaff;
  }

  async updateBusinessStaff(id: number, data: Partial<InsertBusinessStaff>): Promise<BusinessStaff> {
    const [updated] = await db.update(businessStaff)
      .set(data as any)
      .where(eq(businessStaff.id, id))
      .returning();
    return updated;
  }

  async deleteBusinessStaff(id: number): Promise<void> {
    await db.delete(businessStaff).where(eq(businessStaff.id, id));
  }

  async getStaffMemberByLinkedEmployee(linkedEmployeeId: number): Promise<BusinessStaff | undefined> {
    const [staff] = await db.select().from(businessStaff)
      .where(eq(businessStaff.linkedEmployeeId, linkedEmployeeId))
      .limit(1);
    return staff || undefined;
  }

  async getOrphanedStaffByEmail(email: string): Promise<BusinessStaff[]> {
    return await db.select().from(businessStaff)
      .where(and(
        eq(businessStaff.email, email),
        isNull(businessStaff.linkedEmployeeId)
      ));
  }

  async getBookingsByStaffMember(staffId: number): Promise<any[]> {
    const now = new Date();
    const rows = await db.select().from(bookings)
      .where(
        and(
          eq(bookings.staffId, staffId),
          gt(bookings.endTime, now)
        )
      )
      .orderBy(bookings.startTime);
    return rows;
  }

  // Business Booking Settings methods
  async getBusinessBookingSettings(businessId: number): Promise<BusinessBookingSettings | undefined> {
    const [settings] = await db.select().from(businessBookingSettings)
      .where(eq(businessBookingSettings.businessId, businessId));
    return settings || undefined;
  }

  async upsertBusinessBookingSettings(businessId: number, data: Partial<InsertBusinessBookingSettings>): Promise<BusinessBookingSettings> {
    const existing = await this.getBusinessBookingSettings(businessId);
    
    if (existing) {
      const [updated] = await db.update(businessBookingSettings)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(businessBookingSettings.businessId, businessId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(businessBookingSettings).values({
        businessId,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      }).returning();
      return created;
    }
  }

  // Migration helper methods - get all records from each table
  async getAllBusinessAccounts(): Promise<BusinessAccount[]> {
    return await db.select().from(businessAccounts);
  }

  async getAllMenuItems(): Promise<MenuItem[]> {
    return await db.select().from(menuItems);
  }

  async getAllProducts(): Promise<Product[]> {
    return await db.select().from(products);
  }

  async getMenuItemsByMaxPrice(maxPrice: number): Promise<MenuItem[]> {
    return await db.select().from(menuItems)
      .where(
        and(
          lte(sql`${menuItems.price}::numeric`, maxPrice),
          or(isNull(menuItems.budgetEligible), eq(menuItems.budgetEligible, true))
        )
      );
  }

  async getProductsByMaxPrice(maxPrice: number): Promise<Product[]> {
    return await db.select().from(products)
      .where(
        and(
          lte(sql`${products.price}::numeric`, maxPrice),
          or(isNull(products.inStock), eq(products.inStock, true)),
          or(isNull(products.isActive), eq(products.isActive, true))
        )
      );
  }

  async getAllInventoryItems(): Promise<InventoryItem[]> {
    return await db.select().from(inventoryItems);
  }

  async getAllOrders(): Promise<Order[]> {
    return await db.select().from(orders);
  }

  async getAllPayments(): Promise<Payment[]> {
    return await db.select().from(payments);
  }

  async getAllReviews(): Promise<Review[]> {
    return await db.select().from(reviews);
  }

  async getAllEvents(): Promise<Event[]> {
    return await db.select().from(events);
  }

  async getAllDeals(): Promise<Deal[]> {
    return await db.select().from(deals);
  }

  async getAllChallenges(): Promise<CommunityChallenge[]> {
    return await db.select().from(communityChallenges);
  }

  async getAllBusinessCredits(): Promise<BusinessCredit[]> {
    return await db.select().from(businessCredits);
  }

  async getAllAdCampaigns(): Promise<any[]> {
    return await db.select().from(adCampaigns);
  }

  async getAllBookings(): Promise<Booking[]> {
    return await db.select().from(bookings);
  }

  async getAllBusinessServices(): Promise<BusinessService[]> {
    return await db.select().from(businessServices);
  }

  // Public profile methods - using user.id as sole identifier
  async getPublicProfile(userId: number): Promise<{
    id: number;
    displayName: string | null;
    username: string;
    profilePicture: string | null;
    bannerImage: string | null;
    bio: string | null;
    profileVisibility: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE' | null;
    shareFavorites: boolean | null;
    shareWishlist: boolean | null;
    shareChallenges: boolean | null;
    shareConfirmedEvents: boolean | null;
    role: string | null;
  } | undefined> {
    const [user] = await db.select({
      id: users.id,
      displayName: users.displayName,
      username: users.username,
      profilePicture: users.profilePicture,
      bannerImage: users.bannerImage,
      bio: users.bio,
      profileVisibility: users.profileVisibility,
      shareFavorites: users.shareFavorites,
      shareWishlist: users.shareWishlist,
      shareChallenges: users.shareChallenges,
      shareConfirmedEvents: users.shareConfirmedEvents,
      role: users.role
    }).from(users).where(eq(users.id, userId));
    return user || undefined;
  }

  async searchUsers(query: string, currentUserId?: number): Promise<Array<{
    id: number;
    displayName: string | null;
    username: string;
    profilePicture: string | null;
    profileVisibility: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE' | null;
  }>> {
    const searchTerm = `%${query.toLowerCase()}%`;
    
    // Search by username, displayName, or user.id
    const results = await db.select({
      id: users.id,
      displayName: users.displayName,
      username: users.username,
      profilePicture: users.profilePicture,
      profileVisibility: users.profileVisibility
    }).from(users)
      .where(and(
        or(
          sql`LOWER(${users.username}) LIKE ${searchTerm}`,
          sql`LOWER(${users.displayName}) LIKE ${searchTerm}`,
          sql`CAST(${users.id} AS TEXT) LIKE ${searchTerm}`
        ),
        // Exclude current user from search results
        currentUserId ? sql`${users.id} != ${currentUserId}` : undefined,
        // Only show non-private profiles in search
        or(
          eq(users.profileVisibility, 'PUBLIC'),
          eq(users.profileVisibility, 'FRIENDS_ONLY'),
          sql`${users.profileVisibility} IS NULL` // Default to visible
        )
      ))
      .limit(20);
    
    return results;
  }

  async checkFriendship(userId1: number, userId2: number): Promise<boolean> {
    // Returns true only if the two users are confirmed (ACCEPTED) friends
    const friendship = await db.select().from(friendships)
      .where(and(
        or(
          and(eq(friendships.requesterId, userId1), eq(friendships.addresseeId, userId2)),
          and(eq(friendships.requesterId, userId2), eq(friendships.addresseeId, userId1))
        ),
        eq(friendships.status, 'ACCEPTED')
      ));
    return friendship.length > 0;
  }

  // Check for any active (non-DECLINED) friendship record (PENDING, ACCEPTED, or BLOCKED)
  async checkActiveFriendshipRecord(userId1: number, userId2: number): Promise<any | null> {
    const [friendship] = await db.select().from(friendships)
      .where(and(
        or(
          and(eq(friendships.requesterId, userId1), eq(friendships.addresseeId, userId2)),
          and(eq(friendships.requesterId, userId2), eq(friendships.addresseeId, userId1))
        ),
        sql`${friendships.status} != 'DECLINED'`
      ));
    return friendship || null;
  }

  // =====================================================
  // BIG FIX 1 - Additional Storage Methods
  // =====================================================

  // Ad Campaign methods
  async getAdCampaigns(businessId: number): Promise<any[]> {
    return db.select().from(adCampaigns).where(eq(adCampaigns.businessId, businessId));
  }

  async getAdCampaign(id: number): Promise<any> {
    const [campaign] = await db.select().from(adCampaigns).where(eq(adCampaigns.id, id));
    return campaign;
  }

  async createAdCampaign(campaign: any): Promise<any> {
    const [created] = await db.insert(adCampaigns).values(campaign).returning();
    return created;
  }

  async updateAdCampaign(id: number, data: any): Promise<any> {
    const [updated] = await db.update(adCampaigns).set(data).where(eq(adCampaigns.id, id)).returning();
    return updated;
  }

  async deleteAdCampaign(id: number): Promise<void> {
    await db.delete(adCampaigns).where(eq(adCampaigns.id, id));
  }

  // Business Availability methods
  async getBusinessAvailability(businessId: number, startDate?: Date, endDate?: Date): Promise<any[]> {
    let query = db.select().from(businessAvailability).where(eq(businessAvailability.businessId, businessId));
    
    if (startDate && endDate) {
      return db.select().from(businessAvailability)
        .where(and(
          eq(businessAvailability.businessId, businessId),
          gte(businessAvailability.date, startDate),
          lte(businessAvailability.date, endDate)
        ));
    }
    
    return query;
  }

  async createBusinessAvailability(availability: any): Promise<any> {
    const [created] = await db.insert(businessAvailability).values(availability).returning();
    return created;
  }

  async updateBusinessAvailability(id: number, data: any): Promise<any> {
    const [updated] = await db.update(businessAvailability).set(data).where(eq(businessAvailability.id, id)).returning();
    return updated;
  }

  async deleteBusinessAvailability(id: number): Promise<void> {
    await db.delete(businessAvailability).where(eq(businessAvailability.id, id));
  }

  // Wallet enhancements
  async getWalletTransactions(userId: number, startDate?: Date, endDate?: Date): Promise<any[]> {
    if (startDate && endDate) {
      return db.select().from(walletTransactions)
        .where(and(
          eq(walletTransactions.userId, userId),
          gte(walletTransactions.createdAt, startDate),
          lte(walletTransactions.createdAt, endDate)
        ))
        .orderBy(desc(walletTransactions.createdAt));
    }
    return db.select().from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt));
  }

  // Support enhancements
  async getAllSupportTickets(filters?: { status?: string; priority?: string; assignedTo?: number }): Promise<any[]> {
    let conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(supportTickets.status, filters.status));
    }
    
    if (conditions.length > 0) {
      return db.select().from(supportTickets).where(and(...conditions)).orderBy(desc(supportTickets.createdAt));
    }
    return db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt));
  }

  async getCannedResponses(): Promise<any[]> {
    return db.select().from(supportCannedResponses).where(eq(supportCannedResponses.isActive, true)).orderBy(desc(supportCannedResponses.usageCount));
  }

  async createCannedResponse(response: any): Promise<any> {
    const [created] = await db.insert(supportCannedResponses).values({
      title: response.title,
      content: response.content,
      category: response.category || 'general',
      createdBy: response.createdBy
    }).returning();
    return created;
  }

  async updateCannedResponse(id: number, data: any): Promise<any> {
    const [updated] = await db.update(supportCannedResponses).set(data).where(eq(supportCannedResponses.id, id)).returning();
    return updated;
  }

  async deleteCannedResponse(id: number): Promise<void> {
    await db.delete(supportCannedResponses).where(eq(supportCannedResponses.id, id));
  }

  async incrementCannedResponseUsage(id: number): Promise<void> {
    await db.update(supportCannedResponses).set({ usageCount: sql`${supportCannedResponses.usageCount} + 1` }).where(eq(supportCannedResponses.id, id));
  }

  // POS Transaction implementations
  async createPosTransaction(transaction: any): Promise<any> {
    const [created] = await db.insert(posTransactions).values(transaction).returning();
    return created;
  }

  async getPosTransactionsByBusiness(businessId: number): Promise<any[]> {
    return await db.select().from(posTransactions).where(eq(posTransactions.businessId, businessId)).orderBy(desc(posTransactions.createdAt));
  }

  async getPosTransaction(id: number): Promise<any> {
    const [transaction] = await db.select().from(posTransactions).where(eq(posTransactions.id, id));
    return transaction;
  }

  async updatePosTransactionStatus(id: number, status: string): Promise<any> {
    const [updated] = await db.update(posTransactions).set({ status: status as any }).where(eq(posTransactions.id, id)).returning();
    return updated;
  }

  // Inventory enhancements
  async getInventoryItemByBarcode(barcode: string): Promise<any> {
    const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.barcode, barcode));
    return item;
  }

  async getBusinessSuppliers(businessId: number): Promise<any[]> {
    return db.select().from(inventorySuppliers)
      .where(and(eq(inventorySuppliers.businessId, businessId), eq(inventorySuppliers.isActive, true)))
      .orderBy(inventorySuppliers.name);
  }

  async createBusinessSupplier(supplier: any): Promise<any> {
    const [created] = await db.insert(inventorySuppliers).values(supplier).returning();
    return created;
  }

  async updateBusinessSupplier(id: number, data: any): Promise<any> {
    const [updated] = await db.update(inventorySuppliers).set(data).where(eq(inventorySuppliers.id, id)).returning();
    return updated;
  }

  async deleteBusinessSupplier(id: number): Promise<void> {
    await db.delete(inventorySuppliers).where(eq(inventorySuppliers.id, id));
  }

  async getInventoryBarcodes(businessId: number): Promise<any[]> {
    return db.select().from(inventoryBarcodes)
      .where(eq(inventoryBarcodes.businessId, businessId))
      .orderBy(inventoryBarcodes.createdAt);
  }

  async createInventoryBarcode(barcode: any): Promise<any> {
    const [created] = await db.insert(inventoryBarcodes).values(barcode).returning();
    return created;
  }

  async deleteInventoryBarcode(id: number): Promise<void> {
    await db.delete(inventoryBarcodes).where(eq(inventoryBarcodes.id, id));
  }

  // Product-Inventory Sync method
  async syncProductStockFromInventory(inventoryItemId: number, newStock: number): Promise<void> {
    // Find products linked to this inventory item and update their inStock status
    const linkedProducts = await db.select()
      .from(products)
      .where(eq(products.inventoryItemId, inventoryItemId));
    
    for (const product of linkedProducts) {
      const inStock = newStock > 0;
      
      await db.update(products).set({
        stockQuantity: newStock,
        inStock: inStock,
        updatedAt: new Date()
      }).where(eq(products.id, product.id));
    }
  }

  async syncMenuItemsFromInventory(inventoryItemId: number, newStock: number): Promise<void> {
    await db.update(menuItems)
      .set({ availableQuantity: newStock, inStock: newStock > 0, updatedAt: new Date() })
      .where(eq(menuItems.inventoryItemId, inventoryItemId));
  }

  // Review enhancements
  async getReview(id: number): Promise<any> {
    const [review] = await db.select().from(reviews).where(eq(reviews.id, id));
    return review;
  }

  async updateReview(id: number, data: any): Promise<any> {
    const [updated] = await db.update(reviews).set({
      ...data,
      updatedAt: new Date()
    }).where(eq(reviews.id, id)).returning();
    return updated;
  }

  async deleteReview(id: number): Promise<void> {
    // First delete all associated media
    await db.delete(reviewMedia).where(eq(reviewMedia.reviewId, id));
    // Then delete the review
    await db.delete(reviews).where(eq(reviews.id, id));
  }

  async getReviewsByUser(userId: number): Promise<any[]> {
    const userReviews = await db.select().from(reviews)
      .where(eq(reviews.userId, userId))
      .orderBy(desc(reviews.createdAt));
    
    // Get media for each review
    const reviewsWithMedia = await Promise.all(userReviews.map(async (review) => {
      const media = await db.select().from(reviewMedia).where(eq(reviewMedia.reviewId, review.id));
      return { ...review, media };
    }));
    
    return reviewsWithMedia;
  }

  // Review Media methods
  async getReviewMedia(reviewId: number): Promise<any[]> {
    return db.select().from(reviewMedia)
      .where(eq(reviewMedia.reviewId, reviewId))
      .orderBy(reviewMedia.orderIndex);
  }

  async createReviewMedia(media: any): Promise<any> {
    const [created] = await db.insert(reviewMedia).values(media).returning();
    return created;
  }

  async deleteReviewMedia(id: number): Promise<void> {
    await db.delete(reviewMedia).where(eq(reviewMedia.id, id));
  }

  async deleteReviewMediaByReview(reviewId: number): Promise<void> {
    await db.delete(reviewMedia).where(eq(reviewMedia.reviewId, reviewId));
  }

  // Review Report methods
  async createReviewReport(report: InsertReviewReport): Promise<ReviewReport> {
    const [created] = await db.insert(reviewReports).values(report).returning();
    return created;
  }

  async getReviewReportByReviewAndUser(reviewId: number, reporterId: number): Promise<ReviewReport | undefined> {
    const [report] = await db.select().from(reviewReports)
      .where(and(eq(reviewReports.reviewId, reviewId), eq(reviewReports.reporterId, reporterId)));
    return report || undefined;
  }

  async getReviewReportCountByReview(reviewId: number): Promise<number> {
    const [result] = await db.select({ count: count() }).from(reviewReports)
      .where(and(eq(reviewReports.reviewId, reviewId), eq(reviewReports.status, 'pending')));
    return result?.count || 0;
  }

  async getPendingReviewReports(limit: number, offset: number): Promise<{ reports: any[]; total: number }> {
    const [totalResult] = await db.select({ count: count() }).from(reviewReports)
      .where(eq(reviewReports.status, 'pending'));
    const total = totalResult?.count || 0;

    const reports = await db.select({
      id: reviewReports.id,
      reviewId: reviewReports.reviewId,
      reporterId: reviewReports.reporterId,
      reason: reviewReports.reason,
      description: reviewReports.description,
      status: reviewReports.status,
      createdAt: reviewReports.createdAt,
      reviewComment: reviews.comment,
      reviewRating: reviews.rating,
      reviewUserId: reviews.userId,
      reviewBusinessId: reviews.businessId,
      reporterUsername: users.username,
      reporterFullName: users.fullName,
    }).from(reviewReports)
      .leftJoin(reviews, eq(reviewReports.reviewId, reviews.id))
      .leftJoin(users, eq(reviewReports.reporterId, users.id))
      .where(eq(reviewReports.status, 'pending'))
      .orderBy(desc(reviewReports.createdAt))
      .limit(limit)
      .offset(offset);

    return { reports, total };
  }

  async updateReviewReportStatus(id: number, status: 'pending' | 'dismissed' | 'actioned'): Promise<ReviewReport> {
    const [updated] = await db.update(reviewReports)
      .set({ status })
      .where(eq(reviewReports.id, id))
      .returning();
    return updated;
  }

  async dismissReviewReportsByReview(reviewId: number): Promise<void> {
    await db.update(reviewReports)
      .set({ status: 'dismissed' })
      .where(and(eq(reviewReports.reviewId, reviewId), eq(reviewReports.status, 'pending')));
  }

  async getReviewReport(id: number): Promise<ReviewReport | undefined> {
    const [report] = await db.select().from(reviewReports).where(eq(reviewReports.id, id));
    return report || undefined;
  }

  async getUserReportedReviewIds(userId: number, reviewIds: number[]): Promise<number[]> {
    if (reviewIds.length === 0) return [];
    const reports = await db.select({ reviewId: reviewReports.reviewId })
      .from(reviewReports)
      .where(and(eq(reviewReports.reporterId, userId), inArray(reviewReports.reviewId, reviewIds)));
    return reports.map(r => r.reviewId);
  }

  // User Report methods
  async createUserReport(report: InsertUserReport): Promise<UserReport> {
    const [created] = await db.insert(userReports).values(report).returning();
    return created;
  }

  async getUserReportByReporterAndTarget(reporterId: number, reportedUserId: number): Promise<UserReport | undefined> {
    const [report] = await db.select().from(userReports)
      .where(and(eq(userReports.reporterId, reporterId), eq(userReports.reportedUserId, reportedUserId)));
    return report || undefined;
  }

  // Order enhancements
  async getOrdersByBusinessAndDateRange(businessId: number, startDate: Date, endDate: Date): Promise<any[]> {
    return db.select().from(orders)
      .where(and(
        eq(orders.businessId, businessId),
        gte(orders.createdAt, startDate),
        lte(orders.createdAt, endDate)
      ))
      .orderBy(desc(orders.createdAt));
  }

  // ========== Admin Dashboard Methods ==========

  // User Management (Admin)
  async getAllUsers(filters?: { role?: string; search?: string; limit?: number; offset?: number }): Promise<any[]> {
    let conditions: any[] = [];
    
    if (filters?.role) {
      conditions.push(eq(users.role, filters.role as any));
    }
    if (filters?.search) {
      conditions.push(or(
        ilike(users.username, `%${filters.search}%`),
        ilike(users.email, `%${filters.search}%`),
        ilike(users.fullName, `%${filters.search}%`)
      ));
    }
    
    let query = db.select().from(users);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(users.createdAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }
    
    return query;
  }

  async getUsersCount(filters?: { role?: string; search?: string }): Promise<number> {
    let conditions: any[] = [];
    
    if (filters?.role) {
      conditions.push(eq(users.role, filters.role as any));
    }
    if (filters?.search) {
      conditions.push(or(
        ilike(users.username, `%${filters.search}%`),
        ilike(users.email, `%${filters.search}%`),
        ilike(users.fullName, `%${filters.search}%`)
      ));
    }
    
    const result = conditions.length > 0
      ? await db.select({ count: sql<number>`count(*)` }).from(users).where(and(...conditions))
      : await db.select({ count: sql<number>`count(*)` }).from(users);
    
    return Number(result[0]?.count || 0);
  }

  async suspendUser(userId: number, reason: string): Promise<void> {
    await db.update(users).set({
      lockedUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      updatedAt: new Date()
    }).where(eq(users.id, userId));
  }

  async unsuspendUser(userId: number): Promise<void> {
    await db.update(users).set({
      lockedUntil: null,
      failedLoginAttempts: 0,
      updatedAt: new Date()
    }).where(eq(users.id, userId));
  }

  // Business Management (Admin)
  async getAllBusinesses(filters?: { status?: string; type?: string; search?: string; limit?: number; offset?: number }): Promise<any[]> {
    let conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(businesses.verificationStatus, filters.status as any));
    }
    if (filters?.type) {
      conditions.push(eq(businesses.businessType, filters.type as any));
    }
    if (filters?.search) {
      conditions.push(or(
        ilike(businesses.name, `%${filters.search}%`),
        ilike(businesses.email, `%${filters.search}%`)
      ));
    }
    
    let query = db.select().from(businesses);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(businesses.createdAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }
    
    return query;
  }

  async getBusinessesCount(filters?: { status?: string; type?: string; search?: string }): Promise<number> {
    let conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(businesses.verificationStatus, filters.status as any));
    }
    if (filters?.type) {
      conditions.push(eq(businesses.businessType, filters.type as any));
    }
    if (filters?.search) {
      conditions.push(or(
        ilike(businesses.name, `%${filters.search}%`),
        ilike(businesses.email, `%${filters.search}%`)
      ));
    }
    
    const result = conditions.length > 0
      ? await db.select({ count: sql<number>`count(*)` }).from(businesses).where(and(...conditions))
      : await db.select({ count: sql<number>`count(*)` }).from(businesses);
    
    return Number(result[0]?.count || 0);
  }

  async approveBusiness(businessId: number): Promise<void> {
    await db.update(businesses).set({
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    }).where(eq(businesses.id, businessId));
  }

  async rejectBusiness(businessId: number, reason: string): Promise<void> {
    await db.update(businesses).set({
      verificationStatus: 'REJECTED'
    }).where(eq(businesses.id, businessId));
  }

  // Financial Oversight (Admin)
  async getFinancialSummary(): Promise<any> {
    const totalUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    const totalBusinesses = await db.select({ count: sql<number>`count(*)` }).from(businesses);
    const totalOrders = await db.select({ count: sql<number>`count(*)` }).from(orders);
    
    const totalRevenue = await db.select({
      sum: sql<number>`COALESCE(SUM(${orders.totalAmount}), 0)`
    }).from(orders).where(eq(orders.paymentStatus, 'PAID'));
    
    const totalWalletBalance = await db.select({
      sum: sql<number>`COALESCE(SUM(CAST(wallet_balance AS DECIMAL)), 0)`
    }).from(users);
    
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    
    const todayOrders = await db.select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(gte(orders.createdAt, todayStart));
    
    return {
      totalUsers: Number(totalUsers[0]?.count || 0),
      totalBusinesses: Number(totalBusinesses[0]?.count || 0),
      totalOrders: Number(totalOrders[0]?.count || 0),
      totalRevenue: Number(totalRevenue[0]?.sum || 0),
      totalWalletBalance: Number(totalWalletBalance[0]?.sum || 0),
      todayOrders: Number(todayOrders[0]?.count || 0)
    };
  }

  async getAllWalletBalances(limit?: number, offset?: number): Promise<any[]> {
    let query = db.select({
      userId: users.id,
      username: users.username,
      email: users.email,
      walletBalance: users.walletBalance
    }).from(users)
      .where(sql`CAST(${users.walletBalance} AS DECIMAL) > 0`)
      .orderBy(desc(users.walletBalance));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    if (offset) {
      query = query.offset(offset) as any;
    }
    
    return query;
  }

  async getAllTransactions(filters?: { type?: string; startDate?: Date; endDate?: Date; limit?: number; offset?: number }): Promise<any[]> {
    let conditions: any[] = [];
    
    if (filters?.type) {
      conditions.push(eq(walletTransactions.type, filters.type as any));
    }
    if (filters?.startDate) {
      conditions.push(gte(walletTransactions.createdAt, filters.startDate));
    }
    if (filters?.endDate) {
      conditions.push(lte(walletTransactions.createdAt, filters.endDate));
    }
    
    let query = db.select().from(walletTransactions);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(walletTransactions.createdAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }
    
    return query;
  }

  // System Monitoring (Admin)
  async recordSystemMetric(metric: any): Promise<any> {
    const [created] = await db.insert(systemHealthMetrics).values(metric).returning();
    return created;
  }

  async getSystemMetrics(metricType?: string, hours?: number): Promise<any[]> {
    let conditions: any[] = [];
    
    if (metricType) {
      conditions.push(eq(systemHealthMetrics.metricType, metricType));
    }
    if (hours) {
      const since = new Date(Date.now() - hours * 60 * 60 * 1000);
      conditions.push(gte(systemHealthMetrics.recordedAt, since));
    }
    
    if (conditions.length > 0) {
      return db.select().from(systemHealthMetrics)
        .where(and(...conditions))
        .orderBy(desc(systemHealthMetrics.recordedAt))
        .limit(1000);
    }
    
    return db.select().from(systemHealthMetrics)
      .orderBy(desc(systemHealthMetrics.recordedAt))
      .limit(1000);
  }

  async getSystemHealth(): Promise<any> {
    const now = Date.now();
    
    // Get counts for various entities as health indicators
    const userCount = await db.select({ count: sql<number>`count(*)` }).from(users);
    const businessCount = await db.select({ count: sql<number>`count(*)` }).from(businesses);
    const orderCount = await db.select({ count: sql<number>`count(*)` }).from(orders);
    
    // Get recent activity (last hour)
    const hourAgo = new Date(now - 60 * 60 * 1000);
    const recentOrders = await db.select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(gte(orders.createdAt, hourAgo));
    
    return {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        users: Number(userCount[0]?.count || 0),
        businesses: Number(businessCount[0]?.count || 0),
        orders: Number(orderCount[0]?.count || 0)
      },
      activity: {
        ordersLastHour: Number(recentOrders[0]?.count || 0)
      },
      memory: process.memoryUsage()
    };
  }

  // Dispute Resolution (Admin)
  async createDispute(dispute: any): Promise<any> {
    const ticketNumber = `DSP-${Date.now().toString(36).toUpperCase()}`;
    const [created] = await db.insert(disputes).values({
      ...dispute,
      ticketNumber
    }).returning();
    return created;
  }

  async getDispute(id: number): Promise<any> {
    const [dispute] = await db.select().from(disputes).where(eq(disputes.id, id));
    return dispute;
  }

  async getAllDisputes(filters?: { status?: string; type?: string; priority?: string; assignedTo?: number; limit?: number; offset?: number }): Promise<any[]> {
    let conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(disputes.status, filters.status as any));
    }
    if (filters?.type) {
      conditions.push(eq(disputes.type, filters.type as any));
    }
    if (filters?.priority) {
      conditions.push(eq(disputes.priority, filters.priority));
    }
    if (filters?.assignedTo) {
      conditions.push(eq(disputes.assignedTo, filters.assignedTo));
    }
    
    let query = db.select().from(disputes);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(disputes.createdAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }
    
    return query;
  }

  async getDisputesCount(filters?: { status?: string; type?: string; priority?: string }): Promise<number> {
    let conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(disputes.status, filters.status as any));
    }
    if (filters?.type) {
      conditions.push(eq(disputes.type, filters.type as any));
    }
    if (filters?.priority) {
      conditions.push(eq(disputes.priority, filters.priority));
    }
    
    const result = conditions.length > 0
      ? await db.select({ count: sql<number>`count(*)` }).from(disputes).where(and(...conditions))
      : await db.select({ count: sql<number>`count(*)` }).from(disputes);
    
    return Number(result[0]?.count || 0);
  }

  async updateDispute(id: number, data: any): Promise<any> {
    const [updated] = await db.update(disputes).set({
      ...data,
      updatedAt: new Date()
    }).where(eq(disputes.id, id)).returning();
    return updated;
  }

  async assignDispute(disputeId: number, adminId: number): Promise<any> {
    const [updated] = await db.update(disputes).set({
      assignedTo: adminId,
      status: 'IN_PROGRESS',
      updatedAt: new Date()
    }).where(eq(disputes.id, disputeId)).returning();
    return updated;
  }

  async resolveDispute(disputeId: number, resolution: string, refundAmount?: number): Promise<any> {
    const [updated] = await db.update(disputes).set({
      resolution,
      refundAmount: refundAmount?.toString(),
      status: 'RESOLVED',
      resolvedAt: new Date(),
      updatedAt: new Date()
    }).where(eq(disputes.id, disputeId)).returning();
    return updated;
  }

  async unassignDispute(id: number): Promise<any> {
    const [updated] = await db.update(disputes).set({
      assignedTo: null,
      status: 'OPEN',
      updatedAt: new Date()
    } as any).where(eq(disputes.id, id)).returning();
    return updated;
  }

  async getDisputeMessages(disputeId: number): Promise<any[]> {
    return db.select().from(disputeMessages)
      .where(eq(disputeMessages.disputeId, disputeId))
      .orderBy(disputeMessages.createdAt);
  }

  async createDisputeMessage(message: any): Promise<any> {
    const [created] = await db.insert(disputeMessages).values(message).returning();
    return created;
  }

  async getDisputesNeedingEscalation(): Promise<any[]> {
    const unresolvedStatuses = ['OPEN', 'IN_PROGRESS', 'AWAITING_RESPONSE', 'ESCALATED'];
    return db.select().from(disputes)
      .where(
        and(
          inArray(disputes.status, unresolvedStatuses as any),
          lt(disputes.escalationLevel, 2)
        )
      )
      .orderBy(disputes.createdAt);
  }

  async escalateDispute(id: number, data: { escalationLevel: number; priority: string; escalatedToUserId: number | null; escalationHistory: any[] }): Promise<any> {
    const [updated] = await db.update(disputes).set({
      escalationLevel: data.escalationLevel,
      priority: data.priority,
      escalatedToUserId: data.escalatedToUserId,
      escalatedAt: new Date(),
      escalationHistory: data.escalationHistory as any,
      status: 'ESCALATED' as any,
      assignedTo: data.escalatedToUserId,
      updatedAt: new Date()
    }).where(eq(disputes.id, id)).returning();
    return updated;
  }

  async getSuperAdminUsers(): Promise<any[]> {
    return db.select().from(users).where(eq(users.role, 'SUPERADMIN'));
  }

  // Admin Activity Log
  async logAdminActivity(activity: any): Promise<any> {
    const [created] = await db.insert(adminActivityLog).values(activity).returning();
    return created;
  }

  async getAdminActivityLog(adminId?: number, limit?: number): Promise<any[]> {
    let query = adminId
      ? db.select().from(adminActivityLog).where(eq(adminActivityLog.adminId, adminId))
      : db.select().from(adminActivityLog);
    
    query = query.orderBy(desc(adminActivityLog.createdAt)) as any;
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return query;
  }

  // Community Challenges - Full CRUD with database connection
  async getChallenges(status?: string, type?: string): Promise<(CommunityChallenge & { businessLogoUrl?: string | null; businessName?: string | null })[]> {
    let conditions: any[] = [];

    if (status) {
      conditions.push(eq(communityChallenges.status, status as any));
    }

    const baseQuery = db
      .select({
        id: communityChallenges.id,
        businessId: communityChallenges.businessId,
        title: communityChallenges.title,
        description: communityChallenges.description,
        type: communityChallenges.type,
        status: communityChallenges.status,
        imageUrl: communityChallenges.imageUrl,
        startDate: communityChallenges.startDate,
        endDate: communityChallenges.endDate,
        maxParticipants: communityChallenges.maxParticipants,
        currentParticipants: communityChallenges.currentParticipants,
        prizeDescription: communityChallenges.prizeDescription,
        prizeValue: communityChallenges.prizeValue,
        rules: communityChallenges.rules,
        requirements: communityChallenges.requirements,
        steps: communityChallenges.steps,
        viewCount: communityChallenges.viewCount,
        shareCount: communityChallenges.shareCount,
        isSponsored: communityChallenges.isSponsored,
        sponsorshipAmount: communityChallenges.sponsorshipAmount,
        prizeType: communityChallenges.prizeType,
        prizeAmount: communityChallenges.prizeAmount,
        createdAt: communityChallenges.createdAt,
        updatedAt: communityChallenges.updatedAt,
        businessLogoUrl: businesses.logoUrl,
        businessName: businesses.name,
      })
      .from(communityChallenges)
      .leftJoin(businesses, eq(communityChallenges.businessId, businesses.id));

    if (conditions.length > 0) {
      return await baseQuery
        .where(and(...conditions))
        .orderBy(desc(communityChallenges.createdAt));
    }
    return await baseQuery.orderBy(desc(communityChallenges.createdAt));
  }

  async getChallenge(id: number): Promise<(CommunityChallenge & { businessLogoUrl?: string | null; businessName?: string | null }) | undefined> {
    const [challenge] = await db
      .select({
        id: communityChallenges.id,
        businessId: communityChallenges.businessId,
        title: communityChallenges.title,
        description: communityChallenges.description,
        type: communityChallenges.type,
        status: communityChallenges.status,
        imageUrl: communityChallenges.imageUrl,
        startDate: communityChallenges.startDate,
        endDate: communityChallenges.endDate,
        maxParticipants: communityChallenges.maxParticipants,
        currentParticipants: communityChallenges.currentParticipants,
        prizeDescription: communityChallenges.prizeDescription,
        prizeValue: communityChallenges.prizeValue,
        rules: communityChallenges.rules,
        requirements: communityChallenges.requirements,
        steps: communityChallenges.steps,
        viewCount: communityChallenges.viewCount,
        shareCount: communityChallenges.shareCount,
        isSponsored: communityChallenges.isSponsored,
        sponsorshipAmount: communityChallenges.sponsorshipAmount,
        prizeType: communityChallenges.prizeType,
        prizeAmount: communityChallenges.prizeAmount,
        createdAt: communityChallenges.createdAt,
        updatedAt: communityChallenges.updatedAt,
        businessLogoUrl: businesses.logoUrl,
        businessName: businesses.name,
      })
      .from(communityChallenges)
      .leftJoin(businesses, eq(communityChallenges.businessId, businesses.id))
      .where(eq(communityChallenges.id, id))
      .limit(1);
    return challenge;
  }

  async getChallengesByBusiness(businessId: number): Promise<(CommunityChallenge & { businessLogoUrl?: string | null; businessName?: string | null })[]> {
    return await db
      .select({
        id: communityChallenges.id,
        businessId: communityChallenges.businessId,
        title: communityChallenges.title,
        description: communityChallenges.description,
        type: communityChallenges.type,
        status: communityChallenges.status,
        imageUrl: communityChallenges.imageUrl,
        startDate: communityChallenges.startDate,
        endDate: communityChallenges.endDate,
        maxParticipants: communityChallenges.maxParticipants,
        currentParticipants: communityChallenges.currentParticipants,
        prizeDescription: communityChallenges.prizeDescription,
        prizeValue: communityChallenges.prizeValue,
        rules: communityChallenges.rules,
        requirements: communityChallenges.requirements,
        steps: communityChallenges.steps,
        viewCount: communityChallenges.viewCount,
        shareCount: communityChallenges.shareCount,
        isSponsored: communityChallenges.isSponsored,
        sponsorshipAmount: communityChallenges.sponsorshipAmount,
        prizeType: communityChallenges.prizeType,
        prizeAmount: communityChallenges.prizeAmount,
        createdAt: communityChallenges.createdAt,
        updatedAt: communityChallenges.updatedAt,
        businessLogoUrl: businesses.logoUrl,
        businessName: businesses.name,
      })
      .from(communityChallenges)
      .leftJoin(businesses, eq(communityChallenges.businessId, businesses.id))
      .where(eq(communityChallenges.businessId, businessId))
      .orderBy(desc(communityChallenges.createdAt));
  }

  async createChallenge(challenge: InsertCommunityChallenge): Promise<CommunityChallenge> {
    const [newChallenge] = await db.insert(communityChallenges).values({
      ...challenge,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newChallenge;
  }

  async updateChallenge(id: number, data: Partial<InsertCommunityChallenge>): Promise<CommunityChallenge> {
    const [updated] = await db.update(communityChallenges)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(communityChallenges.id, id))
      .returning();
    if (!updated) throw new Error(`Challenge not found: ${id}`);
    return updated;
  }

  async deleteChallenge(id: number): Promise<void> {
    await db.delete(communityChallenges).where(eq(communityChallenges.id, id));
  }

  async participateInChallenge(participation: InsertChallengeParticipation): Promise<ChallengeParticipation> {
    const [newParticipation] = await db.insert(challengeParticipations).values({
      ...participation,
      createdAt: new Date()
    }).returning();
    return newParticipation;
  }

  async getChallengeParticipation(challengeId: number, userId: number): Promise<ChallengeParticipation | undefined> {
    const [participation] = await db.select().from(challengeParticipations)
      .where(and(
        eq(challengeParticipations.challengeId, challengeId),
        eq(challengeParticipations.userId, userId)
      ))
      .limit(1);
    return participation;
  }

  async getChallengeParticipants(challengeId: number): Promise<ChallengeParticipation[]> {
    return await db.select().from(challengeParticipations)
      .where(eq(challengeParticipations.challengeId, challengeId));
  }

  async updateChallengeParticipation(id: number, data: Partial<InsertChallengeParticipation>): Promise<ChallengeParticipation> {
    const [updated] = await db.update(challengeParticipations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(challengeParticipations.id, id))
      .returning();
    if (!updated) throw new Error(`Challenge participation not found: ${id}`);
    return updated;
  }

  async createChallengeStep(step: any): Promise<any> {
    const [newStep] = await db.insert(challengeSteps).values({
      ...step,
      createdAt: new Date()
    }).returning();
    return newStep;
  }

  async getChallengeSteps(challengeId: number): Promise<any[]> {
    return await db.select().from(challengeSteps)
      .where(eq(challengeSteps.challengeId, challengeId))
      .orderBy(challengeSteps.stepNumber);
  }

  async getChallengeParticipations(challengeId: number): Promise<ChallengeParticipation[]> {
    return await db.select().from(challengeParticipations)
      .where(eq(challengeParticipations.challengeId, challengeId));
  }

  async getUserChallengeProgress(challengeId: number, userId: number): Promise<any[]> {
    return await db.select().from(userChallengeProgress)
      .where(and(
        eq(userChallengeProgress.challengeId, challengeId),
        eq(userChallengeProgress.userId, userId)
      ));
  }

  // Tour Listings methods
  async getTourListing(id: number): Promise<TourListing | undefined> {
    const [listing] = await db.select().from(tourListings).where(eq(tourListings.id, id)).limit(1);
    return listing;
  }

  async getTourListings(activeOnly?: boolean): Promise<TourListing[]> {
    if (activeOnly) {
      return await db.select().from(tourListings)
        .where(and(eq(tourListings.isActive, true), eq(tourListings.isPaused, false)))
        .orderBy(desc(tourListings.createdAt));
    }
    return await db.select().from(tourListings).orderBy(desc(tourListings.createdAt));
  }

  async getTourListingsByBusiness(businessId: number): Promise<TourListing[]> {
    return await db.select().from(tourListings)
      .where(eq(tourListings.businessId, businessId))
      .orderBy(desc(tourListings.createdAt));
  }

  async getTourListingsByUser(userId: number): Promise<TourListing[]> {
    return await db.select().from(tourListings)
      .where(eq(tourListings.userId, userId))
      .orderBy(desc(tourListings.createdAt));
  }

  async createTourListing(listing: InsertTourListing): Promise<TourListing> {
    const [newListing] = await db.insert(tourListings).values({
      ...listing,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newListing;
  }

  async updateTourListing(id: number, data: Partial<InsertTourListing>): Promise<TourListing> {
    const [updated] = await db.update(tourListings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(tourListings.id, id))
      .returning();
    if (!updated) throw new Error(`Tour listing not found: ${id}`);
    return updated;
  }

  async deleteTourListing(id: number): Promise<void> {
    await db.delete(tourListings).where(eq(tourListings.id, id));
  }

  async getTourListingReviews(tourListingId: number): Promise<TourListingReview[]> {
    return await db.select().from(tourListingReviews)
      .where(eq(tourListingReviews.tourListingId, tourListingId))
      .orderBy(desc(tourListingReviews.createdAt));
  }

  async createTourListingReview(review: InsertTourListingReview): Promise<TourListingReview> {
    const [newReview] = await db.insert(tourListingReviews).values({
      ...review,
      createdAt: new Date(),
    }).returning();
    return newReview;
  }

  async deleteTourListingReview(reviewId: number, userId: number): Promise<void> {
    await db.delete(tourListingReviews)
      .where(and(eq(tourListingReviews.id, reviewId), eq(tourListingReviews.userId, userId)));
  }

  // ==================== STAFF MANAGEMENT ====================

  // Business Employees
  async getBusinessEmployees(businessId: number): Promise<BusinessEmployee[]> {
    return await db.select().from(businessEmployees)
      .where(eq(businessEmployees.businessId, businessId))
      .orderBy(businessEmployees.createdAt);
  }

  async getBusinessEmployee(id: number): Promise<BusinessEmployee | undefined> {
    const [employee] = await db.select().from(businessEmployees)
      .where(eq(businessEmployees.id, id))
      .limit(1);
    return employee;
  }

  async getBusinessEmployeeByUserId(businessId: number, userId: number): Promise<BusinessEmployee | undefined> {
    const [employee] = await db.select().from(businessEmployees)
      .where(and(
        eq(businessEmployees.businessId, businessId),
        eq(businessEmployees.userId, userId)
      ))
      .limit(1);
    return employee;
  }

  async createBusinessEmployee(employee: InsertBusinessEmployee): Promise<BusinessEmployee> {
    const [newEmployee] = await db.insert(businessEmployees).values({
      ...employee,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return newEmployee;
  }

  async updateBusinessEmployee(id: number, data: Partial<InsertBusinessEmployee>): Promise<BusinessEmployee> {
    const [updated] = await db.update(businessEmployees)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(businessEmployees.id, id))
      .returning();
    if (!updated) throw new Error(`Employee not found: ${id}`);
    return updated;
  }

  async deleteBusinessEmployee(id: number): Promise<void> {
    await db.delete(businessEmployees).where(eq(businessEmployees.id, id));
  }

  // Employee Time Records
  async getEmployeeTimeRecords(businessId: number, since?: Date): Promise<EmployeeTimeRecord[]> {
    const conditions = [eq(employeeTimeRecords.businessId, businessId)];
    if (since) {
      conditions.push(gte(employeeTimeRecords.timestamp, since));
    }
    return await db.select().from(employeeTimeRecords)
      .where(and(...conditions))
      .orderBy(desc(employeeTimeRecords.timestamp));
  }

  async getEmployeeTimeRecordsForEmployee(employeeId: number, since?: Date): Promise<EmployeeTimeRecord[]> {
    const conditions = [eq(employeeTimeRecords.employeeId, employeeId)];
    if (since) {
      conditions.push(gte(employeeTimeRecords.timestamp, since));
    }
    return await db.select().from(employeeTimeRecords)
      .where(and(...conditions))
      .orderBy(desc(employeeTimeRecords.timestamp));
  }

  async createEmployeeTimeRecord(record: InsertEmployeeTimeRecord): Promise<EmployeeTimeRecord> {
    const [newRecord] = await db.insert(employeeTimeRecords).values({
      ...record,
      createdAt: new Date()
    }).returning();
    return newRecord;
  }

  async getLatestTimeRecord(employeeId: number): Promise<EmployeeTimeRecord | undefined> {
    const [record] = await db.select().from(employeeTimeRecords)
      .where(eq(employeeTimeRecords.employeeId, employeeId))
      .orderBy(desc(employeeTimeRecords.timestamp))
      .limit(1);
    return record;
  }

  // Employee Schedules
  async getEmployeeSchedules(businessId: number): Promise<EmployeeSchedule[]> {
    return await db.select().from(employeeSchedules)
      .where(eq(employeeSchedules.businessId, businessId))
      .orderBy(employeeSchedules.employeeId, employeeSchedules.dayOfWeek);
  }

  async getEmployeeSchedulesByEmployee(employeeId: number): Promise<EmployeeSchedule[]> {
    return await db.select().from(employeeSchedules)
      .where(eq(employeeSchedules.employeeId, employeeId))
      .orderBy(employeeSchedules.dayOfWeek);
  }

  async upsertEmployeeSchedule(schedule: InsertEmployeeSchedule): Promise<EmployeeSchedule> {
    // Check if schedule exists for this employee and day
    const [existing] = await db.select().from(employeeSchedules)
      .where(and(
        eq(employeeSchedules.employeeId, schedule.employeeId),
        eq(employeeSchedules.dayOfWeek, schedule.dayOfWeek)
      ))
      .limit(1);
    
    if (existing) {
      const [updated] = await db.update(employeeSchedules)
        .set({ ...schedule, updatedAt: new Date() })
        .where(eq(employeeSchedules.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(employeeSchedules).values({
        ...schedule,
        createdAt: new Date(),
        updatedAt: new Date()
      }).returning();
      return created;
    }
  }

  async deleteEmployeeSchedule(id: number): Promise<void> {
    await db.delete(employeeSchedules).where(eq(employeeSchedules.id, id));
  }

  // Business Staff Settings
  async getBusinessStaffSettings(businessId: number): Promise<BusinessStaffSettings | undefined> {
    const [settings] = await db.select().from(businessStaffSettings)
      .where(eq(businessStaffSettings.businessId, businessId))
      .limit(1);
    return settings;
  }

  async upsertBusinessStaffSettings(businessId: number, password: string): Promise<BusinessStaffSettings> {
    const existing = await this.getBusinessStaffSettings(businessId);
    
    if (existing) {
      const [updated] = await db.update(businessStaffSettings)
        .set({ staffEditPassword: password, updatedAt: new Date() })
        .where(eq(businessStaffSettings.businessId, businessId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(businessStaffSettings).values({
        businessId,
        staffEditPassword: password,
        createdAt: new Date(),
        updatedAt: new Date()
      }).returning();
      return created;
    }
  }

  async updateBusinessStaffWorkHoursSettings(businessId: number, data: { regularHoursPerWeek: number; overtimeMultiplier: string; maxConcurrentTimeOff?: number | null }): Promise<BusinessStaffSettings> {
    const existing = await this.getBusinessStaffSettings(businessId);
    
    if (existing) {
      const [updated] = await db.update(businessStaffSettings)
        .set({ 
          regularHoursPerWeek: data.regularHoursPerWeek,
          overtimeMultiplier: data.overtimeMultiplier,
          maxConcurrentTimeOff: data.maxConcurrentTimeOff ?? existing.maxConcurrentTimeOff,
          updatedAt: new Date() 
        })
        .where(eq(businessStaffSettings.businessId, businessId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(businessStaffSettings).values({
        businessId,
        regularHoursPerWeek: data.regularHoursPerWeek,
        overtimeMultiplier: data.overtimeMultiplier,
        maxConcurrentTimeOff: data.maxConcurrentTimeOff ?? null,
        createdAt: new Date(),
        updatedAt: new Date()
      }).returning();
      return created;
    }
  }

  async getBusinessTipsSummary(businessId: number): Promise<{ today: string; thisWeek: string; thisMonth: string }> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const orderRows = await db.select({
      tipAmount: orders.tipAmount,
      createdAt: orders.createdAt
    }).from(orders).where(
      and(
        eq(orders.businessId, businessId),
        eq(orders.status, 'COMPLETED'),
        gte(orders.createdAt, startOfMonth)
      )
    );

    let todayTips = 0;
    let weekTips = 0;
    let monthTips = 0;

    for (const order of orderRows) {
      const tip = parseFloat(order.tipAmount || '0');
      const orderDate = order.createdAt ? new Date(order.createdAt) : new Date();
      
      if (orderDate >= startOfToday) todayTips += tip;
      if (orderDate >= startOfWeek) weekTips += tip;
      monthTips += tip;
    }

    return {
      today: todayTips.toFixed(2),
      thisWeek: weekTips.toFixed(2),
      thisMonth: monthTips.toFixed(2)
    };
  }

  async getEmployeeTipsSummary(businessId: number): Promise<Array<{
    employeeId: number;
    employeeName: string;
    position: string;
    today: string;
    thisWeek: string;
    thisMonth: string;
  }>> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const employees = await db.select().from(businessEmployees)
      .leftJoin(users, eq(businessEmployees.userId, users.id))
      .where(eq(businessEmployees.businessId, businessId));

    const completedOrders = await db.select({ id: orders.id })
      .from(orders)
      .where(and(
        eq(orders.businessId, businessId),
        eq(orders.status, 'COMPLETED'),
        gte(orders.createdAt, startOfMonth),
        sql`CAST(${orders.tipAmount} AS DECIMAL) > 0`
      ));

    if (completedOrders.length > 0) {
      const orderIds = completedOrders.map(o => o.id);
      const existing = await db.select({ orderId: tipAllocations.orderId })
        .from(tipAllocations)
        .where(and(
          eq(tipAllocations.businessId, businessId),
          inArray(tipAllocations.orderId, orderIds)
        ));
      const attributed = new Set(existing.map(e => e.orderId));
      for (const o of completedOrders) {
        if (!attributed.has(o.id)) {
          try {
            await this.attributeOrderTip(o.id);
          } catch (err) {
            logger.warn(`Backfill: failed to attribute tip for order ${o.id}:`, err);
          }
        }
      }
    }

    const allocations = await db.select().from(tipAllocations)
      .where(
        and(
          eq(tipAllocations.businessId, businessId),
          gte(tipAllocations.periodStart, startOfMonth)
        )
      );

    const employeeTips: Record<number, { today: number; thisWeek: number; thisMonth: number }> = {};

    for (const alloc of allocations) {
      const empId = alloc.employeeId;
      if (!employeeTips[empId]) {
        employeeTips[empId] = { today: 0, thisWeek: 0, thisMonth: 0 };
      }
      const amount = parseFloat(alloc.amount || '0');
      const bucketDate = alloc.periodStart
        ? new Date(alloc.periodStart)
        : (alloc.createdAt ? new Date(alloc.createdAt) : new Date());

      if (bucketDate >= startOfToday) employeeTips[empId].today += amount;
      if (bucketDate >= startOfWeek) employeeTips[empId].thisWeek += amount;
      employeeTips[empId].thisMonth += amount;
    }

    return employees.map(e => ({
      employeeId: e.business_employees.id,
      employeeName: e.users?.fullName || e.users?.username || 'Unknown',
      position: e.business_employees.position,
      today: (employeeTips[e.business_employees.id]?.today || 0).toFixed(2),
      thisWeek: (employeeTips[e.business_employees.id]?.thisWeek || 0).toFixed(2),
      thisMonth: (employeeTips[e.business_employees.id]?.thisMonth || 0).toFixed(2)
    }));
  }

  async createTipAllocation(data: InsertTipAllocation): Promise<TipAllocation> {
    const [allocation] = await db.insert(tipAllocations).values(data).returning();
    return allocation;
  }

  async getTipAllocations(businessId: number): Promise<TipAllocation[]> {
    return db.select().from(tipAllocations).where(eq(tipAllocations.businessId, businessId));
  }

  async attributeOrderTip(orderId: number): Promise<void> {
    await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders)
        .where(eq(orders.id, orderId))
        .for('update')
        .limit(1);
      if (!order) return;
      if (order.status !== 'COMPLETED') return;

      const tipTotal = parseFloat(String(order.tipAmount || '0'));
      if (!(tipTotal > 0)) return;
      if (!order.businessId) return;

      const existing = await tx.select({ id: tipAllocations.id })
        .from(tipAllocations)
        .where(eq(tipAllocations.orderId, orderId))
        .limit(1);
      if (existing.length > 0) return;

      const periodStart = order.createdAt ? new Date(order.createdAt) : new Date();
      const periodEnd = order.updatedAt ? new Date(order.updatedAt) : new Date();
      const serverId = order.serverId as number | null | undefined;

      if (serverId) {
        const [emp] = await tx.select().from(businessEmployees)
          .where(and(
            eq(businessEmployees.businessId, order.businessId),
            eq(businessEmployees.userId, serverId)
          ))
          .limit(1);
        if (emp) {
          await tx.insert(tipAllocations).values({
            businessId: order.businessId,
            employeeId: emp.id,
            orderId: order.id,
            amount: tipTotal.toFixed(2),
            method: 'INDIVIDUAL',
            periodStart,
            periodEnd,
            notes: `Auto-attributed from order #${order.orderNumber || order.id}`,
            allocatedBy: null,
          });
          return;
        }
      }

      const activeEmployees = await tx.select().from(businessEmployees)
        .where(and(
          eq(businessEmployees.businessId, order.businessId),
          eq(businessEmployees.status, 'ACTIVE')
        ));

      if (activeEmployees.length === 0) return;

      const perShareCents = Math.floor((tipTotal * 100) / activeEmployees.length);
      let remainderCents = Math.round(tipTotal * 100) - perShareCents * activeEmployees.length;

      for (const emp of activeEmployees) {
        const cents = perShareCents + (remainderCents > 0 ? 1 : 0);
        if (remainderCents > 0) remainderCents--;
        if (cents <= 0) continue;
        await tx.insert(tipAllocations).values({
          businessId: order.businessId,
          employeeId: emp.id,
          orderId: order.id,
          amount: (cents / 100).toFixed(2),
          method: 'POOL_EQUAL',
          periodStart,
          periodEnd,
          notes: `Auto pool-split from order #${order.orderNumber || order.id}`,
          allocatedBy: null,
        });
      }
    });
  }

  // ============================================================================
  // DELIVERY TRACKING SYSTEM
  // ============================================================================
  
  async getOrderDelivery(orderId: number): Promise<OrderDelivery | undefined> {
    const [delivery] = await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.orderId, orderId))
      .limit(1);
    return delivery;
  }

  async getOrderDeliveryById(id: number): Promise<OrderDelivery | undefined> {
    const [delivery] = await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.id, id))
      .limit(1);
    return delivery;
  }

  async getDeliveryOrdersByBusiness(businessId: number): Promise<OrderDelivery[]> {
    return await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.businessId, businessId))
      .orderBy(orderDeliveries.createdAt);
  }

  async getDeliveryOrdersByDriver(driverId: number): Promise<OrderDelivery[]> {
    return await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.driverId, driverId))
      .orderBy(orderDeliveries.createdAt);
  }

  async createOrderDelivery(delivery: InsertOrderDelivery): Promise<OrderDelivery> {
    const [created] = await db.insert(orderDeliveries).values({
      ...delivery,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return created;
  }

  async updateOrderDelivery(orderId: number, data: Partial<InsertOrderDelivery>): Promise<OrderDelivery> {
    const [updated] = await db.update(orderDeliveries)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(orderDeliveries.orderId, orderId))
      .returning();
    if (!updated) throw new Error(`Delivery not found for order: ${orderId}`);
    return updated;
  }

  async assignDeliveryDriver(orderId: number, driverId: number, driverUserId: number): Promise<OrderDelivery> {
    // Get driver phone from users table
    const [driver] = await db.select().from(users)
      .where(eq(users.id, driverUserId))
      .limit(1);
    
    const [updated] = await db.update(orderDeliveries)
      .set({ 
        driverId, 
        driverUserId,
        driverPhone: driver?.phoneNumber || null,
        driverAssignedAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(orderDeliveries.orderId, orderId))
      .returning();
    if (!updated) throw new Error(`Delivery not found for order: ${orderId}`);
    return updated;
  }

  async updateDeliveryStatus(orderId: number, status: string, timestamp?: Date): Promise<OrderDelivery> {
    const updateData: any = { 
      deliveryStatus: status as 'PENDING' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED',
      updatedAt: new Date() 
    };
    
    // Set appropriate timestamp based on status
    if (status === 'OUT_FOR_DELIVERY') {
      updateData.pickedUpAt = timestamp || new Date();
    } else if (status === 'DELIVERED') {
      updateData.deliveredAt = timestamp || new Date();
    }
    
    const [updated] = await db.update(orderDeliveries)
      .set(updateData)
      .where(eq(orderDeliveries.orderId, orderId))
      .returning();
    if (!updated) throw new Error(`Delivery not found for order: ${orderId}`);
    return updated;
  }

  async setDeliveryPickupQr(orderId: number, qrTokenId: number): Promise<OrderDelivery> {
    const [updated] = await db.update(orderDeliveries)
      .set({ pickupQrTokenId: qrTokenId, updatedAt: new Date() })
      .where(eq(orderDeliveries.orderId, orderId))
      .returning();
    if (!updated) throw new Error(`Delivery not found for order: ${orderId}`);
    return updated;
  }

  async setDeliveryDropoffQr(orderId: number, qrTokenId: number): Promise<OrderDelivery> {
    const [updated] = await db.update(orderDeliveries)
      .set({ dropoffQrTokenId: qrTokenId, updatedAt: new Date() })
      .where(eq(orderDeliveries.orderId, orderId))
      .returning();
    if (!updated) throw new Error(`Delivery not found for order: ${orderId}`);
    return updated;
  }

  // ============================================================================
  // EMPLOYEE CLOCK SESSIONS (inBonaireTeams)
  // ============================================================================
  
  async getActiveClockSession(userId: number): Promise<EmployeeClockSession | undefined> {
    const [session] = await db.select().from(employeeClockSessions)
      .where(and(
        eq(employeeClockSessions.userId, userId),
        eq(employeeClockSessions.isActive, true)
      ))
      .limit(1);
    return session;
  }

  async getActiveClockSessionForBusiness(userId: number, businessId: number): Promise<EmployeeClockSession | undefined> {
    const [session] = await db.select().from(employeeClockSessions)
      .where(and(
        eq(employeeClockSessions.userId, userId),
        eq(employeeClockSessions.businessId, businessId),
        eq(employeeClockSessions.isActive, true)
      ))
      .limit(1);
    return session;
  }

  async getClockSessionsByBusiness(businessId: number, activeOnly: boolean = false): Promise<EmployeeClockSession[]> {
    const conditions = [eq(employeeClockSessions.businessId, businessId)];
    if (activeOnly) {
      conditions.push(eq(employeeClockSessions.isActive, true));
    }
    return await db.select().from(employeeClockSessions)
      .where(and(...conditions))
      .orderBy(desc(employeeClockSessions.clockInTime));
  }

  async createClockSession(session: InsertEmployeeClockSession): Promise<EmployeeClockSession> {
    const [created] = await db.insert(employeeClockSessions).values({
      ...session,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return created;
  }

  async endClockSession(sessionId: number): Promise<EmployeeClockSession> {
    const session = await db.select().from(employeeClockSessions)
      .where(eq(employeeClockSessions.id, sessionId))
      .limit(1);
    
    if (!session[0]) throw new Error(`Clock session not found: ${sessionId}`);
    
    const clockOutTime = new Date();
    const clockInTime = new Date(session[0].clockInTime);
    const totalMinutes = Math.round((clockOutTime.getTime() - clockInTime.getTime()) / 60000);
    
    const [updated] = await db.update(employeeClockSessions)
      .set({ 
        isActive: false, 
        clockOutTime, 
        totalMinutes,
        updatedAt: new Date() 
      })
      .where(eq(employeeClockSessions.id, sessionId))
      .returning();
    return updated;
  }

  async updateClockSession(sessionId: number, updates: Partial<{
    isOnBreak: boolean;
    breakStartTime: Date | null;
    totalBreakMinutes: number;
    clockInTime: Date;
    clockOutTime: Date | null;
    totalMinutes: number | null;
    notes: string | null;
  }>): Promise<EmployeeClockSession> {
    const [updated] = await db.update(employeeClockSessions)
      .set({ 
        ...updates,
        updatedAt: new Date() 
      })
      .where(eq(employeeClockSessions.id, sessionId))
      .returning();
    if (!updated) throw new Error(`Clock session not found: ${sessionId}`);
    return updated;
  }

  async getClockSession(sessionId: number): Promise<EmployeeClockSession | undefined> {
    const [session] = await db.select().from(employeeClockSessions)
      .where(eq(employeeClockSessions.id, sessionId))
      .limit(1);
    return session;
  }

  async getEmployeeByUserId(userId: number): Promise<BusinessEmployee | undefined> {
    const [employee] = await db.select().from(businessEmployees)
      .where(eq(businessEmployees.userId, userId))
      .limit(1);
    return employee;
  }

  async getEmployeesByUserId(userId: number): Promise<BusinessEmployee[]> {
    return await db.select().from(businessEmployees)
      .where(and(eq(businessEmployees.userId, userId), eq(businessEmployees.status, 'ACTIVE')));
  }

  // ============================================================================
  // TIME-OFF REQUESTS
  // ============================================================================

  async getTimeOffRequest(id: number): Promise<TimeOffRequest | undefined> {
    const [request] = await db.select().from(timeOffRequests).where(eq(timeOffRequests.id, id));
    return request;
  }

  async getTimeOffRequests(businessId: number): Promise<TimeOffRequest[]> {
    return db.select().from(timeOffRequests)
      .where(eq(timeOffRequests.businessId, businessId))
      .orderBy(desc(timeOffRequests.createdAt));
  }

  async getTimeOffRequestsByEmployee(employeeId: number): Promise<TimeOffRequest[]> {
    return db.select().from(timeOffRequests)
      .where(eq(timeOffRequests.employeeId, employeeId))
      .orderBy(desc(timeOffRequests.createdAt));
  }

  async createTimeOffRequest(request: InsertTimeOffRequest): Promise<TimeOffRequest> {
    const [created] = await db.insert(timeOffRequests).values(request).returning();
    return created;
  }

  async updateTimeOffRequest(id: number, data: Partial<{ status: string; reviewedBy: number; reviewedAt: Date; reviewNote: string | null }>): Promise<TimeOffRequest> {
    const updatePayload: Record<string, unknown> = {};
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.reviewedBy !== undefined) updatePayload.reviewedBy = data.reviewedBy;
    if (data.reviewedAt !== undefined) updatePayload.reviewedAt = data.reviewedAt;
    if (data.reviewNote !== undefined) updatePayload.reviewNote = data.reviewNote;
    const [updated] = await db.update(timeOffRequests).set(updatePayload).where(eq(timeOffRequests.id, id)).returning();
    if (!updated) throw new Error(`Time-off request not found: ${id}`);
    return updated;
  }

  async getApprovedTimeOffForDate(businessId: number, date: string): Promise<TimeOffRequest[]> {
    return db.select().from(timeOffRequests)
      .where(and(
        eq(timeOffRequests.businessId, businessId),
        eq(timeOffRequests.status, 'APPROVED'),
        sql`${timeOffRequests.startDate} <= ${date}`,
        sql`${timeOffRequests.endDate} >= ${date}`
      ));
  }

  async getApprovedTimeOffForEmployee(employeeId: number): Promise<TimeOffRequest[]> {
    return db.select().from(timeOffRequests)
      .where(and(
        eq(timeOffRequests.employeeId, employeeId),
        eq(timeOffRequests.status, 'APPROVED')
      ));
  }

  // ============================================================================
  // TEAM CHAT MESSAGES
  // ============================================================================

  async getTeamChatMessages(businessId: number, limit: number = 50): Promise<TeamChatMessage[]> {
    return db.select().from(teamChatMessages)
      .where(eq(teamChatMessages.businessId, businessId))
      .orderBy(desc(teamChatMessages.createdAt))
      .limit(limit);
  }

  async createTeamChatMessage(message: InsertTeamChatMessage): Promise<TeamChatMessage> {
    const [created] = await db.insert(teamChatMessages).values(message).returning();
    return created;
  }

  // ============================================================================
  // QR PAYMENT INTENTS (Scan-to-Pay)
  // ============================================================================

  async createQrPaymentIntent(intent: InsertQrPaymentIntent): Promise<QrPaymentIntent> {
    const [created] = await db.insert(qrPaymentIntents).values({
      ...intent,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return created;
  }

  async getQrPaymentIntent(id: number): Promise<QrPaymentIntent | undefined> {
    const [intent] = await db.select().from(qrPaymentIntents)
      .where(eq(qrPaymentIntents.id, id))
      .limit(1);
    return intent;
  }

  async getQrPaymentIntentByCode(qrCode: string): Promise<QrPaymentIntent | undefined> {
    const [intent] = await db.select().from(qrPaymentIntents)
      .where(eq(qrPaymentIntents.qrCode, qrCode))
      .limit(1);
    return intent;
  }

  async getQrPaymentIntentsByBusiness(businessId: number, limit: number = 50): Promise<QrPaymentIntent[]> {
    return await db.select().from(qrPaymentIntents)
      .where(eq(qrPaymentIntents.businessId, businessId))
      .orderBy(desc(qrPaymentIntents.createdAt))
      .limit(limit);
  }

  async updateQrPaymentIntent(id: number, data: Partial<QrPaymentIntent>): Promise<QrPaymentIntent> {
    const [updated] = await db.update(qrPaymentIntents)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(qrPaymentIntents.id, id))
      .returning();
    if (!updated) throw new Error(`QR payment intent not found: ${id}`);
    return updated;
  }

  async completeQrPayment(id: number, payerId: number, paymentMethod: string, transactionId: string): Promise<QrPaymentIntent> {
    const [updated] = await db.update(qrPaymentIntents)
      .set({
        status: 'PAID',
        payerId,
        paymentMethod,
        transactionId,
        paidAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(qrPaymentIntents.id, id))
      .returning();
    if (!updated) throw new Error(`QR payment intent not found: ${id}`);
    return updated;
  }

  async expireQrPaymentIntent(id: number): Promise<QrPaymentIntent> {
    const [updated] = await db.update(qrPaymentIntents)
      .set({ status: 'EXPIRED', updatedAt: new Date() })
      .where(eq(qrPaymentIntents.id, id))
      .returning();
    if (!updated) throw new Error(`QR payment intent not found: ${id}`);
    return updated;
  }

  async cancelQrPaymentIntent(id: number): Promise<QrPaymentIntent> {
    const [updated] = await db.update(qrPaymentIntents)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(eq(qrPaymentIntents.id, id))
      .returning();
    if (!updated) throw new Error(`QR payment intent not found: ${id}`);
    return updated;
  }

  // Set scan session for QR payment - binds payment to specific user
  async setQrPaymentScanSession(intentId: number, userId: number, sessionToken: string): Promise<QrPaymentIntent> {
    const sessionExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minute session
    const [updated] = await db.update(qrPaymentIntents)
      .set({
        scanSessionToken: sessionToken,
        scanSessionUserId: userId,
        scanSessionExpiresAt: sessionExpiresAt,
        updatedAt: new Date()
      })
      .where(eq(qrPaymentIntents.id, intentId))
      .returning();
    if (!updated) throw new Error(`QR payment intent not found: ${intentId}`);
    return updated;
  }

  // Validate scan session for QR payment
  async validateQrPaymentSession(qrCode: string, sessionToken: string, userId: number): Promise<{ valid: boolean; intent?: QrPaymentIntent; error?: string }> {
    const intent = await this.getQrPaymentIntentByCode(qrCode);
    if (!intent) {
      return { valid: false, error: 'QR payment not found' };
    }
    if (intent.status !== 'PENDING') {
      return { valid: false, error: `Payment is ${(intent.status || '').toLowerCase()}` };
    }
    if (!intent.scanSessionToken || !intent.scanSessionUserId) {
      return { valid: false, error: 'No active scan session. Please scan the QR code first.' };
    }
    if (intent.scanSessionToken !== sessionToken) {
      return { valid: false, error: 'Invalid session token' };
    }
    if (intent.scanSessionUserId !== userId) {
      return { valid: false, error: 'Session belongs to a different user' };
    }
    if (intent.scanSessionExpiresAt && new Date(intent.scanSessionExpiresAt) < new Date()) {
      return { valid: false, error: 'Session expired. Please scan the QR code again.' };
    }
    return { valid: true, intent };
  }

  // Atomic wallet debit - uses conditional update to prevent race conditions
  async atomicWalletDebit(userId: number, amount: number): Promise<{ success: boolean; newBalance: string; error?: string }> {
    // Use raw SQL for atomic conditional update
    const result = await pool.query(
      `UPDATE users 
       SET wallet_balance = wallet_balance - $1 
       WHERE id = $2 AND wallet_balance >= $1 
       RETURNING wallet_balance`,
      [amount.toFixed(2), userId]
    );

    if (result.rowCount === 0) {
      // Either user not found or insufficient balance
      const userCheck = await pool.query('SELECT wallet_balance FROM users WHERE id = $1', [userId]);
      if (userCheck.rowCount === 0) {
        return { success: false, newBalance: '0', error: 'User not found' };
      }
      return { success: false, newBalance: userCheck.rows[0].wallet_balance, error: 'Insufficient balance' };
    }

    return { success: true, newBalance: result.rows[0].wallet_balance };
  }

  // ============================================================================
  // PAYMENT POOLS (Open Tabs)
  // ============================================================================

  async createPaymentPool(poolData: InsertPaymentPool): Promise<PaymentPool> {
    const [created] = await db.insert(paymentPools).values({
      ...poolData,
      status: 'OPEN',
      totalAmount: '0.00',
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return created;
  }

  async getPaymentPool(id: number): Promise<PaymentPool | undefined> {
    const [pool] = await db.select().from(paymentPools)
      .where(eq(paymentPools.id, id))
      .limit(1);
    return pool;
  }

  async getActivePoolForUser(userId: number, businessId: number): Promise<PaymentPool | undefined> {
    const [pool] = await db.select().from(paymentPools)
      .where(and(
        eq(paymentPools.ownerUserId, userId),
        eq(paymentPools.businessId, businessId),
        eq(paymentPools.status, 'OPEN')
      ))
      .limit(1);
    return pool;
  }

  async getActivePoolsForBusiness(businessId: number): Promise<PaymentPool[]> {
    return await db.select().from(paymentPools)
      .where(and(
        eq(paymentPools.businessId, businessId),
        eq(paymentPools.status, 'OPEN')
      ))
      .orderBy(desc(paymentPools.createdAt));
  }

  async getPoolsForUser(userId: number): Promise<PaymentPool[]> {
    return await db.select().from(paymentPools)
      .where(eq(paymentPools.ownerUserId, userId))
      .orderBy(desc(paymentPools.createdAt));
  }

  async updatePaymentPool(id: number, data: Partial<PaymentPool>): Promise<PaymentPool> {
    const [updated] = await db.update(paymentPools)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(paymentPools.id, id))
      .returning();
    if (!updated) throw new Error(`Payment pool not found: ${id}`);
    return updated;
  }

  async addOrderToPool(poolId: number, orderId: number): Promise<void> {
    await db.update(orders)
      .set({ poolId: poolId })
      .where(eq(orders.id, orderId));
    await this.updatePoolTotal(poolId);
  }

  async updatePoolTotal(poolId: number): Promise<PaymentPool> {
    // Calculate total from all orders linked to this pool
    const poolOrders = await db.select().from(orders)
      .where(eq(orders.poolId, poolId));
    
    const total = poolOrders.reduce((sum, order) => {
      return sum + parseFloat(order.totalAmount || '0');
    }, 0);

    return await this.updatePaymentPool(poolId, { totalAmount: total.toFixed(2) });
  }

  async closePaymentPool(id: number): Promise<PaymentPool> {
    return await this.updatePaymentPool(id, {
      status: 'CLOSED',
      closedAt: new Date()
    });
  }

  async completePaymentPool(id: number, paymentMethod: string, transactionId: string): Promise<PaymentPool> {
    return await this.updatePaymentPool(id, {
      status: 'PAID',
      paymentMethod,
      transactionId,
      paidAt: new Date(),
      closedAt: new Date()
    });
  }

  async cancelPaymentPool(id: number): Promise<PaymentPool> {
    return await this.updatePaymentPool(id, {
      status: 'CANCELLED',
      closedAt: new Date()
    });
  }

  async getPoolOrders(poolId: number): Promise<any[]> {
    return await db.select().from(orders)
      .where(eq(orders.poolId, poolId))
      .orderBy(desc(orders.createdAt));
  }

  // ==================== MODIFIER GROUPS AND MODIFIERS ====================

  async getModifierGroups(businessId: number): Promise<ModifierGroup[]> {
    return await db.select().from(modifierGroups)
      .where(and(
        eq(modifierGroups.businessId, businessId),
        eq(modifierGroups.isActive, true)
      ))
      .orderBy(modifierGroups.sortOrder);
  }

  async createModifierGroup(data: InsertModifierGroup): Promise<ModifierGroup> {
    const [group] = await db.insert(modifierGroups).values({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return group;
  }

  async updateModifierGroup(id: number, data: Partial<InsertModifierGroup>): Promise<ModifierGroup> {
    const [updated] = await db.update(modifierGroups)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(modifierGroups.id, id))
      .returning();
    if (!updated) throw new Error(`Modifier group not found: ${id}`);
    return updated;
  }

  async deleteModifierGroup(id: number): Promise<void> {
    await db.update(modifierGroups)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(modifierGroups.id, id));
  }

  async getModifiers(groupId: number): Promise<Modifier[]> {
    return await db.select().from(modifiers)
      .where(and(
        eq(modifiers.groupId, groupId),
        eq(modifiers.isActive, true)
      ))
      .orderBy(modifiers.sortOrder);
  }

  async createModifier(data: InsertModifier): Promise<Modifier> {
    const [modifier] = await db.insert(modifiers).values({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return modifier;
  }

  async updateModifier(id: number, data: Partial<InsertModifier>): Promise<Modifier> {
    const [updated] = await db.update(modifiers)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(modifiers.id, id))
      .returning();
    if (!updated) throw new Error(`Modifier not found: ${id}`);
    return updated;
  }

  async deleteModifier(id: number): Promise<void> {
    await db.update(modifiers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(modifiers.id, id));
  }

  async linkModifierGroupToMenuItem(menuItemId: number, modifierGroupId: number, sortOrder: number = 0): Promise<MenuItemModifierGroup> {
    const [link] = await db.insert(menuItemModifierGroups).values({
      menuItemId,
      modifierGroupId,
      sortOrder
    }).returning();
    return link;
  }

  async getMenuItemModifierGroups(menuItemId: number): Promise<any[]> {
    const links = await db.select().from(menuItemModifierGroups)
      .where(eq(menuItemModifierGroups.menuItemId, menuItemId))
      .orderBy(menuItemModifierGroups.sortOrder);
    
    const result = [];
    for (const link of links) {
      const [group] = await db.select().from(modifierGroups)
        .where(eq(modifierGroups.id, link.modifierGroupId));
      if (group && group.isActive) {
        const groupModifiers = await this.getModifiers(group.id);
        result.push({ ...group, modifiers: groupModifiers });
      }
    }
    return result;
  }

  async unlinkModifierGroupFromMenuItem(menuItemId: number, groupId: number): Promise<void> {
    await db.delete(menuItemModifierGroups)
      .where(and(
        eq(menuItemModifierGroups.menuItemId, menuItemId),
        eq(menuItemModifierGroups.modifierGroupId, groupId)
      ));
  }

  // ==================== HELD/PARKED ORDERS ====================

  async getHeldOrders(businessId: number): Promise<HeldOrder[]> {
    return await db.select().from(heldOrders)
      .where(and(
        eq(heldOrders.businessId, businessId),
        eq(heldOrders.status, 'PARKED')
      ))
      .orderBy(desc(heldOrders.createdAt));
  }

  async createHeldOrder(data: InsertHeldOrder): Promise<HeldOrder> {
    const [order] = await db.insert(heldOrders).values({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    return order;
  }

  async resumeHeldOrder(id: number): Promise<HeldOrder> {
    const [updated] = await db.update(heldOrders)
      .set({ 
        status: 'RESUMED',
        resumedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(heldOrders.id, id))
      .returning();
    if (!updated) throw new Error(`Held order not found: ${id}`);
    return updated;
  }

  async cancelHeldOrder(id: number): Promise<void> {
    await db.update(heldOrders)
      .set({ 
        status: 'CANCELLED',
        cancelledAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(heldOrders.id, id));
  }

  // Promo Codes methods
  async getPromoCodeByCode(code: string): Promise<PromoCode | undefined> {
    const [promoCode] = await db.select().from(promoCodes).where(eq(promoCodes.code, code.toUpperCase()));
    return promoCode;
  }

  async getPromoCodeById(id: number): Promise<PromoCode | undefined> {
    const [promoCode] = await db.select().from(promoCodes).where(eq(promoCodes.id, id));
    return promoCode;
  }

  async getPromoCodesByBusiness(businessId: number): Promise<PromoCode[]> {
    return await db.select().from(promoCodes).where(eq(promoCodes.businessId, businessId));
  }

  async createPromoCode(promoCode: InsertPromoCode): Promise<PromoCode> {
    const [created] = await db.insert(promoCodes).values({
      ...promoCode,
      code: promoCode.code.toUpperCase()
    }).returning();
    return created;
  }

  async updatePromoCode(id: number, data: Partial<InsertPromoCode>): Promise<PromoCode> {
    const [updated] = await db.update(promoCodes)
      .set({
        ...data,
        code: data.code ? data.code.toUpperCase() : undefined,
        updatedAt: new Date()
      })
      .where(eq(promoCodes.id, id))
      .returning();
    if (!updated) throw new Error(`Promo code not found: ${id}`);
    return updated;
  }

  async incrementPromoCodeUsage(id: number): Promise<void> {
    await db.execute(sql`
      UPDATE promo_codes 
      SET usage_count = COALESCE(usage_count, 0) + 1, updated_at = NOW()
      WHERE id = ${id}
    `);
  }

  async deletePromoCode(id: number): Promise<void> {
    await db.delete(promoCodes).where(eq(promoCodes.id, id));
  }

  async getPromoCodeUserUsageCount(promoCodeId: number, userId: number): Promise<number> {
    const result = await db.select({ count: sql<number>`COUNT(*)::int` })
      .from(promoCodeUsage)
      .where(and(
        eq(promoCodeUsage.promoCodeId, promoCodeId),
        eq(promoCodeUsage.userId, userId)
      ));
    return result[0]?.count || 0;
  }

  async recordPromoCodeUsage(usage: InsertPromoCodeUsage): Promise<PromoCodeUsage> {
    const [created] = await db.insert(promoCodeUsage).values(usage).returning();
    return created;
  }

  // Saved Carts methods
  async getSavedCartsByUser(userId: number): Promise<SavedCart[]> {
    return db.select().from(savedCarts).where(eq(savedCarts.userId, userId)).orderBy(desc(savedCarts.createdAt));
  }

  async getSavedCartById(id: number): Promise<SavedCart | undefined> {
    const [cart] = await db.select().from(savedCarts).where(eq(savedCarts.id, id));
    return cart;
  }

  async createSavedCart(cart: InsertSavedCart): Promise<SavedCart> {
    const [created] = await db.insert(savedCarts).values(cart).returning();
    return created;
  }

  async updateSavedCart(id: number, data: Partial<InsertSavedCart>): Promise<SavedCart> {
    const [updated] = await db.update(savedCarts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(savedCarts.id, id))
      .returning();
    return updated;
  }

  async deleteSavedCart(id: number): Promise<void> {
    await db.delete(savedCarts).where(eq(savedCarts.id, id));
  }

  // Product Category methods for DatabaseStorage
  async getProductCategories(businessId: number): Promise<ProductCategory[]> {
    return db.select().from(productCategories)
      .where(eq(productCategories.businessId, businessId))
      .orderBy(productCategories.displayOrder);
  }

  async createProductCategory(category: InsertProductCategory): Promise<ProductCategory> {
    const [created] = await db.insert(productCategories).values(category).returning();
    return created;
  }

  async updateProductCategory(categoryId: number, businessId: number, data: Partial<InsertProductCategory>): Promise<ProductCategory | undefined> {
    const [updated] = await db.update(productCategories)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(productCategories.id, categoryId), eq(productCategories.businessId, businessId)))
      .returning();
    return updated || undefined;
  }

  async deleteProductCategory(categoryId: number, businessId: number): Promise<boolean> {
    const result = await db.delete(productCategories)
      .where(and(eq(productCategories.id, categoryId), eq(productCategories.businessId, businessId)));
    return true;
  }

  async clearProductCategoryAssignments(categoryId: number, businessId: number): Promise<void> {
    await db.update(products)
      .set({ productCategoryId: null })
      .where(and(eq(products.businessId, businessId), eq(products.productCategoryId, categoryId)));
  }

  async updateProductCategoryAssignment(productId: number, categoryId: number | null): Promise<Product | undefined> {
    const [updated] = await db.update(products)
      .set({ productCategoryId: categoryId })
      .where(eq(products.id, productId))
      .returning();
    return updated || undefined;
  }

  async getProducts(businessId: number): Promise<Product[]> {
    return db.select().from(products)
      .where(eq(products.businessId, businessId))
      .orderBy(products.displayOrder);
  }

  async getProductsByCategory(businessId: number, category: string): Promise<Product[]> {
    return db.select().from(products)
      .where(and(eq(products.businessId, businessId), eq(products.category, category)))
      .orderBy(products.displayOrder);
  }

  async getProduct(businessId: number, productId: number): Promise<Product | undefined> {
    const [product] = await db.select().from(products)
      .where(and(eq(products.id, productId), eq(products.businessId, businessId)));
    return product || undefined;
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const [created] = await db.insert(products).values(product).returning();
    return created;
  }

  async updateProduct(id: number, data: Partial<InsertProduct>): Promise<Product> {
    const [updated] = await db.update(products)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return updated;
  }

  async deleteProduct(businessId: number, productId: number): Promise<boolean> {
    await db.delete(products)
      .where(and(eq(products.id, productId), eq(products.businessId, businessId)));
    return true;
  }

  async getInventoryItems(businessId: number): Promise<InventoryItem[]> {
    return db.select().from(inventoryItems)
      .where(eq(inventoryItems.businessId, businessId));
  }

  async getInventoryItem(businessId: number, itemId: number): Promise<InventoryItem | undefined> {
    const [item] = await db.select().from(inventoryItems)
      .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.businessId, businessId)));
    return item || undefined;
  }

  async createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    const [created] = await db.insert(inventoryItems).values(item).returning();
    return created;
  }

  async updateInventoryItem(id: number, data: Partial<InsertInventoryItem>): Promise<InventoryItem> {
    const [updated] = await db.update(inventoryItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(inventoryItems.id, id))
      .returning();
    if (!updated) throw new Error(`Inventory item not found: ${id}`);
    return updated;
  }

  async deleteInventoryItem(businessId: number, itemId: number): Promise<boolean> {
    await db.delete(inventoryItems)
      .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.businessId, businessId)));
    return true;
  }

  async getInventoryTransactions(businessId: number, itemId: number): Promise<InventoryTransaction[]> {
    return db.select().from(inventoryTransactions)
      .where(and(
        eq(inventoryTransactions.businessId, businessId),
        eq(inventoryTransactions.itemId, itemId)
      ));
  }

  async getInventoryTransactionsByBusiness(businessId: number, since?: Date): Promise<InventoryTransaction[]> {
    if (since) {
      return db.select().from(inventoryTransactions)
        .where(and(
          eq(inventoryTransactions.businessId, businessId),
          gte(sql`COALESCE(${inventoryTransactions.transactionDate}, ${inventoryTransactions.createdAt})`, since)
        ));
    }
    return db.select().from(inventoryTransactions)
      .where(eq(inventoryTransactions.businessId, businessId));
  }

  async createInventoryTransaction(transaction: InsertInventoryTransaction): Promise<InventoryTransaction> {
    const [created] = await db.insert(inventoryTransactions).values(transaction).returning();
    return created;
  }

  async getWalletBalances(limit?: number, offset?: number): Promise<any[]> {
    let query = db.select({
      userId: users.id,
      username: users.username,
      walletBalance: users.walletBalance
    })
    .from(users)
    .where(sql`CAST(${users.walletBalance} AS DECIMAL) > 0`)
    .orderBy(desc(users.walletBalance));

    if (limit) query = query.limit(limit) as any;
    if (offset) query = query.offset(offset) as any;

    return query;
  }

  async getRecentTransactions(limit: number = 50): Promise<any[]> {
    return await db.select({
      id: walletTransactions.id,
      userId: walletTransactions.userId,
      amount: walletTransactions.amount,
      type: walletTransactions.type,
      description: walletTransactions.description,
      balanceBefore: walletTransactions.balanceBefore,
      balanceAfter: walletTransactions.balanceAfter,
      createdAt: walletTransactions.createdAt,
      username: users.username
    })
    .from(walletTransactions)
    .leftJoin(users, eq(walletTransactions.userId, users.id))
    .orderBy(desc(walletTransactions.createdAt))
    .limit(limit);
  }

  async getActivityLog(limit: number = 100, offset: number = 0): Promise<any[]> {
    return await db.select().from(adminActivityLog)
      .orderBy(desc(adminActivityLog.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getUserChallengeParticipations(userId: number): Promise<ChallengeParticipation[]> {
    return await db.select().from(challengeParticipations)
      .where(eq(challengeParticipations.userId, userId))
      .orderBy(desc(challengeParticipations.createdAt));
  }

  async getUserByAuthProviderId(authProviderId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.authProviderId, authProviderId)).limit(1);
    return user || undefined;
  }

  async getSupportStats(): Promise<any> {
    const allTickets = await db.select().from(supportTickets);

    const open = allTickets.filter(t => t.status === 'OPEN').length;
    const resolved = allTickets.filter(t => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
    const pending = allTickets.filter(t => t.status === 'IN_PROGRESS' || t.status === 'PENDING').length;

    const resolvedTickets = allTickets.filter(t => (t.status === 'RESOLVED' || t.status === 'CLOSED') && t.updatedAt);
    const avgResponseTime = resolvedTickets.length > 0
      ? resolvedTickets.reduce((acc, t) => {
          const diff = new Date(t.updatedAt!).getTime() - new Date(t.createdAt!).getTime();
          return acc + diff;
        }, 0) / resolvedTickets.length
      : 0;

    return {
      open,
      resolved,
      pending,
      avgResponseTimeMs: avgResponseTime,
      total: allTickets.length
    };
  }

  async getStaffMemberByUserId(userId: number): Promise<BusinessStaff | undefined> {
    const employees = await db.select().from(businessEmployees)
      .where(eq(businessEmployees.userId, userId))
      .limit(1);
    if (employees.length > 0) {
      const emp = employees[0];
      const [staff] = await db.select().from(businessStaff)
        .where(and(
          eq(businessStaff.businessId, emp.businessId),
          eq(businessStaff.name, emp.position)
        ))
        .limit(1);
      if (staff) return staff;
      return { id: emp.id, businessId: emp.businessId, name: emp.position, email: null, phone: null, isActive: emp.status === 'ACTIVE', createdAt: emp.createdAt } as BusinessStaff;
    }
    return undefined;
  }

  async getShoppingCartItems(userId: number): Promise<ShoppingCartItem[]> {
    return this.getShoppingCartByUser(userId);
  }

  async getShoppingCartItemsByBusiness(userId: number, businessId: number): Promise<ShoppingCartItem[]> {
    return await db.select().from(shoppingCartItems)
      .where(and(
        eq(shoppingCartItems.userId, userId),
        eq(shoppingCartItems.businessId, businessId)
      ));
  }

  async getShoppingCartItem(id: number): Promise<ShoppingCartItem | undefined> {
    const [item] = await db.select().from(shoppingCartItems).where(eq(shoppingCartItems.id, id));
    return item || undefined;
  }

  async clearUserCart(userId: number): Promise<void> {
    return this.clearCart(userId);
  }

  async getUserActiveSessions(userId: number): Promise<UserSession[]> {
    return this.getUserSessions(userId);
  }

  async getUserSessionByToken(token: string): Promise<UserSession | undefined> {
    const [session] = await db.select().from(userSessions).where(eq(userSessions.token, token));
    return session || undefined;
  }

  async revokeUserSession(id: number): Promise<void> {
    return this.deleteUserSession(id);
  }

  async revokeAllUserSessions(userId: number): Promise<void> {
    return this.deleteUserSessions(userId);
  }

  async updateCartItemQuantity(id: number, quantity: number): Promise<ShoppingCartItem> {
    return this.updateCartItem(id, { quantity });
  }

  async getUserFavorites(userId: number): Promise<Favorite[]> {
    return this.getFavoritesByUser(userId);
  }

  async getVibesByBusiness(businessId: number): Promise<any[]> {
    const businessReviews = await this.getReviewsByBusiness(businessId);
    return businessReviews.map(r => ({
      id: r.id,
      userId: r.userId,
      businessId: r.businessId,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt
    }));
  }

  async getBusinessMedia(id: number): Promise<BusinessMedia | undefined> {
    const [media] = await db.select().from(businessMedia).where(eq(businessMedia.id, id)).limit(1);
    return media;
  }

  async getPlatformAnalytics(startDate: Date, endDate: Date): Promise<PlatformAnalytic[]> {
    return await db.select().from(platformAnalytics)
      .where(and(gte(platformAnalytics.date, startDate), lte(platformAnalytics.date, endDate)))
      .orderBy(platformAnalytics.date) as any[];
  }

  async getLatestPlatformAnalytics(): Promise<PlatformAnalytic | undefined> {
    const [latest] = await db.select().from(platformAnalytics)
      .orderBy(desc(platformAnalytics.date)).limit(1);
    return latest as any;
  }

  async createPlatformAnalytics(analytics: InsertPlatformAnalytic): Promise<PlatformAnalytic> {
    const [created] = await db.insert(platformAnalytics).values(analytics).returning();
    return created as any;
  }

  async createPaymentAnalytics(analytics: InsertPaymentAnalytic): Promise<PaymentAnalytic> {
    const [created] = await db.insert(paymentAnalytics).values(analytics).returning();
    return created as any;
  }

  async getDisputeReport(startDate: Date, endDate: Date): Promise<any> {
    const allPayments = await db.select().from(payments)
      .where(and(
        gte(payments.createdAt, startDate),
        lte(payments.createdAt, endDate)
      ));

    const disputed = allPayments.filter(p => p.isDisputed === true);
    const resolved = disputed.filter(p => p.disputeResolvedAt !== null);
    const refunded = allPayments.filter(p => p.status === 'REFUNDED');
    const amountDisputed = disputed.reduce((sum, p) => sum + parseFloat(String(p.amount || '0')), 0);
    const amountRefunded = refunded.reduce((sum, p) => sum + parseFloat(String(p.amount || '0')), 0);

    return {
      period: { start: startDate, end: endDate },
      totalDisputes: disputed.length,
      resolvedDisputes: resolved.length,
      disputeRate: allPayments.length > 0 ? (disputed.length / allPayments.length) * 100 : 0,
      amountDisputed: Math.round(amountDisputed * 100) / 100,
      amountRefunded: Math.round(amountRefunded * 100) / 100,
      disputes: disputed.map(d => ({
        id: d.id,
        amount: d.amount,
        status: d.disputeResolvedAt ? 'resolved' : (d.disputeStatus || 'open'),
        reason: d.disputeReason,
        createdAt: d.createdAt,
        resolvedAt: d.disputeResolvedAt,
        orderId: d.orderId,
      }))
    };
  }

  async getBestsellersReport(startDate: Date, endDate: Date): Promise<any> {
    return { period: { start: startDate, end: endDate }, items: [] };
  }

  async getTrendingProductsReport(limit: number = 20): Promise<any> {
    return { limit, items: [] };
  }

  async getMerchantPerformanceReport(startDate: Date, endDate: Date, limit: number = 20): Promise<any> {
    return { period: { start: startDate, end: endDate }, merchants: [] };
  }

  async getLatestPaymentAnalytics(): Promise<PaymentAnalytic | undefined> {
    const [latest] = await db.select().from(paymentAnalytics)
      .orderBy(desc(paymentAnalytics.date)).limit(1);
    return latest as any;
  }

  async getPaymentAnalytics(startDate: Date, endDate: Date): Promise<PaymentAnalytic[]> {
    return await db.select().from(paymentAnalytics)
      .where(and(gte(paymentAnalytics.date, startDate), lte(paymentAnalytics.date, endDate)))
      .orderBy(paymentAnalytics.date) as any[];
  }

  async getPaymentMethodBreakdown(): Promise<any> {
    return { methods: [] };
  }

  async getSubscriptionRevenue(year: number): Promise<any> {
    return { year, revenue: [] };
  }

  async getTransactionReport(startDate: Date, endDate: Date): Promise<any> {
    return { period: { start: startDate, end: endDate }, transactions: [] };
  }

  async requestAccountDeletion(request: InsertAccountDeletionRequest): Promise<AccountDeletionRequest> {
    const [created] = await db.insert(accountDeletionRequests).values(request as any).returning();
    return created as any;
  }

  // Poster Generation Usage methods
  async getPosterUsage(userId: number, monthYear: string): Promise<PosterGenerationUsage | undefined> {
    const [usage] = await db.select().from(posterGenerationUsage)
      .where(and(eq(posterGenerationUsage.userId, userId), eq(posterGenerationUsage.monthYear, monthYear)));
    return usage || undefined;
  }

  async upsertPosterUsage(userId: number, monthYear: string, data: Partial<PosterGenerationUsage>): Promise<PosterGenerationUsage> {
    const [result] = await db.insert(posterGenerationUsage).values({
      userId,
      monthYear,
      generationsUsed: data.generationsUsed ?? 0,
      paidGenerations: data.paidGenerations ?? 0,
      totalGenerationCost: data.totalGenerationCost ?? '0.00',
    })
    .onConflictDoUpdate({
      target: [posterGenerationUsage.userId, posterGenerationUsage.monthYear],
      set: {
        generationsUsed: sql`COALESCE(${data.generationsUsed ?? null}, ${posterGenerationUsage.generationsUsed})`,
        paidGenerations: sql`COALESCE(${data.paidGenerations ?? null}, ${posterGenerationUsage.paidGenerations})`,
        totalGenerationCost: sql`COALESCE(${data.totalGenerationCost ?? null}, ${posterGenerationUsage.totalGenerationCost})`,
      },
    })
    .returning();
    return result;
  }

  async getPlatformPosterStats(monthYear: string): Promise<{ totalGenerations: number; paidGenerations: number; totalRevenue: number; uniqueUsers: number }> {
    const records = await db.select().from(posterGenerationUsage)
      .where(eq(posterGenerationUsage.monthYear, monthYear));
    const totalGenerations = records.reduce((s, r) => s + r.generationsUsed, 0);
    const paidGenerations = records.reduce((s, r) => s + r.paidGenerations, 0);
    const totalRevenue = records.reduce((s, r) => s + parseFloat(r.totalGenerationCost || '0'), 0);
    return { totalGenerations, paidGenerations, totalRevenue, uniqueUsers: records.length };
  }

  async getAllPosterUsageForMonth(monthYear: string): Promise<PosterGenerationUsage[]> {
    return await db.select().from(posterGenerationUsage)
      .where(eq(posterGenerationUsage.monthYear, monthYear));
  }

  async getPosterSettings(): Promise<PosterGenerationSettings> {
    const [settings] = await db.select().from(posterGenerationSettings).limit(1);
    if (settings) return settings;
    const [created] = await db.insert(posterGenerationSettings).values({
      freeMonthlyLimit: 15,
      pricePerGeneration: '0.20',
      maxSafetyLimit: 200,
    }).returning();
    return created;
  }

  async updatePosterSettings(data: Partial<PosterGenerationSettings>): Promise<PosterGenerationSettings> {
    const current = await this.getPosterSettings();
    const [updated] = await db.update(posterGenerationSettings)
      .set({
        freeMonthlyLimit: data.freeMonthlyLimit ?? current.freeMonthlyLimit,
        pricePerGeneration: data.pricePerGeneration ?? current.pricePerGeneration,
        maxSafetyLimit: data.maxSafetyLimit ?? current.maxSafetyLimit,
        updatedAt: new Date(),
      })
      .where(eq(posterGenerationSettings.id, current.id))
      .returning();
    return updated;
  }

  async createPosReturn(data: InsertPosReturn): Promise<PosReturn> {
    const [created] = await db.insert(posReturns).values(data).returning();
    return created;
  }

  async getPosReturnsByBusiness(businessId: number): Promise<PosReturn[]> {
    return await db.select().from(posReturns)
      .where(eq(posReturns.businessId, businessId))
      .orderBy(desc(posReturns.createdAt));
  }

  async getPosReturnsByOrderId(originalOrderId: number): Promise<PosReturn[]> {
    return await db.select().from(posReturns)
      .where(eq(posReturns.originalOrderId, originalOrderId))
      .orderBy(desc(posReturns.createdAt));
  }

  async getPosReturn(id: number): Promise<PosReturn | undefined> {
    const [result] = await db.select().from(posReturns).where(eq(posReturns.id, id));
    return result;
  }

  async createStoreCredit(data: InsertStoreCredit): Promise<StoreCredit> {
    const [created] = await db.insert(storeCredits).values(data).returning();
    return created;
  }

  async getStoreCreditsByUser(businessId: number, userId: number): Promise<StoreCredit[]> {
    return await db.select().from(storeCredits)
      .where(and(eq(storeCredits.businessId, businessId), eq(storeCredits.userId, userId)))
      .orderBy(desc(storeCredits.createdAt));
  }

  async getStoreCreditBalance(businessId: number, userId: number): Promise<number> {
    const credits = await this.getStoreCreditsByUser(businessId, userId);
    return credits.reduce((sum, c) => {
      const available = parseFloat(c.amount) - parseFloat(c.usedAmount || '0');
      return sum + Math.max(0, available);
    }, 0);
  }

  async createPurchaseOrder(data: InsertPurchaseOrder): Promise<PurchaseOrder> {
    const [created] = await db.insert(purchaseOrders).values(data).returning();
    return created;
  }

  async getPurchaseOrdersByBusiness(businessId: number): Promise<PurchaseOrder[]> {
    return await db.select().from(purchaseOrders)
      .where(eq(purchaseOrders.businessId, businessId))
      .orderBy(desc(purchaseOrders.createdAt));
  }

  async getPurchaseOrder(id: number): Promise<PurchaseOrder | undefined> {
    const [result] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id));
    return result;
  }

  async updatePurchaseOrder(id: number, data: Partial<InsertPurchaseOrder>): Promise<PurchaseOrder> {
    const [updated] = await db.update(purchaseOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(purchaseOrders.id, id))
      .returning();
    return updated;
  }

  async createPurchaseOrderItem(data: InsertPurchaseOrderItem): Promise<PurchaseOrderItem> {
    const [created] = await db.insert(purchaseOrderItems).values(data).returning();
    return created;
  }

  async getPurchaseOrderItems(poId: number): Promise<PurchaseOrderItem[]> {
    return await db.select().from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, poId));
  }

  async updatePurchaseOrderItem(id: number, data: Partial<InsertPurchaseOrderItem>): Promise<PurchaseOrderItem> {
    const [updated] = await db.update(purchaseOrderItems)
      .set(data)
      .where(eq(purchaseOrderItems.id, id))
      .returning();
    return updated;
  }

  async receivePurchaseOrder(poId: number, receivedItems: { itemId: number; receivedQty: number }[]): Promise<PurchaseOrder> {
    const po = await this.getPurchaseOrder(poId);
    if (!po) throw new Error('Purchase order not found');

    for (const ri of receivedItems) {
      const [existingItem] = await db.select().from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.id, ri.itemId));
      if (!existingItem) continue;

      const previousReceived = existingItem.receivedQuantity || 0;
      const delta = ri.receivedQty - previousReceived;

      await db.update(purchaseOrderItems)
        .set({ receivedQuantity: ri.receivedQty })
        .where(and(
          eq(purchaseOrderItems.purchaseOrderId, poId),
          eq(purchaseOrderItems.id, ri.itemId)
        ));

      if (delta > 0) {
        const invItem = await this.getInventoryItem(po.businessId, existingItem.inventoryItemId);
        if (invItem) {
          const newStock = (invItem.currentStock || 0) + delta;
          await this.updateInventoryItem(existingItem.inventoryItemId, { currentStock: newStock });
        }
      }
    }

    const allItems = await this.getPurchaseOrderItems(poId);
    const allReceived = allItems.every(i => (i.receivedQuantity || 0) >= i.quantity);
    const someReceived = allItems.some(i => (i.receivedQuantity || 0) > 0);

    const newStatus = allReceived ? 'RECEIVED' : (someReceived ? 'PARTIAL' : po.status);
    const [updated] = await db.update(purchaseOrders)
      .set({
        status: newStatus as any,
        receivedAt: allReceived ? new Date() : po.receivedAt,
        updatedAt: new Date()
      })
      .where(eq(purchaseOrders.id, poId))
      .returning();
    return updated;
  }

  // ─── CRP (Loyalty Program) Methods ───

  async getLoyaltyProgram(businessId: number): Promise<LoyaltyProgram | undefined> {
    const [program] = await db.select().from(loyaltyPrograms).where(eq(loyaltyPrograms.businessId, businessId));
    return program;
  }

  async upsertLoyaltyProgram(data: InsertLoyaltyProgram): Promise<LoyaltyProgram> {
    const existing = await this.getLoyaltyProgram(data.businessId);
    if (existing) {
      const [updated] = await db.update(loyaltyPrograms)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(loyaltyPrograms.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(loyaltyPrograms).values(data).returning();
    return created;
  }

  async getCustomerLoyalty(userId: number, businessId: number): Promise<CustomerLoyalty | undefined> {
    const [record] = await db.select().from(customerLoyalty)
      .where(and(eq(customerLoyalty.userId, userId), eq(customerLoyalty.businessId, businessId)));
    return record;
  }

  async getCustomerLoyaltiesByUser(userId: number): Promise<CustomerLoyalty[]> {
    return db.select().from(customerLoyalty).where(eq(customerLoyalty.userId, userId));
  }

  async getCustomerLoyaltiesByBusiness(businessId: number): Promise<CustomerLoyalty[]> {
    return db.select().from(customerLoyalty).where(eq(customerLoyalty.businessId, businessId)).orderBy(desc(customerLoyalty.totalPointsEarned));
  }

  async upsertCustomerLoyalty(data: InsertCustomerLoyalty): Promise<CustomerLoyalty> {
    const existing = await this.getCustomerLoyalty(data.userId, data.businessId);
    if (existing) {
      const [updated] = await db.update(customerLoyalty)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(customerLoyalty.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(customerLoyalty).values(data).returning();
    return created;
  }

  async awardLoyaltyPoints(userId: number, businessId: number, orderAmount: number): Promise<{ pointsAwarded: number; punchAwarded: boolean; newTier?: string } | null> {
    const program = await this.getLoyaltyProgram(businessId);
    if (!program || !program.enabled) return null;

    let existing = await this.getCustomerLoyalty(userId, businessId);
    if (!existing) {
      existing = await this.upsertCustomerLoyalty({ userId, businessId, points: 0, totalPointsEarned: 0, tier: 'BRONZE', punchCount: 0, totalPunches: 0 });
    }

    let pointsAwarded = 0;
    let punchAwarded = false;
    let newTier: string | undefined;

    if (program.programType === 'POINTS' || program.programType === 'BOTH') {
      pointsAwarded = Math.floor(orderAmount * program.pointsPerDollar);
      const newPoints = existing.points + pointsAwarded;
      const newTotalEarned = existing.totalPointsEarned + pointsAwarded;

      let tier: 'BRONZE' | 'SILVER' | 'GOLD' = 'BRONZE';
      const tiers = program.tiers as any;
      if (tiers) {
        if (tiers.gold && newTotalEarned >= tiers.gold.minPoints) tier = 'GOLD';
        else if (tiers.silver && newTotalEarned >= tiers.silver.minPoints) tier = 'SILVER';
      }
      if (tier !== existing.tier) newTier = tier;

      await db.update(customerLoyalty)
        .set({ points: newPoints, totalPointsEarned: newTotalEarned, tier, updatedAt: new Date() })
        .where(eq(customerLoyalty.id, existing.id));
    }

    if (program.programType === 'PUNCH_CARD' || program.programType === 'BOTH') {
      const punchConfig = program.punchCardConfig as any;
      if (punchConfig?.enabled) {
        const newPunchCount = existing.punchCount + 1;
        const newTotalPunches = existing.totalPunches + 1;
        punchAwarded = true;

        if (newPunchCount >= punchConfig.punchesRequired) {
          await db.update(customerLoyalty)
            .set({ punchCount: 0, totalPunches: newTotalPunches, updatedAt: new Date() })
            .where(eq(customerLoyalty.id, existing.id));

          await this.createRewardRedemption({
            userId,
            businessId,
            rewardType: (punchConfig.rewardType || 'DISCOUNT_PERCENT') as any,
            rewardValue: String(punchConfig.rewardValue || 0),
            rewardLabel: punchConfig.rewardDescription || 'Punch card reward',
            pointsCost: 0,
            isPunchReward: true,
            status: 'PENDING',
          });
        } else {
          await db.update(customerLoyalty)
            .set({ punchCount: newPunchCount, totalPunches: newTotalPunches, updatedAt: new Date() })
            .where(eq(customerLoyalty.id, existing.id));
        }
      }
    }

    return { pointsAwarded, punchAwarded, newTier };
  }

  async createRewardRedemption(data: InsertRewardRedemption): Promise<RewardRedemption> {
    const [created] = await db.insert(rewardRedemptions).values(data).returning();
    return created;
  }

  async getRewardRedemptionsByBusiness(businessId: number): Promise<RewardRedemption[]> {
    return db.select().from(rewardRedemptions).where(eq(rewardRedemptions.businessId, businessId)).orderBy(desc(rewardRedemptions.createdAt));
  }

  async getRewardRedemptionsByUser(userId: number, businessId?: number): Promise<RewardRedemption[]> {
    if (businessId) {
      return db.select().from(rewardRedemptions)
        .where(and(eq(rewardRedemptions.userId, userId), eq(rewardRedemptions.businessId, businessId)))
        .orderBy(desc(rewardRedemptions.createdAt));
    }
    return db.select().from(rewardRedemptions).where(eq(rewardRedemptions.userId, userId)).orderBy(desc(rewardRedemptions.createdAt));
  }

  async getLoyaltyDashboard(businessId: number): Promise<{ memberCount: number; totalPointsIssued: number; totalRedemptions: number; topCustomers: any[] }> {
    const members = await this.getCustomerLoyaltiesByBusiness(businessId);
    const redemptions = await this.getRewardRedemptionsByBusiness(businessId);

    const memberCount = members.length;
    const totalPointsIssued = members.reduce((sum, m) => sum + m.totalPointsEarned, 0);
    const totalRedemptions = redemptions.filter(r => r.status === 'APPLIED').length;

    const topCustomers = [];
    for (const member of members.slice(0, 10)) {
      const user = await this.getUser(member.userId);
      topCustomers.push({
        userId: member.userId,
        username: user?.username || 'Unknown',
        fullName: user?.fullName || user?.displayName || '',
        points: member.points,
        totalPointsEarned: member.totalPointsEarned,
        tier: member.tier,
        punchCount: member.punchCount,
      });
    }

    return { memberCount, totalPointsIssued, totalRedemptions, topCustomers };
  }

  async verifyUserEmail(userId: number): Promise<User> {
    const [updated] = await db.update(users)
      .set({ emailVerified: true, verificationToken: null, verificationTokenExpiry: null })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) throw new Error(`User not found: ${userId}`);
    return updated;
  }

  async regenerateVerificationToken(userId: number): Promise<string | null> {
    const user = await this.getUser(userId);
    if (!user) throw new Error(`User not found: ${userId}`);
    const token = crypto.randomBytes(32).toString('hex');
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 24);
    await db.update(users)
      .set({ verificationToken: token, verificationTokenExpiry: expiry })
      .where(eq(users.id, userId));
    return token;
  }

  async verifyUserByToken(token: string): Promise<User | null> {
    const [user] = await db.select().from(users)
      .where(and(eq(users.verificationToken, token), gt(users.verificationTokenExpiry, new Date())));
    if (!user) return null;
    const [updated] = await db.update(users)
      .set({ emailVerified: true, verificationToken: null, verificationTokenExpiry: null })
      .where(eq(users.id, user.id))
      .returning();
    return updated || null;
  }
  async cancelAccountDeletionRequest(userId: number): Promise<void> {
    await db.delete(accountDeletionRequests).where(eq(accountDeletionRequests.userId, userId));
  }

  async completeAccountDeletion(userId: number): Promise<void> {
    await db.delete(accountDeletionRequests).where(eq(accountDeletionRequests.userId, userId));
    await db.update(users).set({ isActive: false } as any).where(eq(users.id, userId));
  }

  async getSavedEvent(id: number): Promise<SavedEvent | undefined> {
    const [event] = await db.select().from(savedEvents).where(eq(savedEvents.id, id));
    return event;
  }

  async updateSavedEvent(id: number, data: Partial<InsertSavedEvent>): Promise<SavedEvent> {
    const [updated] = await db.update(savedEvents).set(data).where(eq(savedEvents.id, id)).returning();
    if (!updated) throw new Error(`Saved event not found: ${id}`);
    return updated;
  }

  async updateUserFile(id: number, data: Partial<InsertUserFile>): Promise<UserFile> {
    const [updated] = await db.update(userFiles).set(data).where(eq(userFiles.id, id)).returning();
    if (!updated) throw new Error(`User file not found: ${id}`);
    return updated;
  }

  async uploadFile(filePath: string, buffer: Buffer, contentType?: string): Promise<string> {
    const { uploadFile: cloudUpload } = await import('./cloud-storage');
    return cloudUpload(filePath, buffer, contentType);
  }

  async logSecurityEvent(event: { type: string; userId?: number; details?: string; ipAddress?: string; severity?: string }): Promise<void> {
    try {
      await db.insert(securityAuditLogs).values({
        eventType: event.type,
        userId: event.userId || null,
        details: event.details || null,
        ipAddress: event.ipAddress || null,
        severity: event.severity || 'info',
      } as any);
    } catch (e) {
      logger.warn('Failed to log security event', { event, error: e });
    }
  }

  async getOrdersByBusiness(businessId: number): Promise<any[]> {
    return db.select().from(newOrders).where(eq(newOrders.businessId, businessId)).orderBy(desc(newOrders.createdAt));
  }

  async getOrdersByCustomer(userId: number): Promise<any[]> {
    return db.select().from(newOrders).where(eq(newOrders.userId, userId)).orderBy(desc(newOrders.createdAt));
  }

  async getOrdersCountByBusiness(businessId: number): Promise<number> {
    const [result] = await db.select({ count: count() }).from(newOrders).where(eq(newOrders.businessId, businessId));
    return result?.count || 0;
  }

  async getPayment(id: number): Promise<any | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async getPaymentByOrderId(orderId: number): Promise<any | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.orderId, orderId));
    return payment;
  }

  async getPaymentsByBusiness(businessId: number): Promise<any[]> {
    const businessOrders = await db.select({ id: newOrders.id }).from(newOrders).where(eq(newOrders.businessId, businessId));
    const orderIds = businessOrders.map(o => o.id);
    if (orderIds.length === 0) return [];
    return db.select().from(payments).where(inArray(payments.orderId, orderIds)).orderBy(desc(payments.createdAt));
  }

  async updateOrderPaymentStatus(orderId: number, paymentStatus: string): Promise<void> {
    await db.update(newOrders).set({ paymentStatus } as any).where(eq(newOrders.id, orderId));
  }

  async updateOrderStatus(orderId: number, status: string): Promise<void> {
    await db.update(newOrders).set({ status } as any).where(eq(newOrders.id, orderId));
    if (status === 'COMPLETED') {
      try {
        await this.attributeOrderTip(orderId);
      } catch (tipErr) {
        logger.warn(`Failed to attribute tip for order ${orderId}:`, tipErr);
      }
    }
  }

  async updatePayment(id: number, data: any): Promise<any> {
    const [updated] = await db.update(payments).set(data).where(eq(payments.id, id)).returning();
    return updated;
  }

  async getBusinessRevenue(businessId: number, startDate?: Date, endDate?: Date): Promise<number> {
    const orderConditions: any[] = [eq(newOrders.businessId, businessId)];
    if (startDate) orderConditions.push(gte(newOrders.createdAt, startDate));
    if (endDate) orderConditions.push(lte(newOrders.createdAt, endDate));
    const businessOrders = await db.select({ id: newOrders.id }).from(newOrders).where(and(...orderConditions));
    const orderIds = businessOrders.map(o => o.id);
    if (orderIds.length === 0) return 0;
    const [result] = await db.select({ total: sum(payments.amount) }).from(payments)
      .where(and(inArray(payments.orderId, orderIds), eq(payments.status as any, 'PAID')));
    return Number(result?.total || 0);
  }

  async getPdfMenu(id: number): Promise<PdfMenu | undefined> {
    const [menu] = await db.select().from(pdfMenus).where(eq(pdfMenus.id, id));
    return menu || undefined;
  }

  async getPdfMenusByBusiness(businessId: number): Promise<PdfMenu[]> {
    return db.select().from(pdfMenus)
      .where(eq(pdfMenus.businessId, businessId))
      .orderBy(desc(pdfMenus.createdAt));
  }

  async getActivePdfMenu(businessId: number): Promise<PdfMenu | undefined> {
    const [menu] = await db.select().from(pdfMenus)
      .where(and(eq(pdfMenus.businessId, businessId), eq(pdfMenus.isActive, true)))
      .orderBy(desc(pdfMenus.createdAt))
      .limit(1);
    return menu || undefined;
  }

  async createPdfMenu(menu: InsertPdfMenu): Promise<PdfMenu> {
    if (menu.isActive) {
      await db.update(pdfMenus)
        .set({ isActive: false, updatedAt: new Date() })
        .where(and(eq(pdfMenus.businessId, menu.businessId), eq(pdfMenus.isActive, true)));
    }
    const [created] = await db.insert(pdfMenus).values(menu).returning();
    return created;
  }

  async updatePdfMenu(id: number, data: Partial<InsertPdfMenu>): Promise<PdfMenu> {
    const [updated] = await db.update(pdfMenus).set({ ...data, updatedAt: new Date() }).where(eq(pdfMenus.id, id)).returning();
    if (!updated) throw new Error(`PDF menu not found: ${id}`);
    return updated;
  }

  async setActivePdfMenu(id: number, businessId: number): Promise<void> {
    await db.update(pdfMenus)
      .set({ isActive: false, updatedAt: new Date() })
      .where(and(eq(pdfMenus.businessId, businessId), eq(pdfMenus.isActive, true)));
    await db.update(pdfMenus)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(pdfMenus.id, id));
  }

  async getPayouts(businessId: number): Promise<Payout[]> {
    return db.select().from(payouts)
      .where(eq(payouts.businessId, businessId))
      .orderBy(desc(payouts.createdAt));
  }

  async getPayout(id: number): Promise<Payout | undefined> {
    const [row] = await db.select().from(payouts).where(eq(payouts.id, id));
    return row || undefined;
  }

  async createPayout(data: InsertPayout): Promise<Payout> {
    const [row] = await db.insert(payouts).values(data).returning();
    return row;
  }

  async updatePayout(id: number, data: Partial<InsertPayout>): Promise<Payout> {
    const [row] = await db.update(payouts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(payouts.id, id))
      .returning();
    if (!row) throw new Error(`Payout not found: ${id}`);
    return row;
  }

  async getPendingPayoutOrderIds(businessId: number): Promise<number[]> {
    const rows = await db.select({ orderIds: payouts.orderIds })
      .from(payouts)
      .where(and(eq(payouts.businessId, businessId), ne(payouts.status, 'CANCELLED')));
    const ids = new Set<number>();
    for (const row of rows) {
      const arr = Array.isArray(row.orderIds) ? row.orderIds : [];
      for (const id of arr) {
        if (typeof id === 'number') ids.add(id);
      }
    }
    return Array.from(ids);
  }

  async deletePdfMenu(id: number): Promise<void> {
    await db.delete(pdfMenus).where(eq(pdfMenus.id, id));
  }
}

export const storage = new DatabaseStorage();