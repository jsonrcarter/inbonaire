import admin from 'firebase-admin';
import { logger } from './logger';

let db: admin.firestore.Firestore | null = null;
let initialized = false;

// Initialize Firebase Admin SDK
export function initializeFirestore(): admin.firestore.Firestore | null {
  if (initialized) return db;
  
  try {
    let credentials: admin.ServiceAccount | null = null;
    
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
      try {
        credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) as admin.ServiceAccount;
      } catch (e) {
        logger.error('Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON');
      }
    }
    
    if (!credentials) {
      logger.warn('Firestore credentials not found, database operations will fail');
      initialized = true;
      return null;
    }
    
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(credentials),
        storageBucket: process.env.GOOGLE_CLOUD_BUCKET_NAME || 'inbonaire-v2-1.firebasestorage.app'
      });
    }
    
    db = admin.firestore();
    initialized = true;
    logger.info('Firestore initialized successfully');
    return db;
  } catch (error) {
    logger.error('Failed to initialize Firestore:', error);
    initialized = true;
    return null;
  }
}

// Get Firestore instance
export function getFirestore(): admin.firestore.Firestore {
  if (!db) {
    db = initializeFirestore();
  }
  if (!db) {
    throw new Error('Firestore not initialized');
  }
  return db;
}

// Collection names
export const COLLECTIONS = {
  USERS: 'users',
  BUSINESSES: 'businesses',
  BUSINESS_ACCOUNTS: 'businessAccounts',
  BUSINESS_HOURS: 'businessHours',
  BUSINESS_CATEGORIES: 'businessCategories',
  MENU_ITEMS: 'menuItems',
  MENU_CATEGORIES: 'menuCategories',
  PRODUCTS: 'products',
  INVENTORY_ITEMS: 'inventoryItems',
  INVENTORY_TRANSACTIONS: 'inventoryTransactions',
  ORDERS: 'orders',
  ORDER_ITEMS: 'orderItems',
  PAYMENTS: 'payments',
  TRANSACTIONS: 'transactions',
  WALLET_TRANSACTIONS: 'walletTransactions',
  WALLET_HOLDS: 'walletHolds',
  GIFT_ORDERS: 'giftOrders',
  GIFT_NOTIFICATIONS: 'giftNotifications',
  REVIEWS: 'reviews',
  FAVORITES: 'favorites',
  BOOKINGS: 'bookings',
  MESSAGES: 'messages',
  CONVERSATIONS: 'conversations',
  NOTIFICATIONS: 'notifications',
  PUSH_SUBSCRIPTIONS: 'pushSubscriptions',
  NOTIFICATION_PREFERENCES: 'notificationPreferences',
  ADDRESSES: 'addresses',
  PAYMENT_METHODS: 'paymentMethods',
  EVENTS: 'events',
  SAVED_EVENTS: 'savedEvents',
  CHALLENGES: 'challenges',
  CHALLENGE_PARTICIPANTS: 'challengeParticipants',
  DEALS: 'deals',
  AD_CAMPAIGNS: 'adCampaigns',
  BUSINESS_CREDITS: 'businessCredits',
  PLATFORM_ANALYTICS: 'platformAnalytics',
  BUSINESS_SERVICES: 'businessServices',
  SHOPPING_CART: 'shoppingCart',
  SESSIONS: 'sessions'
} as const;

// Generic CRUD operations
export class FirestoreRepository<T extends { id?: number | string }> {
  private collectionName: string;
  
  constructor(collectionName: string) {
    this.collectionName = collectionName;
  }
  
  private get collection() {
    return getFirestore().collection(this.collectionName);
  }
  
