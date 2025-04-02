import { 
  users, User, InsertUser, 
  businesses, Business, InsertBusiness,
  businessCategories, BusinessCategory, InsertBusinessCategory,
  businessHours, BusinessHours, InsertBusinessHours,
  deals, Deal, InsertDeal, 
  events, Event, InsertEvent,
  reviews, Review, InsertReview,
  favorites, Favorite, InsertFavorite
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  sessionStore: session.SessionStore;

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

  // Deal methods
  getDeal(id: number): Promise<Deal | undefined>;
  getDeals(limit?: number): Promise<Deal[]>;
  getDealsByBusiness(businessId: number): Promise<Deal[]>;
  createDeal(deal: InsertDeal): Promise<Deal>;

  // Event methods
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(limit?: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;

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
  sessionStore: session.SessionStore;

  private userCurrentId: number;
  private businessCurrentId: number;
  private businessCategoryCurrentId: number;
  private businessHoursCurrentId: number;
  private dealCurrentId: number;
  private eventCurrentId: number;
  private reviewCurrentId: number;
  private favoriteCurrentId: number;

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
    
    this.userCurrentId = 1;
    this.businessCurrentId = 1;
    this.businessCategoryCurrentId = 1;
    this.businessHoursCurrentId = 1;
    this.dealCurrentId = 1;
    this.eventCurrentId = 1;
    this.reviewCurrentId = 1;
    this.favoriteCurrentId = 1;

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
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt: now 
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
    const newBusiness: Business = { 
      ...business, 
      id, 
      createdAt: now 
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
    const newHours: BusinessHours = { ...hours, id };
    this.businessHours.set(id, newHours);
    return newHours;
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
}

export const storage = new MemStorage();
