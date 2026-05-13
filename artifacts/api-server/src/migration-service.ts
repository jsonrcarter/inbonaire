import { storage } from './storage';
import { 
  initializeFirestore, 
  getFirestore,
  COLLECTIONS,
  usersRepo,
  businessesRepo,
  businessAccountsRepo,
  menuItemsRepo,
  productsRepo,
  inventoryItemsRepo,
  ordersRepo,
  paymentsRepo,
  reviewsRepo,
  eventsRepo,
  dealsRepo,
  challengesRepo,
  businessCreditsRepo,
  adCampaignsRepo,
  bookingsRepo,
  businessServicesRepo
} from './firestore-service';
import { logger } from './logger';

export interface MigrationResult {
  collection: string;
  success: boolean;
  count: number;
  errors: string[];
  duration: number;
}

export interface FullMigrationReport {
  startTime: Date;
  endTime: Date;
  totalDuration: number;
  results: MigrationResult[];
  totalMigrated: number;
  totalErrors: number;
  status: 'completed' | 'partial' | 'failed';
}

// Helper to strip undefined values from objects (Firestore rejects undefined)
function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

// Generic migration function
async function migrateEntities<T extends { id: number }>(
  collectionName: string,
  fetchAll: () => Promise<T[]>,
  repo: { create: (data: any) => Promise<any> },
  transformFn?: (item: T) => Record<string, any>
): Promise<MigrationResult> {
  const startTime = Date.now();
  const errors: string[] = [];
  let count = 0;
  
  try {
    const items = await fetchAll();
    
    for (const item of items) {
      try {
        let data = transformFn ? transformFn(item) : { ...item };
        data = stripUndefined({
          ...data,
          id: item.id,
          migratedAt: new Date().toISOString(),
          source: 'postgresql'
        });
        await repo.create(data);
        count++;
      } catch (error: any) {
        errors.push(`${collectionName} ${item.id}: ${error.message}`);
      }
    }
    
    return { collection: collectionName, success: true, count, errors, duration: Date.now() - startTime };
  } catch (error: any) {
    return { collection: collectionName, success: false, count, errors: [error.message], duration: Date.now() - startTime };
  }
}

// User migration with password handling
async function migrateUsers(): Promise<MigrationResult> {
  return migrateEntities(
    COLLECTIONS.USERS,
    () => storage.getAllUsers(),
    usersRepo,
    (user) => {
      const { password, ...rest } = user;
      return { ...rest, passwordHash: password || null };
    }
  );
}

async function migrateBusinesses(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.BUSINESSES, () => storage.getAllBusinesses(), businessesRepo);
}

async function migrateBusinessAccounts(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.BUSINESS_ACCOUNTS, () => storage.getAllBusinessAccounts(), businessAccountsRepo);
}

async function migrateMenuItems(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.MENU_ITEMS, () => storage.getAllMenuItems(), menuItemsRepo);
}

async function migrateProducts(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.PRODUCTS, () => storage.getAllProducts(), productsRepo);
}

async function migrateInventory(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.INVENTORY_ITEMS, () => storage.getAllInventoryItems(), inventoryItemsRepo);
}

async function migrateOrders(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.ORDERS, () => storage.getAllOrders(), ordersRepo);
}

async function migratePayments(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.PAYMENTS, () => storage.getAllPayments(), paymentsRepo);
}

async function migrateReviews(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.REVIEWS, () => storage.getAllReviews(), reviewsRepo);
}

async function migrateEvents(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.EVENTS, () => storage.getAllEvents(), eventsRepo);
}

async function migrateDeals(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.DEALS, () => storage.getAllDeals(), dealsRepo);
}

async function migrateChallenges(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.CHALLENGES, () => storage.getAllChallenges(), challengesRepo);
}

async function migrateBusinessCredits(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.BUSINESS_CREDITS, () => storage.getAllBusinessCredits(), businessCreditsRepo);
}

async function migrateAdCampaigns(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.AD_CAMPAIGNS, () => storage.getAllAdCampaigns(), adCampaignsRepo);
}

async function migrateBookings(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.BOOKINGS, () => storage.getAllBookings(), bookingsRepo);
}

async function migrateBusinessServices(): Promise<MigrationResult> {
  return migrateEntities(COLLECTIONS.BUSINESS_SERVICES, () => storage.getAllBusinessServices(), businessServicesRepo);
}