  async create(data: Omit<T, 'id'> & { id?: number | string }): Promise<T> {
    const docRef = data.id 
      ? this.collection.doc(String(data.id))
      : this.collection.doc();
    
    const docData = {
      ...data,
      id: data.id || docRef.id,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    await docRef.set(docData);
    
    const snapshot = await docRef.get();
    return { ...snapshot.data(), id: snapshot.id } as T;
  }
  
  async getById(id: string | number): Promise<T | null> {
    const docRef = this.collection.doc(String(id));
    const snapshot = await docRef.get();
    
    if (!snapshot.exists) return null;
    return { ...snapshot.data(), id: snapshot.id } as T;
  }
  
  async getAll(limit?: number): Promise<T[]> {
    let query: admin.firestore.Query = this.collection;
    if (limit) query = query.limit(limit);
    
    const snapshot = await query.get();
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T));
  }
  
  async update(id: string | number, data: Partial<T>): Promise<T> {
    const docRef = this.collection.doc(String(id));
    
    await docRef.update({
      ...data,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    const snapshot = await docRef.get();
    return { ...snapshot.data(), id: snapshot.id } as T;
  }
  
  async delete(id: string | number): Promise<boolean> {
    const docRef = this.collection.doc(String(id));
    await docRef.delete();
    return true;
  }
  
  async findWhere(field: string, operator: admin.firestore.WhereFilterOp, value: any): Promise<T[]> {
    const snapshot = await this.collection.where(field, operator, value).get();
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T));
  }
  
  async findOne(field: string, operator: admin.firestore.WhereFilterOp, value: any): Promise<T | null> {
    const snapshot = await this.collection.where(field, operator, value).limit(1).get();
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { ...doc.data(), id: doc.id } as T;
  }
  
  async count(): Promise<number> {
    const snapshot = await this.collection.count().get();
    return snapshot.data().count;
  }
  
  async batchCreate(items: Array<Omit<T, 'id'> & { id?: number | string }>): Promise<void> {
    const batch = getFirestore().batch();
    
    for (const item of items) {
      const docRef = item.id 
        ? this.collection.doc(String(item.id))
        : this.collection.doc();
      
      batch.set(docRef, {
        ...item,
        id: item.id || docRef.id,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }
    
    await batch.commit();
  }
  
  async deleteAll(): Promise<number> {
    const snapshot = await this.collection.get();
    const batch = getFirestore().batch();
    
    snapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    await batch.commit();
    return snapshot.size;
  }
}

// Typed repositories for each collection
export const usersRepo = new FirestoreRepository<any>(COLLECTIONS.USERS);
export const businessesRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESSES);
export const businessAccountsRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESS_ACCOUNTS);
export const businessHoursRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESS_HOURS);
export const businessCategoriesRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESS_CATEGORIES);
export const menuItemsRepo = new FirestoreRepository<any>(COLLECTIONS.MENU_ITEMS);
export const menuCategoriesRepo = new FirestoreRepository<any>(COLLECTIONS.MENU_CATEGORIES);
export const productsRepo = new FirestoreRepository<any>(COLLECTIONS.PRODUCTS);
export const inventoryItemsRepo = new FirestoreRepository<any>(COLLECTIONS.INVENTORY_ITEMS);
export const inventoryTransactionsRepo = new FirestoreRepository<any>(COLLECTIONS.INVENTORY_TRANSACTIONS);
export const ordersRepo = new FirestoreRepository<any>(COLLECTIONS.ORDERS);
export const orderItemsRepo = new FirestoreRepository<any>(COLLECTIONS.ORDER_ITEMS);
export const paymentsRepo = new FirestoreRepository<any>(COLLECTIONS.PAYMENTS);
export const transactionsRepo = new FirestoreRepository<any>(COLLECTIONS.TRANSACTIONS);
export const walletTransactionsRepo = new FirestoreRepository<any>(COLLECTIONS.WALLET_TRANSACTIONS);
export const walletHoldsRepo = new FirestoreRepository<any>(COLLECTIONS.WALLET_HOLDS);
export const giftOrdersRepo = new FirestoreRepository<any>(COLLECTIONS.GIFT_ORDERS);
export const giftNotificationsRepo = new FirestoreRepository<any>(COLLECTIONS.GIFT_NOTIFICATIONS);
export const reviewsRepo = new FirestoreRepository<any>(COLLECTIONS.REVIEWS);
export const favoritesRepo = new FirestoreRepository<any>(COLLECTIONS.FAVORITES);
export const bookingsRepo = new FirestoreRepository<any>(COLLECTIONS.BOOKINGS);
export const messagesRepo = new FirestoreRepository<any>(COLLECTIONS.MESSAGES);
export const conversationsRepo = new FirestoreRepository<any>(COLLECTIONS.CONVERSATIONS);
export const notificationsRepo = new FirestoreRepository<any>(COLLECTIONS.NOTIFICATIONS);
export const pushSubscriptionsRepo = new FirestoreRepository<any>(COLLECTIONS.PUSH_SUBSCRIPTIONS);
export const notificationPreferencesRepo = new FirestoreRepository<any>(COLLECTIONS.NOTIFICATION_PREFERENCES);
export const addressesRepo = new FirestoreRepository<any>(COLLECTIONS.ADDRESSES);
export const paymentMethodsRepo = new FirestoreRepository<any>(COLLECTIONS.PAYMENT_METHODS);
export const eventsRepo = new FirestoreRepository<any>(COLLECTIONS.EVENTS);
export const savedEventsRepo = new FirestoreRepository<any>(COLLECTIONS.SAVED_EVENTS);
export const challengesRepo = new FirestoreRepository<any>(COLLECTIONS.CHALLENGES);
export const challengeParticipantsRepo = new FirestoreRepository<any>(COLLECTIONS.CHALLENGE_PARTICIPANTS);
export const dealsRepo = new FirestoreRepository<any>(COLLECTIONS.DEALS);
export const adCampaignsRepo = new FirestoreRepository<any>(COLLECTIONS.AD_CAMPAIGNS);
export const businessCreditsRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESS_CREDITS);
export const platformAnalyticsRepo = new FirestoreRepository<any>(COLLECTIONS.PLATFORM_ANALYTICS);
export const businessServicesRepo = new FirestoreRepository<any>(COLLECTIONS.BUSINESS_SERVICES);
export const shoppingCartRepo = new FirestoreRepository<any>(COLLECTIONS.SHOPPING_CART);

export default {
  initializeFirestore,
  getFirestore,
  COLLECTIONS,
  FirestoreRepository,
  usersRepo,
  businessesRepo,
  businessAccountsRepo,
  businessHoursRepo,
  businessCategoriesRepo,
  menuItemsRepo,
  menuCategoriesRepo,
  productsRepo,
  inventoryItemsRepo,
  inventoryTransactionsRepo,
  ordersRepo,
  orderItemsRepo,
  paymentsRepo,
  transactionsRepo,
  walletTransactionsRepo,
  walletHoldsRepo,
  giftOrdersRepo,
  giftNotificationsRepo,
  reviewsRepo,
  favoritesRepo,
  bookingsRepo,
  messagesRepo,
  conversationsRepo,
  notificationsRepo,
  pushSubscriptionsRepo,
  notificationPreferencesRepo,
  addressesRepo,
  paymentMethodsRepo,
  eventsRepo,
  savedEventsRepo,
  challengesRepo,
  challengeParticipantsRepo,
  dealsRepo,
  adCampaignsRepo,
  businessCreditsRepo,
  platformAnalyticsRepo,
  businessServicesRepo,
  shoppingCartRepo
};
