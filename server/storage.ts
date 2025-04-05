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
  orders, Order, InsertOrder,
  orderItems, OrderItem, InsertOrderItem,
  payments, Payment, InsertPayment,
  menus, Menu, InsertMenu,
  menuCategories, MenuCategory, InsertMenuCategory,
  menuItems, MenuItem, InsertMenuItem,
  chatMessages, ChatMessage, InsertChatMessage,
  businessAnalytics, BusinessAnalytics, InsertBusinessAnalytics
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  sessionStore: session.Store;

  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Business methods
  getBusiness(id: number): Promise<Business | undefined>;
  getBusinessesByType(type: string, limit?: number): Promise<Business[]>;
  getBusinessCategories(businessId: number): Promise<BusinessCategory[]>;
  getBusinessHours(businessId: number): Promise<BusinessHours[]>;
  createBusiness(business: InsertBusiness): Promise<Business>;
  createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory>;
  createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours>;
  getBusinessByOwner(userId: number): Promise<Business | undefined>;
  updateBusiness(id: number, updates: Partial<Omit<InsertBusiness, 'id'>>): Promise<Business>;
  updateBusinessVerification(id: number, isVerified: boolean): Promise<Business>;
  updateBusinessSubscription(id: number, tier: string, startDate: Date, endDate: Date): Promise<Business>;

  // Deal methods
  getDeal(id: number): Promise<Deal | undefined>;
  getDeals(limit?: number): Promise<Deal[]>;
  getDealsByBusiness(businessId: number): Promise<Deal[]>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: number, updates: Partial<Omit<InsertDeal, 'id'>>): Promise<Deal>;
  deleteDeal(id: number): Promise<void>;

  // Event methods
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(limit?: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, updates: Partial<Omit<InsertEvent, 'id'>>): Promise<Event>;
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

  // Menu methods (for InBonairePro)
  getMenu(id: number): Promise<Menu | undefined>;
  getMenusByBusiness(businessId: number): Promise<Menu[]>;
  createMenu(menu: InsertMenu): Promise<Menu>;
  updateMenu(id: number, updates: Partial<Omit<InsertMenu, 'id'>>): Promise<Menu>;
  deleteMenu(id: number): Promise<void>;
  
  // Menu Category methods
  getMenuCategory(id: number): Promise<MenuCategory | undefined>;
  getMenuCategoriesByMenu(menuId: number): Promise<MenuCategory[]>;
  createMenuCategory(category: InsertMenuCategory): Promise<MenuCategory>;
  updateMenuCategory(id: number, updates: Partial<Omit<InsertMenuCategory, 'id'>>): Promise<MenuCategory>;
  deleteMenuCategory(id: number): Promise<void>;
  
  // Menu Item methods
  getMenuItem(id: number): Promise<MenuItem | undefined>;
  getMenuItemsByCategory(categoryId: number): Promise<MenuItem[]>;
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: number, updates: Partial<Omit<InsertMenuItem, 'id'>>): Promise<MenuItem>;
  deleteMenuItem(id: number): Promise<void>;
  
  // Order methods (for InBonairePro)
  getOrder(id: number): Promise<Order | undefined>;
  getOrdersByBusiness(businessId: number, status?: string): Promise<Order[]>;
  getOrdersByUser(userId: number): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrderStatus(id: number, status: string): Promise<Order>;
  
  // Order Item methods
  getOrderItem(id: number): Promise<OrderItem | undefined>;
  getOrderItemsByOrder(orderId: number): Promise<OrderItem[]>;
  createOrderItem(item: InsertOrderItem): Promise<OrderItem>;
  
  // Payment methods (for InBonairePro)
  getPayment(id: number): Promise<Payment | undefined>;
  getPaymentsByBusiness(businessId: number): Promise<Payment[]>;
  getPaymentsByUser(userId: number): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePaymentStatus(id: number, status: string): Promise<Payment>;
  updatePayoutStatus(id: number, status: string, payoutDate?: Date): Promise<Payment>;
  
  // Chat methods (for InBonairePro)
  getChatMessagesByOrder(orderId: number): Promise<ChatMessage[]>;
  getChatMessagesByBusinessAndUser(businessId: number, userId: number): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  markChatMessagesAsRead(businessId: number, userId: number, isFromBusiness: boolean): Promise<void>;
  
  // Analytics methods (for InBonairePro)
  getBusinessAnalyticsByDateRange(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytics[]>;
  updateBusinessAnalytics(businessId: number, date: Date, data: Partial<Omit<InsertBusinessAnalytics, 'id' | 'businessId' | 'date'>>): Promise<BusinessAnalytics>;
}