// Full migration function
export async function runFullMigration(): Promise<FullMigrationReport> {
  const startTime = new Date();
  const results: MigrationResult[] = [];
  
  logger.info('Starting full migration to Google Cloud...');
  
  // Initialize Firestore
  initializeFirestore();
  
  // Run migrations in order (dependencies first)
  logger.info('Migrating users...');
  results.push(await migrateUsers());
  
  logger.info('Migrating businesses...');
  results.push(await migrateBusinesses());
  
  logger.info('Migrating business accounts...');
  results.push(await migrateBusinessAccounts());
  
  logger.info('Migrating menu items...');
  results.push(await migrateMenuItems());
  
  logger.info('Migrating products...');
  results.push(await migrateProducts());
  
  logger.info('Migrating inventory...');
  results.push(await migrateInventory());
  
  logger.info('Migrating orders...');
  results.push(await migrateOrders());
  
  logger.info('Migrating payments...');
  results.push(await migratePayments());
  
  logger.info('Migrating reviews...');
  results.push(await migrateReviews());
  
  logger.info('Migrating events...');
  results.push(await migrateEvents());
  
  logger.info('Migrating deals...');
  results.push(await migrateDeals());
  
  logger.info('Migrating challenges...');
  results.push(await migrateChallenges());
  
  logger.info('Migrating business credits...');
  results.push(await migrateBusinessCredits());
  
  logger.info('Migrating ad campaigns...');
  results.push(await migrateAdCampaigns());
  
  logger.info('Migrating bookings...');
  results.push(await migrateBookings());
  
  logger.info('Migrating business services...');
  results.push(await migrateBusinessServices());
  
  const endTime = new Date();
  const totalMigrated = results.reduce((sum, r) => sum + r.count, 0);
  const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);
  const allSuccess = results.every(r => r.success);
  const anySuccess = results.some(r => r.success);
  
  const report: FullMigrationReport = {
    startTime,
    endTime,
    totalDuration: endTime.getTime() - startTime.getTime(),
    results,
    totalMigrated,
    totalErrors,
    status: allSuccess ? 'completed' : anySuccess ? 'partial' : 'failed'
  };
  
  logger.info(`Migration completed. Status: ${report.status}. Migrated: ${totalMigrated}. Errors: ${totalErrors}`);
  
  return report;
}

// Migrate a single collection
export async function migrateCollection(collection: string): Promise<MigrationResult> {
  initializeFirestore();
  
  switch (collection) {
    case COLLECTIONS.USERS:
    case 'users':
      return migrateUsers();
    case COLLECTIONS.BUSINESSES:
    case 'businesses':
      return migrateBusinesses();
    case COLLECTIONS.BUSINESS_ACCOUNTS:
    case 'businessAccounts':
      return migrateBusinessAccounts();
    case COLLECTIONS.MENU_ITEMS:
    case 'menuItems':
      return migrateMenuItems();
    case COLLECTIONS.PRODUCTS:
    case 'products':
      return migrateProducts();
    case COLLECTIONS.INVENTORY_ITEMS:
    case 'inventoryItems':
      return migrateInventory();
    case COLLECTIONS.ORDERS:
    case 'orders':
      return migrateOrders();
    case COLLECTIONS.PAYMENTS:
    case 'payments':
      return migratePayments();
    case COLLECTIONS.REVIEWS:
    case 'reviews':
      return migrateReviews();
    case COLLECTIONS.EVENTS:
    case 'events':
      return migrateEvents();
    case COLLECTIONS.DEALS:
    case 'deals':
      return migrateDeals();
    case COLLECTIONS.CHALLENGES:
    case 'challenges':
      return migrateChallenges();
    case COLLECTIONS.BUSINESS_CREDITS:
    case 'businessCredits':
      return migrateBusinessCredits();
    case COLLECTIONS.AD_CAMPAIGNS:
    case 'adCampaigns':
      return migrateAdCampaigns();
    case COLLECTIONS.BOOKINGS:
    case 'bookings':
      return migrateBookings();
    case COLLECTIONS.BUSINESS_SERVICES:
    case 'businessServices':
      return migrateBusinessServices();
    default:
      return {
        collection,
        success: false,
        count: 0,
        errors: [`Unknown collection: ${collection}`],
        duration: 0
      };
  }
}

// Get migration status
export async function getMigrationStatus(): Promise<{
  firestoreConnected: boolean;
  collections: { name: string; count: number }[];
}> {
  try {
    initializeFirestore();
    const db = getFirestore();
    
    const collections = Object.values(COLLECTIONS);
    const counts: { name: string; count: number }[] = [];
    
    for (const collection of collections) {
      try {
        const snapshot = await db.collection(collection).count().get();
        counts.push({ name: collection, count: snapshot.data().count });
      } catch (error) {
        counts.push({ name: collection, count: 0 });
      }
    }
    
    return {
      firestoreConnected: true,
      collections: counts
    };
  } catch (error) {
    return {
      firestoreConnected: false,
      collections: []
    };
  }
}

export { COLLECTIONS };

export default {
  runFullMigration,
  migrateCollection,
  getMigrationStatus,
  COLLECTIONS
};