export class MemStorage implements IStorage {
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
  
  // InBonairePro storage
  private menus: Map<number, Menu>;
  private menuCategories: Map<number, MenuCategory>;
  private menuItems: Map<number, MenuItem>;
  private orders: Map<number, Order>;
  private orderItems: Map<number, OrderItem>;
  private payments: Map<number, Payment>;
  private chatMessages: Map<number, ChatMessage>;
  private businessAnalytics: Map<number, BusinessAnalytics>;
  
  sessionStore: session.Store;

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
  
  // InBonairePro IDs
  private menuCurrentId: number;
  private menuCategoryCurrentId: number;
  private menuItemCurrentId: number;
  private orderCurrentId: number;
  private orderItemCurrentId: number;
  private paymentCurrentId: number;
  private chatMessageCurrentId: number;
  private businessAnalyticsCurrentId: number;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000 // 24 hours
    });
    
    // Initialize base maps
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
    
    // Initialize InBonairePro maps
    this.menus = new Map();
    this.menuCategories = new Map();
    this.menuItems = new Map();
    this.orders = new Map();
    this.orderItems = new Map();
    this.payments = new Map();
    this.chatMessages = new Map();
    this.businessAnalytics = new Map();
    
    // Initialize base IDs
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
    
    // Initialize InBonairePro IDs
    this.menuCurrentId = 1;
    this.menuCategoryCurrentId = 1;
    this.menuItemCurrentId = 1;
    this.orderCurrentId = 1;
    this.orderItemCurrentId = 1;
    this.paymentCurrentId = 1;
    this.chatMessageCurrentId = 1;
    this.businessAnalyticsCurrentId = 1;

    // Sample initialization with default data will happen in routes.ts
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

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const now = new Date();
    // Ensure all properties have proper default values
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt: now,
      password: insertUser.password || null,
      fullName: insertUser.fullName || null,
      profilePicture: insertUser.profilePicture || null,
      authProvider: insertUser.authProvider || null,
      authProviderId: insertUser.authProviderId || null
    };
    this.users.set(id, user);
    return user;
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
    // Ensure all properties have proper default values
    const newBusiness: Business = { 
      ...business, 
      id, 
      createdAt: now,
      email: business.email || null,
      description: business.description || null,
      address: business.address || null,
      phone: business.phone || null,
      website: business.website || null,
      imageUrl: business.imageUrl || null,
      latitude: business.latitude || null,
      longitude: business.longitude || null,
      priceRange: business.priceRange || null,
      isPremium: business.isPremium || false,
      isVerified: business.isVerified || false,
      ownerId: business.ownerId || null,
      subscriptionTier: business.subscriptionTier || "NONE",
      subscriptionStartDate: business.subscriptionStartDate || null,
      subscriptionEndDate: business.subscriptionEndDate || null
    };
    this.businesses.set(id, newBusiness);
    return newBusiness;
  }

  async createBusinessCategory(category: InsertBusinessCategory): Promise<BusinessCategory> {
    const id = this.businessCategoryCurrentId++;
    const newCategory: BusinessCategory = { ...category, id };
    this.businessCategories.set(id, newCategory);
    return newCategory;
  }

  async createBusinessHours(hours: InsertBusinessHours): Promise<BusinessHours> {
    const id = this.businessHoursCurrentId++;
    const newHours: BusinessHours = { 
      ...hours, 
      id,
      isClosed: hours.isClosed || false
    };
    this.businessHours.set(id, newHours);
    return newHours;
  }
  
  async getBusinessByOwner(userId: number): Promise<Business | undefined> {
    return Array.from(this.businesses.values()).find(
      (business) => business.ownerId === userId
    );
  }
  
  async updateBusiness(id: number, updates: Partial<Omit<InsertBusiness, 'id'>>): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) {
      throw new Error(`Business not found: ${id}`);
    }
    
    const updatedBusiness: Business = {
      ...business,
      ...updates
    };
    
    this.businesses.set(id, updatedBusiness);
    return updatedBusiness;
  }
  
  async updateBusinessVerification(id: number, isVerified: boolean): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) {
      throw new Error(`Business not found: ${id}`);
    }
    
    const updatedBusiness: Business = {
      ...business,
      isVerified
    };
    
    this.businesses.set(id, updatedBusiness);
    return updatedBusiness;
  }
  
  async updateBusinessSubscription(id: number, tier: string, startDate: Date, endDate: Date): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) {
      throw new Error(`Business not found: ${id}`);
    }
    
    const updatedBusiness: Business = {
      ...business,
      subscriptionTier: tier as any,
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate
    };
    
    this.businesses.set(id, updatedBusiness);
    return updatedBusiness;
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
  
  async updateDeal(id: number, updates: Partial<Omit<InsertDeal, 'id'>>): Promise<Deal> {
    const deal = await this.getDeal(id);
    if (!deal) {
      throw new Error(`Deal not found: ${id}`);
    }
    
    const updatedDeal: Deal = {
      ...deal,
      ...updates
    };
    
    this.deals.set(id, updatedDeal);
    return updatedDeal;
  }
  
  async deleteDeal(id: number): Promise<void> {
    if (!this.deals.has(id)) {
      throw new Error(`Deal not found: ${id}`);
    }
    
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
  
  async updateEvent(id: number, updates: Partial<Omit<InsertEvent, 'id'>>): Promise<Event> {
    const event = await this.getEvent(id);
    if (!event) {
      throw new Error(`Event not found: ${id}`);
    }
    
    const updatedEvent: Event = {
      ...event,
      ...updates
    };
    
    this.events.set(id, updatedEvent);
    return updatedEvent;
  }
  
  async deleteEvent(id: number): Promise<void> {
    if (!this.events.has(id)) {
      throw new Error(`Event not found: ${id}`);
    }
    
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
  
  // Menu methods
  async getMenu(id: number): Promise<Menu | undefined> {
    return this.menus.get(id);
  }
  
  async getMenusByBusiness(businessId: number): Promise<Menu[]> {
    return Array.from(this.menus.values())
      .filter(menu => menu.businessId === businessId);
  }
  
  async createMenu(menu: InsertMenu): Promise<Menu> {
    const id = this.menuCurrentId++;
    const now = new Date();
    const newMenu: Menu = {
      ...menu,
      id,
      createdAt: now,
      updatedAt: now
    };
    this.menus.set(id, newMenu);
    return newMenu;
  }
  
  async updateMenu(id: number, updates: Partial<Omit<InsertMenu, 'id'>>): Promise<Menu> {
    const menu = await this.getMenu(id);
    if (!menu) {
      throw new Error(`Menu not found: ${id}`);
    }
    
    const updatedMenu: Menu = {
      ...menu,
      ...updates,
      updatedAt: new Date()
    };
    
    this.menus.set(id, updatedMenu);
    return updatedMenu;
  }
  
  async deleteMenu(id: number): Promise<void> {
    if (!this.menus.has(id)) {
      throw new Error(`Menu not found: ${id}`);
    }
    
    // Delete associated categories and items first
    const categoriesToDelete = await this.getMenuCategoriesByMenu(id);
    for (const category of categoriesToDelete) {
      const itemsToDelete = await this.getMenuItemsByCategory(category.id);
      for (const item of itemsToDelete) {
        await this.deleteMenuItem(item.id);
      }
      await this.deleteMenuCategory(category.id);
    }
    
    this.menus.delete(id);
  }
  
  // Menu Category methods
  async getMenuCategory(id: number): Promise<MenuCategory | undefined> {
    return this.menuCategories.get(id);
  }
  
  async getMenuCategoriesByMenu(menuId: number): Promise<MenuCategory[]> {
    return Array.from(this.menuCategories.values())
      .filter(category => category.menuId === menuId)
      .sort((a, b) => a.order - b.order);
  }
  
  async createMenuCategory(category: InsertMenuCategory): Promise<MenuCategory> {
    const id = this.menuCategoryCurrentId++;
    const now = new Date();
    const newCategory: MenuCategory = {
      ...category,
      id,
      createdAt: now
    };
    this.menuCategories.set(id, newCategory);
    return newCategory;
  }
  
  async updateMenuCategory(id: number, updates: Partial<Omit<InsertMenuCategory, 'id'>>): Promise<MenuCategory> {
    const category = await this.getMenuCategory(id);
    if (!category) {
      throw new Error(`Menu category not found: ${id}`);
    }
    
    const updatedCategory: MenuCategory = {
      ...category,
      ...updates
    };
    
    this.menuCategories.set(id, updatedCategory);
    return updatedCategory;
  }
  
  async deleteMenuCategory(id: number): Promise<void> {
    if (!this.menuCategories.has(id)) {
      throw new Error(`Menu category not found: ${id}`);
    }
    
    // Delete associated items first
    const itemsToDelete = await this.getMenuItemsByCategory(id);
    for (const item of itemsToDelete) {
      await this.deleteMenuItem(item.id);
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
      .sort((a, b) => a.order - b.order);
  }
  
  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const id = this.menuItemCurrentId++;
    const now = new Date();
    const newItem: MenuItem = {
      ...item,
      id,
      createdAt: now,
      updatedAt: now
    };
    this.menuItems.set(id, newItem);
    return newItem;
  }
  
  async updateMenuItem(id: number, updates: Partial<Omit<InsertMenuItem, 'id'>>): Promise<MenuItem> {
    const item = await this.getMenuItem(id);
    if (!item) {
      throw new Error(`Menu item not found: ${id}`);
    }
    
    const updatedItem: MenuItem = {
      ...item,
      ...updates,
      updatedAt: new Date()
    };
    
    this.menuItems.set(id, updatedItem);
    return updatedItem;
  }
  
  async deleteMenuItem(id: number): Promise<void> {
    if (!this.menuItems.has(id)) {
      throw new Error(`Menu item not found: ${id}`);
    }
    
    this.menuItems.delete(id);
  }
  
  // Order methods
  async getOrder(id: number): Promise<Order | undefined> {
    return this.orders.get(id);
  }
  
  async getOrdersByBusiness(businessId: number, status?: string): Promise<Order[]> {
    let orders = Array.from(this.orders.values())
      .filter(order => order.businessId === businessId);
    
    if (status) {
      orders = orders.filter(order => order.status === status);
    }
    
    return orders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async getOrdersByUser(userId: number): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter(order => order.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async createOrder(order: InsertOrder): Promise<Order> {
    const id = this.orderCurrentId++;
    const now = new Date();
    
    // Generate a unique order number (e.g., "BON-1001")
    const orderNumber = `BON-${1000 + id}`;
    
    const newOrder: Order = {
      ...order,
      id,
      orderNumber,
      createdAt: now,
      updatedAt: now
    };
    
    this.orders.set(id, newOrder);
    return newOrder;
  }
  
  async updateOrderStatus(id: number, status: string): Promise<Order> {
    const order = await this.getOrder(id);
    if (!order) {
      throw new Error(`Order not found: ${id}`);
    }
    
    const updatedOrder: Order = {
      ...order,
      status: status as any,
      updatedAt: new Date()
    };
    
    this.orders.set(id, updatedOrder);
    return updatedOrder;
  }
  
  // Order Item methods
  async getOrderItem(id: number): Promise<OrderItem | undefined> {
    return this.orderItems.get(id);
  }
  
  async getOrderItemsByOrder(orderId: number): Promise<OrderItem[]> {
    return Array.from(this.orderItems.values())
      .filter(item => item.orderId === orderId);
  }
  
  async createOrderItem(item: InsertOrderItem): Promise<OrderItem> {
    const id = this.orderItemCurrentId++;
    const now = new Date();
    const newItem: OrderItem = {
      ...item,
      id,
      createdAt: now
    };
    this.orderItems.set(id, newItem);
    return newItem;
  }
  
  // Payment methods
  async getPayment(id: number): Promise<Payment | undefined> {
    return this.payments.get(id);
  }
  
  async getPaymentsByBusiness(businessId: number): Promise<Payment[]> {
    return Array.from(this.payments.values())
      .filter(payment => payment.businessId === businessId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async getPaymentsByUser(userId: number): Promise<Payment[]> {
    return Array.from(this.payments.values())
      .filter(payment => payment.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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
  
  async updatePaymentStatus(id: number, status: string): Promise<Payment> {
    const payment = await this.getPayment(id);
    if (!payment) {
      throw new Error(`Payment not found: ${id}`);
    }
    
    const updatedPayment: Payment = {
      ...payment,
      status,
      updatedAt: new Date()
    };
    
    this.payments.set(id, updatedPayment);
    return updatedPayment;
  }
  
  async updatePayoutStatus(id: number, status: string, payoutDate?: Date): Promise<Payment> {
    const payment = await this.getPayment(id);
    if (!payment) {
      throw new Error(`Payment not found: ${id}`);
    }
    
    const updatedPayment: Payment = {
      ...payment,
      payoutStatus: status,
      payoutDate: payoutDate || null,
      updatedAt: new Date()
    };
    
    this.payments.set(id, updatedPayment);
    return updatedPayment;
  }
  
  // Chat methods
  async getChatMessagesByOrder(orderId: number): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(message => message.orderId === orderId)
      .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  }
  
  async getChatMessagesByBusinessAndUser(businessId: number, userId: number): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(message => message.businessId === businessId && message.userId === userId)
      .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  }
  
  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const id = this.chatMessageCurrentId++;
    const now = new Date();
    const newMessage: ChatMessage = {
      ...message,
      id,
      sentAt: now
    };
    this.chatMessages.set(id, newMessage);
    return newMessage;
  }
  
  async markChatMessagesAsRead(businessId: number, userId: number, isFromBusiness: boolean): Promise<void> {
    const messages = await this.getChatMessagesByBusinessAndUser(businessId, userId);
    
    // Only mark messages as read that were sent by the other party
    const messagesToUpdate = messages.filter(message => message.isFromBusiness !== isFromBusiness && !message.isRead);
    
    for (const message of messagesToUpdate) {
      const updatedMessage: ChatMessage = {
        ...message,
        isRead: true
      };
      this.chatMessages.set(message.id, updatedMessage);
    }
  }
  
  // Analytics methods
  async getBusinessAnalyticsByDateRange(businessId: number, startDate: Date, endDate: Date): Promise<BusinessAnalytics[]> {
    return Array.from(this.businessAnalytics.values())
      .filter(analytics => 
        analytics.businessId === businessId &&
        analytics.date >= startDate &&
        analytics.date <= endDate
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }
  
  async updateBusinessAnalytics(businessId: number, date: Date, data: Partial<Omit<InsertBusinessAnalytics, 'id' | 'businessId' | 'date'>>): Promise<BusinessAnalytics> {
    // Check if analytics already exist for this business and date
    const existingAnalytics = Array.from(this.businessAnalytics.values()).find(
      analytics => analytics.businessId === businessId && analytics.date.toDateString() === date.toDateString()
    );
    
    if (existingAnalytics) {
      // Update existing analytics
      const updatedAnalytics: BusinessAnalytics = {
        ...existingAnalytics,
        ...data,
        orderCount: (data.orderCount !== undefined) ? data.orderCount : existingAnalytics.orderCount,
        revenue: (data.revenue !== undefined) ? data.revenue : existingAnalytics.revenue,
        visitorCount: (data.visitorCount !== undefined) ? data.visitorCount : existingAnalytics.visitorCount,
        favoriteCount: (data.favoriteCount !== undefined) ? data.favoriteCount : existingAnalytics.favoriteCount
      };
      
      this.businessAnalytics.set(existingAnalytics.id, updatedAnalytics);
      return updatedAnalytics;
    } else {
      // Create new analytics
      const id = this.businessAnalyticsCurrentId++;
      const now = new Date();
      const newAnalytics: BusinessAnalytics = {
        id,
        businessId,
        date,
        orderCount: data.orderCount || 0,
        revenue: data.revenue || 0,
        visitorCount: data.visitorCount || 0,
        favoriteCount: data.favoriteCount || 0,
        createdAt: now
      };
      
      this.businessAnalytics.set(id, newAnalytics);
      return newAnalytics;
    }
  }
}

export const storage = new MemStorage();
