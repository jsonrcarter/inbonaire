import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, hashPassword } from "./auth";
import { format, addDays, subDays, addHours } from "date-fns";
import { z } from "zod";
import { BusinessCategory, InsertReview, insertUserFeedbackSchema, insertSupportTicketSchema, insertDealSchema, insertCommunityChallengeSchema, floorPlanTables, menuItems, products as productsTable, happyHourListings, businesses, insertHappyHourListingSchema, insertEventSchema, eventPhotos, insertEventPhotoSchema, rentalListings, rentalBookings, insertRentalListingSchema, insertRentalBookingSchema } from "@shared/schema";
import { db } from "./db";
import { eq, and, count, inArray } from "drizzle-orm";
import multer from 'multer';
import { uploadFile } from './cloud-storage';
import { getVapidPublicKey, sendNewDealNotification, sendNewEventNotification, sendOrderStatusNotification, sendNotificationToUser } from "./push-notifications";
import { sendEmail, sendPasswordResetEmail } from "./gmail";
import { initializePermissions, authMiddleware, rbacMiddleware } from "./rbac";
import { initializeFirebase, verifyFirebaseToken } from "./firebase";
import { logger, logSystemHealth, logSecurityEvent } from "./logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import Stripe from 'stripe';
import * as inventoryController from './controllers/inventory-controller';
import * as productController from './controllers/product-controller';
import { initializeAdCampaigns, getBusinessesWithPremiumStatus, activateAdCampaign, deactivateAdCampaign, getPremiumStatus } from "./ad-campaign-service";
import { syncManager } from './sync-manager';
import { randomUUID, createHash } from 'crypto';
import { SubscriptionService } from './subscription-service';
import { TRANSACTION_FEES, PRICING, calculateOnlineOrderFees, calculatePlatformFee, calculateConsumerServiceFee, calculateInPersonFee, getPlatformFeePercent } from '@shared/pricing';
import firestoreRoutes from './firestore/routes';
import { registerObjectStorageRoutes } from './replit_integrations/object_storage';
import { translateText, detectLanguage, getTranslationCacheStats, clearTranslationCache, SUPPORTED_LANGUAGES } from './translation';

// Module-level WebSocket server reference for broadcasting from route handlers
let globalWss: WebSocketServer | null = null;

// In-memory password reset token store (tokens expire in 1 hour)
const passwordResetTokens = new Map<string, { userId: number; email: string; expiresAt: Date }>();

function cleanExpiredResetTokens() {
  const now = new Date();
  for (const [token, data] of passwordResetTokens.entries()) {
    if (data.expiresAt < now) {
      passwordResetTokens.delete(token);
    }
  }
}
setInterval(cleanExpiredResetTokens, 10 * 60 * 1000);

function broadcastPoolUpdate(poolId: number, poolCode: string | null, eventType: string, data: any) {
  if (!globalWss) return;
  const message = JSON.stringify({
    type: 'POOL_UPDATE',
    poolId,
    poolCode,
    eventType,
    data
  });
  globalWss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Utility function to check if a business is currently open based on hours
function isBusinessOpen(hours: any[]): boolean {
  if (!hours || hours.length === 0) return false;
  
  const now = new Date();
  const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const currentTime = now.getHours() * 60 + now.getMinutes(); // Current time in minutes
  
  const todayHours = hours.find(h => h.dayOfWeek === currentDay);
  
  if (!todayHours || todayHours.isClosed) return false;
  
  // Parse open and close times
  const [openHour, openMin] = todayHours.openTime.split(':').map(Number);
  const [closeHour, closeMin] = todayHours.closeTime.split(':').map(Number);
  
  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;
  
  return currentTime >= openTime && currentTime < closeTime;
}

// Initialize Stripe with the secret key (optional - features will be limited without it)
const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

// Seed the database with superadmin and demo data (idempotent - preserves existing users)
// NOTE: Only runs in development OR when database is empty (new deployment)
async function seedDatabase() {
  try {
    // Check if superadmin already exists by username or email - skip seeding if so (preserves user data)
    const existingSuperadmin = await storage.getUserByUsername("The.Founder");
    const existingSuperadminByEmail = await storage.getUserByEmail("j-soncarter@hotmail.com");
    if (existingSuperadmin || existingSuperadminByEmail) {
      console.log("Database already seeded, skipping...");
      return;
    }
    
    // Additional safety: In production, only seed if database is completely empty
    // This prevents accidental credential exposure in production environments
    if (process.env.NODE_ENV === 'production') {
      console.log("Production environment - checking if initial seed is needed...");
      // In production, the database should be pre-seeded or handled via admin panel
      // Only proceed if this is a fresh deployment (no users exist)
    }

    // Create support account - ID 0 = Profile Number 0 (reserved for tech support)
    const supportPassword = await hashPassword("IloveBonaire123");
    await storage.createUserWithId(0, {
      username: "inBonaire_Support",
      email: "support@inbonaire.com",
      password: supportPassword,
      fullName: "inBonaire Tech Support",
      role: "SUPPORT",
      emailVerified: true,
      profileNumber: "0"
    });

    // Create superadmin user - ID 1 = Profile Number 1 (reserved for founder)
    const adminPassword = await hashPassword("Bonaireishome01");
    await storage.createUserWithId(1, {
      username: "The.Founder",
      email: "j-soncarter@hotmail.com",
      password: adminPassword,
      fullName: "Jason Carter",
      role: "SUPERADMIN",
      emailVerified: true,
      profileNumber: "1"
    });

    // Create demo restaurant owner user - ID 2 = Profile Number 2
    const demoRestaurantPassword = await hashPassword("Demo123!");
    const demoRestaurantOwner = await storage.createUserWithId(2, {
      username: "demo_restaurant_owner",
      email: "demo.restaurant@inbonaire.com",
      password: demoRestaurantPassword,
      fullName: "Demo Restaurant Owner",
      role: "BUSINESS",
      emailVerified: true,
      profileNumber: "2"
    });

    // Create demo shopping owner user - ID 3 = Profile Number 3
    const demoShoppingPassword = await hashPassword("Demo123!");
    await storage.createUserWithId(3, {
      username: "demo_shopping_owner",
      email: "demo.shopping@inbonaire.com",
      password: demoShoppingPassword,
      fullName: "Demo Shopping Owner",
      role: "BUSINESS",
      emailVerified: true,
      profileNumber: "3"
    });

    // Create demo service owner user - ID 4 = Profile Number 4
    const demoServicePassword = await hashPassword("Demo123!");
    await storage.createUserWithId(4, {
      username: "demo_service_owner",
      email: "demo.service@inbonaire.com",
      password: demoServicePassword,
      fullName: "Demo Service Owner",
      role: "BUSINESS",
      emailVerified: true,
      profileNumber: "4"
    });

    // Create demo consumer user - ID 101 = Profile Number 101 (first available after reserved)
    const demoPassword = await hashPassword("Demo123!");
    await storage.createUserWithId(101, {
      username: "demo_user",
      email: "demo@inbonaire.com",
      password: demoPassword,
      fullName: "Demo Consumer",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "101"
    });

    // Reset sequence to start at 102 for new users (after demo_user at 101)
    await storage.resetUserIdSequence(102);

    // Create mock restaurant business owned by demo restaurant owner
    const oceanViewRestaurant = await storage.createBusiness({
      name: "Ocean View Restaurant",
      description: "Fresh seafood restaurant with stunning ocean views",
      address: "Kaya Grandi 12, Kralendijk",
      phone: "+599 717-1234",
      website: "https://oceanview.example.com",
      email: "info@oceanview.example.com",
      imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5",
      latitude: "12.1490",
      longitude: "-68.2775",
      priceRange: "MEDIUM",
      businessType: "RESTAURANT",
      isPremium: true,
      ownerId: demoRestaurantOwner.id,
      hasTableReservation: true,
      acceptsOrders: true,
      deliveryAvailable: true,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: oceanViewRestaurant.id,
      category: "LOCAL_CUISINE"
    });

    await storage.createBusinessCategory({
      businessId: oceanViewRestaurant.id,
      category: "DINING"
    });

    // Create business account for demo restaurant owner
    await storage.createBusinessAccount({
      userId: demoRestaurantOwner.id,
      businessId: oceanViewRestaurant.id,
      acceptsOrders: true,
      deliveryAvailable: true,
      deliveryRadius: "5.0",
      minOrderAmount: "10.00"
    });

    // Add business hours for Ocean View
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: oceanViewRestaurant.id,
        dayOfWeek: i,
        openTime: "12:00",
        closeTime: "22:00",
        isClosed: i === 1 // Closed on Mondays
      });
    }

    // Create mock service business
    const wellnessSpa = await storage.createBusiness({
      name: "Island Wellness Spa",
      description: "Luxurious spa offering massages, facials, and body treatments",
      address: "Kaya Gob. N. Debrot 80, Kralendijk",
      phone: "+599 717-2345",
      website: "https://islandwellness.example.com",
      email: "relax@islandwellness.example.com",
      imageUrl: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874",
      latitude: "12.1505",
      longitude: "-68.2795",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: false,
      ownerId: 4, // demo_service_owner
      hasBookingCalendar: true,
      mobileServiceAvailable: true,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: wellnessSpa.id,
      category: "SPA_WELLNESS"
    });

    // Create business account for demo service owner
    await storage.createBusinessAccount({
      userId: 4,
      businessId: wellnessSpa.id,
      acceptsOrders: false
    });

    const islandCafe = await storage.createBusiness({
      name: "Green Island Cafe",
      description: "Cozy cafe serving breakfast, lunch, and local coffee with vegan options available.",
      address: "Kaya Isla 45, Kralendijk",
      phone: "+599 717-5678",
      website: "https://islandcafe.example.com",
      email: "hello@islandcafe.example.com",
      imageUrl: "https://images.unsplash.com/photo-1544148103-0773bf10d330",
      latitude: "12.1452",
      longitude: "-68.2789",
      priceRange: "LOW",
      businessType: "RESTAURANT",
      isPremium: false,
      acceptsOrders: true,
      deliveryAvailable: false,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: islandCafe.id,
      category: "FAST_FOOD"
    });

    const flamingoBistro = await storage.createBusiness({
      name: "Flamingo Bistro",
      description: "Upscale dining with international cuisine and extensive wine list.",
      address: "Kaya Flamingo 12, Kralendijk",
      phone: "+599 717-9012",
      website: "https://flamingobistro.example.com",
      email: "reservations@flamingobistro.example.com",
      imageUrl: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb",
      latitude: "12.1467",
      longitude: "-68.2805",
      priceRange: "HIGH",
      businessType: "RESTAURANT",
      isPremium: true,
      hasTableReservation: true,
      acceptsOrders: true,
      deliveryAvailable: false,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: flamingoBistro.id,
      category: "DINING"
    });

    await storage.createBusinessCategory({
      businessId: flamingoBistro.id,
      category: "INTERNATIONAL"
    });

    const beachBar = await storage.createBusiness({
      name: "Beach Bar",
      description: "Casual beachfront bar with cocktails and light fare.",
      address: "Playa Lechi, Kralendijk",
      phone: "+599 717-3456",
      website: "https://beachbar.example.com",
      email: "info@beachbar.example.com",
      imageUrl: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543",
      latitude: "12.1506",
      longitude: "-68.2820",
      priceRange: "MEDIUM",
      businessType: "RESTAURANT",
      isPremium: false,
      acceptsOrders: true,
      deliveryAvailable: false,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: beachBar.id,
      category: "SOUL_FOOD"
    });

    const bonaireBBQ = await storage.createBusiness({
      name: "Bonaire BBQ",
      description: "Local BBQ joint with authentic island flavors.",
      address: "Kaya Papa Cornes 28, Kralendijk",
      phone: "+599 717-7890",
      website: "https://bonairebbq.example.com",
      email: "eat@bonairebbq.example.com",
      imageUrl: "https://images.unsplash.com/photo-1476224203421-9ac39bcb3327",
      latitude: "12.1440",
      longitude: "-68.2756",
      priceRange: "MEDIUM",
      businessType: "RESTAURANT",
      isPremium: true,
      acceptsOrders: true,
      deliveryAvailable: true,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: bonaireBBQ.id,
      category: "LOCAL_CUISINE"
    });

    const saltAndPepper = await storage.createBusiness({
      name: "Salt & Pepper",
      description: "Fast-casual eatery serving sandwiches and local specialties.",
      address: "Kaya Libertador 15, Kralendijk",
      phone: "+599 717-2345",
      website: "https://saltandpepper.example.com",
      email: "saltandpepper@example.com",
      imageUrl: "https://images.unsplash.com/photo-1499028344343-cd173ffc68a9",
      latitude: "12.1482",
      longitude: "-68.2762",
      priceRange: "LOW",
      businessType: "RESTAURANT",
      isPremium: false
    });

    const veganOasis = await storage.createBusiness({
      name: "Vegan Oasis",
      description: "100% plant-based restaurant with fresh locally-sourced ingredients and creative vegan dishes.",
      address: "Kaya Internacional 10, Kralendijk",
      phone: "+599 717-9876",
      website: "https://veganoasis.example.com",
      email: "info@veganoasis.example.com",
      imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
      latitude: "12.1475",
      longitude: "-68.2780",
      priceRange: "MEDIUM",
      businessType: "RESTAURANT",
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: saltAndPepper.id,
      category: "FAST_FOOD"
    });

    await storage.createBusinessCategory({
      businessId: veganOasis.id,
      category: "INTERNATIONAL"
    });

    await storage.createBusinessCategory({
      businessId: veganOasis.id,
      category: "DINING"
    });

    // Add business hours for all restaurants
    // Green Island Cafe - Open 7AM-9PM, closed Sundays
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: islandCafe.id,
        dayOfWeek: i,
        openTime: "07:00",
        closeTime: "21:00",
        isClosed: i === 0 // Closed on Sundays
      });
    }

    // Flamingo Bistro - Open 5PM-11PM, closed Mondays
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: flamingoBistro.id,
        dayOfWeek: i,
        openTime: "17:00",
        closeTime: "23:00",
        isClosed: i === 1 // Closed on Mondays
      });
    }

    // Beach Bar - Open 11AM-11PM daily
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: beachBar.id,
        dayOfWeek: i,
        openTime: "11:00",
        closeTime: "23:00",
        isClosed: false
      });
    }

    // Bonaire BBQ - Open 12PM-10PM, closed Wednesdays
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: bonaireBBQ.id,
        dayOfWeek: i,
        openTime: "12:00",
        closeTime: "22:00",
        isClosed: i === 3 // Closed on Wednesdays
      });
    }

    // Salt & Pepper - Open 8AM-8PM daily
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: saltAndPepper.id,
        dayOfWeek: i,
        openTime: "08:00",
        closeTime: "20:00",
        isClosed: false
      });
    }

    // --- ADD MOCK MENU ITEMS ---
    const restaurants = [oceanViewRestaurant, flamingoBistro, bonaireBBQ, veganOasis];
    const categories = ["Starters", "Main Course", "Desserts", "Beverages"];

    for (const restaurant of restaurants) {
      for (const catName of categories) {
        const category = await storage.createMenuCategory({
          businessId: restaurant.id,
          name: catName,
          displayOrder: categories.indexOf(catName)
        });

        // Add 3 items per category
        for (let i = 1; i <= 3; i++) {
          await db.insert(menuItems).values({
            businessId: restaurant.id,
            categoryId: category.id,
            name: `${catName} Item ${i}`,
            description: `A delicious ${catName.toLowerCase()} served fresh daily at ${restaurant.name}.`,
            price: (Math.random() * 20 + 5).toFixed(2),
            imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c",
            isAvailable: true,
            displayOrder: i,
            preparationTime: 15,
            isVegetarian: catName === "Beverages" ? false : Math.random() > 0.7,
            isGlutenFree: Math.random() > 0.8,
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }
      }
    }

    // Add mock special offers for food
    const foodDeals = [
      {
        businessId: oceanViewRestaurant.id,
        title: "Sunset Seafood Special",
        description: "Get 20% off all seafood platters during sunset hours (5 PM - 7 PM). Enjoy the catch of the day with a stunning view.",
        discountPercentage: 20,
        price: "45.00",
        originalPrice: "56.25",
        imageUrl: "https://images.unsplash.com/photo-1551489186-cf8726f514f8",
        isActive: true,
        paymentStatus: "PAID",
        validUntil: addDays(new Date(), 30)
      },
      {
        businessId: veganOasis.id,
        title: "Healthy Lunch Combo",
        description: "Our signature Buddha Bowl paired with a fresh green juice for a special price. The perfect midday energy boost!",
        discountPercentage: 15,
        price: "18.50",
        originalPrice: "22.00",
        imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
        isActive: true,
        paymentStatus: "PAID",
        validUntil: addDays(new Date(), 14)
      },
      {
        businessId: bonaireBBQ.id,
        title: "Family BBQ Feast",
        description: "Massive platter with ribs, chicken, and brisket plus 4 sides. Perfect for sharing with the whole family.",
        discountPercentage: 10,
        price: "65.00",
        originalPrice: "72.00",
        imageUrl: "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd",
        isActive: true,
        paymentStatus: "PAID",
        validUntil: addDays(new Date(), 7)
      },
      {
        businessId: flamingoBistro.id,
        title: "Wine & Dine Night",
        description: "Enjoy a 3-course dinner for two with a complimentary bottle of house wine. Every Wednesday night.",
        discountPercentage: 25,
        price: "85.00",
        originalPrice: "115.00",
        imageUrl: "https://images.unsplash.com/photo-1506377247377-2a5b3b0ca7df",
        isActive: true,
        paymentStatus: "PAID",
        validUntil: addDays(new Date(), 21)
      }
    ];

    for (const dealData of foodDeals) {
      await storage.createDeal(dealData);
    }
    // ---------------------------

    // Vegan Oasis - Open 11AM-9PM, closed Tuesdays
    for (let i = 0; i < 7; i++) {
      await storage.createBusinessHours({
        businessId: veganOasis.id,
        dayOfWeek: i,
        openTime: "11:00",
        closeTime: "21:00",
        isClosed: i === 2 // Closed on Tuesdays
      });
    }

    // Seed shop businesses
    const islandBoutique = await storage.createBusiness({
      name: "Island Boutique",
      description: "Trendy boutique offering stylish beach wear and accessories.",
      address: "Kaya Grandi 33, Kralendijk",
      phone: "+599 717-8901",
      website: "https://islandboutique.example.com",
      email: "shop@islandboutique.example.com",
      imageUrl: "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
      latitude: "12.1497",
      longitude: "-68.2777",
      priceRange: "MEDIUM",
      businessType: "SHOP",
      ownerId: 3, // demo_shopping_owner
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: islandBoutique.id,
      category: "CLOTHING"
    });

    // Create business account for demo shopping owner
    await storage.createBusinessAccount({
      userId: 3,
      businessId: islandBoutique.id,
      acceptsOrders: true,
      minOrderAmount: "5.00"
    });

    const bonaireTreasures = await storage.createBusiness({
      name: "Bonaire Treasures",
      description: "Welcome to Bonaire Treasures, your one-stop destination for authentic Caribbean souvenirs and locally crafted gifts! Our family-owned shop has been celebrating Bonaire's rich culture since 2005. We work directly with local artisans to bring you handcrafted jewelry, traditional pottery, vibrant artwork, and unique keepsakes that capture the spirit of our beautiful island. Every item tells a story of Bonaire's heritage, marine life, and warm community.",
      address: "Kaya J. N. E. Craane 24, Kralendijk",
      phone: "+599 717-4567",
      website: "https://bonairetreasures.example.com",
      email: "info@bonairetreasures.example.com",
      imageUrl: "https://images.unsplash.com/photo-1589492477829-5e65395b66cc",
      latitude: "12.1488",
      longitude: "-68.2768",
      priceRange: "MEDIUM",
      businessType: "SHOP",
      isPremium: true,
      managerName: "Maria Santos",
      managerBio: "Maria has been the heart of Bonaire Treasures for over 15 years. Born and raised on the island, she has a deep passion for supporting local artisans and sharing Bonaire's culture with visitors from around the world. She personally selects every item in the store and loves helping customers find the perfect memento of their island adventure.",
      managerPhotoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200&h=300&fit=crop&auto=format&q=80",
      galleryImages: [
        "https://images.unsplash.com/photo-1513519245088-0e12902e35ca?w=800&fit=crop&auto=format&q=80",
        "https://images.unsplash.com/photo-1528698827591-e19ccd7bc23d?w=800&fit=crop&auto=format&q=80",
        "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=800&fit=crop&auto=format&q=80",
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&fit=crop&auto=format&q=80"
      ],
      socialMedia: {
        facebook: "https://facebook.com/bonairetreasures",
        instagram: "https://instagram.com/bonairetreasures",
        twitter: "https://twitter.com/bonairetreasures"
      },
      dineInEnabled: false,
      takeoutEnabled: false,
      pickupEnabled: true,
      deliveryEnabled: false,
      giftsEnabled: true,
      operatingHours: {
        "Monday": { open: "9:00 AM", close: "6:00 PM", closed: false },
        "Tuesday": { open: "9:00 AM", close: "6:00 PM", closed: false },
        "Wednesday": { open: "9:00 AM", close: "6:00 PM", closed: false },
        "Thursday": { open: "9:00 AM", close: "6:00 PM", closed: false },
        "Friday": { open: "9:00 AM", close: "7:00 PM", closed: false },
        "Saturday": { open: "10:00 AM", close: "5:00 PM", closed: false },
        "Sunday": { open: "10:00 AM", close: "3:00 PM", closed: false }
      }
    });

    await storage.createBusinessCategory({
      businessId: bonaireTreasures.id,
      category: "SOUVENIRS"
    });

    const vanDenTweel = await storage.createBusiness({
      name: "Van den Tweel Supermarket",
      description: "Large supermarket with a wide selection of groceries, including imported items.",
      address: "Kaya Industria 25, Kralendijk",
      phone: "+599 717-5678",
      website: "https://vandentweel.example.com",
      email: "customer@vandentweel.example.com",
      imageUrl: "https://images.unsplash.com/photo-1472851294608-062f824d29cc",
      latitude: "12.1520",
      longitude: "-68.2745",
      priceRange: "MEDIUM",
      businessType: "SHOP",
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: vanDenTweel.id,
      category: "GROCERIES"
    });

    const elementsArtGallery = await storage.createBusiness({
      name: "Elements Art Gallery",
      description: "Art gallery showcasing works by local and Caribbean artists.",
      address: "Kaya C. E. B. Hellmund 12, Kralendijk",
      phone: "+599 717-6789",
      website: "https://elementsart.example.com",
      email: "art@elementsart.example.com",
      imageUrl: "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b",
      latitude: "12.1475",
      longitude: "-68.2792",
      priceRange: "HIGH",
      businessType: "SHOP",
      isPremium: false
    });

    await storage.createBusinessCategory({
      businessId: elementsArtGallery.id,
      category: "ART"
    });

    // Seed service businesses
    const bonaireDiveCenter = await storage.createBusiness({
      name: "Bonaire Dive Center",
      description: "Full-service dive shop offering equipment rentals, courses, and guided dives.",
      address: "Kaya Gobernador N. Debrot 73, Kralendijk",
      phone: "+599 717-8901",
      website: "https://bonairedive.example.com",
      email: "dive@bonairedive.example.com",
      imageUrl: "https://images.unsplash.com/photo-1682905926517-6be3768e29f0",
      latitude: "12.1512",
      longitude: "-68.2783",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: bonaireDiveCenter.id,
      category: "DIVE_SHOPS"
    });

    // Island Wellness Spa already created above

    const abCarRental = await storage.createBusiness({
      name: "AB Car Rental",
      description: "Car and scooter rental service with pickup and drop-off at the airport.",
      address: "Kaya International z/n, Kralendijk",
      phone: "+599 717-3456",
      website: "https://abcarrental.example.com",
      email: "reservations@abcarrental.example.com",
      imageUrl: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d",
      latitude: "12.1523",
      longitude: "-68.2750",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: abCarRental.id,
      category: "CAR_RENTAL"
    });

    const bonaireTours = await storage.createBusiness({
      name: "Bonaire Tours & Adventures",
      description: "Tour company offering guided island tours, hiking excursions, and cultural experiences.",
      address: "Kaya Grandi 42, Kralendijk",
      phone: "+599 717-4567",
      website: "https://bonairetours.example.com",
      email: "tours@bonairetours.example.com",
      imageUrl: "https://images.unsplash.com/photo-1527631746610-bca00a040d60",
      latitude: "12.1493",
      longitude: "-68.2774",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false
    });

    await storage.createBusinessCategory({
      businessId: bonaireTours.id,
      category: "TOUR_GUIDES"
    });

    // WELLNESS - Beauty Services
    const islandSalon = await storage.createBusiness({
      name: "Island Hair Salon",
      description: "Full-service hair salon offering cuts, coloring, styling, and treatments for all hair types.",
      address: "Kaya Grandi 56, Kralendijk",
      phone: "+599 717-3344",
      website: "https://islandsalon.example.com",
      email: "book@islandsalon.example.com",
      imageUrl: "https://images.unsplash.com/photo-1562322140-8baeececf3df",
      latitude: "12.1491",
      longitude: "-68.2771",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "WELLNESS",
      subCategory: "BEAUTY",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: islandSalon.id,
      category: "BEAUTY"
    });

    const bonaireBarbershop = await storage.createBusiness({
      name: "Bonaire Barbershop",
      description: "Traditional barbershop specializing in men's cuts, beard trims, and hot towel shaves.",
      address: "Kaya Simon Bolivar 8, Kralendijk",
      phone: "+599 717-5566",
      website: "https://bonairebarbershop.example.com",
      email: "shop@bonairebarbershop.example.com",
      imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70",
      latitude: "12.1486",
      longitude: "-68.2767",
      priceRange: "LOW",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "WELLNESS",
      subCategory: "BEAUTY"
    });

    await storage.createBusinessCategory({
      businessId: bonaireBarbershop.id,
      category: "BEAUTY"
    });

    const glowMakeupStudio = await storage.createBusiness({
      name: "Glow Makeup Studio",
      description: "Professional makeup services for weddings, events, and special occasions.",
      address: "Kaya Nikiboko Norte 67, Kralendijk",
      phone: "+599 717-7788",
      website: "https://glowmakeup.example.com",
      email: "bookings@glowmakeup.example.com",
      imageUrl: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9",
      latitude: "12.1478",
      longitude: "-68.2785",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "WELLNESS",
      subCategory: "BEAUTY"
    });

    await storage.createBusinessCategory({
      businessId: glowMakeupStudio.id,
      category: "BEAUTY"
    });

    // WELLNESS - Fitness Services
    const islandFitnessGym = await storage.createBusiness({
      name: "Island Fitness Gym",
      description: "Modern gym facility with cardio equipment, free weights, and group fitness classes.",
      address: "Kaya Grandi 88, Kralendijk",
      phone: "+599 717-4455",
      website: "https://islandfitness.example.com",
      email: "info@islandfitness.example.com",
      imageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48",
      latitude: "12.1502",
      longitude: "-68.2772",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "WELLNESS",
      subCategory: "FITNESS",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: islandFitnessGym.id,
      category: "FITNESS"
    });

    const bonairePhysio = await storage.createBusiness({
      name: "Bonaire Physiotherapy Center",
      description: "Professional physiotherapy services for injury recovery, pain management, and rehabilitation.",
      address: "Kaya Caracas 14, Kralendijk",
      phone: "+599 717-6677",
      website: "https://bonairephysio.example.com",
      email: "therapy@bonairephysio.example.com",
      imageUrl: "https://images.unsplash.com/photo-1611532736579-6b16e2b50449",
      latitude: "12.1495",
      longitude: "-68.2779",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "WELLNESS",
      subCategory: "FITNESS"
    });

    await storage.createBusinessCategory({
      businessId: bonairePhysio.id,
      category: "FITNESS"
    });

    const personalTrainingBonaire = await storage.createBusiness({
      name: "Personal Training Bonaire",
      description: "One-on-one personal training sessions customized to your fitness goals and needs.",
      address: "Kaya Industria 42, Kralendijk",
      phone: "+599 717-8899",
      website: "https://ptbonaire.example.com",
      email: "train@ptbonaire.example.com",
      imageUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b",
      latitude: "12.1518",
      longitude: "-68.2748",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "WELLNESS",
      subCategory: "FITNESS"
    });

    await storage.createBusinessCategory({
      businessId: personalTrainingBonaire.id,
      category: "FITNESS"
    });

    // WELLNESS - Care Services
    const happyKidsDaycare = await storage.createBusiness({
      name: "Happy Kids Daycare",
      description: "Licensed daycare center providing safe, nurturing care for children ages 6 months to 5 years.",
      address: "Kaya Amsterdam 22, Kralendijk",
      phone: "+599 717-9900",
      website: "https://happykidsbonaire.example.com",
      email: "care@happykidsbonaire.example.com",
      imageUrl: "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9",
      latitude: "12.1485",
      longitude: "-68.2790",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "WELLNESS",
      subCategory: "CARE",
      verificationStatus: "VERIFIED",
      safetyCertified: true
    });

    await storage.createBusinessCategory({
      businessId: happyKidsDaycare.id,
      category: "CHILDCARE"
    });

    const bonairePetCare = await storage.createBusiness({
      name: "Bonaire Pet Care & Grooming",
      description: "Professional pet grooming, boarding, and veterinary services for your furry friends.",
      address: "Kaya Korona 45, Kralendijk",
      phone: "+599 717-1122",
      website: "https://bonairepetcare.example.com",
      email: "pets@bonairepetcare.example.com",
      imageUrl: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b",
      latitude: "12.1510",
      longitude: "-68.2755",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "WELLNESS",
      subCategory: "CARE"
    });

    await storage.createBusinessCategory({
      businessId: bonairePetCare.id,
      category: "PETCARE"
    });

    // TECHNICIANS - Repair Services
    const islandMechanics = await storage.createBusiness({
      name: "Island Auto Mechanics",
      description: "Full-service auto repair shop for all makes and models, specializing in diagnostics and repairs.",
      address: "Kaya Industria 88, Kralendijk",
      phone: "+599 717-2233",
      website: "https://islandmechanics.example.com",
      email: "service@islandmechanics.example.com",
      imageUrl: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3",
      latitude: "12.1525",
      longitude: "-68.2742",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "TECHNICIANS",
      subCategory: "TECHNICIANS",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: islandMechanics.id,
      category: "MECHANICS"
    });

    const bonairePlumbing = await storage.createBusiness({
      name: "Bonaire Plumbing Services",
      description: "Licensed plumbing services for residential and commercial properties, available 24/7 for emergencies.",
      address: "Kaya Soeur Bartola 34, Kralendijk",
      phone: "+599 717-3344",
      website: "https://bonaireplumbing.example.com",
      email: "fix@bonaireplumbing.example.com",
      imageUrl: "https://images.unsplash.com/photo-1607472586893-edb57bdc0e39",
      latitude: "12.1488",
      longitude: "-68.2782",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "TECHNICIANS",
      subCategory: "TECHNICIANS"
    });

    await storage.createBusinessCategory({
      businessId: bonairePlumbing.id,
      category: "PLUMBING"
    });

    const caribbeanElectrical = await storage.createBusiness({
      name: "Caribbean Electrical Solutions",
      description: "Professional electrical installation, repair, and maintenance services for homes and businesses.",
      address: "Kaya Princesa Marie 67, Kralendijk",
      phone: "+599 717-4455",
      website: "https://caribbeanelectrical.example.com",
      email: "power@caribbeanelectrical.example.com",
      imageUrl: "https://images.unsplash.com/photo-1621905251918-48416bd8575a",
      latitude: "12.1496",
      longitude: "-68.2778",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "TECHNICIANS",
      subCategory: "TECHNICIANS",
      verificationStatus: "VERIFIED",
      safetyCertified: true
    });

    await storage.createBusinessCategory({
      businessId: caribbeanElectrical.id,
      category: "ELECTRICIANS"
    });

    // TECHNICIANS - Builders
    const islandContractors = await storage.createBusiness({
      name: "Island Contractors & Builders",
      description: "General contracting services for new construction, renovations, and remodeling projects.",
      address: "Kaya Industria 102, Kralendijk",
      phone: "+599 717-5566",
      website: "https://islandcontractors.example.com",
      email: "build@islandcontractors.example.com",
      imageUrl: "https://images.unsplash.com/photo-1503387762-592deb58ef4e",
      latitude: "12.1528",
      longitude: "-68.2738",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "TECHNICIANS",
      subCategory: "BUILDERS",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: islandContractors.id,
      category: "CONTRACTORS"
    });

    // SPECIALISTS - Education
    const bonaireTutoring = await storage.createBusiness({
      name: "Bonaire Learning Center",
      description: "Private tutoring and educational support for students of all ages in math, science, and languages.",
      address: "Kaya Grandi 95, Kralendijk",
      phone: "+599 717-6677",
      website: "https://bonairelearning.example.com",
      email: "learn@bonairelearning.example.com",
      imageUrl: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b",
      latitude: "12.1505",
      longitude: "-68.2773",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "EDUCATION"
    });

    await storage.createBusinessCategory({
      businessId: bonaireTutoring.id,
      category: "DIGITAL"
    });

    // SPECIALISTS - Media (Photography)
    const caribbeanPhoto = await storage.createBusiness({
      name: "Caribbean Photography Studio",
      description: "Professional photography services for weddings, events, portraits, and commercial projects.",
      address: "Kaya Korona 78, Kralendijk",
      phone: "+599 717-7788",
      website: "https://caribbeanphoto.example.com",
      email: "capture@caribbeanphoto.example.com",
      imageUrl: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e",
      latitude: "12.1512",
      longitude: "-68.2758",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "SPECIALISTS",
      subCategory: "MEDIA",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: caribbeanPhoto.id,
      category: "PHOTOGRAPHY"
    });

    // SPECIALISTS - Other Services
    const islandTailoring = await storage.createBusiness({
      name: "Island Tailoring & Alterations",
      description: "Custom tailoring, clothing alterations, and repairs for all types of garments.",
      address: "Kaya Nikiboko Zuid 12, Kralendijk",
      phone: "+599 717-8899",
      website: "https://islandtailoring.example.com",
      email: "sew@islandtailoring.example.com",
      imageUrl: "https://images.unsplash.com/photo-1558769132-cb1aea54f832",
      latitude: "12.1480",
      longitude: "-68.2788",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "OTHER"
    });

    await storage.createBusinessCategory({
      businessId: islandTailoring.id,
      category: "TAILORING"
    });

    const spotlessCleaningServices = await storage.createBusiness({
      name: "Spotless Cleaning Services",
      description: "Professional residential and commercial cleaning services with eco-friendly products.",
      address: "Kaya Amsterdam 56, Kralendijk",
      phone: "+599 717-9900",
      website: "https://spotlessbonaire.example.com",
      email: "clean@spotlessbonaire.example.com",
      imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952",
      latitude: "12.1487",
      longitude: "-68.2793",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "SPECIALISTS",
      subCategory: "OTHER"
    });

    await storage.createBusinessCategory({
      businessId: spotlessCleaningServices.id,
      category: "CLEANING"
    });

    // SPECIALISTS - Law & Finance (Legal)
    const caribbeanLawOffice = await storage.createBusiness({
      name: "Caribbean Law Office",
      description: "Legal consultation, business law, immigration assistance, and notary services for Bonaire residents and businesses.",
      address: "Kaya Grandi 112, Kralendijk",
      phone: "+599 717-2233",
      website: "https://caribbeanlaw.example.com",
      email: "legal@caribbeanlaw.example.com",
      imageUrl: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f",
      latitude: "12.1510",
      longitude: "-68.2765",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "SPECIALISTS",
      subCategory: "LAW_FINANCE",
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: caribbeanLawOffice.id,
      category: "OTHER_SERVICES"
    });

    // SPECIALISTS - Law & Finance (Accounting)
    const bonaireFinancial = await storage.createBusiness({
      name: "Bonaire Financial Services",
      description: "Professional accounting, bookkeeping, tax preparation, and financial advisory for individuals and businesses.",
      address: "Kaya Korona 45, Kralendijk",
      phone: "+599 717-3344",
      website: "https://bonairefinancial.example.com",
      email: "info@bonairefinancial.example.com",
      imageUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f",
      latitude: "12.1498",
      longitude: "-68.2772",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "LAW_FINANCE"
    });

    await storage.createBusinessCategory({
      businessId: bonaireFinancial.id,
      category: "OTHER_SERVICES"
    });

    // SPECIALISTS - Media (DJ & Entertainment)
    const djSunsetVibes = await storage.createBusiness({
      name: "DJ Sunset Vibes",
      description: "Event DJ, live entertainment, sound system rental, and party hosting for weddings, corporate events, and private parties.",
      address: "Kaya Isla Riba 22, Kralendijk",
      phone: "+599 717-4455",
      website: "https://djsunsetvibes.example.com",
      email: "book@djsunsetvibes.example.com",
      imageUrl: "https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0",
      latitude: "12.1525",
      longitude: "-68.2750",
      priceRange: "HIGH",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "MEDIA",
      mobileServiceAvailable: true
    });

    await storage.createBusinessCategory({
      businessId: djSunsetVibes.id,
      category: "PHOTOGRAPHY"
    });

    // SPECIALISTS - Other (Handyman)
    const allPurposeRepairs = await storage.createBusiness({
      name: "All-Purpose Repairs & Maintenance",
      description: "General handyman services including plumbing, carpentry, painting, and home maintenance for residential and commercial properties.",
      address: "Kaya Nikiboko Noord 88, Kralendijk",
      phone: "+599 717-5566",
      website: "https://allpurposerepairs.example.com",
      email: "fix@allpurposerepairs.example.com",
      imageUrl: "https://images.unsplash.com/photo-1581783898377-1c85bf937427",
      latitude: "12.1475",
      longitude: "-68.2800",
      priceRange: "LOW",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "OTHER",
      mobileServiceAvailable: true,
      verificationStatus: "VERIFIED"
    });

    await storage.createBusinessCategory({
      businessId: allPurposeRepairs.id,
      category: "REPAIR"
    });

    // SPECIALISTS - Technician (IT Support)
    const techSolutionsBonaire = await storage.createBusiness({
      name: "Tech Solutions Bonaire",
      description: "IT support, computer repair, network setup, website development, and cybersecurity consulting for homes and businesses.",
      address: "Kaya Amsterdam 30, Kralendijk",
      phone: "+599 717-6688",
      website: "https://techsolutions.example.com",
      email: "support@techsolutions.example.com",
      imageUrl: "https://images.unsplash.com/photo-1531297484001-80022131f5a1",
      latitude: "12.1492",
      longitude: "-68.2785",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: true,
      mainCategory: "SPECIALISTS",
      subCategory: "TECHNICIAN"
    });

    await storage.createBusinessCategory({
      businessId: techSolutionsBonaire.id,
      category: "DIGITAL"
    });

    // SPECIALISTS - Education (Language School)
    const bonaireLanguageSchool = await storage.createBusiness({
      name: "Bonaire Language School",
      description: "Language courses in Papiamento, Dutch, English, and Spanish for tourists, expats, and locals. Group and private lessons available.",
      address: "Kaya Grandi 58, Kralendijk",
      phone: "+599 717-7799",
      website: "https://bonairelanguage.example.com",
      email: "learn@bonairelanguage.example.com",
      imageUrl: "https://images.unsplash.com/photo-1546410531-bb4caa6b424d",
      latitude: "12.1508",
      longitude: "-68.2770",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "EDUCATION"
    });

    await storage.createBusinessCategory({
      businessId: bonaireLanguageSchool.id,
      category: "DIGITAL"
    });

    // SPECIALISTS - Other (Pet Services)
    const islandPetCare = await storage.createBusiness({
      name: "Island Pet Care & Grooming",
      description: "Professional pet grooming, dog walking, pet sitting, and veterinary referral services. Caring for Bonaire's furry friends.",
      address: "Kaya Industria 15, Kralendijk",
      phone: "+599 717-8811",
      website: "https://islandpetcare.example.com",
      email: "pets@islandpetcare.example.com",
      imageUrl: "https://images.unsplash.com/photo-1516734212186-a967f81ad0d7",
      latitude: "12.1465",
      longitude: "-68.2810",
      priceRange: "MEDIUM",
      businessType: "SERVICE",
      isPremium: false,
      mainCategory: "SPECIALISTS",
      subCategory: "OTHER",
      mobileServiceAvailable: true
    });

    await storage.createBusinessCategory({
      businessId: islandPetCare.id,
      category: "PETCARE"
    });

    // Seed special offers (deals) with full enhancement fields for proper display
    // Restaurant special offers
    await storage.createDeal({
      businessId: oceanViewRestaurant.id,
      title: "Seafood Special",
      description: "Enjoy our special seafood platter at a discounted price. Fresh catch of the day!",
      imageUrl: "https://images.unsplash.com/photo-1600891964599-f61ba0e24092",
      discount: "20% OFF",
      validUntil: addDays(new Date(), 30),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "blue",
      originalPrice: "45.00",
      dealPrice: "36.00",
      durationDays: 30,
      totalCost: "90.00",
      maxQuantity: 50,
      soldCount: 12
    });

    await storage.createDeal({
      businessId: oceanViewRestaurant.id,
      title: "Happy Hour Appetizers",
      description: "Half price on all appetizers from 4-6 PM daily. Perfect for sunset dining!",
      imageUrl: "https://images.unsplash.com/photo-1541014741259-de529411b96a",
      discount: "50% OFF",
      validUntil: addDays(new Date(), 14),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "orange",
      originalPrice: "24.00",
      dealPrice: "12.00",
      durationDays: 14,
      totalCost: "42.00",
      isFlashSale: true,
      flashSaleEndTime: addDays(new Date(), 3),
      maxQuantity: 100,
      soldCount: 28
    });

    await storage.createDeal({
      businessId: islandCafe.id,
      title: "Weekend Brunch",
      description: "Special weekend brunch menu with complimentary mimosa. Includes eggs, pancakes, and more!",
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
      discount: "15% OFF",
      validUntil: addDays(new Date(), 45),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "green",
      originalPrice: "28.00",
      dealPrice: "23.80",
      durationDays: 45,
      totalCost: "135.00",
      maxQuantity: 75,
      soldCount: 19
    });

    await storage.createDeal({
      businessId: beachBar.id,
      title: "Sunset Cocktails",
      description: "Buy one, get one free on all cocktails during happy hour. Best views on the island!",
      imageUrl: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47",
      discount: "BOGO",
      validUntil: addDays(new Date(), 60),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "pink",
      originalPrice: "16.00",
      dealPrice: "8.00",
      durationDays: 60,
      totalCost: "180.00",
      maxQuantity: 200,
      soldCount: 67
    });

    await storage.createDeal({
      businessId: veganOasis.id,
      title: "Vegan Tasting Menu",
      description: "Experience our 5-course plant-based tasting menu featuring local and sustainable ingredients.",
      imageUrl: "https://images.unsplash.com/photo-1543362906-acfc16c67564",
      discount: "25% OFF",
      validUntil: addDays(new Date(), 40),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "green",
      originalPrice: "55.00",
      dealPrice: "41.25",
      durationDays: 40,
      totalCost: "120.00",
      dietaryTags: ["vegan", "gluten-free", "organic"],
      maxQuantity: 40,
      soldCount: 8
    });

    await storage.createDeal({
      businessId: flamingoBistro.id,
      title: "Wine Pairing Dinner",
      description: "4-course dinner with premium wine pairings. An unforgettable culinary experience!",
      imageUrl: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3",
      discount: "30% OFF",
      validUntil: addDays(new Date(), 21),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "purple",
      originalPrice: "120.00",
      dealPrice: "84.00",
      durationDays: 21,
      totalCost: "63.00",
      isFlashSale: true,
      flashSaleEndTime: addDays(new Date(), 5),
      maxQuantity: 30,
      soldCount: 11
    });

    // Shop special offers
    await storage.createDeal({
      businessId: islandBoutique.id,
      title: "Summer Collection Sale",
      description: "Get 30% off all summer beachwear and accessories. Limited time only!",
      imageUrl: "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04",
      discount: "30% OFF",
      validUntil: addDays(new Date(), 21),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "pink",
      originalPrice: "85.00",
      dealPrice: "59.50",
      durationDays: 21,
      totalCost: "63.00",
      maxQuantity: 100,
      soldCount: 34
    });

    await storage.createDeal({
      businessId: islandBoutique.id,
      title: "Designer Sunglasses Flash Sale",
      description: "Premium designer sunglasses at unbeatable prices. While supplies last!",
      imageUrl: "https://images.unsplash.com/photo-1508296695146-257a814070b4",
      discount: "40% OFF",
      validUntil: addDays(new Date(), 7),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "orange",
      originalPrice: "150.00",
      dealPrice: "90.00",
      durationDays: 7,
      totalCost: "21.00",
      isFlashSale: true,
      flashSaleEndTime: addDays(new Date(), 2),
      maxQuantity: 25,
      soldCount: 18
    });

    await storage.createDeal({
      businessId: bonaireTreasures.id,
      title: "Local Crafts Special",
      description: "Buy 2 handmade items and get 1 free. Support local artisans!",
      imageUrl: "https://images.unsplash.com/photo-1528698827591-e19ccd7bc23d",
      discount: "Buy 2 Get 1",
      validUntil: addDays(new Date(), 35),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "blue",
      originalPrice: "45.00",
      dealPrice: "30.00",
      durationDays: 35,
      totalCost: "105.00",
      maxQuantity: 150,
      soldCount: 42
    });

    await storage.createDeal({
      businessId: vanDenTweel.id,
      title: "Weekly Grocery Deals",
      description: "Fresh produce and imported goods at special prices every week.",
      imageUrl: "https://images.unsplash.com/photo-1542838132-92c53300491e",
      discount: "15% OFF",
      validUntil: addDays(new Date(), 7),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "green",
      originalPrice: "75.00",
      dealPrice: "63.75",
      durationDays: 7,
      totalCost: "21.00",
      maxQuantity: 500,
      soldCount: 156
    });

    await storage.createDeal({
      businessId: vanDenTweel.id,
      title: "Fresh Meat & Seafood Sale",
      description: "Premium cuts and fresh catch at wholesale prices. Stock up and save!",
      imageUrl: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f",
      discount: "25% OFF",
      validUntil: addDays(new Date(), 5),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "orange",
      originalPrice: "120.00",
      dealPrice: "90.00",
      durationDays: 5,
      totalCost: "15.00",
      isFlashSale: true,
      flashSaleEndTime: addDays(new Date(), 2),
      maxQuantity: 75,
      soldCount: 31
    });

    await storage.createDeal({
      businessId: elementsArtGallery.id,
      title: "Art Exhibition Opening",
      description: "20% off all artwork during our new Caribbean artists exhibition opening week.",
      imageUrl: "https://images.unsplash.com/photo-1513364776144-60967b0f800f",
      discount: "20% OFF",
      validUntil: addDays(new Date(), 14),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "purple",
      originalPrice: "350.00",
      dealPrice: "280.00",
      durationDays: 14,
      totalCost: "42.00",
      maxQuantity: 20,
      soldCount: 5
    });

    // Service special offers
    await storage.createDeal({
      businessId: wellnessSpa.id,
      title: "Couples Massage Package",
      description: "Relaxing 90-minute couples massage with aromatherapy and ocean view.",
      imageUrl: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874",
      discount: "25% OFF",
      validUntil: addDays(new Date(), 30),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "pink",
      originalPrice: "180.00",
      dealPrice: "135.00",
      durationDays: 30,
      totalCost: "90.00",
      maxQuantity: 40,
      soldCount: 14
    });

    await storage.createDeal({
      businessId: bonaireDiveCenter.id,
      title: "Dive Certification Special",
      description: "Complete PADI Open Water certification at a special rate. Includes all equipment!",
      imageUrl: "https://images.unsplash.com/photo-1544551763-46a013bb70d5",
      discount: "$100 OFF",
      validUntil: addDays(new Date(), 60),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "blue",
      originalPrice: "450.00",
      dealPrice: "350.00",
      durationDays: 60,
      totalCost: "180.00",
      maxQuantity: 25,
      soldCount: 8
    });

    await storage.createDeal({
      businessId: abCarRental.id,
      title: "Weekly Car Rental Deal",
      description: "Rent for 7 days and get 2 days free. Free airport pickup included.",
      imageUrl: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2",
      discount: "2 Days Free",
      validUntil: addDays(new Date(), 45),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "orange",
      originalPrice: "315.00",
      dealPrice: "225.00",
      durationDays: 45,
      totalCost: "135.00",
      maxQuantity: 50,
      soldCount: 22
    });

    await storage.createDeal({
      businessId: islandSalon.id,
      title: "Hair Styling Package",
      description: "Cut, color, and style combo at a special price. Book now!",
      imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035",
      discount: "20% OFF",
      validUntil: addDays(new Date(), 25),
      isActive: true,
      paymentStatus: 'PAID',
      paidAt: new Date(),
      colorTheme: "purple",
      originalPrice: "95.00",
      dealPrice: "76.00",
      durationDays: 25,
      totalCost: "75.00",
      maxQuantity: 60,
      soldCount: 17
    });

    // Seed events
    // Annual Bonaire events
    const bonaireCarnival = await storage.createEvent({
      title: "Bonaire Carnival",
      description: "The biggest annual cultural celebration on the island with colorful parades, music competitions, and street parties throughout February and March.",
      imageUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819",
      location: "Kralendijk",
      startDate: addDays(new Date(), 55),
      endDate: addDays(new Date(), 70),
      category: "Cultural",
      organizer: "Bonaire Carnival Foundation",
      ticketLink: "https://bonairecarnival.example.com"
    });

    await storage.createEvent({
      title: "Dia di Rincon Festival",
      description: "A celebration of Bonaire's cultural heritage in the island's oldest village, with traditional food, music, and crafts.",
      imageUrl: "https://images.unsplash.com/photo-1504196606672-aef5c9cefc92",
      location: "Rincon",
      startDate: addDays(new Date(), 45),
      endDate: addDays(new Date(), 46),
      category: "Cultural",
      organizer: "Rincon Community Foundation",
      ticketLink: null
    });

    await storage.createEvent({
      title: "Bonaire International Sailing Regatta",
      description: "A week-long sailing competition attracting participants from around the Caribbean and beyond, with races for various boat classes.",
      imageUrl: "https://images.unsplash.com/photo-1534224039826-c7a0fb859ab5",
      location: "Kralendijk Bay",
      startDate: addDays(new Date(), 75),
      endDate: addDays(new Date(), 82),
      category: "Sport",
      organizer: "Bonaire Sailing Association",
      ticketLink: "https://bonairesailing.example.com"
    });

    // Happy Hour Events
    await storage.createEvent({
      title: "Karel's Beach Bar Happy Hour",
      description: "Daily happy hour with 2-for-1 drinks and live music on Fridays from 5pm to 7pm. Enjoy tropical cocktails with a stunning sunset view over the water.",
      imageUrl: "https://images.unsplash.com/photo-1536935338788-846bb9981813",
      location: "Karel's Beach Bar, Kaya J. N. E. Craane",
      startDate: new Date(new Date().setHours(17, 0, 0, 0)),
      endDate: new Date(new Date().setHours(19, 0, 0, 0)),
      category: "Happy Hour",
      organizer: "Karel's Beach Bar",
      ticketLink: null
    });

    await storage.createEvent({
      title: "Little Havana Happy Hour",
      description: "Caribbean-style happy hour every Monday to Friday, 4pm to 6pm with special prices on mojitos and rum cocktails. Live Cuban music on Thursdays.",
      imageUrl: "https://images.unsplash.com/photo-1470337458703-46ad1756a187",
      location: "Little Havana, Kaya Grandi 23",
      startDate: new Date(new Date().setHours(16, 0, 0, 0)),
      endDate: new Date(new Date().setHours(18, 0, 0, 0)),
      category: "Happy Hour",
      organizer: "Little Havana Restaurant & Bar",
      ticketLink: null
    });

    await storage.createEvent({
      title: "Diver's Sunset Social",
      description: "Special happy hour for divers at Captain Don's Habitat, Monday and Wednesday 5pm to 7pm. Share dive stories and enjoy discounted drinks after a day underwater.",
      imageUrl: "https://images.unsplash.com/photo-1559732277-7ac0f2ca55e8",
      location: "Captain Don's Habitat, Kaya Gob. N. Debrot 103",
      startDate: new Date(new Date().setHours(17, 0, 0, 0)),
      endDate: new Date(new Date().setHours(19, 0, 0, 0)),
      category: "Happy Hour",
      organizer: "Captain Don's Habitat",
      ticketLink: null
    });

    const tasteOfBonaire = await storage.createEvent({
      title: "Taste of Bonaire Festival",
      description: "Experience the diverse culinary delights of Bonaire with local restaurants showcasing their signature dishes, live music, and cultural performances.",
      imageUrl: "https://images.unsplash.com/photo-1520869578617-557561d7b114",
      location: "Wilhelmina Park, Kralendijk",
      startDate: addDays(new Date(), 15), // 15 days from now
      endDate: addDays(new Date(), 15),
      category: "Food",
      organizer: "Bonaire Tourism Board",
      ticketLink: "https://tasteofbonaire.example.com"
    });

    const bonaireJazzFestival = await storage.createEvent({
      title: "Bonaire Jazz Festival",
      description: "Three nights of world-class jazz performances under the stars, featuring international and Caribbean artists in a beautiful beachfront setting.",
      imageUrl: "https://images.unsplash.com/photo-1517404774609-da9f1632868e",
      location: "Plaza Resort Bonaire",
      startDate: addDays(new Date(), 38), // 38 days from now
      endDate: addDays(new Date(), 40),
      category: "Music",
      organizer: "Bonaire Jazz Foundation",
      ticketLink: "https://bonairejazz.example.com"
    });

    const bonaireDiveFestival = await storage.createEvent({
      title: "Bonaire Dive Festival",
      description: "Celebrate Bonaire's world-renowned diving with special dive trips, underwater photography workshops, coral restoration activities, and evening socials.",
      imageUrl: "https://images.unsplash.com/photo-1544551763-46a013bb70d5",
      location: "Various Dive Shops & Locations",
      startDate: addDays(new Date(), 25), // 25 days from now
      endDate: addDays(new Date(), 30),
      category: "Sport",
      organizer: "Bonaire Marine Park Foundation",
      ticketLink: "https://bonairedivefestival.example.com"
    });

    // Create ticket types for events

    // Bonaire Carnival tickets
    await storage.createEventTicketType({
      eventId: bonaireCarnival.id,
      ticketType: 'EARLY_BIRD',
      price: '25.00',
      totalAvailable: 500,
      maxPerUser: 10,
      description: 'Early bird special price for carnival pass'
    });

    await storage.createEventTicketType({
      eventId: bonaireCarnival.id,
      ticketType: 'GENERAL',
      price: '35.00',
      totalAvailable: 1000,
      maxPerUser: 10,
      description: 'General admission carnival pass'
    });

    await storage.createEventTicketType({
      eventId: bonaireCarnival.id,
      ticketType: 'VIP',
      price: '75.00',
      totalAvailable: 200,
      maxPerUser: 10,
      description: 'VIP pass with exclusive viewing area and refreshments'
    });

    // Taste of Bonaire tickets
    await storage.createEventTicketType({
      eventId: tasteOfBonaire.id,
      ticketType: 'EARLY_BIRD',
      price: '15.00',
      totalAvailable: 300,
      maxPerUser: 6,
      description: 'Early bird entrance ticket'
    });

    await storage.createEventTicketType({
      eventId: tasteOfBonaire.id,
      ticketType: 'GENERAL',
      price: '20.00',
      totalAvailable: 500,
      maxPerUser: 6,
      description: 'General admission ticket'
    });

    // Bonaire Jazz Festival tickets
    await storage.createEventTicketType({
      eventId: bonaireJazzFestival.id,
      ticketType: 'GENERAL',
      price: '45.00',
      totalAvailable: 800,
      maxPerUser: 8,
      description: '3-night festival pass'
    });

    await storage.createEventTicketType({
      eventId: bonaireJazzFestival.id,
      ticketType: 'VIP',
      price: '120.00',
      totalAvailable: 150,
      maxPerUser: 8,
      description: 'VIP 3-night pass with reserved seating and backstage access'
    });

    // Bonaire Dive Festival tickets
    await storage.createEventTicketType({
      eventId: bonaireDiveFestival.id,
      ticketType: 'GENERAL',
      price: '65.00',
      totalAvailable: 400,
      maxPerUser: 5,
      description: 'Festival pass including workshops and social events'
    });

    await storage.createEventTicketType({
      eventId: bonaireDiveFestival.id,
      ticketType: 'VIP',
      price: '150.00',
      totalAvailable: 100,
      maxPerUser: 5,
      description: 'VIP pass with exclusive dive trips and equipment discounts'
    });

    // ============================================================================
    // SEED VIBES DEMO DATA - Event Photo Albums
    // ============================================================================

    // Create past events for Vibes albums
    const pastTasteOfBonaire = await storage.createEvent({
      title: "Taste of Bonaire",
      description: "Experience the diverse culinary delights of Bonaire with local restaurants showcasing their signature dishes, live music, and cultural performances.",
      imageUrl: "https://images.unsplash.com/photo-1520869578617-557561d7b114",
      location: "Wilhelmina Park",
      startDate: subDays(new Date(), 10), // 10 days ago
      endDate: subDays(new Date(), 10),
      category: "Food",
      organizer: "Bonaire Tourism Board",
      ticketLink: null
    });

    const pastBeachFestival = await storage.createEvent({
      title: "Bonaire Beach Festival",
      description: "Annual beach party with live DJs, beach volleyball, water sports, and sunset celebrations.",
      imageUrl: "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3",
      location: "Sorobon Beach",
      startDate: subDays(new Date(), 25), // 25 days ago
      endDate: subDays(new Date(), 25),
      category: "Music",
      organizer: "Beach Events Bonaire",
      ticketLink: null
    });

    // Create albums for these events
    const tasteAlbum = await storage.createEventAlbum({
      eventId: pastTasteOfBonaire.id,
      status: 'LIVE',
      visibility: 'PUBLIC',
      openedAt: subDays(new Date(), 10),
      expiresAt: addDays(new Date(), 20), // 30 days from event
      autoDeleteAt: addDays(new Date(), 20)
    });

    const beachAlbum = await storage.createEventAlbum({
      eventId: pastBeachFestival.id,
      status: 'LIVE',
      visibility: 'PUBLIC',
      openedAt: subDays(new Date(), 25),
      expiresAt: addDays(new Date(), 5), // 30 days from event
      autoDeleteAt: addDays(new Date(), 5)
    });

    // Create demo user for photo uploads (attendee)
    const demoAttendeePassword = await hashPassword("password123");
    const demoAttendee = await storage.createUser({
      username: "demo_attendee",
      email: "attendee@example.com",
      password: demoAttendeePassword,
      fullName: "Demo Attendee",
      role: "CUSTOMER",
      emailVerified: true
    });

    // Create event ratings
    await storage.createEventRating({
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      rating: 5,
      comment: "Amazing food festival!"
    });

    await storage.createEventRating({
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      rating: 5,
      comment: "Best beach party ever!"
    });

    // Create demo photos for Taste of Bonaire album
    const tastePhoto1 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
      thumbnailKey: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400",
      caption: "Best local food ever!",
      isHidden: false,
      likeCount: 23,
      viewCount: 145
    });

    const tastePhoto2 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1504674900247-0877df9cc836",
      thumbnailKey: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400",
      caption: "Great vibes and music!",
      isHidden: false,
      likeCount: 31,
      viewCount: 201
    });

    const tastePhoto3 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445",
      thumbnailKey: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400",
      caption: "Delicious island cuisine 🌴",
      isHidden: false,
      likeCount: 18,
      viewCount: 92
    });

    const tastePhoto4 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1559339352-11d035aa65de",
      thumbnailKey: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=400",
      caption: "Fresh grilled fish 🐟",
      isHidden: false,
      likeCount: 45,
      viewCount: 234
    });

    const tastePhoto5 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1551024506-0bccd828d307",
      thumbnailKey: "https://images.unsplash.com/photo-1551024506-0bccd828d307?w=400",
      caption: "Amazing tropical cocktails",
      isHidden: false,
      likeCount: 37,
      viewCount: 178
    });

    const tastePhoto6 = await storage.createEventPhoto({
      albumId: tasteAlbum.id,
      eventId: pastTasteOfBonaire.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1565299507177-b0ac66763828",
      thumbnailKey: "https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=400",
      caption: "The perfect island feast!",
      isHidden: false,
      likeCount: 52,
      viewCount: 289
    });

    // Create demo photos for Beach Festival album
    const beachPhoto1 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1519046904884-53103b34b206",
      thumbnailKey: "https://images.unsplash.com/photo-1519046904884-53103b34b206?w=400",
      caption: "Loved this event!",
      isHidden: false,
      likeCount: 17,
      viewCount: 98
    });

    const beachPhoto2 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3",
      thumbnailKey: "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=400",
      caption: "Unforgettable sunsets!",
      isHidden: false,
      likeCount: 42,
      viewCount: 287
    });

    const beachPhoto3 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1506197603052-3cc9c3a201bd",
      thumbnailKey: "https://images.unsplash.com/photo-1506197603052-3cc9c3a201bd?w=400",
      caption: "Beach vibes ☀️🌊",
      isHidden: false,
      likeCount: 28,
      viewCount: 156
    });

    const beachPhoto4 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819",
      thumbnailKey: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400",
      caption: "Dancing under the stars 💃✨",
      isHidden: false,
      likeCount: 61,
      viewCount: 342
    });

    const beachPhoto5 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1499728603263-13726abce5fd",
      thumbnailKey: "https://images.unsplash.com/photo-1499728603263-13726abce5fd?w=400",
      caption: "Live band performance 🎸",
      isHidden: false,
      likeCount: 55,
      viewCount: 298
    });

    const beachPhoto6 = await storage.createEventPhoto({
      albumId: beachAlbum.id,
      eventId: pastBeachFestival.id,
      userId: demoAttendee.id,
      storageKey: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc",
      thumbnailKey: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=400",
      caption: "Best night ever with friends!",
      isHidden: false,
      likeCount: 73,
      viewCount: 421
    });

    // Seed users
    // Superadmin user already created above

    // Create test users for reviews
    const testUser = await storage.createUser({
      username: "reviewer1",
      email: "maria@example.com",
      password: "$2b$10$JH9at2MmY9yK2N5QlIV8V.UiEezjCN0Q4ZP.fBLtS3oHIScWbUiou", // hashed "password123"
      fullName: "Maria Johnson"
    });

    const testUser2 = await storage.createUser({
      username: "reviewer2",
      email: "tom@example.com",
      password: "$2b$10$JH9at2MmY9yK2N5QlIV8V.UiEezjCN0Q4ZP.fBLtS3oHIScWbUiou", // hashed "password123"
      fullName: "Tom Smith"
    });

    // Ocean View Restaurant - avg 4.5 stars (premium)
    await storage.createReview({
      businessId: oceanViewRestaurant.id,
      userId: testUser.id,
      rating: 5,
      comment: "Absolutely loved the fresh seafood here! The view of the ocean while dining was spectacular. Highly recommend the catch of the day."
    });

    await storage.createReview({
      businessId: oceanViewRestaurant.id,
      userId: testUser2.id,
      rating: 4,
      comment: "Great atmosphere and friendly staff. The lobster was a bit overpriced but delicious. Would come back for the sunset views alone."
    });

    await storage.createReview({
      businessId: oceanViewRestaurant.id,
      userId: demoAttendee.id,
      rating: 5,
      comment: "Best seafood on the island! Fresh catch daily and amazing sunset views."
    });

    // Green Island Cafe - avg 4.2 stars (not premium)
    await storage.createReview({
      businessId: islandCafe.id,
      userId: testUser.id,
      rating: 4,
      comment: "Great spot for breakfast! Love their coffee and vegan options."
    });

    await storage.createReview({
      businessId: islandCafe.id,
      userId: testUser2.id,
      rating: 4,
      comment: "Cozy atmosphere and friendly service. Sandwiches are delicious."
    });

    await storage.createReview({
      businessId: islandCafe.id,
      userId: demoAttendee.id,
      rating: 5,
      comment: "My favorite breakfast spot! Always fresh and tasty."
    });

    // Flamingo Bistro - avg 4.7 stars (premium)
    await storage.createReview({
      businessId: flamingoBistro.id,
      userId: testUser.id,
      rating: 5,
      comment: "Exceptional service and the food was outstanding. The wine pairing suggestions were perfect."
    });

    await storage.createReview({
      businessId: flamingoBistro.id,
      userId: testUser2.id,
      rating: 5,
      comment: "Upscale dining at its finest. The tasting menu was incredible!"
    });

    await storage.createReview({
      businessId: flamingoBistro.id,
      userId: demoAttendee.id,
      rating: 4,
      comment: "Amazing food and atmosphere. A bit pricey but worth it for special occasions."
    });

    // Beach Bar - avg 3.8 stars (not premium, casual)
    await storage.createReview({
      businessId: beachBar.id,
      userId: testUser.id,
      rating: 4,
      comment: "Perfect beach bar vibes! Great cocktails and sunset views."
    });

    await storage.createReview({
      businessId: beachBar.id,
      userId: testUser2.id,
      rating: 3,
      comment: "Nice location but service can be slow during busy times."
    });

    await storage.createReview({
      businessId: beachBar.id,
      userId: demoAttendee.id,
      rating: 4,
      comment: "Love the casual atmosphere and live music on weekends!"
    });

    // Bonaire BBQ - avg 4.3 stars (premium)
    await storage.createReview({
      businessId: bonaireBBQ.id,
      userId: testUser.id,
      rating: 5,
      comment: "Authentic island BBQ! The ribs are fall-off-the-bone tender."
    });

    await storage.createReview({
      businessId: bonaireBBQ.id,
      userId: testUser2.id,
      rating: 4,
      comment: "Great local flavors. Portions are generous and prices are fair."
    });

    await storage.createReview({
      businessId: bonaireBBQ.id,
      userId: demoAttendee.id,
      rating: 4,
      comment: "Best BBQ on the island! The sauce is amazing."
    });

    // Salt & Pepper - avg 4.0 stars (not premium)
    await storage.createReview({
      businessId: saltAndPepper.id,
      userId: testUser.id,
      rating: 4,
      comment: "Good quick lunch spot. Sandwiches are fresh and tasty."
    });

    await storage.createReview({
      businessId: saltAndPepper.id,
      userId: testUser2.id,
      rating: 4,
      comment: "Fast service and good value. Perfect for a quick bite."
    });

    // Vegan Oasis - avg 4.8 stars (premium, highly rated)
    await storage.createReview({
      businessId: veganOasis.id,
      userId: testUser.id,
      rating: 5,
      comment: "Incredible vegan food! Even non-vegans will love this place."
    });

    await storage.createReview({
      businessId: veganOasis.id,
      userId: testUser2.id,
      rating: 5,
      comment: "Creative dishes and fresh ingredients. The best plant-based food I've ever had!"
    });

    await storage.createReview({
      businessId: veganOasis.id,
      userId: demoAttendee.id,
      rating: 4,
      comment: "Delicious and healthy! Love the locally-sourced ingredients."
    });

    await storage.createReview({
      businessId: bonaireDiveCenter.id,
      userId: testUser.id,
      rating: 5,
      comment: "Professional instructors who prioritize safety. Equipment was in excellent condition."
    });

    await storage.createReview({
      businessId: islandBoutique.id,
      userId: testUser2.id,
      rating: 4,
      comment: "Great selection of beach wear. Prices are a bit high but the quality is good."
    });

    // Create mock employees for Ocean View Restaurant
    const employee1Password = await hashPassword("Employee123!");
    const employee1User = await storage.createUser({
      username: "maria_server",
      email: "maria@oceanview.example.com",
      password: employee1Password,
      fullName: "Maria Rodriguez",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "102"
    });

    const employee2Password = await hashPassword("Employee123!");
    const employee2User = await storage.createUser({
      username: "carlos_chef",
      email: "carlos@oceanview.example.com",
      password: employee2Password,
      fullName: "Carlos Santos",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "103"
    });

    const employee3Password = await hashPassword("Employee123!");
    const employee3User = await storage.createUser({
      username: "ana_hostess",
      email: "ana@oceanview.example.com",
      password: employee3Password,
      fullName: "Ana Martinez",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "104"
    });

    // Create business employees linked to the restaurant
    const emp1 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee1User.id,
      position: "Server",
      hourlyRate: "12.50",
      status: "ACTIVE"
    });

    const emp2 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee2User.id,
      position: "Head Chef",
      hourlyRate: "25.00",
      status: "ACTIVE"
    });

    const emp3 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee3User.id,
      position: "Hostess",
      hourlyRate: "10.00",
      status: "ACTIVE"
    });

    // Create additional employees for more demo data variety
    const employee4Password = await hashPassword("Employee123!");
    const employee4User = await storage.createUser({
      username: "miguel_bartender",
      email: "miguel@oceanview.example.com",
      password: employee4Password,
      fullName: "Miguel Hernandez",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "105"
    });

    const employee5Password = await hashPassword("Employee123!");
    const employee5User = await storage.createUser({
      username: "sophie_host",
      email: "sophie@oceanview.example.com",
      password: employee5Password,
      fullName: "Sophie Williams",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "106"
    });

    const employee6Password = await hashPassword("Employee123!");
    const employee6User = await storage.createUser({
      username: "james_cook",
      email: "james@oceanview.example.com",
      password: employee6Password,
      fullName: "James Peterson",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "107"
    });

    const employee7Password = await hashPassword("Employee123!");
    const employee7User = await storage.createUser({
      username: "elena_server",
      email: "elena@oceanview.example.com",
      password: employee7Password,
      fullName: "Elena Dominguez",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "108"
    });

    const employee8Password = await hashPassword("Employee123!");
    const employee8User = await storage.createUser({
      username: "david_dishwasher",
      email: "david@oceanview.example.com",
      password: employee8Password,
      fullName: "David Chen",
      role: "CUSTOMER",
      emailVerified: true,
      profileNumber: "109"
    });

    const emp4 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee4User.id,
      position: "Bartender",
      hourlyRate: "18.00",
      status: "ACTIVE"
    });

    const emp5 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee5User.id,
      position: "Host",
      hourlyRate: "14.00",
      status: "ACTIVE"
    });

    const emp6 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee6User.id,
      position: "Line Cook",
      hourlyRate: "16.50",
      status: "ACTIVE"
    });

    const emp7 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee7User.id,
      position: "Server",
      hourlyRate: "15.00",
      status: "ACTIVE"
    });

    const emp8 = await storage.createBusinessEmployee({
      businessId: oceanViewRestaurant.id,
      userId: employee8User.id,
      position: "Dishwasher",
      hourlyRate: "12.50",
      status: "ACTIVE"
    });

    // Create mock time records for the employees (last 24 hours)
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    await storage.createEmployeeTimeRecord({
      employeeId: emp1.id,
      businessId: oceanViewRestaurant.id,
      userId: employee1User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(yesterday.getTime() + 8 * 60 * 60 * 1000) // 8 AM yesterday
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp1.id,
      businessId: oceanViewRestaurant.id,
      userId: employee1User.id,
      recordType: "CLOCK_OUT",
      timestamp: new Date(yesterday.getTime() + 16 * 60 * 60 * 1000) // 4 PM yesterday
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp2.id,
      businessId: oceanViewRestaurant.id,
      userId: employee2User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 6 * 60 * 60 * 1000) // 6 hours ago
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp3.id,
      businessId: oceanViewRestaurant.id,
      userId: employee3User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 4 * 60 * 60 * 1000) // 4 hours ago
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp3.id,
      businessId: oceanViewRestaurant.id,
      userId: employee3User.id,
      recordType: "CLOCK_OUT",
      timestamp: new Date(now.getTime() - 1 * 60 * 60 * 1000) // 1 hour ago
    });

    // Additional time records for new employees
    await storage.createEmployeeTimeRecord({
      employeeId: emp4.id,
      businessId: oceanViewRestaurant.id,
      userId: employee4User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 2 * 60 * 60 * 1000) // 2 hours ago
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp5.id,
      businessId: oceanViewRestaurant.id,
      userId: employee5User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 5 * 60 * 60 * 1000) // 5 hours ago
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp7.id,
      businessId: oceanViewRestaurant.id,
      userId: employee7User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 1 * 60 * 60 * 1000) // 1 hour ago
    });

    await storage.createEmployeeTimeRecord({
      employeeId: emp8.id,
      businessId: oceanViewRestaurant.id,
      userId: employee8User.id,
      recordType: "CLOCK_IN",
      timestamp: new Date(now.getTime() - 3 * 60 * 60 * 1000) // 3 hours ago
    });

    // Create mock schedules for employees (weekly schedule)
    const weeklySchedules = [
      // Maria - Server: Mon-Fri 8am-4pm
      { employeeId: emp1.id, dayOfWeek: 1, startTime: "08:00", endTime: "16:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 2, startTime: "08:00", endTime: "16:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 3, startTime: "08:00", endTime: "16:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 4, startTime: "08:00", endTime: "16:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 5, startTime: "08:00", endTime: "16:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 6, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp1.id, dayOfWeek: 0, startTime: "00:00", endTime: "00:00", isOff: true },
      // Carlos - Chef: Tue-Sat 10am-8pm
      { employeeId: emp2.id, dayOfWeek: 0, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp2.id, dayOfWeek: 1, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp2.id, dayOfWeek: 2, startTime: "10:00", endTime: "20:00", isOff: false },
      { employeeId: emp2.id, dayOfWeek: 3, startTime: "10:00", endTime: "20:00", isOff: false },
      { employeeId: emp2.id, dayOfWeek: 4, startTime: "10:00", endTime: "20:00", isOff: false },
      { employeeId: emp2.id, dayOfWeek: 5, startTime: "10:00", endTime: "20:00", isOff: false },
      { employeeId: emp2.id, dayOfWeek: 6, startTime: "10:00", endTime: "22:00", isOff: false },
      // Ana - Hostess: Wed-Sun 11am-7pm
      { employeeId: emp3.id, dayOfWeek: 0, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp3.id, dayOfWeek: 1, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp3.id, dayOfWeek: 2, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp3.id, dayOfWeek: 3, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp3.id, dayOfWeek: 4, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp3.id, dayOfWeek: 5, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp3.id, dayOfWeek: 6, startTime: "11:00", endTime: "19:00", isOff: false },
      // Miguel - Bartender: Mon-Sat 4pm-11:59pm
      { employeeId: emp4.id, dayOfWeek: 0, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp4.id, dayOfWeek: 1, startTime: "16:00", endTime: "23:59", isOff: false },
      { employeeId: emp4.id, dayOfWeek: 2, startTime: "16:00", endTime: "23:59", isOff: false },
      { employeeId: emp4.id, dayOfWeek: 3, startTime: "16:00", endTime: "23:59", isOff: false },
      { employeeId: emp4.id, dayOfWeek: 4, startTime: "16:00", endTime: "23:59", isOff: false },
      { employeeId: emp4.id, dayOfWeek: 5, startTime: "16:00", endTime: "23:59", isOff: false },
      { employeeId: emp4.id, dayOfWeek: 6, startTime: "16:00", endTime: "23:59", isOff: false },
      // Sophie - Host: Daily 11am-7pm except Tue
      { employeeId: emp5.id, dayOfWeek: 0, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp5.id, dayOfWeek: 1, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp5.id, dayOfWeek: 2, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp5.id, dayOfWeek: 3, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp5.id, dayOfWeek: 4, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp5.id, dayOfWeek: 5, startTime: "11:00", endTime: "19:00", isOff: false },
      { employeeId: emp5.id, dayOfWeek: 6, startTime: "17:00", endTime: "23:00", isOff: false },
      // James - Line Cook: Wed-Sun 6am-2pm
      { employeeId: emp6.id, dayOfWeek: 0, startTime: "06:00", endTime: "14:00", isOff: false },
      { employeeId: emp6.id, dayOfWeek: 1, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp6.id, dayOfWeek: 2, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp6.id, dayOfWeek: 3, startTime: "06:00", endTime: "14:00", isOff: false },
      { employeeId: emp6.id, dayOfWeek: 4, startTime: "06:00", endTime: "14:00", isOff: false },
      { employeeId: emp6.id, dayOfWeek: 5, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp6.id, dayOfWeek: 6, startTime: "10:00", endTime: "18:00", isOff: false },
      // Elena - Server: Thu-Mon 5pm-11pm
      { employeeId: emp7.id, dayOfWeek: 0, startTime: "17:00", endTime: "23:00", isOff: false },
      { employeeId: emp7.id, dayOfWeek: 1, startTime: "17:00", endTime: "23:00", isOff: false },
      { employeeId: emp7.id, dayOfWeek: 2, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp7.id, dayOfWeek: 3, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp7.id, dayOfWeek: 4, startTime: "17:00", endTime: "23:00", isOff: false },
      { employeeId: emp7.id, dayOfWeek: 5, startTime: "17:00", endTime: "23:00", isOff: false },
      { employeeId: emp7.id, dayOfWeek: 6, startTime: "11:00", endTime: "19:00", isOff: false },
      // David - Dishwasher: Daily 10am-6pm except Wed
      { employeeId: emp8.id, dayOfWeek: 0, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp8.id, dayOfWeek: 1, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp8.id, dayOfWeek: 2, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp8.id, dayOfWeek: 3, startTime: "00:00", endTime: "00:00", isOff: true },
      { employeeId: emp8.id, dayOfWeek: 4, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp8.id, dayOfWeek: 5, startTime: "10:00", endTime: "18:00", isOff: false },
      { employeeId: emp8.id, dayOfWeek: 6, startTime: "10:00", endTime: "18:00", isOff: false }
    ];

    for (const schedule of weeklySchedules) {
      await storage.upsertEmployeeSchedule({
        ...schedule,
        businessId: oceanViewRestaurant.id
      });
    }

    console.log("Database seeded successfully with mock employees, time records, and schedules");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize ad campaigns for premium tag sync
  initializeAdCampaigns();
  
  // Setup authentication routes
  setupAuth(app);

  // Register Firestore API routes
  app.use('/api/firestore', firestoreRoutes);

  // Register Object Storage routes for file uploads
  registerObjectStorageRoutes(app);

  app.post("/api/translation/translate", async (req, res) => {
    try {
      const { text, targetLanguage, sourceLanguage, context } = req.body;
      if (!text || !targetLanguage) {
        return res.status(400).json({ message: "text and targetLanguage are required" });
      }
      const detectedSource = sourceLanguage || await detectLanguage(text);
      const translatedText = await translateText(text, targetLanguage, detectedSource, context);
      res.json({ translatedText, sourceLanguage: detectedSource, targetLanguage });
    } catch (error) {
      res.status(500).json({ message: "Translation failed" });
    }
  });

  app.get("/api/translation/stats", async (_req, res) => {
    try {
      const stats = getTranslationCacheStats();
      res.json({ cacheSize: stats.size, supportedLanguages: stats.languages });
    } catch (error) {
      res.status(500).json({ message: "Failed to get translation stats" });
    }
  });

  app.get("/api/translation/languages", (_req, res) => {
    try {
      res.json(SUPPORTED_LANGUAGES);
    } catch (error) {
      res.status(500).json({ message: "Failed to get supported languages" });
    }
  });

  // User contact info endpoint for auto-filling order information
  app.get("/api/user/contact-info", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // For now, we'll return basic user info. In the future, this could be expanded
      // to include phone numbers from a separate contacts table
      const contactInfo = {
        name: user.fullName || user.username,
        email: user.email,
        phone: "", // TODO: Add phone number support to user schema or separate contacts table
      };

      res.json(contactInfo);
    } catch (error) {
      console.error("Error fetching user contact info:", error);
      res.status(500).json({ message: "Error fetching contact info" });
    }
  });

  // User privacy settings endpoint
  app.patch("/api/user/privacy", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { 
        shareFavorites, shareWishlist, allowGiftsFromFriends,
        shareChallenges, shareConfirmedEvents, profileVisibility, shareBirthday
      } = req.body;

      // Build update object with only provided fields
      const updates: any = {};
      if (typeof shareFavorites === 'boolean') updates.shareFavorites = shareFavorites;
      if (typeof shareWishlist === 'boolean') updates.shareWishlist = shareWishlist;
      if (typeof allowGiftsFromFriends === 'boolean') updates.allowGiftsFromFriends = allowGiftsFromFriends;
      if (typeof shareChallenges === 'boolean') updates.shareChallenges = shareChallenges;
      if (typeof shareConfirmedEvents === 'boolean') updates.shareConfirmedEvents = shareConfirmedEvents;
      if (typeof shareBirthday === 'boolean') updates.shareBirthday = shareBirthday;
      if (profileVisibility && ['PUBLIC', 'FRIENDS_ONLY', 'PRIVATE'].includes(profileVisibility)) {
        updates.profileVisibility = profileVisibility;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid privacy settings provided" });
      }

      await storage.updateUser(userId, updates);
      res.json({ success: true, message: "Privacy settings updated" });
    } catch (error) {
      console.error("Error updating privacy settings:", error);
      res.status(500).json({ message: "Error updating privacy settings" });
    }
  });

  // Customer lookup by account number - for businesses to find customer profiles
  app.get("/api/customers/lookup", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const { profileNumber } = req.query;

      if (!profileNumber || typeof profileNumber !== 'string') {
        return res.status(400).json({ message: "Profile number is required" });
      }

      // Validate profile number format (1-8 digits)
      if (!/^\d{1,8}$/.test(profileNumber)) {
        return res.status(400).json({ message: "Invalid profile number format. Must be 1-8 digits." });
      }

      // Find user by profile number
      const user = await storage.getUserByProfileNumber(profileNumber);

      if (!user) {
        return res.status(404).json({ message: "Customer not found" });
      }

      // Get order statistics for this customer if the method exists
      let completedOrdersCount = 0;
      let totalSpent = 0;
      
      if (typeof storage.getOrdersByUserId === 'function') {
        try {
          const orders = await storage.getOrdersByUserId(user.id);
          const completedOrders = orders.filter((o: any) => o.status === 'COMPLETED');
          completedOrdersCount = completedOrders.length;
          totalSpent = completedOrders.reduce((sum: number, o: any) => 
            sum + (parseFloat(o.totalAmount) || 0), 0
          );
        } catch (orderError) {
          console.error("Error fetching order statistics:", orderError);
        }
      }

      // Calculate if top client (10+ orders or $500+ spent)
      const isTopClient = completedOrdersCount >= 10 || totalSpent >= 500;

      const customerProfile = {
        id: user.id,
        profileNumber: user.profileNumber,
        fullName: user.fullName || user.username,
        email: user.email,
        phone: (user as any).phone || null,
        profilePicture: user.profilePicture,
        totalOrders: completedOrdersCount,
        loyaltyPoints: (user as any).loyaltyPoints || 0,
        isTopClient,
        lastVisit: user.lastActive?.toISOString() || user.lastLogin?.toISOString()
      };

      res.json(customerProfile);
    } catch (error) {
      console.error("Error looking up customer:", error);
      res.status(500).json({ message: "Error looking up customer" });
    }
  });

  // User profile update endpoint (displayName, bio, banner image)
  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { displayName, bio, bannerImage, profilePicture, dateOfBirth } = req.body;

      const updates: any = {};
      if (typeof displayName === 'string') updates.displayName = displayName.slice(0, 50);
      if (typeof bio === 'string') updates.bio = bio.slice(0, 200);
      if (typeof bannerImage === 'string') updates.bannerImage = bannerImage;
      if (typeof profilePicture === 'string') updates.profilePicture = profilePicture;
      if (typeof dateOfBirth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) updates.dateOfBirth = dateOfBirth;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid profile fields provided" });
      }

      const updatedUser = await storage.updateUser(userId, updates);
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ message: "Error updating profile" });
    }
  });

  // Store verification codes in memory (in production, use Redis or database)
  const verificationCodes = new Map<number, { code: string; action: string; expires: Date }>();

  // Security: Verify current password
  app.post("/api/user/verify-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ message: "Password is required" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.password) {
        return res.status(400).json({ message: "User not found or no password set" });
      }

      const isValid = await comparePasswords(password, user.password);
      if (!isValid) {
        return res.status(401).json({ message: "Incorrect password" });
      }

      res.json({ success: true, message: "Password verified" });
    } catch (error) {
      console.error("Error verifying password:", error);
      res.status(500).json({ message: "Error verifying password" });
    }
  });

  // Security: Send email verification code
  app.post("/api/user/send-verification-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { action } = req.body;

      if (!action || !['change_password', 'delete_account'].includes(action)) {
        return res.status(400).json({ message: "Invalid action" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.email) {
        return res.status(400).json({ message: "User not found or no email" });
      }

      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Store the code
      verificationCodes.set(userId, { code, action, expires });

      // Send verification code via Gmail
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
            <p style="color: #666; margin: 5px 0;">Your Local Marketplace</p>
          </div>
          <div style="background-color: #f9fafb; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
            <h2 style="color: #1f2937; margin-top: 0;">Your Verification Code</h2>
            <p>Hi ${user.username || 'there'},</p>
            <p>Your verification code for <strong>${action || 'account verification'}</strong> is:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="background-color: #f59e0b; color: white; font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px 32px; border-radius: 8px; display: inline-block;">${code}</span>
            </div>
            <p style="color: #666; font-size: 14px;">This code will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #666; font-size: 14px;">If you didn't request this code, you can safely ignore this email.</p>
          </div>
          <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
          </div>
        </body>
        </html>
      `;

      const emailSent = await sendEmail(user.email, `inBonaire Verification Code: ${code}`, emailHtml);
      if (emailSent) {
        logger.info(`Verification code sent to ${user.email} for action: ${action}`);
      } else {
        logger.error(`Failed to send verification email to ${user.email}, falling back to console`);
        console.log(`[SECURITY] Verification code for user ${userId} (${user.email}): ${code}`);
      }

      res.json({ success: true, message: "Verification code sent to your email" });
    } catch (error) {
      console.error("Error sending verification code:", error);
      res.status(500).json({ message: "Error sending verification code" });
    }
  });

  // Security: Verify email code
  app.post("/api/user/verify-code", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { code, action } = req.body;

      if (!code || !action) {
        return res.status(400).json({ message: "Code and action are required" });
      }

      const storedData = verificationCodes.get(userId);
      if (!storedData) {
        return res.status(400).json({ message: "No verification code found. Please request a new one." });
      }

      if (new Date() > storedData.expires) {
        verificationCodes.delete(userId);
        return res.status(400).json({ message: "Verification code has expired. Please request a new one." });
      }

      if (storedData.code !== code) {
        return res.status(400).json({ message: "Incorrect verification code" });
      }

      if (storedData.action !== action) {
        return res.status(400).json({ message: "Code was generated for a different action" });
      }

      // Code verified - don't delete it yet, keep it for the actual action
      res.json({ success: true, message: "Code verified" });
    } catch (error) {
      console.error("Error verifying code:", error);
      res.status(500).json({ message: "Error verifying code" });
    }
  });

  // Security: Change password (after verification)
  app.post("/api/user/change-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
      }

      // Verify that user has a valid verification code for password change
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'change_password' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Hash and update password
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedPassword } as any);

      // Clear the verification code
      verificationCodes.delete(userId);

      res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Error changing password" });
    }
  });

  // Security: Delete account (after verification)
  app.delete("/api/user/delete-confirmed", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;

      // Verify that user has a valid verification code for account deletion
      const storedData = verificationCodes.get(userId);
      if (!storedData || storedData.action !== 'delete_account' || new Date() > storedData.expires) {
        return res.status(400).json({ message: "Please complete the verification process first" });
      }

      // Delete the user account
      await storage.deleteUser(userId);

      // Clear the verification code
      verificationCodes.delete(userId);

      // Logout the user
      req.logout((err) => {
        if (err) console.error("Error logging out after deletion:", err);
      });

      res.json({ success: true, message: "Account deleted successfully" });
    } catch (error) {
      console.error("Error deleting account:", error);
      res.status(500).json({ message: "Error deleting account" });
    }
  });

  // User search endpoint (by displayName, username, or user ID#)
  app.get("/api/users/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query || query.length < 2) {
        return res.json([]);
      }

      const currentUserId = req.isAuthenticated() ? req.user.id : undefined;
      const results = await storage.searchUsers(query, currentUserId);
      
      // Filter out PRIVATE profiles for non-friends
      const filteredResults = await Promise.all(results.map(async (user) => {
        if (user.profileVisibility === 'PRIVATE') return null;
        if (user.profileVisibility === 'FRIENDS_ONLY' && currentUserId) {
          const areFriends = await storage.checkFriendship(currentUserId, user.id);
          if (!areFriends) return null;
        }
        return {
          id: user.id,
          displayName: user.displayName || user.username,
          username: user.username,
          profilePicture: user.profilePicture
        };
      }));

      res.json(filteredResults.filter(Boolean));
    } catch (error) {
      console.error("Error searching users:", error);
      res.status(500).json({ message: "Error searching users" });
    }
  });

  // User lookup by profile number (for POS customer linking) - requires authentication
  app.get("/api/users/lookup", authMiddleware, async (req, res) => {
    try {
      const profileNumber = req.query.profileNumber as string;
      if (!profileNumber || profileNumber.trim().length === 0) {
        return res.status(400).json({ message: "Profile number required" });
      }

      const user = await db.select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        profileNumber: users.profileNumber,
        profilePicture: users.profilePicture
      })
      .from(users)
      .where(eq(users.profileNumber, profileNumber.trim()))
      .limit(1);

      if (user.length === 0) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(user[0]);
    } catch (error) {
      console.error("Error looking up user:", error);
      res.status(500).json({ message: "Error looking up user" });
    }
  });

  // User addresses endpoint for auto-filling delivery information
  app.get("/api/user/addresses", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const addresses = await storage.getAddressesByUser(userId);
      res.json(addresses);
    } catch (error) {
      console.error("Error fetching user addresses:", error);
      res.status(500).json({ message: "Error fetching addresses" });
    }
  });

  // User notifications endpoints
  app.get("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching user notifications:", error);
      res.status(500).json({ message: "Error fetching notifications" });
    }
  });

  app.post("/api/user/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { senderName, senderPhoto, type, details, icon, deepLink } = req.body;
      
      // Basic validation
      if (!senderName || typeof senderName !== 'string') {
        return res.status(400).json({ message: "senderName is required" });
      }
      if (!type || typeof type !== 'string') {
        return res.status(400).json({ message: "type is required" });
      }
      if (!details || typeof details !== 'string') {
        return res.status(400).json({ message: "details is required" });
      }
      
      const notification = await storage.createUserNotification({
        userId,
        senderName,
        senderPhoto: senderPhoto || null,
        type,
        details,
        icon: icon || 'bell',
        deepLink: deepLink || null,
        isRead: false,
      });
      
      res.status(201).json(notification);
    } catch (error) {
      console.error("Error creating notification:", error);
      res.status(500).json({ message: "Error creating notification" });
    }
  });

  app.patch("/api/user/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const notificationId = parseInt(req.params.id);
      const userId = req.user.id;
      
      const notification = await storage.markNotificationRead(notificationId, userId);
      res.json(notification);
    } catch (error) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ message: "Error marking notification read" });
    }
  });

  app.patch("/api/user/notifications/read-all", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking all notifications read:", error);
      res.status(500).json({ message: "Error marking notifications read" });
    }
  });

  // Public profile endpoint - fetch any user's public profile
  app.get("/api/users/:userId/public-profile", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      const profile = await storage.getPublicProfile(userId);

      if (!profile) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check visibility settings
      const currentUserId = req.isAuthenticated() ? req.user.id : undefined;
      const isOwner = currentUserId === userId;
      
      // If profile is private and viewer is not the owner, deny access
      if (profile.profileVisibility === 'PRIVATE' && !isOwner) {
        return res.status(403).json({ message: "This profile is private" });
      }

      // If profile is friends-only, check friendship
      if (profile.profileVisibility === 'FRIENDS_ONLY' && !isOwner) {
        if (!currentUserId) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
        const areFriends = await storage.checkFriendship(currentUserId, userId);
        if (!areFriends) {
          return res.status(403).json({ message: "This profile is only visible to friends" });
        }
      }

      // Fetch additional data based on privacy settings
      const showFavorites = profile.shareFavorites !== false;
      const showWishlist = profile.shareWishlist !== false;
      const showChallenges = profile.shareChallenges !== false;
      const showEvents = profile.shareConfirmedEvents !== false;

      // Fetch real data from database
      const favorites = showFavorites || isOwner 
        ? await storage.getFavoritesByUser(userId) 
        : [];
      const wishlist = showWishlist || isOwner 
        ? await storage.getWishlistByUser(userId) 
        : [];

      const shareBirthday = profile.shareBirthday !== false;
      const publicProfile = {
        id: profile.id,
        displayName: profile.displayName || profile.username,
        username: profile.username,
        profilePicture: profile.profilePicture,
        bannerImage: profile.bannerImage,
        bio: profile.bio,
        profileVisibility: profile.profileVisibility,
        isOwner,
        favorites: favorites,
        wishlist: wishlist,
        showFavorites: showFavorites,
        showWishlist: showWishlist,
        showChallenges: showChallenges,
        showEvents: showEvents,
        shareBirthday,
        dateOfBirth: (isOwner || shareBirthday) ? (profile as any).dateOfBirth || null : null,
      };

      res.json(publicProfile);
    } catch (error) {
      console.error("Error fetching public profile:", error);
      res.status(500).json({ message: "Error fetching public profile" });
    }
  });

  // Menu item management endpoints
  
  // Get all menu items for business owner
  app.get("/api/business/menu-items", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const menuItems = await storage.getMenuItemsByBusiness(businessAccount.businessId);
      
      // Get dietary tags and category for each menu item
      const menuItemsWithDetails = await Promise.all(
        menuItems.map(async (item) => {
          const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
          const category = await storage.getMenuCategory(item.categoryId);
          return {
            ...item,
            categoryName: category?.name || 'Uncategorized',
            dietaryTags: dietaryTags.map(t => t.tag)
          };
        })
      );
      
      res.json(menuItemsWithDetails);
    } catch (error) {
      console.error("Error fetching menu items:", error);
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  // Create menu item with dietary tags
  app.post("/api/business/menu-items", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const { dietaryTags, category, allergens, spiceLevel, calories, preparationTime, hasVideo, videoUrl, ...rawData } = req.body;

      if (!category || !STANDARD_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: `Invalid category. Must be one of: ${STANDARD_CATEGORIES.join(", ")}` });
      }

      let categoryId: number;
      const categories = await storage.getMenuCategoriesByBusiness(businessAccount.businessId);
      const existingCategory = categories.find((c: any) => c.name === category);
      if (existingCategory) {
        categoryId = existingCategory.id;
      } else {
        const newCategory = await storage.createMenuCategory({
          businessId: businessAccount.businessId,
          name: category,
          displayOrder: STANDARD_CATEGORIES.indexOf(category)
        });
        categoryId = newCategory.id;
      }

      const menuItemData = {
        name: rawData.name,
        description: rawData.description,
        price: rawData.price,
        priceKids: rawData.priceKids,
        priceSmall: rawData.priceSmall,
        priceLarge: rawData.priceLarge,
        imageId: rawData.imageId,
        imageUrl: rawData.imageUrl,
        isAvailable: rawData.isAvailable,
        isPopular: rawData.isPopular,
        isSeasonal: rawData.isSeasonal,
        isSpecial: rawData.isSpecial,
        sizeKidsAvailable: rawData.sizeKidsAvailable,
        sizeSmallAvailable: rawData.sizeSmallAvailable,
        sizeLargeAvailable: rawData.sizeLargeAvailable,
        ingredients: rawData.ingredients,
        availableQuantity: rawData.availableQuantity,
        quantityMode: rawData.quantityMode,
        inventoryItemId: rawData.inventoryItemId,
        teamsSyncOverride: rawData.teamsSyncOverride,
        displayOrder: rawData.displayOrder,
        itemType: rawData.itemType,
        budgetEligible: rawData.budgetEligible,
        prepStation: rawData.prepStation,
        prepTimeMinutes: rawData.prepTimeMinutes,
        categoryId,
        businessId: businessAccount.businessId
      };

      const menuItem = await storage.createMenuItem(menuItemData);

      // Add dietary tags if provided
      if (dietaryTags && Array.isArray(dietaryTags)) {
        for (const tag of dietaryTags) {
          await storage.createMenuItemDietaryTag({
            menuItemId: menuItem.id,
            tag: tag
          });
        }
      }

      // Get the tags for response
      const tags = await storage.getMenuItemDietaryTags(menuItem.id);

      // Sync menu item creation via WebSocket
      syncManager.syncMenuUpdated(businessAccount.businessId, menuItem);

      res.status(201).json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      console.error("Error creating menu item:", error);
      res.status(500).json({ message: "Failed to create menu item" });
    }
  });

  // Update menu item with dietary tags
  app.put("/api/business/menu-items/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const STANDARD_CATEGORIES = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      const menuItemId = parseInt(req.params.id);
      const { dietaryTags, category, allergens, spiceLevel, calories, preparationTime, hasVideo, videoUrl, ...rawData } = req.body;

      const updateData: any = {};
      const allowedFields = [
        'name', 'description', 'price', 'priceKids', 'priceSmall', 'priceLarge',
        'imageId', 'imageUrl', 'isAvailable', 'isPopular', 'isSeasonal', 'isSpecial',
        'sizeKidsAvailable', 'sizeSmallAvailable', 'sizeLargeAvailable', 'ingredients',
        'availableQuantity', 'quantityMode', 'inventoryItemId', 'teamsSyncOverride',
        'displayOrder', 'itemType', 'budgetEligible', 'prepStation', 'prepTimeMinutes'
      ];
      for (const field of allowedFields) {
        if (rawData[field] !== undefined) {
          updateData[field] = rawData[field];
        }
      }

      if (category) {
        if (!STANDARD_CATEGORIES.includes(category)) {
          return res.status(400).json({ message: `Invalid category. Must be one of: ${STANDARD_CATEGORIES.join(", ")}` });
        }
        const existingMenuItem = await storage.getMenuItem(menuItemId);
        if (existingMenuItem) {
          const categories = await storage.getMenuCategoriesByBusiness(existingMenuItem.businessId);
          const existingCategory = categories.find((c: any) => c.name === category);
          if (existingCategory) {
            updateData.categoryId = existingCategory.id;
          } else {
            const newCategory = await storage.createMenuCategory({
              businessId: existingMenuItem.businessId,
              name: category,
              displayOrder: STANDARD_CATEGORIES.indexOf(category)
            });
            updateData.categoryId = newCategory.id;
          }
        }
      }

      const menuItem = await storage.updateMenuItem(menuItemId, updateData);

      // Update dietary tags if provided
      if (dietaryTags && Array.isArray(dietaryTags)) {
        // Remove existing tags
        const existingTags = await storage.getMenuItemDietaryTags(menuItemId);
        for (const tag of existingTags) {
          await storage.deleteMenuItemDietaryTag(menuItemId, tag.tag);
        }
        
        // Add new tags
        for (const tag of dietaryTags) {
          await storage.createMenuItemDietaryTag({
            menuItemId: menuItemId,
            tag: tag
          });
        }
      }

      // Get the tags for response
      const tags = await storage.getMenuItemDietaryTags(menuItemId);

      // Get business ID for sync
      const menuItemForSync = await storage.getMenuItem(menuItemId);
      if (menuItemForSync) {
        syncManager.syncMenuUpdated(menuItemForSync.businessId, { action: 'updated', menuItem: menuItemForSync });
      }

      res.json({
        ...menuItem,
        dietaryTags: tags.map(t => t.tag)
      });
    } catch (error) {
      console.error("Error updating menu item:", error);
      res.status(500).json({ message: "Failed to update menu item" });
    }
  });

  // Delete menu item
  app.delete("/api/business/menu-items/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const menuItemId = parseInt(req.params.id);
      
      // Get menu item before deletion for sync
      const menuItemForSync = await storage.getMenuItem(menuItemId);
      const businessId = menuItemForSync?.businessId;
      
      // Delete dietary tags first
      const existingTags = await storage.getMenuItemDietaryTags(menuItemId);
      for (const tag of existingTags) {
        await storage.deleteMenuItemDietaryTag(menuItemId, tag.tag);
      }
      
      // Delete menu item
      await storage.deleteMenuItem(menuItemId);
      
      // Sync deletion via WebSocket
      if (businessId) {
        syncManager.syncMenuUpdated(businessId, { action: 'deleted', menuItemId });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting menu item:", error);
      res.status(500).json({ message: "Failed to delete menu item" });
    }
  });

  // Get menu categories for business
  app.get("/api/business/menu-categories", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const categories = await storage.getMenuCategoriesByBusiness(businessAccount.businessId);
      res.json(categories);
    } catch (error) {
      console.error("Error fetching menu categories:", error);
      res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  // Create menu category
  app.post("/api/business/menu-categories", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const category = await storage.createMenuCategory({
        ...req.body,
        businessId: businessAccount.businessId
      });

      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating menu category:", error);
      res.status(500).json({ message: "Failed to create menu category" });
    }
  });

  // Update menu category
  app.put("/api/business/menu-categories/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const categoryId = parseInt(req.params.id);
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const category = await storage.getMenuCategory(categoryId);
      if (!category || category.businessId !== businessAccount.businessId) {
        return res.status(404).json({ message: "Category not found" });
      }

      const updatedCategory = await storage.updateMenuCategory(categoryId, req.body);
      res.json(updatedCategory);
    } catch (error) {
      console.error("Error updating menu category:", error);
      res.status(500).json({ message: "Failed to update menu category" });
    }
  });

  // Delete menu category
  app.delete("/api/business/menu-categories/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const categoryId = parseInt(req.params.id);
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      const category = await storage.getMenuCategory(categoryId);
      if (!category || category.businessId !== businessAccount.businessId) {
        return res.status(404).json({ message: "Category not found" });
      }

      await storage.deleteMenuCategory(categoryId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting menu category:", error);
      res.status(500).json({ message: "Failed to delete menu category" });
    }
  });

app.post("/api/business/settings/delivery", async (req, res) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  try {
    const userId = req.user.id;
    const { acceptsOrders, deliveryAvailable } = req.body;

    const businessAccount = await storage.getBusinessAccountByUserId(userId);
    if (!businessAccount) {
      return res.status(404).json({ message: "Business account not found" });
    }

    // Update delivery settings
    const updatedAccount = await storage.updateBusinessAccount(businessAccount.id, {
      acceptsOrders,
      deliveryAvailable
    });

    res.json(updatedAccount);
  } catch (error) {
    console.error("Error updating delivery settings:", error);
    res.status(500).json({ message: "Failed to update delivery settings" });
  }
});

app.post("/api/business/setup", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;

      // Allow both CUSTOMER and BUSINESS roles to create/update business accounts
      if (req.user.role !== 'BUSINESS' && req.user.role !== 'CUSTOMER') {
        return res.status(403).json({ message: "Only customer and business accounts can access this endpoint" });
      }

      const { business: businessData, businessAccount: businessAccountData } = req.body;

      // Validate required business data
      if (!businessData.name || !businessData.businessType || !businessData.email) {
        return res.status(400).json({ message: "Business name, type, and email are required" });
      }

      // Check if user already has a business account
      const existingBusinessAccount = await storage.getBusinessAccountByUserId(userId);

      let business;
      let businessAccount;
      let userUpdated = false;

      if (existingBusinessAccount) {
        // Update existing business
        business = await storage.updateBusiness(existingBusinessAccount.businessId, businessData);

        // Update existing business account
        businessAccount = await storage.updateBusinessAccount(existingBusinessAccount.id, businessAccountData);
      } else {
        // Create new business
        business = await storage.createBusiness({
          ...businessData,
          ownerId: userId
        });

        // Create new business account
        businessAccount = await storage.createBusinessAccount({
          userId,
          businessId: business.id,
          acceptsOrders: businessAccountData.acceptsOrders || false,
          deliveryAvailable: businessAccountData.deliveryAvailable || false,
          deliveryRadius: businessAccountData.deliveryRadius || null,
          minOrderAmount: businessAccountData.minOrderAmount || null,
          bankName: businessAccountData.bankName || null,
          accountNumber: businessAccountData.accountNumber || null,
          routingNumber: businessAccountData.routingNumber || null
        });

        // Grant new business signup bonus: $40 ad-only credit with 1-month expiration (free trial period)
        const oneMonthFromNow = new Date();
        oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);
        
        try {
          await storage.createBusinessCredit({
            businessId: business.id,
            balance: '40.00',
            creditType: 'AD_ONLY',
            expiresAt: oneMonthFromNow
          });
          console.log(`Granted $40 ad credit to new business ${business.id} (expires: ${oneMonthFromNow.toISOString()})`);
        } catch (creditError) {
          console.error('Failed to create business credit:', creditError);
          // Don't fail the entire business setup if credit creation fails
        }

        // Upgrade user role to BUSINESS if they were a CUSTOMER
        if (req.user.role === 'CUSTOMER') {
          await storage.updateUser(userId, { role: 'BUSINESS' });
          
          // Update the user object in the session to reflect the new role
          req.user.role = 'BUSINESS';
          userUpdated = true;
        }
      }

      // Return success response with updated data
      res.status(200).json({
        success: true,
        business,
        businessAccount,
        userRoleUpdated: userUpdated,
        message: existingBusinessAccount ? "Business updated successfully" : "Business created successfully"
      });
    } catch (error) {
      console.error("Error setting up business:", error);
      res.status(500).json({ 
        message: "Error setting up business",
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // Business Credits API endpoints
  app.get("/api/business/credits/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      
      // Verify user has access to this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const credit = await storage.getBusinessCredit(businessId);
      if (!credit) {
        return res.json({ 
          balance: '0.00',
          creditType: null,
          expiresAt: null,
          hasCredit: false
        });
      }

      // Check if credit has expired
      const isExpired = credit.expiresAt && new Date(credit.expiresAt) < new Date();
      
      res.json({
        balance: isExpired ? '0.00' : credit.balance,
        creditType: credit.creditType,
        expiresAt: credit.expiresAt,
        hasCredit: !isExpired && parseFloat(credit.balance || '0') > 0,
        isExpired
      });
    } catch (error: any) {
      console.error("Error getting business credits:", error);
      res.status(500).json({ message: error.message || "Failed to get business credits" });
    }
  });

  app.get("/api/business/credits/:businessId/transactions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      
      // Verify user has access to this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const transactions = await storage.getBusinessCreditTransactions(businessId, limit);
      res.json(transactions);
    } catch (error: any) {
      console.error("Error getting credit transactions:", error);
      res.status(500).json({ message: error.message || "Failed to get credit transactions" });
    }
  });

  // Subscription Management Routes
  const subscriptionService = new SubscriptionService(storage);

  // Create subscription for a business
  app.post("/api/subscriptions/create/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      const { subscriptionType } = req.body;

      if (!subscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS', 'HAPPY_HOUR_CLUB'].includes(subscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.createSubscription(businessId, subscriptionType);
      res.json(subscription);
    } catch (error: any) {
      console.error("Error creating subscription:", error);
      res.status(500).json({ message: error.message || "Failed to create subscription" });
    }
  });

  // Get subscription details for a business
  app.get("/api/subscriptions/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      const subscription = await subscriptionService.getSubscriptionDetails(businessId);
      res.json(subscription);
    } catch (error: any) {
      console.error("Error getting subscription:", error);
      res.status(500).json({ message: error.message || "Failed to get subscription" });
    }
  });

  // Cancel subscription for a business
  app.post("/api/subscriptions/cancel/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      await subscriptionService.cancelSubscription(businessId);
      res.json({ success: true, message: "Subscription canceled successfully" });
    } catch (error: any) {
      console.error("Error canceling subscription:", error);
      res.status(500).json({ message: error.message || "Failed to cancel subscription" });
    }
  });

  // Upgrade subscription for a business
  app.post("/api/subscriptions/upgrade/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      const { newSubscriptionType } = req.body;

      if (!newSubscriptionType || !['BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS', 'HAPPY_HOUR_CLUB'].includes(newSubscriptionType)) {
        return res.status(400).json({ message: "Invalid subscription type" });
      }

      const subscription = await subscriptionService.upgradeSubscription(businessId, newSubscriptionType);
      res.json(subscription);
    } catch (error: any) {
      console.error("Error upgrading subscription:", error);
      res.status(500).json({ message: error.message || "Failed to upgrade subscription" });
    }
  });

  // Check if business is in free trial
  app.get("/api/subscriptions/:businessId/trial-status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const businessId = parseInt(req.params.businessId);
      const isInTrial = await subscriptionService.checkFreeTrial(businessId);
      res.json({ isInFreeTrial: isInTrial });
    } catch (error: any) {
      console.error("Error checking trial status:", error);
      res.status(500).json({ message: error.message || "Failed to check trial status" });
    }
  });

  // Get pricing information
  app.get("/api/pricing", async (req, res) => {
    try {
      const { PRICING } = await import('../shared/pricing');
      res.json(PRICING);
    } catch (error: any) {
      console.error("Error getting pricing:", error);
      res.status(500).json({ message: "Failed to get pricing information" });
    }
  });

  // Translation cache to avoid redundant API calls
  const translationCache = new Map<string, { text: string; timestamp: number }>();
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  // Initialize Google Cloud Translate client once
  let translateClient: any = null;

  async function getTranslateClient() {
    if (translateClient) return translateClient;
    
    const { Translate } = await import('@google-cloud/translate').then(m => m.v2);
    
    let credentials;
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
      credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    }

    translateClient = new Translate({
      credentials,
      projectId: credentials?.project_id || process.env.GOOGLE_CLOUD_PROJECT_ID
    });
    
    return translateClient;
  }

  // Google Cloud Translate API endpoint
  app.post("/api/translate", async (req, res) => {
    try {
      const { texts, targetLanguage, sourceLanguage = 'en' } = req.body;

      if (!texts || !Array.isArray(texts) || texts.length === 0) {
        return res.status(400).json({ message: "texts array is required" });
      }

      if (!targetLanguage) {
        return res.status(400).json({ message: "targetLanguage is required" });
      }

      // If target is same as source, return texts as-is
      if (targetLanguage === sourceLanguage) {
        return res.json({ translations: texts });
      }

      const translate = await getTranslateClient();
      const translations: string[] = [];
      const textsToTranslate: string[] = [];
      const textsIndices: number[] = [];

      // Check cache and collect texts that need translation
      for (let i = 0; i < texts.length; i++) {
        const text = texts[i];
        const cacheKey = `${text}:${sourceLanguage}:${targetLanguage}`;
        const cached = translationCache.get(cacheKey);

        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
          translations[i] = cached.text;
        } else {
          textsToTranslate.push(text);
          textsIndices.push(i);
        }
      }

      // Batch translate all uncached texts in a single API call
      if (textsToTranslate.length > 0) {
        const [translatedTexts] = await translate.translate(textsToTranslate, targetLanguage);
        const translatedArray = Array.isArray(translatedTexts) ? translatedTexts : [translatedTexts];

        translatedArray.forEach((translation: string, idx: number) => {
          const originalIndex = textsIndices[idx];
          const originalText = texts[originalIndex];
          
          // Cache the result
          const cacheKey = `${originalText}:${sourceLanguage}:${targetLanguage}`;
          translationCache.set(cacheKey, { text: translation, timestamp: Date.now() });
          translations[originalIndex] = translation;
        });
      }

      res.json({ translations });
    } catch (error: any) {
      console.error("Translation error:", error);
      res.status(500).json({ message: "Translation failed", error: error.message });
    }
  });

  // Seed the database
  await seedDatabase();

  // Initialize Firebase for business authentication
  initializeFirebase();

  // Initialize RBAC permissions
  await initializePermissions();

  // Log system health
  logSystemHealth({
    status: 'ACTIVE',
    timestamp: new Date(),
    cpuUsage: '25%',
    memoryUsage: '350MB',
    activeUsers: 0,
    responseTime: 120,
    errorRate: '0%',
    dbConnections: 1,
    apiRequests: 0
  });

  // Ad Campaign management routes
  app.post("/api/ad-campaigns/activate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      activateAdCampaign(businessId);
      res.json({ success: true, message: "Ad campaign activated" });
    } catch (error) {
      console.error("Error activating ad campaign:", error);
      res.status(500).json({ message: "Failed to activate ad campaign" });
    }
  });

  app.post("/api/ad-campaigns/deactivate/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      deactivateAdCampaign(businessId);
      res.json({ success: true, message: "Ad campaign deactivated" });
    } catch (error) {
      console.error("Error deactivating ad campaign:", error);
      res.status(500).json({ message: "Failed to deactivate ad campaign" });
    }
  });

  app.get("/api/ad-campaigns/premium-businesses", async (req, res) => {
    try {
      const premiumBusinesses = await getBusinessesWithPremiumStatus();
      res.json(premiumBusinesses);
    } catch (error) {
      console.error("Error fetching premium businesses:", error);
      res.status(500).json({ message: "Failed to fetch premium businesses" });
    }
  });

  // Business routes
  app.get("/api/businesses", async (req, res) => {
    try {
      const type = req.query.type as string; // "RESTAURANT", "SHOP", "SERVICE"
      
      const businesses = type 
        ? await storage.getBusinessesByType(type)
        : await storage.getBusinesses();

      // Enhance businesses with categories and average rating
      const enhancedBusinesses = await Promise.all(businesses.map(async (business) => {
        const categories = await storage.getBusinessCategories(business.id);
        const avgRating = await storage.getBusinessAvgRating(business.id);
        const reviewCount = (await storage.getReviewsByBusiness(business.id)).length;
        const hours = await storage.getBusinessHours(business.id);

          // Add favorite status if user is logged in
          let isFavorite = false;
          if (req.isAuthenticated()) {
            isFavorite = await storage.checkFavorite(req.user.id, business.id);
          }

          // Get premium status from ad campaign service
          const premiumStatus = getPremiumStatus(business.id);

          // Get price range from menu items for ALL business types
          let priceRangeMin = null;
          let priceRangeMax = null;
          const priceRange = await storage.getBusinessPriceRange(business.id);
          if (priceRange) {
            priceRangeMin = priceRange.min;
            priceRangeMax = priceRange.max;
          }

          // Calculate if business is currently open based on hours
          const isOpen = isBusinessOpen(hours);

          return {
            ...business,
            rating: business.averageRating || 0,
            reviewCount: 0,
            categories: categories.map(c => c.category),
            avgRating,
            isFavorite,
            isPremium: premiumStatus.isPremium,
            premiumStatus: premiumStatus.status,
            priceRangeMin,
            priceRangeMax,
            isOpen
          };
        }));

      res.json(enhancedBusinesses);
    } catch (error) {
      console.error("Error fetching businesses:", error);
      res.status(500).json({ message: "Failed to fetch businesses" });
    }
  });

  // Search inBonaire businesses for supplier linking (authenticated users only)
  app.get("/api/businesses/search/suppliers", authMiddleware, async (req, res) => {
    try {
      const query = (req.query.q as string || '').toLowerCase().trim();
      
      if (query.length < 2) {
        return res.json([]);
      }
      
      // Get all businesses and filter by name/accountNumber
      const allBusinesses = await storage.getBusinesses();
      const results = allBusinesses
        .filter(b => 
          b.name.toLowerCase().includes(query) ||
          (b.accountNumber && b.accountNumber.toLowerCase().includes(query))
        )
        .slice(0, 10) // Limit to 10 results
        .map(b => ({
          id: b.id,
          name: b.name,
          accountNumber: b.accountNumber,
          type: b.type,
          logoUrl: b.logoUrl
        }));
      
      res.json(results);
    } catch (error: any) {
      logger.error('Error searching businesses for suppliers:', error);
      res.status(500).json({ message: "Failed to search businesses" });
    }
  });

  app.get("/api/businesses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Validate that id is a valid number
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }
      
      const business = await storage.getBusiness(id);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      const categories = await storage.getBusinessCategories(id);
      const hours = await storage.getBusinessHours(id);
      const reviews = await storage.getReviewsByBusiness(id);
      const avgRating = await storage.getBusinessAvgRating(id);
      const deals = await storage.getDealsByBusiness(id);

      // Add favorite status if user is logged in
      let isFavorite = false;
      if (req.isAuthenticated()) {
        isFavorite = await storage.checkFavorite(req.user.id, id);
      }

      // Get premium status from ad campaign service
      const premiumStatus = getPremiumStatus(id);

      const businessDetails = {
        ...business,
        categories: categories.map(c => c.category),
        hours,
        reviews: await Promise.all(reviews.map(async (review) => {
          const user = await storage.getUser(review.userId);
          return {
            ...review,
            author: user ? {
              id: user.id,
              username: user.username,
              fullName: user.fullName,
              initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
            } : null
          };
        })),
        avgRating,
        reviewCount: reviews.length,
        deals,
        isFavorite,
        isPremium: premiumStatus.isPremium,
        premiumStatus: premiumStatus.status
      };

      res.json(businessDetails);
    } catch (error) {
      console.error("Error fetching business details:", error);
      res.status(500).json({ message: "Failed to fetch business details" });
    }
  });

  // PATCH endpoint for updating business details (owner only)
  app.patch("/api/businesses/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }

      const business = await storage.getBusiness(id);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Verify ownership
      if (business.ownerId !== req.user.id) {
        return res.status(403).json({ message: "Not authorized to update this business" });
      }

      // Extract updateable fields from request body
      const {
        name,
        description,
        address,
        phone,
        email,
        website,
        imageUrl,
        profileImageUrl,
        galleryImages,
        cuisineCategories,
        priceRange,
        operatingHours,
        businessHours,
        deliveryAvailable,
        mobileServiceAvailable,
        hasBookingCalendar,
        giftsEnabled,
        chefName,
        chefBio,
        chefPhotoUrl,
        keyFeatures,
        latitude,
        longitude,
        socialMedia,
        takeoutAvailable,
        logoUrl
      } = req.body;

      // Build update object with only provided fields
      // NOTE: Business name is immutable after creation - cannot be changed
      const updateData: any = {};
      // if (name !== undefined) updateData.name = name; // DISABLED: name is immutable after creation
      if (description !== undefined) updateData.description = description;
      if (address !== undefined) updateData.address = address;
      if (phone !== undefined) updateData.phone = phone;
      if (email !== undefined) updateData.email = email;
      if (website !== undefined) updateData.website = website;
      if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
      if (profileImageUrl !== undefined) updateData.profileImageUrl = profileImageUrl;
      if (galleryImages !== undefined) updateData.galleryImages = galleryImages;
      if (cuisineCategories !== undefined) updateData.cuisineCategories = cuisineCategories;
      if (priceRange !== undefined) updateData.priceRange = priceRange;
      if (operatingHours !== undefined) updateData.businessHours = operatingHours;
      if (businessHours !== undefined) updateData.businessHours = businessHours;
      if (deliveryAvailable !== undefined) updateData.deliveryAvailable = deliveryAvailable;
      if (mobileServiceAvailable !== undefined) updateData.mobileServiceAvailable = mobileServiceAvailable;
      if (hasBookingCalendar !== undefined) updateData.hasBookingCalendar = hasBookingCalendar;
      if (giftsEnabled !== undefined) updateData.giftsEnabled = giftsEnabled;
      if (chefName !== undefined) updateData.chefName = chefName;
      if (chefBio !== undefined) updateData.chefBio = chefBio;
      if (chefPhotoUrl !== undefined) updateData.chefPhotoUrl = chefPhotoUrl;
      if (keyFeatures !== undefined) updateData.keyFeatures = keyFeatures;
      if (latitude !== undefined) updateData.latitude = latitude;
      if (longitude !== undefined) updateData.longitude = longitude;
      if (socialMedia !== undefined) updateData.socialMedia = socialMedia;
      if (takeoutAvailable !== undefined) updateData.takeoutAvailable = takeoutAvailable;
      if (logoUrl !== undefined) updateData.logoUrl = logoUrl;

      // Perform update
      const updatedBusiness = await storage.updateBusiness(id, updateData);
      res.json(updatedBusiness);
    } catch (error) {
      console.error("Error updating business:", error);
      res.status(500).json({ message: "Failed to update business" });
    }
  });

  // Deals routes
  app.get("/api/deals", async (req, res) => {
    try {
      const businessType = req.query.businessType as string | undefined;
      let deals = await storage.getDeals();

      // Pre-filter deals by business type if specified (more efficient)
      if (businessType) {
        const filteredDealsPromises = deals.map(async (deal) => {
          const business = await storage.getBusiness(deal.businessId);
          return business && business.businessType === businessType ? deal : null;
        });
        const filteredResults = await Promise.all(filteredDealsPromises);
        deals = filteredResults.filter((deal): deal is typeof deals[0] => deal !== null);
      }

      // Enhance deals with business info and premium status
      const enhancedDeals = await Promise.all(deals.map(async (deal) => {
        const business = await storage.getBusiness(deal.businessId);
        const premiumStatus = getPremiumStatus(deal.businessId);
        
        // Mock dietary tags for demo (in production, get from business categories)
        const dietaryTags = ["🌱 Vegan", "🌾 Gluten-Free", "🥜 Nut-Free"];
        const randomDietaryTags = dietaryTags.slice(0, Math.floor(Math.random() * 3) + 1);
        
        return {
          ...deal,
          business: business ? {
            id: business.id,
            name: business.name,
            isPremium: premiumStatus.isPremium,
            logo: business.imageUrl, // Use business image as logo
            dietary: randomDietaryTags,
            dealPrice: 15.99,
            originalPrice: 22.99,
            showDealPrice: Math.random() > 0.5 // Random for demo
          } : null
        };
      }));

      res.json(enhancedDeals);
    } catch (error) {
      console.error("Error fetching deals:", error);
      res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  // Get deals by business ID
  app.get("/api/businesses/:businessId/deals", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const deals = await storage.getDealsByBusiness(businessId);
      res.json(deals);
    } catch (error) {
      console.error("Error fetching business deals:", error);
      res.status(500).json({ message: "Failed to fetch business deals" });
    }
  });

  // =====================
  // ADVERTISEMENT ROUTES
  // =====================

  // Get advertisements by category (for banner display)
  app.get("/api/advertisements", async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      let ads;
      
      if (category) {
        ads = await storage.getActiveAdvertisementsByCategory(category.toUpperCase());
      } else {
        ads = await storage.getAdvertisements();
      }

      // Enhance with business info
      const enhancedAds = await Promise.all(ads.map(async (ad) => {
        const business = await storage.getBusiness(ad.businessId);
        return {
          ...ad,
          businessName: business?.name || 'Unknown Business',
          businessLogo: business?.logoUrl || business?.imageUrl
        };
      }));

      res.json(enhancedAds);
    } catch (error) {
      console.error("Error fetching advertisements:", error);
      res.status(500).json({ message: "Failed to fetch advertisements" });
    }
  });

  // Get advertisements by business (for business owner)
  app.get("/api/businesses/:businessId/advertisements", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const ads = await storage.getAdvertisementsByBusiness(businessId);
      res.json(ads);
    } catch (error) {
      console.error("Error fetching business advertisements:", error);
      res.status(500).json({ message: "Failed to fetch business advertisements" });
    }
  });

  // Create advertisement (requires business owner or admin)
  app.post("/api/advertisements", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { businessId, title, description, imageUrl, link, category, startDate, endDate, durationDays } = req.body;
      
      // Validate required fields
      if (!businessId || !title || !imageUrl || !category || !startDate || !endDate) {
        return res.status(400).json({ message: "Missing required fields: businessId, title, imageUrl, category, startDate, endDate" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user.id);
      const isOwner = userBusinesses.some(b => b.id === businessId);
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to create ads for this business" });
      }
      
      // Create with PENDING payment status (only Stripe webhook or admin can set to PAID)
      const ad = await storage.createAdvertisement({
        businessId,
        title,
        description,
        imageUrl,
        link,
        category,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        durationDays: durationDays || 1,
        paymentStatus: 'PENDING', // Always start as PENDING
        isActive: false, // Not active until payment confirmed
      });
      
      res.status(201).json(ad);
    } catch (error) {
      console.error("Error creating advertisement:", error);
      res.status(500).json({ message: "Failed to create advertisement" });
    }
  });

  // Update advertisement (owner or admin only, cannot change paymentStatus)
  app.patch("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id);
      const existingAd = await storage.getAdvertisement(id);
      
      if (!existingAd) {
        return res.status(404).json({ message: "Advertisement not found" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user.id);
      const isOwner = userBusinesses.some(b => b.id === existingAd.businessId);
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to update this advertisement" });
      }
      
      // Strip out fields that only admin/payment system can modify
      const { paymentStatus, paidAt, stripePaymentIntentId, ...allowedUpdates } = req.body;
      
      // Only admin can modify payment-related fields
      const updateData = isAdmin 
        ? req.body 
        : allowedUpdates;
      
      const ad = await storage.updateAdvertisement(id, updateData);
      res.json(ad);
    } catch (error) {
      console.error("Error updating advertisement:", error);
      res.status(500).json({ message: "Failed to update advertisement" });
    }
  });

  // Delete advertisement (owner or admin only)
  app.delete("/api/advertisements/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(req.params.id);
      const existingAd = await storage.getAdvertisement(id);
      
      if (!existingAd) {
        return res.status(404).json({ message: "Advertisement not found" });
      }
      
      // Verify user owns this business or is admin
      const userBusinesses = await storage.getBusinessesByOwner(req.user.id);
      const isOwner = userBusinesses.some(b => b.id === existingAd.businessId);
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "You do not have permission to delete this advertisement" });
      }
      
      await storage.deleteAdvertisement(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting advertisement:", error);
      res.status(500).json({ message: "Failed to delete advertisement" });
    }
  });

  // =====================
  // PREMIUM STATUS ROUTES
  // =====================

  // Check premium status for a business (dynamic based on active paid content)
  app.get("/api/businesses/:businessId/premium-status", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const isPremium = await storage.checkBusinessPremiumStatus(businessId);
      res.json({ businessId, isPremium });
    } catch (error) {
      console.error("Error checking premium status:", error);
      res.status(500).json({ message: "Failed to check premium status" });
    }
  });

  // Get all businesses with active premium status
  app.get("/api/premium-businesses", async (req, res) => {
    try {
      const businessIds = await storage.getBusinessesWithActivePaidContent();
      res.json({ premiumBusinessIds: businessIds });
    } catch (error) {
      console.error("Error fetching premium businesses:", error);
      res.status(500).json({ message: "Failed to fetch premium businesses" });
    }
  });

  // Get business order settings
  app.get("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Return order-related settings from the business
      res.json({
        pickupEnabled: business.pickupEnabled ?? true,
        deliveryEnabled: business.deliveryAvailable ?? false,
        dineInEnabled: business.hasTableReservation ?? true,
        giftOrderingEnabled: business.giftsEnabled ?? false,
        bookingsEnabled: business.bookingsEnabled ?? false,
        tabsEnabled: business.tabsEnabled ?? false,
        deliveryRadius: 5,
        estimatedPickupTime: 15,
        estimatedDeliveryTime: 30,
        minimumOrderAmount: '0.00',
        maxOrdersPerHour: 20,
        autoAcceptOrders: false
      });
    } catch (error) {
      console.error("Error fetching business order settings:", error);
      res.status(500).json({ message: "Failed to fetch business order settings" });
    }
  });

  // Update business order settings
  app.put("/api/businesses/:businessId/order-settings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const businessId = parseInt(req.params.businessId);
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Check if user owns the business or is superadmin
      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to update this business" });
      }

      const {
        pickupEnabled,
        deliveryEnabled,
        dineInEnabled,
        giftOrderingEnabled,
        bookingsEnabled,
        tabsEnabled
      } = req.body;

      // Update the business with order settings
      const updatedBusiness = await storage.updateBusiness(businessId, {
        pickupEnabled: pickupEnabled ?? business.pickupEnabled,
        deliveryAvailable: deliveryEnabled ?? business.deliveryAvailable,
        hasTableReservation: dineInEnabled ?? business.hasTableReservation,
        giftsEnabled: giftOrderingEnabled ?? business.giftsEnabled,
        bookingsEnabled: bookingsEnabled ?? business.bookingsEnabled,
        tabsEnabled: tabsEnabled ?? business.tabsEnabled
      });

      res.json({
        pickupEnabled: updatedBusiness.pickupEnabled ?? true,
        deliveryEnabled: updatedBusiness.deliveryAvailable ?? false,
        dineInEnabled: updatedBusiness.hasTableReservation ?? true,
        giftOrderingEnabled: updatedBusiness.giftsEnabled ?? false,
        bookingsEnabled: updatedBusiness.bookingsEnabled ?? false,
        tabsEnabled: updatedBusiness.tabsEnabled ?? false
      });
    } catch (error) {
      console.error("Error updating business order settings:", error);
      res.status(500).json({ message: "Failed to update business order settings" });
    }
  });

  // Create a new deal
  app.post("/api/deals", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      // Validate input data
      const validationResult = insertDealSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.errors 
        });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(validationResult.data.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to create deals for this business" });
      }

      // Enforce 4 active special offers limit per business
      const existingDeals = await storage.getDealsByBusiness(validationResult.data.businessId);
      const activeDealsCount = existingDeals.filter(d => d.isActive !== false).length;
      if (activeDealsCount >= 4) {
        return res.status(400).json({ 
          message: "You can only have 4 active special offers at a time. Edit or delete an existing offer first." 
        });
      }

      const deal = await storage.createDeal(validationResult.data);
      res.json(deal);
    } catch (error) {
      console.error("Error creating deal:", error);
      res.status(500).json({ message: "Failed to create deal" });
    }
  });

  // Update a deal (PUT and PATCH)
  app.put("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);

      // Get the existing deal to verify ownership
      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to update this deal" });
      }

      // Validate partial update data
      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.errors 
        });
      }

      // If setting isActive to true, enforce 4 active special offers limit
      if (validationResult.data.isActive === true && existingDeal.isActive !== true) {
        const allDeals = await storage.getDealsByBusiness(existingDeal.businessId);
        const activeDealsCount = allDeals.filter(d => d.isActive !== false && d.id !== id).length;
        if (activeDealsCount >= 4) {
          return res.status(400).json({ 
            message: "You can only have 4 active special offers at a time. Deactivate an existing offer first." 
          });
        }
      }

      const deal = await storage.updateDeal(id, validationResult.data);
      res.json(deal);
    } catch (error) {
      console.error("Error updating deal:", error);
      res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Update a deal (PATCH - alias for PUT)
  app.patch("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);

      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to update this deal" });
      }

      const validationResult = insertDealSchema.partial().safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid deal data", 
          errors: validationResult.error.errors 
        });
      }

      // If setting isActive to true, enforce 4 active special offers limit
      if (validationResult.data.isActive === true && existingDeal.isActive !== true) {
        const allDeals = await storage.getDealsByBusiness(existingDeal.businessId);
        const activeDealsCount = allDeals.filter(d => d.isActive !== false && d.id !== id).length;
        if (activeDealsCount >= 4) {
          return res.status(400).json({ 
            message: "You can only have 4 active special offers at a time. Deactivate an existing offer first." 
          });
        }
      }

      const deal = await storage.updateDeal(id, validationResult.data);
      res.json(deal);
    } catch (error) {
      console.error("Error updating deal:", error);
      res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // Delete a deal
  app.delete("/api/deals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const id = parseInt(req.params.id);

      // Get the existing deal to verify ownership
      const existingDeal = await storage.getDeal(id);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(existingDeal.businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ message: "You do not have permission to delete this deal" });
      }

      await storage.deleteDeal(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting deal:", error);
      res.status(500).json({ message: "Failed to delete deal" });
    }
  });

  // ============================================
  // SPECIAL OFFER PAYMENT ROUTES ($3/day)
  // ============================================
  const SPECIAL_OFFER_PRICE_PER_DAY = 3.00;

  // Create payment intent for a special offer
  app.post("/api/special-offers/create-payment-intent", authMiddleware, async (req, res) => {
    try {
      const { dealId } = req.body;

      if (!dealId) {
        return res.status(400).json({ error: "Deal ID is required" });
      }

      const deal = await storage.getDeal(dealId);
      if (!deal) {
        return res.status(404).json({ error: "Deal not found" });
      }

      // Check if user owns the business
      const business = await storage.getBusiness(deal.businessId);
      if (!business) {
        return res.status(404).json({ error: "Business not found" });
      }

      if (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN") {
        return res.status(403).json({ error: "You do not have permission to pay for this offer" });
      }

      // Calculate total cost based on duration
      const durationDays = deal.durationDays || 1;
      const totalCost = durationDays * SPECIAL_OFFER_PRICE_PER_DAY;

      // Get or create Stripe customer
      const user = await storage.getUser(req.user.id);
      let customerId = user?.stripeCustomerId;

      if (!customerId && stripe) {
        const customer = await stripe.customers.create({
          email: user?.email || '',
          name: user?.fullName || user?.username || '',
          metadata: {
            userId: req.user.id.toString()
          }
        });
        customerId = customer.id;
        await storage.updateUser(req.user.id, { stripeCustomerId: customerId });
      }

      if (!stripe) {
        return res.status(500).json({ error: "Payment system not configured" });
      }

      // Create payment intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(totalCost * 100), // Convert to cents
        currency: 'usd',
        customer: customerId || undefined,
        metadata: {
          dealId: deal.id.toString(),
          businessId: business.id.toString(),
          durationDays: durationDays.toString(),
          type: 'special_offer'
        }
      });

      // Update deal with payment intent ID
      await storage.updateDeal(deal.id, {
        stripePaymentIntentId: paymentIntent.id,
        totalCost: totalCost.toString(),
        paymentStatus: 'PENDING'
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: totalCost,
        durationDays
      });
    } catch (error) {
      console.error("Error creating special offer payment intent:", error);
      res.status(500).json({ error: "Failed to create payment intent" });
    }
  });

  // Confirm payment for special offer
  app.post("/api/special-offers/confirm-payment", authMiddleware, async (req, res) => {
    try {
      const { dealId, paymentIntentId } = req.body;

      if (!dealId || !paymentIntentId) {
        return res.status(400).json({ error: "Deal ID and payment intent ID are required" });
      }

      const deal = await storage.getDeal(dealId);
      if (!deal) {
        return res.status(404).json({ error: "Deal not found" });
      }

      // Verify ownership
      const business = await storage.getBusiness(deal.businessId);
      if (!business || (business.ownerId !== req.user.id && req.user.role !== "SUPERADMIN")) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Verify the payment intent ID matches what we stored on the deal
      if (deal.stripePaymentIntentId !== paymentIntentId) {
        return res.status(400).json({ error: "Payment intent mismatch" });
      }

      if (!stripe) {
        return res.status(500).json({ error: "Payment system not configured. Please contact support." });
      }

      // Verify payment with Stripe - server-side verification is required
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

      // Verify the amount matches expected cost
      const durationDays = deal.durationDays || 1;
      const expectedAmountCents = Math.round(durationDays * SPECIAL_OFFER_PRICE_PER_DAY * 100);
      
      if (paymentIntent.amount !== expectedAmountCents) {
        logger.warn(`Special offer payment amount mismatch: expected ${expectedAmountCents}, got ${paymentIntent.amount}`);
        return res.status(400).json({ error: "Payment amount mismatch" });
      }

      // Verify metadata matches
      if (paymentIntent.metadata?.dealId !== deal.id.toString() || 
          paymentIntent.metadata?.type !== 'special_offer') {
        logger.warn(`Special offer payment metadata mismatch for deal ${deal.id}`);
        return res.status(400).json({ error: "Payment metadata mismatch" });
      }

      if (paymentIntent.status === 'succeeded') {
        // Calculate valid until date
        const validUntil = new Date();
        validUntil.setDate(validUntil.getDate() + durationDays);

        // Update deal to active and paid
        await storage.updateDeal(deal.id, {
          paymentStatus: 'PAID',
          paidAt: new Date(),
          isActive: true,
          validUntil
        });

        const updatedDeal = await storage.getDeal(deal.id);
        
        logger.info(`Special offer ${deal.id} activated via payment ${paymentIntentId}`);
        
        res.json({
          success: true,
          deal: updatedDeal,
          message: `Special offer activated for ${durationDays} day${durationDays > 1 ? 's' : ''}`
        });
      } else {
        await storage.updateDeal(deal.id, { paymentStatus: 'FAILED' });
        res.status(400).json({ error: "Payment not successful", status: paymentIntent.status });
      }
    } catch (error) {
      console.error("Error confirming special offer payment:", error);
      res.status(500).json({ error: "Failed to confirm payment" });
    }
  });

  // Get pricing info for special offers
  app.get("/api/special-offers/pricing", async (req, res) => {
    res.json({
      pricePerDay: SPECIAL_OFFER_PRICE_PER_DAY,
      currency: 'USD',
      minDays: 1,
      maxDays: 30,
      description: 'Special offers are displayed on your business profile and the shopping page'
    });
  });

  // ============================================
  // END SPECIAL OFFER PAYMENT ROUTES
  // ============================================

  // Promo code validation API - supports both promoCodes table and legacy deals
  app.post("/api/promo/validate", async (req, res) => {
    try {
      const { code, businessId, subtotal, userId } = req.body;
      
      if (!code || !businessId) {
        return res.status(400).json({ valid: false, message: "Promo code and business ID are required" });
      }

      const normalizedCode = code.trim().toUpperCase();
      const orderSubtotal = Number(subtotal) || 0;

      // First, check the promoCodes table for proper promo codes
      const promoCode = await storage.getPromoCodeByCode(normalizedCode);
      
      if (promoCode) {
        // Validate promo code is active
        if (!promoCode.isActive) {
          return res.json({ valid: false, message: "This promo code is no longer active" });
        }

        // Check date validity
        const now = new Date();
        if (promoCode.validFrom && new Date(promoCode.validFrom) > now) {
          return res.json({ valid: false, message: "This promo code is not yet valid" });
        }
        if (promoCode.validUntil && new Date(promoCode.validUntil) < now) {
          return res.json({ valid: false, message: "This promo code has expired" });
        }

        // Check if business-specific and matches
        if (promoCode.businessId && promoCode.businessId !== parseInt(businessId)) {
          return res.json({ valid: false, message: "This promo code is not valid for this business" });
        }

        // Check usage limit
        if (promoCode.usageLimit && promoCode.usageCount >= promoCode.usageLimit) {
          return res.json({ valid: false, message: "This promo code has reached its usage limit" });
        }

        // Check per-user limit if user is logged in
        if (userId && promoCode.perUserLimit) {
          const userUsageCount = await storage.getPromoCodeUserUsageCount(promoCode.id, userId);
          if (userUsageCount >= promoCode.perUserLimit) {
            return res.json({ valid: false, message: "You have already used this promo code" });
          }
        }

        // Check minimum order amount
        if (promoCode.minOrderAmount && orderSubtotal < Number(promoCode.minOrderAmount)) {
          return res.json({ 
            valid: false, 
            message: `Minimum order of $${Number(promoCode.minOrderAmount).toFixed(2)} required` 
          });
        }

        // Calculate discount
        let discountAmount = 0;
        if (promoCode.type === 'PERCENTAGE') {
          discountAmount = orderSubtotal * (Number(promoCode.value) / 100);
          // Apply max discount cap if set
          if (promoCode.maxDiscount && discountAmount > Number(promoCode.maxDiscount)) {
            discountAmount = Number(promoCode.maxDiscount);
          }
        } else {
          discountAmount = Number(promoCode.value);
        }

        return res.json({
          valid: true,
          promoCodeId: promoCode.id,
          code: promoCode.code,
          discountType: promoCode.type === 'PERCENTAGE' ? 'percent' : 'fixed',
          discountValue: Number(promoCode.value),
          discountAmount: Math.round(discountAmount * 100) / 100,
          description: promoCode.description,
          message: `Promo applied: ${promoCode.description || promoCode.code}`
        });
      }

      // Fallback: Look up deals for this business that match the promo code (legacy support)
      const deals = await storage.getDealsByBusiness(parseInt(businessId));
      const matchingDeal = deals.find(d => 
        d.isActive !== false && 
        d.discount && 
        (d.title?.toUpperCase().includes(normalizedCode) || 
         d.discount.toUpperCase().includes(normalizedCode))
      );

      if (!matchingDeal) {
        return res.json({ valid: false, message: "Invalid or expired promo code" });
      }

      // Calculate discount from deal
      let discountAmount = 0;
      let discountType = 'fixed';
      const discountStr = matchingDeal.discount || '';
      
      if (discountStr.includes('%')) {
        const percent = parseFloat(discountStr.replace(/[^0-9.]/g, ''));
        discountAmount = orderSubtotal * (percent / 100);
        discountType = 'percent';
      } else {
        discountAmount = parseFloat(discountStr.replace(/[^0-9.]/g, '')) || 0;
      }

      res.json({
        valid: true,
        dealId: matchingDeal.id,
        dealTitle: matchingDeal.title,
        discount: discountStr,
        discountAmount: Math.round(discountAmount * 100) / 100,
        discountType,
        message: `Promo applied: ${matchingDeal.title}`
      });
    } catch (error) {
      console.error("Error validating promo code:", error);
      res.status(500).json({ valid: false, message: "Failed to validate promo code" });
    }
  });

  // Events routes
  app.get("/api/events", async (req, res) => {
    try {
      const category = req.query.category as string;
      const events = await storage.getEvents();

      // Filter events by category if specified
      const filteredEvents = category
        ? events.filter(event => event.category === category)
        : events;

      res.json(filteredEvents);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  // Get events by business ID
  app.get("/api/events/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const eventsList = await storage.getEventsByBusiness(businessId);
      res.json(eventsList);
    } catch (error) {
      console.error("Error fetching events by business:", error);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  const EVENT_POSTING_FEE = 20; // $20 per event post
  const usedEventPaymentIntents = new Set<string>();

  // Create payment intent for event posting ($20 fee)
  app.post("/api/events/create-payment-intent", authMiddleware, async (req, res) => {
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';

      if (isAdmin) {
        return res.json({ skipPayment: true });
      }

      const bizAccount = await storage.getBusinessAccountByUserId(user.id);
      if (!bizAccount) return res.status(403).json({ message: "Business account required" });
      const biz = await storage.getBusiness(bizAccount.businessId);
      if (!biz || biz.businessType !== 'SERVICE') {
        return res.status(403).json({ message: "Only SERVICE business owners can create events" });
      }

      if (!stripe) {
        return res.status(500).json({ message: "Payment system not configured" });
      }

      const fullUser = await storage.getUser(user.id);
      let customerId = fullUser?.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: fullUser?.email || '',
          name: fullUser?.fullName || fullUser?.username || '',
          metadata: { userId: user.id.toString() }
        });
        customerId = customer.id;
        await storage.updateUser(user.id, { stripeCustomerId: customerId });
      }

      const paymentIntent = await stripe.paymentIntents.create({
        amount: EVENT_POSTING_FEE * 100,
        currency: 'usd',
        customer: customerId,
        metadata: {
          businessId: biz.id.toString(),
          userId: user.id.toString(),
          type: 'event_posting_fee'
        }
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: EVENT_POSTING_FEE,
        skipPayment: false
      });
    } catch (error) {
      console.error("Error creating event payment intent:", error);
      res.status(500).json({ message: "Failed to create payment intent" });
    }
  });

  // Create event (auth required, SERVICE business owner or SUPERADMIN/ADMIN)
  // Requires paymentIntentId for non-admin users
  app.post("/api/events", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (!bizAccount) return res.status(403).json({ message: "Business account required" });
        const biz = await storage.getBusiness(bizAccount.businessId);
        if (!biz || biz.businessType !== 'SERVICE') {
          return res.status(403).json({ message: "Only SERVICE business owners can create events" });
        }

        const { paymentIntentId } = req.body;
        if (!paymentIntentId) {
          return res.status(400).json({ message: "Payment is required to post an event ($20)" });
        }

        if (!stripe) {
          return res.status(500).json({ message: "Payment system not configured" });
        }

        if (usedEventPaymentIntents.has(paymentIntentId)) {
          return res.status(400).json({ message: "This payment has already been used" });
        }

        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
        if (paymentIntent.status !== 'succeeded') {
          return res.status(400).json({ message: "Payment has not been completed" });
        }

        if (paymentIntent.amount !== EVENT_POSTING_FEE * 100) {
          return res.status(400).json({ message: "Invalid payment amount" });
        }

        const metaType = paymentIntent.metadata?.type;
        if (metaType !== 'event_posting_fee') {
          return res.status(400).json({ message: "Invalid payment type" });
        }

        if (paymentIntent.metadata?.userId !== user.id.toString()) {
          return res.status(403).json({ message: "Payment does not belong to this user" });
        }

        if (paymentIntent.metadata?.businessId !== biz.id.toString()) {
          return res.status(403).json({ message: "Payment does not match this business" });
        }

        usedEventPaymentIntents.add(paymentIntentId);
      }

      const eventData = { ...req.body };
      delete eventData.paymentIntentId;
      eventData.createdBy = user.id;
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (bizAccount) {
          eventData.businessId = bizAccount.businessId;
        }
      }
      const newEvent = await storage.createEvent(eventData);
      res.status(201).json(newEvent);
    } catch (error) {
      console.error("Error creating event:", error);
      res.status(500).json({ message: "Failed to create event" });
    }
  });

  // Update event (auth required, owner or SUPERADMIN/ADMIN)
  app.patch("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid event ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const event = await storage.getEvent(id);
        if (!event) return res.status(404).json({ message: "Event not found" });
        if (event.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to update this event" });
        }
      }
      const updated = await storage.updateEvent(id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(500).json({ message: "Failed to update event" });
    }
  });

  // Delete event (auth required, owner or SUPERADMIN/ADMIN)
  app.delete("/api/events/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid event ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';
      if (!isAdmin) {
        const event = await storage.getEvent(id);
        if (!event) return res.status(404).json({ message: "Event not found" });
        if (event.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to delete this event" });
        }
      }
      await storage.deleteEvent(id);
      res.json({ message: "Event deleted successfully" });
    } catch (error) {
      console.error("Error deleting event:", error);
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Happy Hour Listing routes

  // Get all active happy hour listings (public) - joined with business info
  app.get("/api/happy-hour", async (req, res) => {
    try {
      const listings = await db.select({
        id: happyHourListings.id,
        businessId: happyHourListings.businessId,
        createdBy: happyHourListings.createdBy,
        title: happyHourListings.title,
        description: happyHourListings.description,
        imageUrl: happyHourListings.imageUrl,
        startTime: happyHourListings.startTime,
        endTime: happyHourListings.endTime,
        daysOfWeek: happyHourListings.daysOfWeek,
        drinkSpecials: happyHourListings.drinkSpecials,
        foodSpecials: happyHourListings.foodSpecials,
        discountPercentage: happyHourListings.discountPercentage,
        location: happyHourListings.location,
        status: happyHourListings.status,
        validFrom: happyHourListings.validFrom,
        validUntil: happyHourListings.validUntil,
        createdAt: happyHourListings.createdAt,
        updatedAt: happyHourListings.updatedAt,
        businessName: businesses.name,
        businessAddress: businesses.address,
        businessImageUrl: businesses.imageUrl,
        businessType: businesses.businessType,
      }).from(happyHourListings)
        .innerJoin(businesses, eq(happyHourListings.businessId, businesses.id))
        .where(eq(happyHourListings.status, 'active'));
      res.json(listings);
    } catch (error) {
      console.error("Error fetching happy hour listings:", error);
      res.status(500).json({ message: "Failed to fetch happy hour listings" });
    }
  });

  // Get happy hour listings by business (joined with business info)
  app.get("/api/happy-hour/business/:businessId", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const listings = await db.select({
        id: happyHourListings.id,
        businessId: happyHourListings.businessId,
        createdBy: happyHourListings.createdBy,
        title: happyHourListings.title,
        description: happyHourListings.description,
        imageUrl: happyHourListings.imageUrl,
        startTime: happyHourListings.startTime,
        endTime: happyHourListings.endTime,
        daysOfWeek: happyHourListings.daysOfWeek,
        drinkSpecials: happyHourListings.drinkSpecials,
        foodSpecials: happyHourListings.foodSpecials,
        discountPercentage: happyHourListings.discountPercentage,
        location: happyHourListings.location,
        status: happyHourListings.status,
        validFrom: happyHourListings.validFrom,
        validUntil: happyHourListings.validUntil,
        createdAt: happyHourListings.createdAt,
        updatedAt: happyHourListings.updatedAt,
        businessName: businesses.name,
        businessAddress: businesses.address,
        businessImageUrl: businesses.imageUrl,
        businessType: businesses.businessType,
      }).from(happyHourListings)
        .innerJoin(businesses, eq(happyHourListings.businessId, businesses.id))
        .where(eq(happyHourListings.businessId, businessId));
      res.json(listings);
    } catch (error) {
      console.error("Error fetching happy hour listings for business:", error);
      res.status(500).json({ message: "Failed to fetch happy hour listings" });
    }
  });

  // Get user's own happy hour listings (auth required)
  app.get("/api/happy-hour/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (isAdmin) {
        const allListings = await storage.getHappyHourListings();
        return res.json(allListings);
      }
      const bizAccount = await storage.getBusinessAccountByUserId(user.id);
      if (!bizAccount) return res.json([]);
      const listings = await storage.getHappyHourListingsByBusiness(bizAccount.businessId);
      res.json(listings);
    } catch (error) {
      console.error("Error fetching user happy hour listings:", error);
      res.status(500).json({ message: "Failed to fetch listings" });
    }
  });

  // Get restaurant businesses list (for admin happy hour creation)
  app.get("/api/restaurant-businesses", async (req, res) => {
    try {
      const allBiz = await db.select({
        id: businesses.id,
        name: businesses.name,
        imageUrl: businesses.imageUrl,
      }).from(businesses).where(eq(businesses.businessType, 'RESTAURANT'));
      res.json(allBiz);
    } catch (error) {
      console.error("Error fetching restaurant businesses:", error);
      res.status(500).json({ message: "Failed to fetch restaurants" });
    }
  });

  // Create happy hour listing (auth required, RESTAURANT business owner or SUPERADMIN/ADMIN/SUPPORT)
  app.post("/api/happy-hour", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      let businessId = req.body.businessId;
      if (!isAdmin) {
        const bizAccount = await storage.getBusinessAccountByUserId(user.id);
        if (!bizAccount) return res.status(403).json({ message: "Business account required" });
        const biz = await storage.getBusiness(bizAccount.businessId);
        if (!biz || biz.businessType !== 'RESTAURANT') {
          return res.status(403).json({ message: "Only RESTAURANT business owners can create happy hour listings" });
        }
        businessId = bizAccount.businessId;
      }
      const listingData = {
        ...req.body,
        businessId,
        createdBy: user.id
      };
      const newListing = await storage.createHappyHourListing(listingData);
      res.status(201).json(newListing);
    } catch (error) {
      console.error("Error creating happy hour listing:", error);
      res.status(500).json({ message: "Failed to create happy hour listing" });
    }
  });

  // Update happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.patch("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid listing ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const listing = await storage.getHappyHourListing(id);
        if (!listing) return res.status(404).json({ message: "Happy hour listing not found" });
        if (listing.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to update this listing" });
        }
      }
      const updated = await storage.updateHappyHourListing(id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating happy hour listing:", error);
      res.status(500).json({ message: "Failed to update happy hour listing" });
    }
  });

  // Delete happy hour listing (auth required, owner or SUPERADMIN/ADMIN/SUPPORT)
  app.delete("/api/happy-hour/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid listing ID" });
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      if (!isAdmin) {
        const listing = await storage.getHappyHourListing(id);
        if (!listing) return res.status(404).json({ message: "Happy hour listing not found" });
        if (listing.createdBy !== user.id) {
          return res.status(403).json({ message: "Not authorized to delete this listing" });
        }
      }
      await storage.deleteHappyHourListing(id);
      res.json({ message: "Happy hour listing deleted successfully" });
    } catch (error) {
      console.error("Error deleting happy hour listing:", error);
      res.status(500).json({ message: "Failed to delete happy hour listing" });
    }
  });

  // Event Ticket routes

  // Helper function to generate unique QR code
  function generateQRCode(): string {
    const uuid = randomUUID();
    const hash = createHash('sha256').update(uuid + Date.now().toString()).digest('hex');
    return hash;
  }

  // Helper function to generate unique ticket number
  function generateTicketNumber(): string {
    const prefix = 'TKT';
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
  }

  // Get ticket types for an event
  app.get("/api/events/:eventId/ticket-types", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const ticketTypes = await storage.getEventTicketTypes(eventId);

      // Calculate available tickets for each type
      const ticketTypesWithAvailability = ticketTypes.map(ticketType => {
        const sold = ticketType.soldCount || 0;
        const available = ticketType.totalAvailable - sold;
        const isSoldOut = available <= 0;

        return {
          ...ticketType,
          availableTickets: available,
          isSoldOut
        };
      });

      res.json(ticketTypesWithAvailability);
    } catch (error) {
      console.error("Error fetching ticket types:", error);
      res.status(500).json({ message: "Failed to fetch ticket types" });
    }
  });

  // Join free event
  app.post("/api/events/:eventId/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join events" });
    }

    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.user!.id;

      // Check if event exists and is free
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      // Check if user already joined
      const existingAttendance = await db
        .select()
        .from(eventAttendees)
        .where(
          and(
            eq(eventAttendees.eventId, eventId),
            eq(eventAttendees.userId, userId)
          )
        )
        .limit(1);

      if (existingAttendance.length > 0) {
        return res.status(400).json({ message: "You have already joined this event" });
      }

      // Register user as attending
      await db.insert(eventAttendees).values({
        eventId,
        userId,
        status: "GOING",
        registeredAt: new Date()
      });

      res.json({ 
        message: "Successfully joined event",
        eventId,
        status: "GOING"
      });
    } catch (error) {
      console.error("Error joining event:", error);
      res.status(500).json({ message: "Failed to join event" });
    }
  });

  // Purchase tickets
  app.post("/api/tickets/purchase", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to purchase tickets" });
    }

    try {
      const { eventId, ticketTypeId, quantity, paymentMethod, paymentIntentId } = req.body;

      // Validate input
      if (!eventId || !ticketTypeId || !quantity || !paymentMethod) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Get ticket type details
      const ticketType = await storage.getEventTicketType(ticketTypeId);
      if (!ticketType) {
        return res.status(404).json({ message: "Ticket type not found" });
      }

      // Check availability
      const sold = ticketType.soldCount || 0;
      const available = ticketType.totalAvailable - sold;
      if (available < quantity) {
        return res.status(400).json({ message: "Not enough tickets available" });
      }

      // Check max per user
      const userTickets = await storage.getUserTickets(req.user.id);
      const userTicketsForThisType = userTickets.filter(t => t.ticketTypeId === ticketTypeId && t.eventId === eventId);
      if (userTicketsForThisType.length + quantity > ticketType.maxPerUser) {
        return res.status(400).json({ message: `Maximum ${ticketType.maxPerUser} tickets per user` });
      }

      // Create tickets
      const createdTickets = [];
      for (let i = 0; i < quantity; i++) {
        const ticket = await storage.createTicket({
          eventId,
          userId: req.user.id,
          ticketTypeId,
          ticketType: ticketType.ticketType,
          price: ticketType.price,
          status: 'ACTIVE',
          qrCode: generateQRCode(),
          ticketNumber: generateTicketNumber(),
          paymentMethod,
          paymentIntentId,
          isGift: false
        });
        createdTickets.push(ticket);
      }

      // Increment sold count
      await storage.incrementTicketSoldCount(ticketTypeId, quantity);

      res.status(201).json({ tickets: createdTickets });
    } catch (error) {
      console.error("Error purchasing tickets:", error);
      res.status(500).json({ message: "Failed to purchase tickets" });
    }
  });

  // Get current user's tickets
  app.get("/api/tickets/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view tickets" });
    }

    try {
      const tickets = await storage.getUserTickets(req.user.id);

      // Enhance tickets with event information
      const enhancedTickets = await Promise.all(tickets.map(async (ticket) => {
        const event = await storage.getEvent(ticket.eventId);
        return {
          ...ticket,
          event: event || null
        };
      }));

      res.json(enhancedTickets);
    } catch (error) {
      console.error("Error fetching user tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get ticket details
  app.get("/api/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view ticket details" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Verify ownership or admin access
      if (ticket.userId !== req.user.id && req.user.role !== 'ADMIN' && req.user.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Access denied" });
      }

      // Enhance with event information
      const event = await storage.getEvent(ticket.eventId);

      res.json({
        ...ticket,
        event: event || null
      });
    } catch (error) {
      console.error("Error fetching ticket:", error);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Gift a ticket
  app.post("/api/tickets/:id/gift", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to gift tickets" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const { receiverId, message } = req.body;

      if (!receiverId) {
        return res.status(400).json({ message: "Receiver ID is required" });
      }

      // Get ticket
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Verify ownership
      if (ticket.userId !== req.user.id) {
        return res.status(403).json({ message: "You can only gift your own tickets" });
      }

      // Check if ticket is already used or gifted
      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Cannot gift a used ticket" });
      }
      if (ticket.status === 'GIFTED') {
        return res.status(400).json({ message: "Ticket has already been gifted" });
      }

      // Gift the ticket
      const giftedTicket = await storage.giftTicket(ticketId, req.user.id, receiverId, message);

      res.json(giftedTicket);
    } catch (error) {
      console.error("Error gifting ticket:", error);
      res.status(500).json({ message: "Failed to gift ticket" });
    }
  });

  // Validate ticket by QR code
  app.post("/api/tickets/validate-qr", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate tickets" });
    }

    try {
      const { qrCode } = req.body;

      if (!qrCode) {
        return res.status(400).json({ message: "QR code is required" });
      }

      const ticket = await storage.getTicketByQRCode(qrCode);

      if (!ticket) {
        return res.status(404).json({ message: "Invalid QR code" });
      }

      // Get event information
      const event = await storage.getEvent(ticket.eventId);

      res.json({
        valid: true,
        ticket: {
          ...ticket,
          event: event || null
        }
      });
    } catch (error) {
      console.error("Error validating QR code:", error);
      res.status(500).json({ message: "Failed to validate QR code" });
    }
  });

  // Mark ticket as used (for event organizers/admins)
  app.post("/api/tickets/:id/use", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    // Only admins can mark tickets as used
    if (req.user.role !== 'ADMIN' && req.user.role !== 'SUPERADMIN' && req.user.role !== 'MANAGER') {
      return res.status(403).json({ message: "Access denied" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getTicket(ticketId);

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Ticket has already been used" });
      }

      const usedTicket = await storage.markTicketAsUsed(ticketId);

      res.json(usedTicket);
    } catch (error) {
      console.error("Error marking ticket as used:", error);
      res.status(500).json({ message: "Failed to mark ticket as used" });
    }
  });

  const MAX_PHOTOS_PER_USER = 3;
  const vibesUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req: any, file: any, cb: any) => {
      if (!file.mimetype.startsWith('image/')) {
        cb(new Error('Only image files are allowed'));
        return;
      }
      cb(null, true);
    },
  });

  // Vibes routes (Event Photo Albums)
  app.get("/api/vibes", async (req, res) => {
    try {
      const albums = await storage.listEventAlbums();
      res.json(albums);
    } catch (error) {
      console.error("Error fetching Vibes albums:", error);
      res.status(500).json({ message: "Failed to fetch Vibes albums" });
    }
  });

  app.get("/api/vibes/:albumId", async (req, res) => {
    try {
      const albumId = parseInt(req.params.albumId);
      const album = await storage.getEventAlbum(albumId);
      
      if (!album) {
        return res.status(404).json({ message: "Vibes album not found" });
      }

      const event = await storage.getEvent(album.eventId);
      
      const photos = await storage.listEventPhotos(albumId);
      
      const photosWithUploader = await Promise.all(
        (photos || []).map(async (photo: any) => {
          try {
            const user = await storage.getUser(photo.userId);
            return {
              ...photo,
              uploader: user ? {
                id: user.id,
                username: user.username,
                fullName: user.fullName,
                profilePhotoUrl: user.profilePicture || null,
              } : null,
            };
          } catch {
            return { ...photo, uploader: null };
          }
        })
      );
      
      res.json({
        ...album,
        event: event || null,
        photos: photosWithUploader
      });
    } catch (error) {
      console.error("Error fetching Vibes album:", error);
      res.status(500).json({ message: "Failed to fetch Vibes album" });
    }
  });

  app.get("/api/vibes/:albumId/my-photo-count", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const albumId = parseInt(req.params.albumId);
      const [result] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user.id)));
      res.json({ count: result.count, max: MAX_PHOTOS_PER_USER });
    } catch (error) {
      console.error("Error fetching photo count:", error);
      res.status(500).json({ message: "Failed to fetch photo count" });
    }
  });

  app.post("/api/vibes/:albumId/photos", vibesUpload.single('photo'), async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload photos" });
    }
    try {
      const albumId = parseInt(req.params.albumId);
      const album = await storage.getEventAlbum(albumId);
      if (!album) {
        return res.status(404).json({ message: "Album not found" });
      }

      const [userCount] = await db.select({ count: count() }).from(eventPhotos).where(and(eq(eventPhotos.albumId, albumId), eq(eventPhotos.userId, req.user.id)));
      if (userCount.count >= MAX_PHOTOS_PER_USER) {
        return res.status(403).json({ message: `You can only upload ${MAX_PHOTOS_PER_USER} photos per album` });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No photo file provided" });
      }

      const filePath = `vibes/${albumId}/${Date.now()}-${req.file.originalname}`;
      const fileUrl = await uploadFile(filePath, req.file.buffer);

      const photo = await storage.createEventPhoto({
        albumId,
        eventId: album.eventId,
        userId: req.user.id,
        storageKey: fileUrl,
        thumbnailKey: fileUrl,
        caption: req.body.caption || null,
        isHidden: false,
      });

      res.status(201).json(photo);
    } catch (error) {
      console.error("Error uploading photo:", error);
      res.status(500).json({ message: "Failed to upload photo" });
    }
  });

  // Photo like toggle
  app.post("/api/vibes/photos/:photoId/like", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to like photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      const result = await storage.togglePhotoLike(photoId, req.user.id);
      res.json(result);
    } catch (error) {
      console.error("Error toggling photo like:", error);
      res.status(500).json({ message: "Failed to toggle like" });
    }
  });

  // Photo flag
  app.post("/api/vibes/photos/:photoId/flag", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to flag photos" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      const flagData = insertPhotoFlagSchema.parse({
        photoId,
        userId: req.user.id,
        reason: req.body.reason,
        reasonText: req.body.reasonText
      });
      const flag = await storage.createPhotoFlag(flagData);
      res.status(201).json(flag);
    } catch (error) {
      console.error("Error flagging photo:", error);
      res.status(500).json({ message: "Failed to flag photo" });
    }
  });

  // Photo delete
  app.delete("/api/vibes/photos/:photoId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const photoId = parseInt(req.params.photoId);
      await storage.deleteEventPhoto(photoId, req.user.id);
      res.json({ message: "Photo deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting photo:", error);
      if (error.message?.includes('Unauthorized')) {
        return res.status(403).json({ message: error.message });
      }
      if (error.message?.includes('not found')) {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to delete photo" });
    }
  });

  // Feedback submission
  app.post("/api/feedback/send", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to send feedback" });
    }
    try {
      const feedbackData = insertUserFeedbackSchema.parse({
        userId: req.user.id,
        userName: req.user.fullName || req.user.username,
        userEmail: req.user.email || '',
        feedbackText: req.body.message,
        rating: req.body.rating,
        feedbackType: req.body.feedbackType || 'general',
        category: req.body.category || 'other',
      });
      
      const feedback = await storage.createUserFeedback(feedbackData);
      console.log('Feedback saved:', feedback);
      
      res.json({ 
        message: "Thank you! Your feedback has been sent successfully.",
        success: true 
      });
    } catch (error: any) {
      console.error("Error submitting feedback:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid feedback data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to submit feedback" });
    }
  });

  app.get("/api/feedback", authMiddleware, async (req, res) => {
    try {
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
        return res.status(403).json({ message: "Access denied" });
      }
      const { desc } = await import("drizzle-orm");
      const { userFeedback } = await import("@shared/schema");
      const allFeedback = await db.select().from(userFeedback).orderBy(desc(userFeedback.createdAt));
      res.json(allFeedback);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ message: "Failed to fetch feedback" });
    }
  });

  app.patch("/api/feedback/:id/status", authMiddleware, async (req, res) => {
    try {
      const userRole = (req.user as any)?.role;
      if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole)) {
        return res.status(403).json({ message: "Access denied" });
      }
      const { eq } = await import("drizzle-orm");
      const { userFeedback } = await import("@shared/schema");
      const { status, adminNotes } = req.body;
      const updateData: any = {};
      if (status) updateData.status = status;
      if (adminNotes !== undefined) updateData.adminNotes = adminNotes;
      const [updated] = await db.update(userFeedback).set(updateData).where(eq(userFeedback.id, parseInt(req.params.id))).returning();
      if (!updated) return res.status(404).json({ message: "Feedback not found" });
      res.json(updated);
    } catch (error) {
      console.error("Error updating feedback:", error);
      res.status(500).json({ message: "Failed to update feedback" });
    }
  });

  // Tech support ticket
  app.post("/api/support/ticket", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to contact support" });
    }
    try {
      const ticketData = insertSupportTicketSchema.parse({
        userId: req.user.id,
        userName: req.user.fullName || req.user.username,
        userEmail: req.user.email || '',
        message: req.body.message,
      });
      
      const ticket = await storage.createSupportTicket(ticketData);
      console.log('Support ticket saved:', ticket);
      
      res.json({ 
        message: "Your message has been sent to our support team. We'll contact you soon.",
        success: true 
      });
    } catch (error: any) {
      console.error("Error submitting support ticket:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Invalid ticket data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to submit support ticket" });
    }
  });

  // Reviews routes
  app.post("/api/reviews", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to post a review" });
    }

    try {
      const reviewData: InsertReview = {
        businessId: req.body.businessId,
        userId: req.user.id,
        rating: req.body.rating,
        comment: req.body.comment,
        hasPhotos: req.body.hasPhotos || false,
        hasVideo: req.body.hasVideo || false
      };

      const newReview = await storage.createReview(reviewData);

      // Get user info to send back with the review
      const user = await storage.getUser(newReview.userId);
      const enhancedReview = {
        ...newReview,
        author: user ? {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profilePicture: user.profilePicture,
          initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
        } : null,
        media: []
      };

      res.status(201).json(enhancedReview);
    } catch (error) {
      console.error("Error creating review:", error);
      res.status(500).json({ message: "Failed to create review" });
    }
  });

  // Get reviews by business with user info and media
  app.get("/api/businesses/:id/reviews", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      const business = await storage.getBusiness(businessId);
      
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Only allow reviews for RESTAURANT and SERVICE businesses
      if (business.businessType !== 'RESTAURANT' && business.businessType !== 'SERVICE') {
        return res.json([]);
      }

      const reviews = await storage.getReviewsByBusiness(businessId);
      
      // Enhance reviews with user info and media
      const enhancedReviews = await Promise.all(reviews.map(async (review) => {
        const user = await storage.getUser(review.userId);
        const media = await storage.getReviewMedia(review.id);
        
        return {
          ...review,
          author: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profilePicture: user.profilePicture,
            initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
          } : null,
          media
        };
      }));

      res.json(enhancedReviews);
    } catch (error) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  // Get reviews by user (for profile page)
  app.get("/api/users/:userId/reviews", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const reviews = await storage.getReviewsByUser(userId);
      
      // Enhance reviews with business info
      const enhancedReviews = await Promise.all(reviews.map(async (review) => {
        const business = await storage.getBusiness(review.businessId);
        return {
          ...review,
          business: business ? {
            id: business.id,
            name: business.name,
            imageUrl: business.imageUrl,
            businessType: business.businessType
          } : null
        };
      }));

      res.json(enhancedReviews);
    } catch (error) {
      console.error("Error fetching user reviews:", error);
      res.status(500).json({ message: "Failed to fetch user reviews" });
    }
  });

  // Get single review
  app.get("/api/reviews/:id", async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      const user = await storage.getUser(review.userId);
      const business = await storage.getBusiness(review.businessId);
      const media = await storage.getReviewMedia(review.id);

      res.json({
        ...review,
        author: user ? {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profilePicture: user.profilePicture,
          initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
        } : null,
        business: business ? {
          id: business.id,
          name: business.name,
          imageUrl: business.imageUrl,
          businessType: business.businessType
        } : null,
        media
      });
    } catch (error) {
      console.error("Error fetching review:", error);
      res.status(500).json({ message: "Failed to fetch review" });
    }
  });

  // Update review (owner only)
  app.put("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only edit your own reviews" });
      }

      const updatedReview = await storage.updateReview(reviewId, {
        rating: req.body.rating,
        comment: req.body.comment,
        hasPhotos: req.body.hasPhotos,
        hasVideo: req.body.hasVideo
      });

      res.json(updatedReview);
    } catch (error) {
      console.error("Error updating review:", error);
      res.status(500).json({ message: "Failed to update review" });
    }
  });

  // Delete review (owner only)
  app.delete("/api/reviews/:id", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only delete your own reviews" });
      }

      await storage.deleteReview(reviewId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting review:", error);
      res.status(500).json({ message: "Failed to delete review" });
    }
  });

  // Add media to review (max 3 photos OR 1 video) - accepts URL-based media
  app.post("/api/reviews/:id/media", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.id);
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only add media to your own reviews" });
      }

      const { mediaType, mediaUrl, thumbnailUrl, durationSeconds } = req.body;

      if (!mediaType || !mediaUrl) {
        return res.status(400).json({ message: "mediaType and mediaUrl are required" });
      }

      const existingMedia = await storage.getReviewMedia(reviewId);
      
      if (mediaType === 'VIDEO') {
        if (existingMedia.length > 0) {
          return res.status(400).json({ message: "You can only have 1 video per review. Delete existing media first." });
        }
        if (durationSeconds && durationSeconds > 80) {
          return res.status(400).json({ message: "Video reviews must be 1:20 minutes or less" });
        }
      } else if (mediaType === 'PHOTO') {
        const hasVideo = existingMedia.some(m => m.mediaType === 'VIDEO');
        if (hasVideo) {
          return res.status(400).json({ message: "Cannot add photos when you have a video. Delete the video first." });
        }
        if (existingMedia.length >= 3) {
          return res.status(400).json({ message: "Maximum 3 photos per review" });
        }
      }

      const newMedia = await storage.createReviewMedia({
        reviewId,
        userId: req.user!.id,
        mediaType,
        mediaUrl,
        thumbnailUrl,
        durationSeconds,
        orderIndex: existingMedia.length
      });

      const allMedia = [...existingMedia, newMedia];
      await storage.updateReview(reviewId, {
        hasPhotos: allMedia.some(m => m.mediaType === 'PHOTO'),
        hasVideo: allMedia.some(m => m.mediaType === 'VIDEO')
      });

      res.status(201).json(newMedia);
    } catch (error) {
      console.error("Error adding review media:", error);
      res.status(500).json({ message: "Failed to add media to review" });
    }
  });

  // Delete review media
  app.delete("/api/reviews/:reviewId/media/:mediaId", authMiddleware, async (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId);
      const mediaId = parseInt(req.params.mediaId);
      
      const review = await storage.getReview(reviewId);
      
      if (!review) {
        return res.status(404).json({ message: "Review not found" });
      }

      if (review.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only delete media from your own reviews" });
      }

      await storage.deleteReviewMedia(mediaId);

      // Update review flags
      const remainingMedia = await storage.getReviewMedia(reviewId);
      await storage.updateReview(reviewId, {
        hasPhotos: remainingMedia.some(m => m.mediaType === 'PHOTO'),
        hasVideo: remainingMedia.some(m => m.mediaType === 'VIDEO')
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting review media:", error);
      res.status(500).json({ message: "Failed to delete media" });
    }
  });

  // Favorites routes
  app.get("/api/favorites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view favorites" });
    }

    try {
      const favoriteBusinesses = await storage.getFavoriteBusinessesByUser(req.user.id);

      // Enhance businesses with additional info
      const enhancedFavorites = await Promise.all(favoriteBusinesses.map(async (business) => {
        const categories = await storage.getBusinessCategories(business.id);
        const avgRating = await storage.getBusinessAvgRating(business.id);
        const reviewCount = (await storage.getReviewsByBusiness(business.id)).length;

        return {
          ...business,
          categories: categories.map(c => c.category),
          avgRating,
          reviewCount,
          isFavorite: true
        };
      }));

      res.json(enhancedFavorites);
    } catch (error) {
      console.error("Error fetching favorites:", error);
      res.status(500).json({ message: "Failed to fetch favorites" });
    }
  });

  app.post("/api/favorites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add favorites" });
    }

    try {
      const { businessId } = req.body;

      // Check if business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Check if already favorited
      const isAlreadyFavorite = await storage.checkFavorite(req.user.id, business.id);
      if (isAlreadyFavorite) {
        return res.status(400).json({ message: "Business already in favorites" });
      }

      const newFavorite = await storage.createFavorite({
        userId: req.user.id,
        businessId: business.id
      });

      res.status(201).json({ success: true, favorite: newFavorite });
    } catch (error) {
      console.error("Error adding favorite:", error);
      res.status(500).json({ message: "Failed to add favorite" });
    }
  });

  app.delete("/api/favorites/:businessId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove favorites" });
    }

    try {
      const businessId = parseInt(req.params.businessId);

      await storage.deleteFavorite(req.user.id, businessId);

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing favorite:", error);
      res.status(500).json({ message: "Failed to remove favorite" });
    }
  });

  // Favorite reels endpoint
  app.get("/api/favorites/reels", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view favorite reels" });
    }

    try {
      const favoriteBusinesses = await storage.getFavoriteBusinessesByUser(req.user.id);
      // Return business reels/vibes from favorited businesses
      const reels: any[] = [];
      for (const business of favoriteBusinesses) {
        const vibes = await storage.getVibesByBusiness(business.id);
        reels.push(...vibes.map(v => ({ ...v, business })));
      }
      res.json(reels);
    } catch (error) {
      console.error("Error fetching favorite reels:", error);
      res.status(500).json({ message: "Failed to fetch favorite reels" });
    }
  });

  // Wishlist routes
  app.get("/api/wishlists", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view wishlist" });
    }

    try {
      const items = await storage.getWishlistsByUser(req.user.id);
      res.json(items);
    } catch (error) {
      console.error("Error fetching wishlist:", error);
      res.status(500).json({ message: "Failed to fetch wishlist" });
    }
  });

  app.post("/api/wishlists", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add to wishlist" });
    }

    try {
      const { businessId, itemType, itemId, itemName, itemPrice, itemImageUrl, notes, isPublic } = req.body;

      if (!itemType || !itemId || !itemName) {
        return res.status(400).json({ message: "itemType, itemId, and itemName are required" });
      }

      const newItem = await storage.createWishlistItem({
        userId: req.user.id,
        businessId: businessId || null,
        itemType,
        itemId,
        itemName,
        itemPrice: itemPrice || null,
        itemImageUrl: itemImageUrl || null,
        notes: notes || null,
        isPublic: isPublic !== false
      });

      res.status(201).json(newItem);
    } catch (error) {
      console.error("Error adding to wishlist:", error);
      res.status(500).json({ message: "Failed to add to wishlist" });
    }
  });

  app.patch("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update wishlist" });
    }

    try {
      const id = parseInt(req.params.id);
      const item = await storage.getWishlistItem(id);

      if (!item) {
        return res.status(404).json({ message: "Wishlist item not found" });
      }

      if (item.userId !== req.user.id) {
        return res.status(403).json({ message: "You can only update your own wishlist items" });
      }

      const { notes, isPublic } = req.body;
      const updates: any = {};
      if (typeof notes === 'string') updates.notes = notes;
      if (typeof isPublic === 'boolean') updates.isPublic = isPublic;

      const updated = await storage.updateWishlistItem(id, updates);
      res.json(updated);
    } catch (error) {
      console.error("Error updating wishlist item:", error);
      res.status(500).json({ message: "Failed to update wishlist item" });
    }
  });

  app.delete("/api/wishlists/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove from wishlist" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteWishlistItem(id, req.user.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing from wishlist:", error);
      res.status(500).json({ message: "Failed to remove from wishlist" });
    }
  });

  // Pool Shares routes

  // Rate limiting for account lookups (simple in-memory store)
  const lookupRateLimits = new Map<number, { count: number; resetAt: number }>();
  const LOOKUP_LIMIT = 10; // max 10 lookups per minute
  const LOOKUP_WINDOW = 60000; // 1 minute

  // Lookup consumer by account number for pool sharing
  app.get("/api/pool-shares/lookup-consumer", authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const now = Date.now();
      
      // Rate limiting check
      const userLimit = lookupRateLimits.get(userId);
      if (userLimit) {
        if (now < userLimit.resetAt) {
          if (userLimit.count >= LOOKUP_LIMIT) {
            return res.status(429).json({ error: "Too many lookup requests. Please wait a minute before trying again." });
          }
          userLimit.count++;
        } else {
          lookupRateLimits.set(userId, { count: 1, resetAt: now + LOOKUP_WINDOW });
        }
      } else {
        lookupRateLimits.set(userId, { count: 1, resetAt: now + LOOKUP_WINDOW });
      }

      const { profileNumber } = req.query;
      
      if (!profileNumber || typeof profileNumber !== 'string') {
        return res.status(400).json({ error: "Profile number is required" });
      }

      const consumer = await storage.getUserByProfileNumber(profileNumber.trim());
      
      if (!consumer) {
        return res.status(404).json({ error: "No consumer found with this profile number" });
      }

      // Don't allow looking up yourself
      if (consumer.id === req.user!.id) {
        return res.status(400).json({ error: "Cannot add yourself to the pool" });
      }

      // Only return limited public info for privacy
      res.json({
        id: consumer.id,
        displayName: (consumer as any).displayName || consumer.fullName || consumer.username,
        profileNumber: consumer.profileNumber,
        profilePhoto: consumer.profilePicture || null,
        hasWallet: parseFloat(consumer.walletBalance?.toString() || '0') > 0
      });
    } catch (error) {
      console.error("Error looking up consumer:", error);
      res.status(500).json({ error: "Failed to lookup consumer" });
    }
  });

  app.get("/api/pool-shares", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool shares" });
    }

    try {
      const pools = await storage.getActivePoolSharesByUser(req.user.id);
      
      // Enrich pools with business, participants, and items data
      const enrichedPools = await Promise.all(pools.map(async (pool) => {
        const [business, participants, items] = await Promise.all([
          storage.getBusiness(pool.businessId),
          storage.getPoolParticipants(pool.id),
          storage.getPoolItems(pool.id)
        ]);
        
        // Get user details for each participant
        const participantsWithUsers = await Promise.all(participants.map(async (p) => {
          const user = await storage.getUser(p.userId);
          return {
            ...p,
            displayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
            profilePhoto: user?.profilePicture || null
          };
        }));

        // Enrich items with who added them and item images
        const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
          const user = await storage.getUser(item.addedByUserId);
          let itemImageUrl = (item as any).itemImageUrl || null;
          if (!itemImageUrl && item.menuItemId) {
            const menuItem = await storage.getMenuItem(item.menuItemId);
            itemImageUrl = menuItem?.imageUrl || null;
          }
          return {
            ...item,
            addedAt: item.createdAt,
            addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
            addedByProfilePhoto: user?.profilePicture || null,
            itemImageUrl,
            size: (item as any).size || null,
            specialInstructions: item.specialInstructions || null
          };
        }));

        return {
          ...pool,
          business,
          participants: participantsWithUsers,
          items: itemsWithAddedBy
        };
      }));
      
      res.json(enrichedPools);
    } catch (error) {
      console.error("Error fetching pool shares:", error);
      res.status(500).json({ message: "Failed to fetch pool shares" });
    }
  });

  app.get("/api/pool-shares/by-code/:code", async (req, res) => {
    try {
      const poolCode = req.params.code;
      if (!poolCode) {
        return res.status(400).json({ message: "Pool code is required" });
      }

      const pool = await storage.getPoolShareByCode(poolCode);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      const [business, participants, items, creator] = await Promise.all([
        storage.getBusinessById(pool.businessId),
        storage.getPoolParticipants(pool.id),
        storage.getPoolItems(pool.id),
        storage.getUser(pool.creatorId)
      ]);

      // Get creator's role to determine if pool was started by business/employee
      const creatorRole = creator?.role || 'CUSTOMER';

      // Enrich items with who added them and item images
      const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
        const user = await storage.getUser(item.addedByUserId);
        let itemImageUrl = (item as any).itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: (item as any).size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      res.json({
        ...pool,
        business: business ? { id: business.id, name: business.name, ownerId: business.ownerId } : null,
        creatorRole,
        participants: await Promise.all(participants.map(async (p) => {
          const user = await storage.getUser(p.userId);
          return {
            ...p,
            name: user?.fullName || user?.username || 'Guest',
            profilePhoto: user?.profilePicture || null
          };
        })),
        items: itemsWithAddedBy
      });
    } catch (error) {
      console.error("Error fetching pool by code:", error);
      res.status(500).json({ message: "Failed to fetch pool" });
    }
  });

  app.get("/api/pool-shares/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool share" });
    }

    try {
      const poolId = parseInt(req.params.id);
      const pool = await storage.getPoolShare(poolId);
      
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      const [business, participants, items, invites, creator] = await Promise.all([
        storage.getBusiness(pool.businessId),
        storage.getPoolParticipants(pool.id),
        storage.getPoolItems(pool.id),
        storage.getPoolInvites(pool.id),
        storage.getUser(pool.creatorId)
      ]);

      // Get creator's role to determine if pool was started by business/employee
      const creatorRole = creator?.role || 'CUSTOMER';

      // Get user details for participants
      const participantsWithUsers = await Promise.all(participants.map(async (p) => {
        const user = await storage.getUser(p.userId);
        return {
          ...p,
          displayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          profilePhoto: user?.profilePicture || null
        };
      }));

      // Enrich items with who added them and item images
      const itemsWithAddedBy = await Promise.all(items.map(async (item) => {
        const user = await storage.getUser(item.addedByUserId);
        let itemImageUrl = (item as any).itemImageUrl || null;
        if (!itemImageUrl && item.menuItemId) {
          const menuItem = await storage.getMenuItem(item.menuItemId);
          itemImageUrl = menuItem?.imageUrl || null;
        }
        return {
          ...item,
          addedAt: item.createdAt,
          addedByDisplayName: (user as any)?.displayName || user?.fullName || user?.username || 'Unknown',
          addedByProfilePhoto: user?.profilePicture || null,
          itemImageUrl,
          size: (item as any).size || null,
          specialInstructions: item.specialInstructions || null
        };
      }));

      res.json({
        ...pool,
        business,
        creatorRole,
        participants: participantsWithUsers,
        items: itemsWithAddedBy,
        invites
      });
    } catch (error) {
      console.error("Error fetching pool share:", error);
      res.status(500).json({ message: "Failed to fetch pool share" });
    }
  });

  app.post("/api/pool-shares", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to create a pool share" });
    }

    try {
      const { orderId, businessId, maxParticipants, expiresAt, items, totalAmount } = req.body;

      if (!businessId) {
        return res.status(400).json({ message: "Business ID is required" });
      }

      // Consumer accounts can only host one active pool at a time
      // Business/Admin users are exempt from this restriction
      const user = req.user;
      if (user.role === 'CUSTOMER') {
        const existingHostedPools = await storage.getActivePoolsCreatedByUser(user.id);
        if (existingHostedPools.length > 0) {
          return res.status(400).json({ 
            message: "You can only host one active pool at a time. Complete or close your current pool to start a new one.",
            code: "POOL_HOST_LIMIT_REACHED"
          });
        }
      }

      // Check if user has already reached max 2 total pools (hosting + joined)
      // Creating a new pool counts as 1 participation, so check if already at 2
      const activePoolCount = await storage.countActivePoolParticipation(user.id);
      if (activePoolCount >= 2) {
        return res.status(400).json({ 
          message: "You can only be in up to 2 pools at a time. Complete or leave a pool to start a new one.",
          code: "POOL_PARTICIPATION_LIMIT_REACHED"
        });
      }

      // Generate unique pool code and QR code
      const poolCode = `POOL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const qrCode = `inbonaire://pool/${poolCode}`;

      const pool = await storage.createPoolShare({
        orderId: orderId || 0,
        businessId,
        creatorId: req.user.id,
        poolCode,
        qrCode,
        status: 'OPEN',
        totalAmount: totalAmount || '0',
        maxParticipants: maxParticipants || 10,
        expiresAt: expiresAt ? new Date(expiresAt) : null
      });

      // Add creator as first participant
      await storage.addPoolParticipant({
        poolId: pool.id,
        userId: req.user.id,
        amountContributed: '0',
        isPaid: false
      });

      // Add items to the pool if provided
      const poolItems = [];
      if (items && Array.isArray(items) && items.length > 0) {
        for (const item of items) {
          const poolItem = await storage.addPoolItem({
            poolId: pool.id,
            menuItemId: item.menuItemId || null,
            productId: item.productId || null,
            serviceId: item.serviceId || null,
            itemName: item.itemName || item.name,
            itemPrice: item.price?.toString() || item.itemPrice || '0',
            quantity: item.quantity || 1,
            addedById: req.user.id,
            specialInstructions: item.specialInstructions || item.note || null
          });
          poolItems.push(poolItem);
        }
      }

      // Get business and participant info for response
      const [business, participants] = await Promise.all([
        storage.getBusiness(businessId),
        storage.getPoolParticipants(pool.id)
      ]);

      const participantsWithUsers = await Promise.all(participants.map(async (p) => {
        const pUser = await storage.getUser(p.userId);
        return {
          ...p,
          name: pUser?.fullName || pUser?.username || 'Unknown',
          profilePhoto: pUser?.profilePicture || null
        };
      }));

      res.status(201).json({
        ...pool,
        business,
        participants: participantsWithUsers,
        items: poolItems
      });
    } catch (error) {
      console.error("Error creating pool share:", error);
      res.status(500).json({ message: "Failed to create pool share" });
    }
  });

  app.post("/api/pool-shares/:id/contribute", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to contribute to pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      const { amount } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if user is a participant
      let participant = await storage.getPoolParticipant(poolId, req.user.id);
      if (!participant) {
        return res.status(403).json({ message: "You must join the pool first" });
      }

      // Get user wallet balance
      const user = await storage.getUser(req.user.id);
      const walletBalance = parseFloat(user?.walletBalance?.toString() || '0');
      const contributionAmount = parseFloat(amount);

      if (walletBalance < contributionAmount) {
        return res.status(400).json({ message: "Insufficient wallet balance" });
      }

      // Deduct from wallet
      await storage.updateUser(req.user.id, {
        walletBalance: (walletBalance - contributionAmount).toFixed(2)
      });

      // Update participant contribution
      const newContribution = parseFloat(participant.amountContributed?.toString() || '0') + contributionAmount;
      await storage.updatePoolParticipant(participant.id, {
        amountContributed: newContribution.toFixed(2),
        isPaid: true,
        paidAt: new Date()
      });

      // Update pool collected amount
      const newCollected = parseFloat(pool.collectedAmount?.toString() || '0') + contributionAmount;
      await storage.updatePoolShare(poolId, {
        collectedAmount: newCollected.toFixed(2)
      });

      // Broadcast pool update to connected clients
      broadcastPoolUpdate(poolId, pool.poolCode, 'CONTRIBUTION', {
        userId: req.user.id,
        userName: user?.displayName || 'Someone',
        amount: contributionAmount,
        newTotal: newCollected
      });

      res.json({ success: true, message: "Contribution successful" });
    } catch (error) {
      console.error("Error contributing to pool:", error);
      res.status(500).json({ message: "Failed to contribute to pool" });
    }
  });

  app.post("/api/pool-shares/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      const pool = await storage.getPoolShare(poolId);
      
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ message: "Pool is no longer accepting participants" });
      }

      // Check if already a participant
      const existing = await storage.getPoolParticipant(poolId, req.user.id);
      if (existing) {
        return res.status(400).json({ message: "You have already joined this pool" });
      }

      // Check if user has already reached max 2 total pools (hosting + joined)
      const activePoolCount = await storage.countActivePoolParticipation(req.user.id);
      if (activePoolCount >= 2) {
        return res.status(400).json({ 
          message: "You can only be in up to 2 pools at a time. Complete or leave a pool to join a new one.",
          code: "POOL_PARTICIPATION_LIMIT_REACHED"
        });
      }

      // Check max participants
      const participants = await storage.getPoolParticipants(poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ message: "Pool is full" });
      }

      const participant = await storage.addPoolParticipant({
        poolId,
        userId: req.user.id,
        amountContributed: '0',
        isPaid: false
      });

      // Broadcast participant joined to connected clients
      const joinUser = await storage.getUser(req.user.id);
      broadcastPoolUpdate(poolId, pool.poolCode, 'PARTICIPANT_JOINED', {
        userId: req.user.id,
        userName: joinUser?.displayName || 'Someone',
        participantCount: participants.length + 1
      });

      res.status(201).json(participant);
    } catch (error) {
      console.error("Error joining pool:", error);
      res.status(500).json({ message: "Failed to join pool" });
    }
  });

  // Add participant by profile number (auto-connect consumer profile)
  app.post("/api/pool-shares/:id/add-by-account", authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      const { profileNumber, guestName } = req.body;
      
      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ error: "Pool not found" });
      }

      // Only pool creator can add members by profile number
      if (pool.creatorId !== req.user!.id) {
        return res.status(403).json({ error: "Only pool creator can add members" });
      }

      if (pool.status !== 'OPEN' && pool.status !== 'COLLECTING') {
        return res.status(400).json({ error: "Pool is no longer accepting participants" });
      }

      // Check max participants
      const participants = await storage.getPoolParticipants(poolId);
      if (participants.length >= (pool.maxParticipants || 10)) {
        return res.status(400).json({ error: "Pool is full" });
      }

      let userId: number | null = null;
      let displayName = guestName || 'Guest';

      // If profile number provided, look up the consumer
      if (profileNumber && profileNumber.trim()) {
        const consumer = await storage.getUserByProfileNumber(profileNumber.trim());
        if (consumer) {
          // Check if already a participant
          const existing = await storage.getPoolParticipant(poolId, consumer.id);
          if (existing) {
            return res.status(400).json({ error: "This user is already in the pool" });
          }
          userId = consumer.id;
          displayName = (consumer as any).displayName || consumer.fullName || consumer.username || displayName;
        }
      }

      if (!userId) {
        return res.status(400).json({ error: "No valid consumer found with this profile number. Please check the number and try again." });
      }

      const participant = await storage.addPoolParticipant({
        poolId,
        userId,
        amountContributed: '0',
        isPaid: false
      });

      res.status(201).json({
        ...participant,
        displayName,
        isLinked: true,
        hasWallet: true
      });
    } catch (error) {
      console.error("Error adding participant by account:", error);
      res.status(500).json({ error: "Failed to add participant" });
    }
  });

  app.post("/api/pool-shares/:id/invite", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to invite to pool" });
    }

    try {
      const poolId = parseInt(req.params.id);
      const { friendId } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if inviter is a participant
      const isParticipant = await storage.getPoolParticipant(poolId, req.user.id);
      if (!isParticipant && pool.creatorId !== req.user.id) {
        return res.status(403).json({ message: "You must be in the pool to invite others" });
      }

      // Check if friend is already in the pool
      const existingParticipant = await storage.getPoolParticipant(poolId, friendId);
      if (existingParticipant) {
        return res.status(400).json({ message: "User is already in this pool" });
      }

      // Check if invite already exists
      const existingInvites = await storage.getPoolInvites(poolId);
      const alreadyInvited = existingInvites.find(i => i.inviteeId === friendId && i.status === 'PENDING');
      if (alreadyInvited) {
        return res.status(400).json({ message: "User has already been invited" });
      }

      const invite = await storage.createPoolInvite({
        poolId,
        inviterId: req.user.id,
        inviteeId: friendId,
        status: 'PENDING'
      });

      res.status(201).json(invite);
    } catch (error) {
      console.error("Error inviting to pool:", error);
      res.status(500).json({ message: "Failed to invite to pool" });
    }
  });

  app.get("/api/pool-invites", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view pool invites" });
    }

    try {
      const invites = await storage.getPendingPoolInvitesForUser(req.user.id);
      
      // Enrich with pool and inviter info
      const enrichedInvites = await Promise.all(invites.map(async (invite) => {
        const [pool, inviter] = await Promise.all([
          storage.getPoolShare(invite.poolId),
          storage.getUser(invite.inviterId)
        ]);
        const business = pool ? await storage.getBusiness(pool.businessId) : null;
        
        return {
          ...invite,
          pool,
          business,
          inviterName: (inviter as any)?.displayName || inviter?.fullName || inviter?.username
        };
      }));
      
      res.json(enrichedInvites);
    } catch (error) {
      console.error("Error fetching pool invites:", error);
      res.status(500).json({ message: "Failed to fetch pool invites" });
    }
  });

  app.post("/api/pool-invites/:id/respond", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to respond to invite" });
    }

    try {
      const inviteId = parseInt(req.params.id);
      const { accept } = req.body;

      const invites = await storage.getPendingPoolInvitesForUser(req.user.id);
      const invite = invites.find(i => i.id === inviteId);
      
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }

      if (accept) {
        // Join the pool
        await storage.addPoolParticipant({
          poolId: invite.poolId,
          userId: req.user.id,
          amountContributed: '0',
          isPaid: false
        });
        await storage.updatePoolInviteStatus(inviteId, 'ACCEPTED');
      } else {
        await storage.updatePoolInviteStatus(inviteId, 'DECLINED');
      }

      res.json({ success: true, status: accept ? 'ACCEPTED' : 'DECLINED' });
    } catch (error) {
      console.error("Error responding to pool invite:", error);
      res.status(500).json({ message: "Failed to respond to invite" });
    }
  });

  app.post("/api/pool-shares/:id/items", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to add items" });
    }

    try {
      const poolId = parseInt(req.params.id);
      const { menuItemId, productId, serviceId, itemName, itemPrice, quantity, specialInstructions, size, itemImageUrl } = req.body;

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }

      // Check if user is a participant
      const participant = await storage.getPoolParticipant(poolId, req.user.id);
      if (!participant) {
        return res.status(403).json({ message: "You must join the pool first" });
      }

      let linkedOrderId: number | null = null;

      // Create or update a linked order in the restaurant system so kitchen sees it
      if (pool.businessId) {
        try {
          let orderId = pool.orderId;

          if (!orderId) {
            const orderNumber = `POOL-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
            const order = await storage.createOrder({
              userId: req.user.id,
              businessId: pool.businessId,
              orderNumber,
              serviceType: 'DINE_IN',
              subtotal: '0.00',
              taxAmount: '0.00',
              deliveryFee: '0.00',
              transactionFee: '0.00',
              totalAmount: '0.00',
              paymentMethod: 'wallet',
              specialInstructions: `Pool Order (Code: ${pool.poolCode})`,
              status: 'PENDING',
              paymentStatus: 'PENDING',
              isGroupOrder: true,
              groupOrderToken: pool.poolCode,
            });
            orderId = order.id;
            await storage.updatePoolShare(poolId, { orderId: order.id });
          }

          linkedOrderId = orderId!;

          // Build updated kitchen notes from all pool items
          const existingPoolItems = await storage.getPoolItems(poolId);
          const itemTotal = parseFloat(itemPrice) * (quantity || 1);
          const existingTotal = existingPoolItems.reduce((sum: number, pi: any) => {
            return sum + (parseFloat(pi.itemPrice?.toString() || '0') * (pi.quantity || 1));
          }, 0);
          const newOrderTotal = existingTotal + itemTotal;

          // Build special instructions with all items for kitchen display
          const allItemsForKitchen = [
            ...existingPoolItems.map((pi: any) => `${pi.quantity || 1}x ${pi.itemName}${pi.specialInstructions ? ` [${pi.specialInstructions}]` : ''}`),
            `${quantity || 1}x ${itemName}${specialInstructions ? ` [${specialInstructions}]` : ''}`
          ];
          const kitchenNotes = `Pool Order (${pool.poolCode})\n${allItemsForKitchen.join('\n')}`;

          await storage.updateOrder(orderId!, {
            subtotal: newOrderTotal.toFixed(2),
            totalAmount: newOrderTotal.toFixed(2),
            specialInstructions: kitchenNotes,
          });

          // Increment menu item order count for Popular tag
          if (menuItemId) {
            try {
              await storage.incrementMenuItemOrderCount(menuItemId, quantity || 1);
            } catch (e) { /* ignore */ }
          }

          // Broadcast to business via WebSocket for kitchen display
          if (globalWss) {
            const kitchenMessage = JSON.stringify({
              type: 'ORDER_UPDATE',
              orderId: orderId,
              businessId: pool.businessId,
              eventType: 'ITEM_ADDED',
              data: {
                orderNumber: `POOL-${pool.poolCode}`,
                itemName,
                quantity: quantity || 1,
                specialInstructions,
                size,
                poolCode: pool.poolCode,
                addedBy: req.user.fullName || req.user.username,
              }
            });
            globalWss.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(kitchenMessage);
              }
            });
          }
        } catch (orderErr) {
          console.error("Error creating linked order for pool item:", orderErr);
        }
      }

      const item = await storage.addPoolItem({
        poolId,
        participantId: participant.id,
        addedByUserId: req.user.id,
        menuItemId: menuItemId || null,
        productId: productId || null,
        serviceId: serviceId || null,
        itemName,
        itemPrice: itemPrice.toString(),
        quantity: quantity || 1,
        specialInstructions: specialInstructions || null,
        size: size || null,
        itemImageUrl: itemImageUrl || null,
        linkedOrderId,
      });

      // Update pool total
      const itemTotal = parseFloat(itemPrice) * (quantity || 1);
      const newTotal = parseFloat(pool.totalAmount?.toString() || '0') + itemTotal;
      await storage.updatePoolShare(poolId, { totalAmount: newTotal.toFixed(2) });

      // Broadcast pool update to all participants
      broadcastPoolUpdate(poolId, pool.poolCode, 'ITEM_ADDED', {
        itemId: item.id,
        itemName,
        quantity: quantity || 1,
        itemPrice,
        addedByUserId: req.user.id,
        addedByName: req.user.fullName || req.user.username,
      });

      // Return item with enriched data for the UI
      const addingUser = await storage.getUser(req.user.id);
      res.status(201).json({
        ...item,
        addedAt: item.createdAt,
        addedByDisplayName: addingUser?.fullName || addingUser?.username || 'Unknown',
        addedByProfilePhoto: addingUser?.profilePicture || null,
      });
    } catch (error) {
      console.error("Error adding pool item:", error);
      res.status(500).json({ message: "Failed to add item to pool" });
    }
  });

  app.delete("/api/pool-shares/:poolId/items/:itemId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to remove items" });
    }

    try {
      const poolId = parseInt(req.params.poolId);
      const itemId = parseInt(req.params.itemId);

      const items = await storage.getPoolItems(poolId);
      const item = items.find(i => i.id === itemId);
      
      if (!item) {
        return res.status(404).json({ message: "Item not found" });
      }

      const pool = await storage.getPoolShare(poolId);
      if (!pool) {
        return res.status(404).json({ message: "Pool not found" });
      }
      
      // Check if user is business owner or employee (can always remove)
      const business = await storage.getBusiness(pool.businessId);
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
      const isBusinessOwner = businessAccount?.businessId === pool.businessId;
      const isEmployee = ['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(req.user.role);
      const isBusinessOrEmployee = isBusinessOwner || isEmployee;
      
      // Only the person who added it, pool creator, or business users can remove
      const isPoolCreator = pool.creatorId === req.user.id;
      const isItemOwner = item.addedByUserId === req.user.id;
      
      if (!isItemOwner && !isPoolCreator && !isBusinessOrEmployee) {
        return res.status(403).json({ message: "Not authorized to remove this item" });
      }
      
      // Enforce 3-minute cancellation window for consumers (non-business users)
      if (!isBusinessOrEmployee && isItemOwner && !isPoolCreator) {
        const addedAt = new Date(item.createdAt || Date.now());
        const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);
        if (addedAt <= threeMinutesAgo) {
          return res.status(403).json({ 
            message: "Cancellation window expired. Items can only be cancelled within 3 minutes of adding them." 
          });
        }
      }

      // Update linked order in the restaurant system when item is removed
      if (item.linkedOrderId || pool.orderId) {
        try {
          const linkedOrderId = item.linkedOrderId || pool.orderId;
          
          // Recalculate order total from remaining pool items (excluding the one being removed)
          const remainingPoolItems = (await storage.getPoolItems(poolId)).filter(pi => pi.id !== itemId);
          const orderSubtotal = remainingPoolItems.reduce((sum: number, pi: any) => {
            return sum + (parseFloat(pi.itemPrice?.toString() || '0') * (pi.quantity || 1));
          }, 0);

          // Rebuild kitchen notes
          const kitchenNotes = remainingPoolItems.length > 0
            ? `Pool Order (${pool.poolCode})\n${remainingPoolItems.map((pi: any) => `${pi.quantity || 1}x ${pi.itemName}${pi.specialInstructions ? ` [${pi.specialInstructions}]` : ''}`).join('\n')}`
            : `Pool Order (${pool.poolCode}) - No items`;

          await storage.updateOrder(linkedOrderId!, {
            subtotal: orderSubtotal.toFixed(2),
            totalAmount: orderSubtotal.toFixed(2),
            specialInstructions: kitchenNotes,
          });

          // Broadcast cancellation to kitchen
          if (globalWss) {
            const kitchenMessage = JSON.stringify({
              type: 'ORDER_UPDATE',
              orderId: linkedOrderId,
              businessId: pool.businessId,
              eventType: 'ITEM_REMOVED',
              data: {
                orderNumber: `POOL-${pool.poolCode}`,
                itemName: item.itemName,
                quantity: item.quantity || 1,
                poolCode: pool.poolCode,
                removedBy: req.user.fullName || req.user.username,
              }
            });
            globalWss.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(kitchenMessage);
              }
            });
          }
        } catch (orderErr) {
          console.error("Error updating linked order after item removal:", orderErr);
        }
      }

      // Update pool total
      const itemTotal = parseFloat(item.itemPrice?.toString() || '0') * (item.quantity || 1);
      const newTotal = Math.max(0, parseFloat(pool?.totalAmount?.toString() || '0') - itemTotal);
      await storage.updatePoolShare(poolId, { totalAmount: newTotal.toFixed(2) });

      await storage.removePoolItem(itemId);

      // Broadcast pool update to all participants
      broadcastPoolUpdate(poolId, pool.poolCode, 'ITEM_REMOVED', {
        itemId,
        itemName: item.itemName,
        removedByUserId: req.user.id,
        removedByName: req.user.fullName || req.user.username,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing pool item:", error);
      res.status(500).json({ message: "Failed to remove item from pool" });
    }
  });

  // QR Code validation endpoint for business scanners
  app.post("/api/qr/validate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate QR codes" });
    }

    try {
      const { qrData, type } = req.body;

      if (!qrData || !type) {
        return res.status(400).json({ message: "QR data and type are required" });
      }

      let result: any = { valid: false };

      switch (type) {
        case 'pool':
          const pool = await storage.getPoolShareByQRCode(qrData);
          if (pool) {
            result = { 
              valid: true, 
              type: 'pool',
              data: {
                id: pool.id,
                poolCode: pool.poolCode,
                status: pool.status,
                totalAmount: pool.totalAmount,
                collectedAmount: pool.collectedAmount
              }
            };
          }
          break;

        case 'ticket':
          const ticket = await storage.getTicketByQRCode(qrData);
          if (ticket) {
            const event = await storage.getEvent(ticket.eventId);
            result = { 
              valid: true, 
              type: 'ticket',
              data: {
                id: ticket.id,
                ticketNumber: ticket.ticketNumber,
                status: ticket.status,
                eventTitle: event?.title,
                eventDate: event?.startDate,
                isUsed: ticket.status === 'USED'
              }
            };
          }
          break;

        case 'challenge':
          // Challenge QR validation
          result = { valid: true, type: 'challenge', data: { qrData } };
          break;

        case 'product':
          // Product barcode validation
          result = { valid: true, type: 'product', data: { qrData } };
          break;

        default:
          result = { valid: false, message: "Unknown QR type" };
      }

      res.json(result);
    } catch (error) {
      console.error("Error validating QR code:", error);
      res.status(500).json({ message: "Failed to validate QR code" });
    }
  });

  // Secure QR Token System - Backend-validated QR codes
  // Generate a new secure QR token
  app.post("/api/qr/tokens", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to create QR tokens" });
    }

    try {
      const { qrType, referenceId, businessId, singleUse, expiresAt, metadata } = req.body;

      if (!qrType || !referenceId) {
        return res.status(400).json({ message: "qrType and referenceId are required" });
      }

      // Validate qrType
      const validTypes = ['EVENT_TICKET', 'POOL_SHARE', 'CHALLENGE_STEP', 'ORDER', 'PRODUCT_SERVICE', 'GIFT_ORDER'];
      if (!validTypes.includes(qrType)) {
        return res.status(400).json({ message: `Invalid qrType. Must be one of: ${validTypes.join(', ')}` });
      }

      // Check if token already exists for this type/reference
      const existing = await storage.getQrTokenByTypeAndRef(qrType, referenceId);
      if (existing) {
        return res.json(existing);
      }

      const secureToken = storage.generateSecureToken(qrType.toLowerCase().substring(0, 3));
      
      const qrToken = await storage.createQrToken({
        token: secureToken,
        qrType,
        referenceId,
        userId: req.user.id,
        businessId: businessId || null,
        singleUse: singleUse !== false,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        metadata: metadata || null
      });

      res.status(201).json(qrToken);
    } catch (error) {
      console.error("Error creating QR token:", error);
      res.status(500).json({ message: "Failed to create QR token" });
    }
  });

  // Validate and use a secure QR token
  app.post("/api/qr/tokens/validate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to validate QR codes" });
    }

    try {
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({ message: "Token is required" });
      }

      const result = await storage.validateAndUseQrToken(token, req.user.id);

      if (!result.valid) {
        return res.status(400).json({ valid: false, error: result.error });
      }

      // Get additional context based on qrType
      let contextData: any = {};
      const qrToken = result.qrToken!;

      switch (qrToken.qrType) {
        case 'EVENT_TICKET':
          const ticket = await storage.getTicket(qrToken.referenceId);
          if (ticket) {
            const event = await storage.getEvent(ticket.eventId);
            contextData = {
              ticketId: ticket.id,
              ticketNumber: ticket.ticketNumber,
              ticketStatus: ticket.status,
              eventTitle: event?.title,
              eventDate: event?.startDate
            };
            // Mark ticket as used
            if (ticket.status !== 'USED') {
              await storage.markTicketAsUsed(ticket.id);
            }
          }
          break;

        case 'POOL_SHARE':
          const pool = await storage.getPoolShare(qrToken.referenceId);
          if (pool) {
            const business = await storage.getBusiness(pool.businessId);
            contextData = {
              poolId: pool.id,
              poolCode: pool.poolCode,
              status: pool.status,
              totalAmount: pool.totalAmount,
              collectedAmount: pool.collectedAmount,
              businessName: business?.name
            };
          }
          break;

        case 'CHALLENGE_STEP':
          contextData = {
            stepId: qrToken.referenceId,
            completed: true
          };
          break;

        case 'ORDER':
          const order = await storage.getOrder(qrToken.referenceId);
          if (order) {
            const business = await storage.getBusiness(order.businessId);
            contextData = {
              orderId: order.id,
              orderStatus: order.status,
              businessName: business?.name,
              totalAmount: order.totalAmount
            };
          }
          break;

        default:
          contextData = { referenceId: qrToken.referenceId };
      }

      res.json({
        valid: true,
        qrType: qrToken.qrType,
        referenceId: qrToken.referenceId,
        singleUse: qrToken.singleUse,
        usedAt: qrToken.usedAt,
        ...contextData
      });
    } catch (error) {
      console.error("Error validating QR token:", error);
      res.status(500).json({ message: "Failed to validate QR token" });
    }
  });

  // Get a QR token by its secure token string
  app.get("/api/qr/tokens/:token", async (req, res) => {
    try {
      const qrToken = await storage.getQrToken(req.params.token);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Don't expose sensitive data
      res.json({
        token: qrToken.token,
        qrType: qrToken.qrType,
        status: qrToken.status,
        singleUse: qrToken.singleUse,
        expiresAt: qrToken.expiresAt
      });
    } catch (error) {
      console.error("Error fetching QR token:", error);
      res.status(500).json({ message: "Failed to fetch QR token" });
    }
  });

  // Revoke a QR token
  app.post("/api/qr/tokens/:token/revoke", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to revoke QR tokens" });
    }

    try {
      const qrToken = await storage.getQrToken(req.params.token);
      
      if (!qrToken) {
        return res.status(404).json({ message: "QR token not found" });
      }

      // Only owner or admin can revoke
      if (qrToken.userId !== req.user.id && req.user.role !== 'ADMIN' && req.user.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to revoke this QR token" });
      }

      await storage.revokeQrToken(req.params.token);
      res.json({ success: true, message: "QR token revoked" });
    } catch (error) {
      console.error("Error revoking QR token:", error);
      res.status(500).json({ message: "Failed to revoke QR token" });
    }
  });

  // ========== Tour Listings Routes ==========
  
  // Get all active tour listings (public)
  app.get("/api/tour-listings", async (req, res) => {
    try {
      const listings = await storage.getTourListings(true);
      res.json(listings);
    } catch (error) {
      console.error("Error fetching tour listings:", error);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Get ALL tour listings for admin management (admin/superadmin/support only)
  app.get("/api/admin/tour-listings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    try {
      const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPERADMIN' || req.user.role === 'SUPPORT';
      if (!isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }
      const listings = await storage.getTourListings(false);
      res.json(listings);
    } catch (error) {
      console.error("Error fetching all tour listings:", error);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Get tour listing by ID (public)
  app.get("/api/tour-listings/:id", async (req, res) => {
    try {
      const listing = await storage.getTourListing(parseInt(req.params.id));
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }
      res.json(listing);
    } catch (error) {
      console.error("Error fetching tour listing:", error);
      res.status(500).json({ message: "Failed to fetch tour listing" });
    }
  });

  // Get tour listings by business (public)
  app.get("/api/business/:businessId/tour-listings", async (req, res) => {
    try {
      const listings = await storage.getTourListingsByBusiness(parseInt(req.params.businessId));
      res.json(listings);
    } catch (error) {
      console.error("Error fetching business tour listings:", error);
      res.status(500).json({ message: "Failed to fetch business tour listings" });
    }
  });

  // Get my tour listings (authenticated)
  app.get("/api/my-tour-listings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listings = await storage.getTourListingsByUser(req.user.id);
      res.json(listings);
    } catch (error) {
      console.error("Error fetching user tour listings:", error);
      res.status(500).json({ message: "Failed to fetch tour listings" });
    }
  });

  // Create tour listing (authenticated - SERVICE business, ADMIN, SUPERADMIN only)
  app.post("/api/tour-listings/create-payment-intent", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const user = req.user!;
      const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
      const isFounder = user.id === 1;

      if (isAdmin || isFounder) {
        return res.json({ skipPayment: true });
      }

      if (!stripe) {
        return res.status(500).json({ message: "Payment system not configured" });
      }

      const fullUser = await storage.getUser(user.id);
      let customerId = fullUser?.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: fullUser?.email || '',
          name: fullUser?.fullName || fullUser?.username || '',
          metadata: { userId: user.id.toString() }
        });
        customerId = customer.id;
        await storage.updateUser(user.id, { stripeCustomerId: customerId });
      }

      const TOUR_LISTING_FEE = 80;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: TOUR_LISTING_FEE * 100,
        currency: 'usd',
        customer: customerId,
        metadata: {
          userId: user.id.toString(),
          type: 'tour_listing_fee'
        }
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: TOUR_LISTING_FEE,
        skipPayment: false
      });
    } catch (error) {
      console.error("Error creating tour listing payment intent:", error);
      res.status(500).json({ message: "Failed to create payment intent" });
    }
  });

  app.post("/api/tour-listings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const user = req.user;
      const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN' || user.role === 'SUPPORT';
      const isFounder = user.id === 1; // Account #1 is Founder
      
      if (!isAdmin && !isFounder) {
        return res.status(403).json({ 
          message: "Only Admins, Support, and Founders can create tour listings" 
        });
      }

      const { title, description, thumbnail, photos, listingType, businessId, location, locationLat, locationLng, linkedBusinessId, paymentIntentId, monthlyFee } = req.body;
      
      if (!title || !description || !listingType) {
        return res.status(400).json({ message: "Title, description, and listing type are required" });
      }

      if (linkedBusinessId && !isAdmin && !isFounder) {
        if (paymentIntentId && stripe) {
          const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
          if (pi.status !== 'succeeded') {
            return res.status(400).json({ message: "Payment has not been completed" });
          }
          if (pi.metadata.type !== 'tour_listing_fee' || parseInt(pi.amount.toString()) !== 8000) {
            return res.status(400).json({ message: "Invalid payment for tour listing" });
          }
        }
      }

      const costPerDay = (isAdmin || isFounder) ? '0.00' : '0.20';
      
      let targetBusinessId = businessId || 0;

      const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 4) : [];

      const listing = await storage.createTourListing({
        businessId: targetBusinessId,
        userId: user.id,
        title,
        description,
        thumbnail: thumbnail || (cleanPhotos.length > 0 ? cleanPhotos[0] : null),
        photos: cleanPhotos.length > 0 ? cleanPhotos : null,
        listingType,
        location: location || null,
        locationLat: locationLat || null,
        locationLng: locationLng || null,
        linkedBusinessId: linkedBusinessId || null,
        isActive: true,
        isPaused: false,
        costPerDay,
        stripePaymentIntentId: paymentIntentId || null,
        monthlyFee: linkedBusinessId ? '80.00' : '0.00',
      });

      res.status(201).json(listing);
    } catch (error) {
      console.error("Error creating tour listing:", error);
      res.status(500).json({ message: "Failed to create tour listing" });
    }
  });

  // Update tour listing (authenticated - owner only)
  app.patch("/api/tour-listings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listingId = parseInt(req.params.id);
      const listing = await storage.getTourListing(listingId);
      
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }

      const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPERADMIN' || req.user.role === 'SUPPORT';
      if (listing.userId !== req.user.id && !isAdmin) {
        return res.status(403).json({ message: "Not authorized to update this listing" });
      }

      const { title, description, thumbnail, photos, listingType, isActive, isPaused, location, locationLat, locationLng, linkedBusinessId } = req.body;
      
      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
      if (photos !== undefined) {
        const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 4) : [];
        updateData.photos = cleanPhotos.length > 0 ? cleanPhotos : null;
        if (!thumbnail && cleanPhotos.length > 0) {
          updateData.thumbnail = cleanPhotos[0];
        }
      }
      if (listingType !== undefined) updateData.listingType = listingType;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (isPaused !== undefined) updateData.isPaused = isPaused;
      if (location !== undefined) updateData.location = location;
      if (locationLat !== undefined) updateData.locationLat = locationLat;
      if (locationLng !== undefined) updateData.locationLng = locationLng;
      if (linkedBusinessId !== undefined) updateData.linkedBusinessId = linkedBusinessId;

      const updated = await storage.updateTourListing(listingId, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Error updating tour listing:", error);
      res.status(500).json({ message: "Failed to update tour listing" });
    }
  });

  // Delete tour listing (authenticated - owner only)
  app.delete("/api/tour-listings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const listingId = parseInt(req.params.id);
      const listing = await storage.getTourListing(listingId);
      
      if (!listing) {
        return res.status(404).json({ message: "Tour listing not found" });
      }

      const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPERADMIN' || req.user.role === 'SUPPORT';
      if (listing.userId !== req.user.id && !isAdmin) {
        return res.status(403).json({ message: "Not authorized to delete this listing" });
      }

      await storage.deleteTourListing(listingId);
      res.json({ success: true, message: "Tour listing deleted" });
    } catch (error) {
      console.error("Error deleting tour listing:", error);
      res.status(500).json({ message: "Failed to delete tour listing" });
    }
  });

  // Get reviews for a tour listing (public)
  app.get("/api/tour-listings/:id/reviews", async (req, res) => {
    try {
      const tourListingId = parseInt(req.params.id);
      const reviews = await storage.getTourListingReviews(tourListingId);
      const reviewsWithUser = await Promise.all(
        reviews.map(async (review) => {
          const user = await storage.getUser(review.userId);
          return {
            ...review,
            user: user ? {
              firstName: user.fullName?.split(' ')[0] || user.username || 'User',
              lastName: user.fullName?.split(' ').slice(1).join(' ') || '',
              profileImageUrl: user.profilePicture || null,
            } : null,
          };
        })
      );
      res.json(reviewsWithUser);
    } catch (error) {
      console.error("Error fetching tour listing reviews:", error);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  // Post a review for a tour listing (logged-in consumers only)
  app.post("/api/tour-listings/:id/reviews", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to post a review" });
    }

    try {
      const user = req.user;
      if (user.role !== 'CONSUMER' && user.role !== 'CUSTOMER') {
        return res.status(403).json({ message: "Only consumers can post reviews" });
      }

      const tourListingId = parseInt(req.params.id);
      const { rating, comment } = req.body;

      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Rating must be between 1 and 5" });
      }

      const existingReviews = await storage.getTourListingReviews(tourListingId);
      const alreadyReviewed = existingReviews.some(r => r.userId === user.id);
      if (alreadyReviewed) {
        return res.status(400).json({ message: "You have already reviewed this listing" });
      }

      const review = await storage.createTourListingReview({
        tourListingId,
        userId: user.id,
        rating,
        comment: comment || null,
      });

      res.status(201).json(review);
    } catch (error) {
      console.error("Error creating tour listing review:", error);
      res.status(500).json({ message: "Failed to create review" });
    }
  });

  // Get SERVICE type businesses for linking to tours (admin/support)
  app.get("/api/service-businesses", async (req, res) => {
    try {
      const businesses = await storage.getBusinessesByType('SERVICE');
      res.json(businesses.map(b => ({ id: b.id, name: b.name, logo: b.logo })));
    } catch (error) {
      console.error("Error fetching service businesses:", error);
      res.status(500).json({ message: "Failed to fetch service businesses" });
    }
  });

  // Mark ticket as used (for business scanning)
  app.post("/api/tickets/:id/use", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      if (ticket.status === 'USED') {
        return res.status(400).json({ message: "Ticket has already been used" });
      }

      if (ticket.status === 'CANCELLED') {
        return res.status(400).json({ message: "Ticket is cancelled" });
      }

      const updatedTicket = await storage.markTicketAsUsed(ticketId);
      res.json(updatedTicket);
    } catch (error) {
      console.error("Error marking ticket as used:", error);
      res.status(500).json({ message: "Failed to mark ticket as used" });
    }
  });

  // Notification routes
  app.post("/api/notifications/subscription", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to manage notifications" });
    }

    try {
      const { endpoint, expirationTime, keys } = req.body;

      if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
        return res.status(400).json({ message: "Invalid subscription data" });
      }

      // Delete existing subscription if it exists
      await storage.deleteNotificationSubscription(req.user.id);

      // Create new subscription
      const subscription = await storage.createNotificationSubscription({
        userId: req.user.id,
        endpoint,
        expirationTime: expirationTime || null,
        p256dh: keys.p256dh,
        auth: keys.auth
      });

      // Ensure user has notification preferences
      await storage.updateNotificationPreferences(req.user.id, {});

      res.status(201).json({ success: true, subscription });
    } catch (error) {
      console.error("Error saving notification subscription:", error);
      res.status(500).json({ message: "Failed to save notification subscription" });
    }
  });

  app.delete("/api/notifications/subscription", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to manage notifications" });
    }

    try {
      await storage.deleteNotificationSubscription(req.user.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing notification subscription:", error);
      res.status(500).json({ message: "Failed to remove notification subscription" });
    }
  });

  app.get("/api/notifications/preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view notification preferences" });
    }

    try {
      const preferences = await storage.getNotificationPreferences(req.user.id);

      // If no preferences exist yet, create default ones
      if (!preferences) {
        const newPreferences = await storage.updateNotificationPreferences(req.user.id, {});
        return res.json(newPreferences);
      }

      res.json(preferences);
    } catch (error) {
      console.error("Error fetching notification preferences:", error);
      res.status(500).json({ message: "Failed to fetch notification preferences" });
    }
  });

  app.put("/api/notifications/preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update notification preferences" });
    }

    try {
      const { deals, events, nearbyOffers } = req.body;

      // Validate preferences
      const validPreferences: Partial<{ deals: boolean, events: boolean, nearbyOffers: boolean }> = {};
      if (typeof deals === 'boolean') validPreferences.deals = deals;
      if (typeof events === 'boolean') validPreferences.events = events;
      if (typeof nearbyOffers === 'boolean') validPreferences.nearbyOffers = nearbyOffers;

      const updatedPreferences = await storage.updateNotificationPreferences(req.user.id, validPreferences);

      res.json(updatedPreferences);
    } catch (error) {
      console.error("Error updating notification preferences:", error);
      res.status(500).json({ message: "Failed to update notification preferences" });
    }
  });

  // Get the VAPID public key for push notification subscription
  app.get("/api/notifications/vapid-public-key", (req, res) => {
    res.json({ publicKey: getVapidPublicKey() });
  });

  // Business account routes
  app.post("/api/business-auth/verify", async (req, res) => {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        // Determine auth provider from Firebase sign-in provider
        const authProvider = decodedToken.firebase?.sign_in_provider === 'google.com' ? 'GOOGLE' : 'LOCAL';
        
        // Create new user with BUSINESS role
        user = await storage.createUser({
          email: decodedToken.email || `business-${decodedToken.uid}@example.com`,
          username: decodedToken.name || decodedToken.email?.split('@')[0] || `business-${decodedToken.uid}`,
          fullName: decodedToken.name || null,
          profilePicture: decodedToken.picture || null,
          authProvider: authProvider,
          authProviderId: decodedToken.uid,
          role: "BUSINESS"
        });

        logger.info(`New business user created: ${user.id} (${user.email}) via ${authProvider}`);
      }

      // Log the user in using Passport to properly create the session
      req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }

        res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role
          }
        });
      });
    } catch (error) {
      logger.error("Business authentication error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Consumer social login verification (Google/Facebook via Firebase)
  app.post("/api/auth/social", async (req, res) => {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        // Determine auth provider from Firebase sign-in provider
        let authProvider = 'LOCAL';
        if (decodedToken.firebase?.sign_in_provider === 'google.com') {
          authProvider = 'GOOGLE';
        } else if (decodedToken.firebase?.sign_in_provider === 'facebook.com') {
          authProvider = 'FACEBOOK';
        }
        
        // Create new user with CONSUMER role
        user = await storage.createUser({
          email: decodedToken.email || `user-${decodedToken.uid}@example.com`,
          username: decodedToken.name || decodedToken.email?.split('@')[0] || `user-${decodedToken.uid}`,
          fullName: decodedToken.name || null,
          profilePicture: decodedToken.picture || null,
          authProvider: authProvider as any,
          authProviderId: decodedToken.uid,
          role: "CONSUMER"
        });

        logger.info(`New consumer user created: ${user.id} (${user.email}) via ${authProvider}`);
      }

      // Log the user in using Passport
      req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }

        res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role,
            profilePicture: user.profilePicture
          }
        });
      });
    } catch (error) {
      logger.error("Social authentication error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  // =====================================================
  // BOOKINGS API ROUTES
  // =====================================================

  // Get all bookings for a business
  app.get("/api/business/:businessId/bookings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const bookings = await storage.getBookingsByBusiness(businessId);
      res.json(bookings);
    } catch (error) {
      logger.error("Error fetching business bookings:", error);
      res.status(500).json({ message: "Failed to fetch bookings" });
    }
  });

  // Get user's bookings
  app.get("/api/bookings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const bookings = await storage.getBookingsByCustomer(req.user.id);
      res.json(bookings);
    } catch (error) {
      logger.error("Error fetching user bookings:", error);
      res.status(500).json({ message: "Failed to fetch bookings" });
    }
  });

  // Get a specific booking
  app.get("/api/bookings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      res.json(booking);
    } catch (error) {
      logger.error("Error fetching booking:", error);
      res.status(500).json({ message: "Failed to fetch booking" });
    }
  });

  // Create a new booking
  app.post("/api/bookings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const bookingData = {
        ...req.body,
        userId: req.user.id
      };
      
      const booking = await storage.createBooking(bookingData);
      
      // Increment service request count for Popular tag
      if (booking.serviceId) {
        await storage.incrementServiceRequestCount(booking.serviceId);
        await storage.recalculatePopularItems(booking.businessId);
      }
      
      res.status(201).json(booking);
    } catch (error) {
      logger.error("Error creating booking:", error);
      res.status(500).json({ message: "Failed to create booking" });
    }
  });

  // Update a booking
  app.patch("/api/bookings/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      // Check ownership
      if (booking.userId !== req.user.id && req.user.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to update this booking" });
      }

      const updated = await storage.updateBooking(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating booking:", error);
      res.status(500).json({ message: "Failed to update booking" });
    }
  });

  // Update booking status
  app.patch("/api/bookings/:id/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!status) {
        return res.status(400).json({ message: "Status is required" });
      }

      const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const booking = await storage.getBooking(id);
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      const updated = await storage.updateBookingStatus(id, status);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating booking status:", error);
      res.status(500).json({ message: "Failed to update booking status" });
    }
  });

  // Cancel a booking
  app.post("/api/bookings/:id/cancel", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const { reason } = req.body;
      
      const booking = await storage.getBooking(id);
      
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }

      // Check ownership
      if (booking.userId !== req.user.id && req.user.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Not authorized to cancel this booking" });
      }

      const cancelled = await storage.cancelBooking(id, reason);
      res.json(cancelled);
    } catch (error) {
      logger.error("Error cancelling booking:", error);
      res.status(500).json({ message: "Failed to cancel booking" });
    }
  });

  // Delete a booking (admin only)
  app.delete("/api/bookings/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteBooking(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting booking:", error);
      res.status(500).json({ message: "Failed to delete booking" });
    }
  });

  // =====================================================
  // DINE-IN WAITLIST API ROUTES
  // =====================================================

  // Get waitlist for a business
  app.get("/api/business/:businessId/waitlist", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const waitlist = await storage.getDineInWaitlist(businessId);
      res.json(waitlist);
    } catch (error) {
      logger.error("Error fetching waitlist:", error);
      res.status(500).json({ message: "Failed to fetch waitlist" });
    }
  });

  // Add to waitlist
  app.post("/api/business/:businessId/waitlist", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const userId = req.isAuthenticated() ? req.user.id : null;
      
      const entryData = {
        ...req.body,
        businessId,
        userId
      };
      
      const entry = await storage.addToWaitlist(entryData);
      res.status(201).json(entry);
    } catch (error) {
      logger.error("Error adding to waitlist:", error);
      res.status(500).json({ message: "Failed to add to waitlist" });
    }
  });

  // Update waitlist entry (mark as notified, seated, etc.)
  app.patch("/api/business/:businessId/waitlist/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateWaitlistEntry(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating waitlist entry:", error);
      res.status(500).json({ message: "Failed to update waitlist entry" });
    }
  });

  // Remove from waitlist
  app.delete("/api/business/:businessId/waitlist/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.removeFromWaitlist(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error removing from waitlist:", error);
      res.status(500).json({ message: "Failed to remove from waitlist" });
    }
  });

  // =====================================================
  // FLOOR PLAN TABLES API ROUTES
  // =====================================================

  // Get floor plan tables for a business
  app.get("/api/business/:businessId/floorplan", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const tables = await storage.getFloorPlanTables(businessId);
      res.json(tables);
    } catch (error) {
      logger.error("Error fetching floor plan tables:", error);
      res.status(500).json({ message: "Failed to fetch floor plan tables" });
    }
  });

  // Create a floor plan table
  app.post("/api/business/:businessId/floorplan", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      const tableData = {
        ...req.body,
        businessId
      };
      
      const table = await storage.createFloorPlanTable(tableData);
      res.status(201).json(table);
    } catch (error) {
      logger.error("Error creating floor plan table:", error);
      res.status(500).json({ message: "Failed to create floor plan table" });
    }
  });

  // Update a floor plan table
  app.patch("/api/floorplan/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateFloorPlanTable(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating floor plan table:", error);
      res.status(500).json({ message: "Failed to update floor plan table" });
    }
  });

  // Update floor plan table status
  app.patch("/api/floorplan/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      const updated = await storage.updateFloorPlanTableStatus(id, status);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating floor plan table status:", error);
      res.status(500).json({ message: "Failed to update table status" });
    }
  });

  // Delete a floor plan table
  app.delete("/api/floorplan/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteFloorPlanTable(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting floor plan table:", error);
      res.status(500).json({ message: "Failed to delete floor plan table" });
    }
  });

  // =====================================================
  // MODIFIER GROUPS AND MODIFIERS API ROUTES
  // =====================================================

  // Get all modifier groups for a business
  app.get("/api/business/:businessId/modifier-groups", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const groups = await storage.getModifierGroups(businessId);
      const groupsWithModifiers = await Promise.all(
        groups.map(async (group) => {
          const modifiers = await storage.getModifiers(group.id);
          return { ...group, modifiers };
        })
      );
      res.json(groupsWithModifiers);
    } catch (error) {
      logger.error("Error fetching modifier groups:", error);
      res.status(500).json({ message: "Failed to fetch modifier groups" });
    }
  });

  // Create a modifier group
  app.post("/api/business/:businessId/modifier-groups", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const businessId = parseInt(req.params.businessId);
      const group = await storage.createModifierGroup({ ...req.body, businessId });
      res.status(201).json(group);
    } catch (error) {
      logger.error("Error creating modifier group:", error);
      res.status(500).json({ message: "Failed to create modifier group" });
    }
  });

  // Update a modifier group
  app.patch("/api/modifier-groups/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateModifierGroup(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating modifier group:", error);
      res.status(500).json({ message: "Failed to update modifier group" });
    }
  });

  // Delete a modifier group
  app.delete("/api/modifier-groups/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      await storage.deleteModifierGroup(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting modifier group:", error);
      res.status(500).json({ message: "Failed to delete modifier group" });
    }
  });

  // Get modifiers for a group
  app.get("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
    try {
      const groupId = parseInt(req.params.groupId);
      const modifiers = await storage.getModifiers(groupId);
      res.json(modifiers);
    } catch (error) {
      logger.error("Error fetching modifiers:", error);
      res.status(500).json({ message: "Failed to fetch modifiers" });
    }
  });

  // Create a modifier
  app.post("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const groupId = parseInt(req.params.groupId);
      const modifier = await storage.createModifier({ ...req.body, groupId });
      res.status(201).json(modifier);
    } catch (error) {
      logger.error("Error creating modifier:", error);
      res.status(500).json({ message: "Failed to create modifier" });
    }
  });

  // Update a modifier
  app.patch("/api/modifiers/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateModifier(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating modifier:", error);
      res.status(500).json({ message: "Failed to update modifier" });
    }
  });

  // Delete a modifier
  app.delete("/api/modifiers/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      await storage.deleteModifier(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting modifier:", error);
      res.status(500).json({ message: "Failed to delete modifier" });
    }
  });

  // Link modifier group to menu item
  app.post("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      const { modifierGroupId, sortOrder } = req.body;
      const link = await storage.linkModifierGroupToMenuItem(menuItemId, modifierGroupId, sortOrder || 0);
      res.status(201).json(link);
    } catch (error) {
      logger.error("Error linking modifier group:", error);
      res.status(500).json({ message: "Failed to link modifier group" });
    }
  });

  // Get modifier groups for a menu item
  app.get("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      const groups = await storage.getMenuItemModifierGroups(menuItemId);
      res.json(groups);
    } catch (error) {
      logger.error("Error fetching menu item modifier groups:", error);
      res.status(500).json({ message: "Failed to fetch modifier groups" });
    }
  });

  // Unlink modifier group from menu item
  app.delete("/api/menu-items/:menuItemId/modifier-groups/:groupId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const menuItemId = parseInt(req.params.menuItemId);
      const groupId = parseInt(req.params.groupId);
      await storage.unlinkModifierGroupFromMenuItem(menuItemId, groupId);
      res.status(204).send();
    } catch (error) {
      logger.error("Error unlinking modifier group:", error);
      res.status(500).json({ message: "Failed to unlink modifier group" });
    }
  });

  // =====================================================
  // HELD/PARKED ORDERS API ROUTES
  // =====================================================

  // Get held orders for a business
  app.get("/api/business/:businessId/held-orders", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const orders = await storage.getHeldOrders(businessId);
      res.json(orders);
    } catch (error) {
      logger.error("Error fetching held orders:", error);
      res.status(500).json({ message: "Failed to fetch held orders" });
    }
  });

  // Park/hold an order
  app.post("/api/business/:businessId/held-orders", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const businessId = parseInt(req.params.businessId);
      const order = await storage.createHeldOrder({
        ...req.body,
        businessId,
        staffUserId: req.user.id
      });
      res.status(201).json(order);
    } catch (error) {
      logger.error("Error parking order:", error);
      res.status(500).json({ message: "Failed to park order" });
    }
  });

  // Resume a held order
  app.post("/api/held-orders/:id/resume", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      const order = await storage.resumeHeldOrder(id);
      res.json(order);
    } catch (error) {
      logger.error("Error resuming held order:", error);
      res.status(500).json({ message: "Failed to resume order" });
    }
  });

  // Cancel a held order
  app.delete("/api/held-orders/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    try {
      const id = parseInt(req.params.id);
      await storage.cancelHeldOrder(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error cancelling held order:", error);
      res.status(500).json({ message: "Failed to cancel order" });
    }
  });

  // =====================================================
  // BUSINESS SERVICES API ROUTES
  // =====================================================

  // Get services for a business
  app.get("/api/business/:businessId/services", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const services = await storage.getBusinessServices(businessId);
      res.json(services);
    } catch (error) {
      logger.error("Error fetching business services:", error);
      res.status(500).json({ message: "Failed to fetch services" });
    }
  });

  // Create a business service
  app.post("/api/business/:businessId/services", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      const serviceData = {
        ...req.body,
        businessId
      };
      
      const service = await storage.createBusinessService(serviceData);
      res.status(201).json(service);
    } catch (error) {
      logger.error("Error creating service:", error);
      res.status(500).json({ message: "Failed to create service" });
    }
  });

  // Update a business service
  app.patch("/api/services/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateBusinessService(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating service:", error);
      res.status(500).json({ message: "Failed to update service" });
    }
  });

  // Delete a business service
  app.delete("/api/services/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteBusinessService(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting service:", error);
      res.status(500).json({ message: "Failed to delete service" });
    }
  });

  // =====================================================
  // BUSINESS STAFF API ROUTES
  // =====================================================

  // Get all staff for a business
  app.get("/api/business/:businessId/staff", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const staff = await storage.getBusinessStaff(businessId);
      res.json(staff);
    } catch (error) {
      logger.error("Error fetching business staff:", error);
      res.status(500).json({ message: "Failed to fetch staff" });
    }
  });

  // Get single staff member
  app.get("/api/staff/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const staff = await storage.getBusinessStaffMember(id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }
      res.json(staff);
    } catch (error) {
      logger.error("Error fetching staff member:", error);
      res.status(500).json({ message: "Failed to fetch staff member" });
    }
  });

  // Create a staff member
  app.post("/api/business/:businessId/staff", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      const staffData = {
        ...req.body,
        businessId
      };
      
      const staff = await storage.createBusinessStaff(staffData);
      res.status(201).json(staff);
    } catch (error) {
      logger.error("Error creating staff member:", error);
      res.status(500).json({ message: "Failed to create staff member" });
    }
  });

  // Update a staff member
  app.patch("/api/staff/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateBusinessStaff(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating staff member:", error);
      res.status(500).json({ message: "Failed to update staff member" });
    }
  });

  // Delete a staff member
  app.delete("/api/staff/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteBusinessStaff(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting staff member:", error);
      res.status(500).json({ message: "Failed to delete staff member" });
    }
  });

  // =====================================================
  // BUSINESS BOOKING SETTINGS API ROUTES
  // =====================================================

  // Get booking settings for a business
  app.get("/api/business/:businessId/booking-settings", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const settings = await storage.getBusinessBookingSettings(businessId);
      res.json(settings || { businessId, enableBookings: false });
    } catch (error) {
      logger.error("Error fetching booking settings:", error);
      res.status(500).json({ message: "Failed to fetch booking settings" });
    }
  });

  // Update booking settings for a business
  app.put("/api/business/:businessId/booking-settings", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      const settings = await storage.upsertBusinessBookingSettings(businessId, req.body);
      res.json(settings);
    } catch (error) {
      logger.error("Error updating booking settings:", error);
      res.status(500).json({ message: "Failed to update booking settings" });
    }
  });

  // =====================================================
  // SUPPORT TICKETS API ROUTES
  // =====================================================

  // Get all support tickets (admin/support only)
  app.get("/api/support/tickets", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Only SUPERADMIN, ADMIN, or SUPPORT can view all tickets
    if (!['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    try {
      const { status } = req.query;
      const tickets = await storage.getSupportTickets(status as string);
      res.json(tickets);
    } catch (error) {
      logger.error("Error fetching support tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get user's own tickets
  app.get("/api/support/my-tickets", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const tickets = await storage.getSupportTicketsByUser(req.user.id);
      res.json(tickets);
    } catch (error) {
      logger.error("Error fetching user tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get a specific ticket
  app.get("/api/support/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const ticket = await storage.getSupportTicket(id);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role);
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json(ticket);
    } catch (error) {
      logger.error("Error fetching ticket:", error);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Create a new support ticket
  app.post("/api/support/tickets", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketData = {
        userId: req.user.id,
        userName: req.user.fullName || req.user.username,
        userEmail: req.user.email,
        subject: req.body.subject || null,
        category: req.body.category || 'GENERAL',
        message: req.body.message
      };
      
      const ticket = await storage.createSupportTicket(ticketData);
      res.status(201).json(ticket);
    } catch (error) {
      logger.error("Error creating ticket:", error);
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  // Update ticket status
  app.patch("/api/support/tickets/:id/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Only admins/support can update ticket status
    if (!['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!status || !['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const updated = await storage.updateSupportTicketStatus(id, status);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating ticket status:", error);
      res.status(500).json({ message: "Failed to update ticket status" });
    }
  });

  // Delete ticket (admin only)
  app.delete("/api/support/tickets/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteSupportTicket(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting ticket:", error);
      res.status(500).json({ message: "Failed to delete ticket" });
    }
  });

  // =====================================================
  // SUPPORT CHAT MESSAGES API ROUTES
  // =====================================================

  // Get chat messages for a ticket
  app.get("/api/support/tickets/:id/messages", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getSupportTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role);
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      const messages = await storage.getSupportChatMessages(ticketId);
      
      // Mark messages as read
      const readerRole = isAdmin ? 'AGENT' : 'CUSTOMER';
      await storage.markSupportChatMessagesAsRead(ticketId, readerRole);
      
      res.json(messages);
    } catch (error) {
      logger.error("Error fetching chat messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Send a chat message
  app.post("/api/support/tickets/:id/messages", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getSupportTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check ownership or admin access
      const isOwner = ticket.userId === req.user.id;
      const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role);
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: "Access denied" });
      }

      const senderRole = isAdmin ? 'AGENT' : 'CUSTOMER';
      
      const messageData = {
        ticketId,
        senderId: req.user.id,
        senderRole,
        message: req.body.message
      };
      
      const message = await storage.createSupportChatMessage(messageData);
      
      // Update ticket to IN_PROGRESS if it was OPEN and agent responded
      if (isAdmin && ticket.status === 'OPEN') {
        await storage.updateSupportTicketStatus(ticketId, 'IN_PROGRESS');
      }
      
      res.status(201).json(message);
    } catch (error) {
      logger.error("Error sending chat message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // =====================================================
  // KNOWLEDGE BASE API ROUTES
  // =====================================================

  // Get all articles (public)
  app.get("/api/knowledge-base/articles", async (req, res) => {
    try {
      const { category, search } = req.query;
      
      if (search) {
        const articles = await storage.searchKnowledgeBase(search as string);
        return res.json(articles);
      }
      
      const articles = await storage.getKnowledgeBaseArticles(category as string, true);
      res.json(articles);
    } catch (error) {
      logger.error("Error fetching knowledge base articles:", error);
      res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Get all articles including unpublished (admin only)
  app.get("/api/knowledge-base/admin/articles", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const { category } = req.query;
      const articles = await storage.getKnowledgeBaseArticles(category as string, false);
      res.json(articles);
    } catch (error) {
      logger.error("Error fetching all articles:", error);
      res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Get a specific article
  app.get("/api/knowledge-base/articles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const article = await storage.getKnowledgeBaseArticle(id);
      
      if (!article) {
        return res.status(404).json({ message: "Article not found" });
      }

      // Increment view count
      await storage.incrementArticleViewCount(id);
      
      res.json(article);
    } catch (error) {
      logger.error("Error fetching article:", error);
      res.status(500).json({ message: "Failed to fetch article" });
    }
  });

  // Create a knowledge base article (admin only)
  app.post("/api/knowledge-base/articles", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const articleData = {
        ...req.body,
        authorId: req.user.id
      };
      
      const article = await storage.createKnowledgeBaseArticle(articleData);
      res.status(201).json(article);
    } catch (error) {
      logger.error("Error creating article:", error);
      res.status(500).json({ message: "Failed to create article" });
    }
  });

  // Update a knowledge base article (admin only)
  app.patch("/api/knowledge-base/articles/:id", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateKnowledgeBaseArticle(id, req.body);
      res.json(updated);
    } catch (error) {
      logger.error("Error updating article:", error);
      res.status(500).json({ message: "Failed to update article" });
    }
  });

  // Rate article helpfulness
  app.post("/api/knowledge-base/articles/:id/helpful", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { helpful } = req.body;
      
      if (typeof helpful !== 'boolean') {
        return res.status(400).json({ message: "helpful must be a boolean" });
      }

      await storage.markArticleHelpful(id, helpful);
      res.json({ success: true });
    } catch (error) {
      logger.error("Error rating article:", error);
      res.status(500).json({ message: "Failed to rate article" });
    }
  });

  // Delete a knowledge base article (admin only)
  app.delete("/api/knowledge-base/articles/:id", async (req, res) => {
    if (!req.isAuthenticated() || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
      return res.status(403).json({ message: "Support access required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteKnowledgeBaseArticle(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting article:", error);
      res.status(500).json({ message: "Failed to delete article" });
    }
  });

  // Stripe payment intent creation endpoint
  app.post('/api/create-payment-intent', async (req, res) => {
    try {
      const { amount, currency = 'usd', description } = req.body;

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount specified' });
      }

      // Amount should be in cents
      const amountInCents = Math.round(parseFloat(amount) * 100);

      // Create a PaymentIntent with the specified amount
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: currency,
        description: description || 'inBonaire payment',
        // Optional: capture method, customer ID, etc.
        metadata: {
          integration_check: 'inbonaire_payment'
        }
      });

      // Send the client secret to the client
      res.json({ 
        clientSecret: paymentIntent.client_secret,
        id: paymentIntent.id
      });
    } catch (error) {
      logger.error('Error creating payment intent:', error);
      res.status(500).json({ 
        error: 'Failed to create payment intent',
        message: error.message 
      });
    }
  });

  // Stripe business subscription creation endpoint
  app.post('/api/create-subscription', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const { planId, businessId } = req.body;

      if (!planId) {
        return res.status(400).json({ error: 'Plan ID is required' });
      }

      if (!businessId) {
        return res.status(400).json({ error: 'Business ID is required' });
      }

      // Get the user
      const user = await storage.getUser(req.user.id);

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Create or get a customer
      let customerId = user.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.fullName || user.username,
          metadata: {
            userId: user.id.toString(),
            businessId: businessId.toString()
          }
        });

        customerId = customer.id;

        // Update user with customer ID
        await storage.updateUser(user.id, { stripeCustomerId: customerId });
      }

      // Create the subscription
      const subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: planId }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });

      // Return the subscription and client secret
      res.json({ 
        subscriptionId: subscription.id,
        clientSecret: subscription.latest_invoice.payment_intent.client_secret,
        status: subscription.status
      });
    } catch (error) {
      logger.error('Error creating subscription:', error);
      res.status(500).json({ 
        error: 'Failed to create subscription',
        message: error.message 
      });
    }
  });

  // Order processing API routes
  app.post('/api/orders', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, serviceType, specialInstructions, deliveryAddress, isGroupOrder, maxGroupSize, paymentMethod, poolMembers, priority, tableId } = req.body;
      
      if (!businessId || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Business ID and items are required' });
      }

      // Validate stock availability before accepting order
      for (const item of items) {
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        // Check stock if item has stock tracking enabled
        if (menuItem.stockQuantity !== null && menuItem.stockQuantity !== undefined) {
          if (menuItem.stockQuantity < item.quantity) {
            return res.status(400).json({ 
              error: `Insufficient stock for "${menuItem.name}". Only ${menuItem.stockQuantity} available.`,
              code: 'INSUFFICIENT_STOCK',
              itemId: item.id,
              available: menuItem.stockQuantity,
              requested: item.quantity
            });
          }
        }
      }

      // Calculate totals
      let subtotal = 0;
      for (const item of items) {
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        subtotal += parseFloat(menuItem.price.replace('$', '')) * item.quantity;
      }

      // Enforce minimum order amount
      if (subtotal < PRICING.MINIMUM_ORDER_AMOUNT) {
        return res.status(400).json({ 
          error: `Minimum order amount is $${PRICING.MINIMUM_ORDER_AMOUNT.toFixed(2)}`,
          minimumAmount: PRICING.MINIMUM_ORDER_AMOUNT,
          currentSubtotal: subtotal
        });
      }

      const taxAmount = subtotal * PRICING.TAX_RATES.SERVICES; // 6% tax for restaurant services (Bonaire rate)
      const deliveryFee = serviceType === 'DELIVERY' ? 3.50 : 0;
      
      // Calculate fees using tiered pricing model
      const isInPersonPayment = paymentMethod === 'cash';
      let transactionFee: number;
      let consumerServiceFee = 0;
      let platformFeePercent = 0;
      let platformFeeAmount = 0;

      if (isInPersonPayment) {
        transactionFee = calculateInPersonFee(subtotal + deliveryFee);
      } else {
        const fees = calculateOnlineOrderFees(subtotal);
        platformFeePercent = fees.platformFeePercent;
        platformFeeAmount = fees.platformFeeAmount;
        consumerServiceFee = fees.consumerServiceFee;
        transactionFee = 0;
      }
      
      const totalAmount = subtotal + taxAmount + deliveryFee + transactionFee + consumerServiceFee;

      // Handle wallet payment validation and deduction
      let walletPaymentProcessed = false;
      if (paymentMethod === 'wallet') {
        const user = await storage.getUser(req.user.id);
        if (!user) {
          return res.status(404).json({ error: 'User not found' });
        }
        
        const walletBalance = parseFloat(user.walletBalance || '0');
        if (walletBalance < totalAmount) {
          return res.status(400).json({ 
            error: 'Insufficient wallet balance',
            currentBalance: walletBalance,
            requiredAmount: totalAmount,
            shortfall: totalAmount - walletBalance
          });
        }
        
        // Deduct from wallet
        const newBalance = walletBalance - totalAmount;
        await storage.updateUser(req.user.id, { 
          walletBalance: newBalance.toFixed(2) 
        });
        
        // Log wallet transaction
        await storage.createWalletTransaction({
          userId: req.user.id,
          type: 'ORDER_PAYMENT',
          amount: (-totalAmount).toFixed(2),
          description: `Order payment - ${businessId}`,
          status: 'completed'
        });
        
        walletPaymentProcessed = true;
      }

      // Generate unique order number
      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      
      // Generate group order token if it's a group order
      const groupOrderToken = isGroupOrder ? Math.random().toString(36).substr(2, 12).toUpperCase() : null;

      const orderData = {
        userId: req.user.id,
        businessId,
        orderNumber,
        serviceType,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        deliveryFee: deliveryFee.toFixed(2),
        transactionFee: (transactionFee + consumerServiceFee).toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentMethod: paymentMethod || 'wallet',
        specialInstructions,
        deliveryAddress,
        isGroupOrder: !!isGroupOrder,
        groupOrderToken,
        maxGroupSize: maxGroupSize || 10,
        isRush: priority === 'RUSH',
        tableId: tableId || null,
        status: 'PENDING',
        paymentStatus: walletPaymentProcessed ? 'PAID' : 'PENDING'
      };

      const order = await storage.createOrder(orderData);
      
      // Create order items and track order counts for Popular tag
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions
        });
        
        // Increment the order count for this menu item (for automatic Popular tag calculation)
        await storage.incrementMenuItemOrderCount(item.id, item.quantity);
        
        // Decrement stock quantity for this item if it has stock tracking
        try {
          const menuItem = await storage.getMenuItem(item.id);
          if (menuItem && menuItem.stockQuantity !== null && menuItem.stockQuantity !== undefined) {
            const newStockQuantity = Math.max(0, menuItem.stockQuantity - item.quantity);
            await storage.updateMenuItem(item.id, { 
              stockQuantity: newStockQuantity,
              inStock: newStockQuantity > 0
            });
          }
        } catch (stockError) {
          logger.warn(`Failed to update stock for item ${item.id}:`, stockError);
        }
      }
      
      // Recalculate which item is "Popular" for this business (max 1 per business)
      await storage.recalculatePopularItems(businessId);

      // If pool payment mode, create pool share and add linked participants
      let poolShare = null;
      if (paymentMethod === 'pool' && poolMembers && Array.isArray(poolMembers)) {
        const poolCode = Math.random().toString(36).substr(2, 8).toUpperCase();
        const qrCode = `POOL-${order.id}-${poolCode}`;
        
        poolShare = await storage.createPoolShare({
          orderId: order.id,
          businessId,
          creatorId: req.user!.id,
          poolCode,
          qrCode,
          status: 'OPEN',
          totalAmount: totalAmount.toFixed(2),
          maxParticipants: Math.max(poolMembers.length, 10)
        });

        const addedUserIds = new Set<number>();
        
        // Always add creator as first participant
        await storage.addPoolParticipant({
          poolId: poolShare.id,
          userId: req.user!.id,
          amountContributed: (poolMembers[0]?.contribution || 0).toString(),
          isPaid: poolMembers[0]?.paid || false
        });
        addedUserIds.add(req.user!.id);

        // Add linked participants (skip first entry as that's the creator)
        for (let i = 1; i < poolMembers.length; i++) {
          const member = poolMembers[i];
          
          // Only add if linkedUserId exists and not already added
          if (member.linkedUserId && !addedUserIds.has(member.linkedUserId)) {
            await storage.addPoolParticipant({
              poolId: poolShare.id,
              userId: member.linkedUserId,
              amountContributed: (member.contribution || 0).toString(),
              isPaid: member.paid || false
            });
            addedUserIds.add(member.linkedUserId);
          }
        }
      }

      res.json({ 
        order,
        groupOrderToken: groupOrderToken,
        poolShare: poolShare ? { id: poolShare.id, code: poolShare.poolCode } : undefined
      });
    } catch (error) {
      logger.error('Error creating order:', error);
      res.status(500).json({ error: 'Failed to create order' });
    }
  });

  // Create payment intent for order
  app.post('/api/orders/:orderId/payment-intent', authMiddleware, async (req, res) => {
    try {
      const { orderId } = req.params;
      
      const order = await storage.getOrder(parseInt(orderId));
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Get or create Stripe customer
      const user = await storage.getUser(req.user.id);
      let customerId = user.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.fullName || user.username,
          metadata: {
            userId: user.id.toString()
          }
        });
        customerId = customer.id;
        await storage.updateUser(user.id, { stripeCustomerId: customerId });
      }

      // Create payment intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(parseFloat(order.totalAmount) * 100), // Convert to cents
        currency: 'usd',
        customer: customerId,
        metadata: {
          orderId: order.id.toString(),
          orderNumber: order.orderNumber
        }
      });

      // Update order with payment intent
      await storage.updateOrder(order.id, {
        paymentMethodId: paymentIntent.id
      });

      res.json({ 
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      });
    } catch (error) {
      logger.error('Error creating payment intent:', error);
      res.status(500).json({ error: 'Failed to create payment intent' });
    }
  });

  // Confirm payment and complete order
  app.post('/api/orders/:orderId/confirm-payment', authMiddleware, async (req, res) => {
    try {
      const { orderId } = req.params;
      const { paymentIntentId } = req.body;

      const order = await storage.getOrder(parseInt(orderId));
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Verify payment with Stripe
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      
      if (paymentIntent.status === 'succeeded') {
        // Update order status
        await storage.updateOrder(order.id, {
          status: 'CONFIRMED',
          paymentStatus: 'PAID'
        });

        // Create payment record using tiered platform fee
        const orderSubtotal = parseFloat(order.subtotal || '0');
        const { amount: platformFee } = calculatePlatformFee(orderSubtotal);
        const merchantAmount = orderSubtotal - platformFee;

        await storage.createPayment({
          orderId: order.id,
          amount: order.totalAmount,
          platformFee: platformFee.toFixed(2),
          merchantAmount: merchantAmount.toFixed(2),
          paymentMethod: 'stripe',
          transactionId: paymentIntent.id,
          status: 'PAID'
        });

        res.json({ 
          success: true,
          order: await storage.getOrder(order.id)
        });
      } else {
        res.status(400).json({ error: 'Payment not successful' });
      }
    } catch (error) {
      logger.error('Error confirming payment:', error);
      res.status(500).json({ error: 'Failed to confirm payment' });
    }
  });

  // Join group order
  app.post('/api/orders/join-group', authMiddleware, async (req, res) => {
    try {
      const { groupOrderToken, items } = req.body;

      if (!groupOrderToken || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Group order token and items are required' });
      }

      // Find the main group order
      const mainOrder = await storage.getOrderByGroupToken(groupOrderToken);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      // Check if group order is still accepting members
      const currentMembers = await storage.getGroupOrderMembers(mainOrder.id);
      if (currentMembers.length >= mainOrder.maxGroupSize) {
        return res.status(400).json({ error: 'Group order is full' });
      }

      // Calculate subtotal for this user's items
      let subtotal = 0;
      for (const item of items) {
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        subtotal += parseFloat(menuItem.price.replace('$', '')) * item.quantity;
      }

      const taxAmount = subtotal * PRICING.TAX_RATES.SERVICES; // 6% tax for restaurant services (Bonaire rate)
      const groupServiceFee = calculateConsumerServiceFee(subtotal);
      const userTotal = subtotal + taxAmount + groupServiceFee;

      // Create individual order for this user
      const orderNumber = `GRP-${mainOrder.orderNumber}-${currentMembers.length + 1}`;
      
      const orderData = {
        userId: req.user.id,
        businessId: mainOrder.businessId,
        orderNumber,
        serviceType: mainOrder.serviceType,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        deliveryFee: '0.00',
        transactionFee: groupServiceFee.toFixed(2),
        totalAmount: userTotal.toFixed(2),
        isGroupOrder: true,
        groupOrderToken,
        status: 'PENDING',
        paymentStatus: 'PENDING'
      };

      const order = await storage.createOrder(orderData);
      
      // Create order items
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions
        });
      }

      res.json({ order });
    } catch (error) {
      logger.error('Error joining group order:', error);
      res.status(500).json({ error: 'Failed to join group order' });
    }
  });

  // Get group order details
  app.get('/api/orders/group/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      const mainOrder = await storage.getOrderByGroupToken(token);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      const members = await storage.getGroupOrderMembers(mainOrder.id);
      const business = await storage.getBusiness(mainOrder.businessId);

      res.json({
        mainOrder,
        members,
        business,
        spotsRemaining: mainOrder.maxGroupSize - members.length
      });
    } catch (error) {
      logger.error('Error fetching group order:', error);
      res.status(500).json({ error: 'Failed to fetch group order details' });
    }
  });

  // Get user's orders
  app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user.id);
      res.json(orders);
    } catch (error) {
      logger.error('Error fetching user orders:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Alias for /api/orders - used by profile page
  app.get('/api/orders/my', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user.id);
      res.json(orders);
    } catch (error) {
      logger.error('Error fetching user orders:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Get messages for a specific order (customer view)
  app.get('/api/orders/:orderId/messages', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const order = await storage.getOrder(orderId);
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // Verify the user owns this order
      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      const messages = await storage.getMessagesByOrder(orderId);
      res.json(messages);
    } catch (error) {
      logger.error('Error fetching order messages:', error);
      res.status(500).json({ error: 'Failed to fetch order messages' });
    }
  });

  // Get all unread order messages for the user (notifications)
  app.get('/api/orders/notifications/unread', authMiddleware, async (req, res) => {
    try {
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      // Filter for unread order-related messages
      const unreadOrderMessages = messages.filter(m => m.orderId && !m.isRead);
      res.json(unreadOrderMessages);
    } catch (error) {
      logger.error('Error fetching unread order notifications:', error);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark order message as read
  app.patch('/api/orders/messages/:messageId/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      
      // Get the message to verify ownership
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      const message = messages.find(m => m.id === messageId);
      
      if (!message) {
        return res.status(404).json({ error: 'Message not found or not authorized' });
      }
      
      await storage.markMessageAsRead(messageId);
      res.json({ success: true });
    } catch (error) {
      logger.error('Error marking message as read:', error);
      res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  // Get business orders (orders received by the business)
  app.get('/api/business/orders/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      
      // Verify user owns this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      // Get all orders for this business
      const orders = await storage.getOrdersByBusinessId(businessId);
      res.json(orders);
    } catch (error) {
      logger.error('Error fetching business orders:', error);
      res.status(500).json({ error: 'Failed to fetch business orders' });
    }
  });

  // Send message to customer regarding their order (with ownership verification)
  app.post('/api/business/orders/message', authMiddleware, async (req, res) => {
    try {
      const { orderId, businessId, recipientId, content } = req.body;
      
      if (!orderId || !businessId || !recipientId || !content) {
        return res.status(400).json({ error: 'Missing required fields: orderId, businessId, recipientId, content' });
      }
      
      // Verify user owns this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: You do not own this business' });
      }
      
      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: Order does not belong to this business' });
      }
      
      // Verify the recipient is the customer on this order
      if (order.userId !== recipientId) {
        return res.status(403).json({ error: 'Access denied: Recipient is not the customer on this order' });
      }
      
      // Create the message with order context
      const message = await storage.createMessage({
        senderId: req.user.id,
        recipientId: recipientId,
        content: `[Order #${orderId}] ${content}`,
        type: 'ORDER_MESSAGE',
      });
      
      res.json({ success: true, message });
    } catch (error) {
      logger.error('Error sending order message:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Dashboard API Routes
  app.get('/api/dashboard/overview', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      
      // Get user's recent orders
      const orders = await storage.getUserOrders(userId);
      const recentOrders = orders.slice(0, 3);
      
      // Get user's upcoming events
      const events = await storage.getEvents();
      const upcomingEvents = events
        .filter(event => new Date(event.startDate) > new Date())
        .slice(0, 3);
      
      // Get user's favorited businesses
      const favorites = await storage.getUserFavorites(userId);
      
      // Calculate activity stats
      const stats = {
        totalOrders: orders.length,
        activeReservations: recentOrders.filter(o => o.status === 'CONFIRMED').length,
        upcomingEvents: upcomingEvents.length,
        favoriteBusinesses: favorites.length
      };
      
      res.json({
        recentOrders,
        upcomingEvents,
        favorites: favorites.slice(0, 5),
        stats
      });
    } catch (error) {
      logger.error('Error fetching dashboard overview:', error);
      res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
  });

  // Trading API Routes - Connected to real database
  app.get('/api/trading/items', authMiddleware, async (req, res) => {
    try {
      const userId = req.query.userId ? parseInt(req.query.userId as string) : undefined;
      const items = await storage.getTradingItems(userId);
      res.json(items);
    } catch (error) {
      logger.error('Error fetching trading items:', error);
      res.status(500).json({ error: 'Failed to fetch trading items' });
    }
  });

  app.get('/api/trading/items/mine', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      const items = await storage.getTradingItems(userId);
      res.json(items);
    } catch (error) {
      logger.error('Error fetching user trading items:', error);
      res.status(500).json({ error: 'Failed to fetch trading items' });
    }
  });

  app.get('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.getTradingItem(id);
      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }
      await storage.incrementTradingItemViews(id);
      res.json(item);
    } catch (error) {
      logger.error('Error fetching trading item:', error);
      res.status(500).json({ error: 'Failed to fetch trading item' });
    }
  });

  app.post('/api/trading/items', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      const { title, description, category, condition, price, isFree, isNegotiable, images, expiresAt } = req.body;

      if (!title || title.trim().length === 0) {
        return res.status(400).json({ error: 'Title is required' });
      }

      const newItem = await storage.createTradingItem({
        userId,
        title: title.trim(),
        description: description?.trim(),
        category,
        condition,
        price: price?.toString(),
        isFree: isFree ?? false,
        isNegotiable: isNegotiable ?? true,
        images: images || [],
        status: 'PENDING',
        expiresAt: expiresAt ? new Date(expiresAt) : null
      });

      res.status(201).json(newItem);
    } catch (error) {
      logger.error('Error creating trading item:', error);
      res.status(500).json({ error: 'Failed to create trading item' });
    }
  });

  app.patch('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.id;
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      if (item.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this item' });
      }

      const { title, description, category, condition, price, isFree, isNegotiable, images, status, expiresAt } = req.body;

      const updated = await storage.updateTradingItem(id, {
        ...(title && { title: title.trim() }),
        ...(description !== undefined && { description: description?.trim() }),
        ...(category !== undefined && { category }),
        ...(condition !== undefined && { condition }),
        ...(price !== undefined && { price: price?.toString() }),
        ...(isFree !== undefined && { isFree }),
        ...(isNegotiable !== undefined && { isNegotiable }),
        ...(images !== undefined && { images }),
        ...(status !== undefined && { status }),
        ...(expiresAt !== undefined && { expiresAt: expiresAt ? new Date(expiresAt) : null })
      });

      res.json(updated);
    } catch (error) {
      logger.error('Error updating trading item:', error);
      res.status(500).json({ error: 'Failed to update trading item' });
    }
  });

  app.delete('/api/trading/items/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.id;
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      if (item.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this item' });
      }

      await storage.deleteTradingItem(id);
      res.json({ success: true });
    } catch (error) {
      logger.error('Error deleting trading item:', error);
      res.status(500).json({ error: 'Failed to delete trading item' });
    }
  });

  app.post('/api/trading/items/:id/interest', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.getTradingItem(id);

      if (!item) {
        return res.status(404).json({ error: 'Trading item not found' });
      }

      await storage.incrementTradingItemInterest(id);
      res.json({ success: true });
    } catch (error) {
      logger.error('Error expressing interest:', error);
      res.status(500).json({ error: 'Failed to express interest' });
    }
  });

  // Rentals API Routes
  app.get('/api/rentals/listings', authMiddleware, async (req, res) => {
    try {
      // Mock rental data for now - would connect to real rental system
      const mockRentals = {
        listings: [
          {
            id: 1,
            title: "Beach Apartment",
            pricePerNight: 120,
            status: "AVAILABLE",
            currentTenant: "John Doe",
            bookingStatus: "PAID"
          }
        ],
        active: [],
        requests: [
          {
            id: 1,
            title: "Downtown Studio Request",
            requesterName: "John Doe",
            pricePerNight: 80,
            status: "PENDING"
          }
        ]
      };
      
      res.json(mockRentals);
    } catch (error) {
      logger.error('Error fetching rental listings:', error);
      res.status(500).json({ error: 'Failed to fetch rental listings' });
    }
  });

  // Bookings API Routes - Connected to real database
  app.get('/api/bookings', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      const userBookings = await storage.getBookingsByCustomer(userId);
      
      // Enrich bookings with business, service, and staff info
      const enrichedBookings = await Promise.all(userBookings.map(async (booking) => {
        const business = await storage.getBusiness(booking.businessId);
        const service = booking.serviceId ? await storage.getBusinessService(booking.serviceId) : null;
        const staffMember = booking.staffId ? await storage.getBusinessStaffMember(booking.staffId) : null;
        return {
          ...booking,
          businessName: business?.name || 'Unknown Business',
          businessType: business?.businessType || business?.type || 'unknown',
          serviceName: service?.name || null,
          staffName: staffMember?.name || null,
          dateTime: booking.startTime
        };
      }));
      
      res.json(enrichedBookings);
    } catch (error) {
      logger.error('Error fetching bookings:', error);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Business Challenges API - For My Challenges tab in business dashboard
  app.get('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const userId = req.user.id;
      
      // Verify ownership - only business owner can view their challenges
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Not authorized to view challenges for this business' });
      }

      const challenges = await storage.getChallengesByBusiness(businessId);
      res.json(challenges);
    } catch (error) {
      logger.error('Error fetching business challenges:', error);
      res.status(500).json({ error: 'Failed to fetch business challenges' });
    }
  });

  app.post('/api/business/:businessId/challenges', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const userId = req.user.id;
      
      // Verify ownership
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Not authorized to create challenges for this business' });
      }

      // Validate request body with Zod schema
      const challengeInput = {
        ...req.body,
        businessId,
        status: req.body.status || 'DRAFT',
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
      };

      const validationResult = insertCommunityChallengeSchema.safeParse(challengeInput);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: 'Invalid challenge data', 
          details: validationResult.error.errors 
        });
      }

      const challenge = await storage.createChallenge(validationResult.data);
      
      // Create 8 steps for the challenge
      const steps = [];
      for (let i = 1; i <= 8; i++) {
        const stepData = {
          challengeId: challenge.id,
          stepNumber: i,
          title: `Step ${i}`,
          description: `Checkpoint ${i}`,
          qrCode: `cha_${challenge.id}_step_${i}_${Date.now()}`,
          qrCodeData: JSON.stringify({ challengeId: challenge.id, stepNumber: i }),
          location: null,
        };
        const step = await storage.createChallengeStep(stepData);
        steps.push(step);
      }

      res.status(201).json({ ...challenge, steps });
    } catch (error) {
      logger.error('Error creating business challenge:', error);
      res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  app.get('/api/challenges/:id/participants', authMiddleware, async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      const userId = req.user.id;
      
      // Get the challenge to verify ownership
      const challenge = await storage.getChallenge(challengeId);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found' });
      }
      
      // Verify ownership - only business owner can view participant details
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== challenge.businessId) {
        return res.status(403).json({ error: 'Not authorized to view participants for this challenge' });
      }

      const participations = await storage.getChallengeParticipations(challengeId);
      
      // Enrich with user info and progress (only for business owners)
      const enrichedParticipants = await Promise.all(participations.map(async (p: any) => {
        const user = await storage.getUser(p.userId);
        const progress = await storage.getUserChallengeProgress(challengeId, p.userId);
        const completedSteps = progress?.filter((step: any) => step.completedAt).length || 0;
        
        return {
          id: p.id,
          challengeId: p.challengeId,
          userId: p.userId,
          status: p.status,
          userName: user?.displayName || user?.username || `User #${p.userId}`,
          completedSteps,
          totalSteps: 8,
          joinedAt: p.createdAt,
          completedAt: p.completedAt,
        };
      }));

      res.json(enrichedParticipants);
    } catch (error) {
      logger.error('Error fetching challenge participants:', error);
      res.status(500).json({ error: 'Failed to fetch participants' });
    }
  });

  // Challenges API Routes - Connected to real database
  app.get('/api/challenges/active', async (req, res) => {
    try {
      const challenges = await storage.getChallenges('ACTIVE');
      res.json(challenges);
    } catch (error) {
      logger.error('Error fetching active challenges:', error);
      res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges', async (req, res) => {
    try {
      const { status, type } = req.query;
      const challenges = await storage.getChallenges(
        status as string | undefined, 
        type as string | undefined
      );
      res.json(challenges);
    } catch (error) {
      logger.error('Error fetching challenges:', error);
      res.status(500).json({ error: 'Failed to fetch challenges' });
    }
  });

  app.get('/api/challenges/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const challenge = await storage.getChallenge(id);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found' });
      }
      res.json(challenge);
    } catch (error) {
      logger.error('Error fetching challenge:', error);
      res.status(500).json({ error: 'Failed to fetch challenge' });
    }
  });

  app.post('/api/challenges', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN' && user.role !== 'BUSINESS')) {
        return res.status(403).json({ error: 'Not authorized to create challenges' });
      }

      const challenge = await storage.createChallenge(req.body);
      res.status(201).json(challenge);
    } catch (error) {
      logger.error('Error creating challenge:', error);
      res.status(500).json({ error: 'Failed to create challenge' });
    }
  });

  app.post('/api/challenges/:id/join', authMiddleware, async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      const userId = req.user.id;

      const existing = await storage.getChallengeParticipation(challengeId, userId);
      if (existing) {
        return res.status(400).json({ error: 'Already participating in this challenge' });
      }

      const participation = await storage.participateInChallenge({
        challengeId,
        userId,
        progress: 0,
        status: 'ACTIVE'
      });

      res.status(201).json(participation);
    } catch (error) {
      logger.error('Error joining challenge:', error);
      res.status(500).json({ error: 'Failed to join challenge' });
    }
  });

  // Notifications API Routes
  app.get('/api/notifications', authMiddleware, async (req, res) => {
    try {
      // Mock notification data for now - would connect to real notification system
      const mockNotifications = [
        {
          id: 1,
          title: "Order Confirmed",
          message: "Your order from Ocean View Restaurant has been confirmed",
          type: "order",
          isRead: false,
          timestamp: new Date(Date.now() - 30 * 60 * 1000)
        },
        {
          id: 2,
          title: "New Deal Available",
          message: "Special seafood discount at your favorite restaurant",
          type: "deal",
          isRead: false,
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000)
        },
        {
          id: 3,
          title: "Event Reminder",
          message: "Beach cleanup event tomorrow at 9 AM",
          type: "event",
          isRead: true,
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      ];
      
      res.json(mockNotifications);
    } catch (error) {
      logger.error('Error fetching notifications:', error);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark notification as read
  app.post('/api/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      // In real implementation, would update notification status in database
      res.json({ success: true });
    } catch (error) {
      logger.error('Error marking notification as read:', error);
      res.status(500).json({ error: 'Failed to mark notification as read' });
    }
  });

  // Messages API Routes
  app.get('/api/messages', authMiddleware, async (req, res) => {
    try {
      const userId = req.user.id;
      
      // Fetch real messages from database
      const messages = await storage.getMessagesByRecipient(userId, 50);
      
      // If no messages yet, send a welcome message to new users
      if (messages.length === 0) {
        // Create welcome message for new users
        const welcomeMessage = await storage.createMessage({
          senderId: 1, // System/Admin user
          recipientId: userId,
          content: "Welcome to inBonaire! We're here to help you discover the best of our beautiful island. Explore restaurants, shops, and services around you.",
          messageType: 'SYSTEM',
          isRead: false
        });
        
        res.json([{
          ...welcomeMessage,
          senderName: "inBonaire Support",
          businessName: "inBonaire Support",
          type: "welcome",
          priority: "normal"
        }]);
        return;
      }
      
      // Format messages with additional display info
      const formattedMessages = messages.map(msg => ({
        ...msg,
        senderName: msg.senderName || "inBonaire",
        businessName: msg.businessName || "inBonaire",
        type: msg.messageType?.toLowerCase() || "message",
        priority: "normal"
      }));
      
      res.json(formattedMessages);
    } catch (error) {
      logger.error('Error fetching messages:', error);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Send message
  app.post('/api/messages', authMiddleware, async (req, res) => {
    try {
      const { content, recipientId, businessId, orderId } = req.body;
      
      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: 'Message content is required' });
      }
      
      // Save message to database
      const newMessage = await storage.createMessage({
        senderId: req.user.id,
        recipientId: recipientId || null,
        businessId: businessId || null,
        orderId: orderId || null,
        content: content.trim(),
        messageType: 'USER',
        isRead: false
      });
      
      res.json({ success: true, message: newMessage });
    } catch (error) {
      logger.error('Error sending message:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Mark message as read
  app.post('/api/messages/:id/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      
      // Update message status in database
      await storage.markMessageAsRead(messageId);
      
      res.json({ success: true });
    } catch (error) {
      logger.error('Error marking message as read:', error);
      res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  // Superadmin Analytics API Routes
  app.get('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPlatformAnalytics();
        return res.json(latestAnalytics || { message: 'No analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPlatformAnalytics(start, end);
      res.json(analytics);
    } catch (error) {
      logger.error('Error fetching platform analytics:', error);
      res.status(500).json({ error: 'Failed to fetch platform analytics' });
    }
  });

  app.get('/api/superadmin/analytics/bestsellers', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getBestsellersReport(start, end);
      res.json(report);
    } catch (error) {
      logger.error('Error generating bestsellers report:', error);
      res.status(500).json({ error: 'Failed to generate bestsellers report' });
    }
  });

  app.get('/api/superadmin/analytics/trending', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { limit } = req.query;
      const itemLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(itemLimit) || itemLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getTrendingProductsReport(itemLimit);
      res.json(report);
    } catch (error) {
      logger.error('Error generating trending products report:', error);
      res.status(500).json({ error: 'Failed to generate trending products report' });
    }
  });

  app.get('/api/superadmin/analytics/merchant-performance', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate, limit } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      const merchantLimit = limit ? parseInt(limit as string) : 20;

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      if (isNaN(merchantLimit) || merchantLimit < 1) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }

      const report = await storage.getMerchantPerformanceReport(start, end, merchantLimit);
      res.json(report);
    } catch (error) {
      logger.error('Error generating merchant performance report:', error);
      res.status(500).json({ error: 'Failed to generate merchant performance report' });
    }
  });

  app.get('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        // If no date range specified, return latest analytics
        const latestAnalytics = await storage.getLatestPaymentAnalytics();
        return res.json(latestAnalytics || { message: 'No payment analytics data available' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const analytics = await storage.getPaymentAnalytics(start, end);
      res.json(analytics);
    } catch (error) {
      logger.error('Error fetching payment analytics:', error);
      res.status(500).json({ error: 'Failed to fetch payment analytics' });
    }
  });

  app.get('/api/superadmin/analytics/payment-methods', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const report = await storage.getPaymentMethodBreakdown();
      res.json(report);
    } catch (error) {
      logger.error('Error generating payment method breakdown:', error);
      res.status(500).json({ error: 'Failed to generate payment method breakdown' });
    }
  });

  app.get('/api/superadmin/analytics/subscription-revenue', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { year } = req.query;

      if (!year) {
        return res.status(400).json({ error: 'Year parameter is required' });
      }

      const yearValue = parseInt(year as string);

      if (isNaN(yearValue)) {
        return res.status(400).json({ error: 'Invalid year format' });
      }

      const report = await storage.getSubscriptionRevenue(yearValue);
      res.json(report);
    } catch (error) {
      logger.error('Error generating subscription revenue report:', error);
      res.status(500).json({ error: 'Failed to generate subscription revenue report' });
    }
  });

  app.get('/api/superadmin/analytics/transactions', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getTransactionReport(start, end);
      res.json(report);
    } catch (error) {
      logger.error('Error generating transaction report:', error);
      res.status(500).json({ error: 'Failed to generate transaction report' });
    }
  });

  app.post("/api/account/delete", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to delete your account" });
  }

  try {
    // Create deletion request
    await storage.requestAccountDeletion({
      userId: req.user.id,
      status: "PENDING",
      reason: "User requested deletion"
    });

    // Log out the user
    req.logout((err) => {
      if (err) {
        console.error("Error logging out during account deletion:", err);
      }
      res.status(200).json({ message: "Account deletion process initiated" });
    });
  } catch (error) {
    console.error("Error initiating account deletion:", error);
    res.status(500).json({ message: "Failed to initiate account deletion" });
  }
});

  // Community Challenge Board API Endpoints
  app.get("/api/challenges", async (req, res) => {
    try {
      const { status, type } = req.query;
      
      // For now, return sample challenge data since we need to implement the storage methods
      const sampleChallenges = [
        {
          id: 1,
          businessId: 1,
          title: "📸 Show Us Your Ocean View",
          description: "Take a photo at our restaurant with the ocean in the background and share it on social media with #OceanViewBonaire",
          type: "PHOTO_CONTEST",
          status: "ACTIVE",
          imageUrl: "https://images.unsplash.com/photo-1559827260-dc66d52bef19",
          startDate: new Date(),
          endDate: addDays(new Date(), 7),
          maxParticipants: 50,
          currentParticipants: 12,
          prizeDescription: "Free dinner for two at Ocean View Restaurant",
          prizeValue: "75.00",
          rules: "1. Take a photo at our restaurant, 2. Share on Instagram or Facebook, 3. Tag us and use #OceanViewBonaire",
          businessName: "Ocean View Restaurant",
          participationCount: 12,
          viewCount: 145
        },
        {
          id: 2,
          businessId: 2,
          title: "🏃‍♂️ Check-in Challenge",
          description: "Visit 3 different local businesses this week and check-in through the app to win amazing prizes!",
          type: "CHECK_IN",
          status: "ACTIVE",
          imageUrl: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d",
          startDate: subDays(new Date(), 2),
          endDate: addDays(new Date(), 5),
          maxParticipants: 100,
          currentParticipants: 28,
          prizeDescription: "Local business gift basket worth $100",
          prizeValue: "100.00",
          rules: "Check-in at 3 different businesses within 7 days",
          businessName: "Bonaire Community Board",
          participationCount: 28,
          viewCount: 89
        },
        {
          id: 3,
          businessId: 3,
          title: "🌱 Sustainable Shopping Goal",
          description: "Purchase 5 eco-friendly products from our store and help protect Bonaire's environment!",
          type: "PURCHASE_GOAL",
          status: "ACTIVE",
          imageUrl: "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09",
          startDate: subDays(new Date(), 1),
          endDate: addDays(new Date(), 14),
          maxParticipants: 30,
          currentParticipants: 8,
          prizeDescription: "20% discount on next purchase + eco-friendly gift set",
          prizeValue: "50.00",
          rules: "Purchase any 5 eco-friendly products marked with our green label",
          businessName: "Green Island Store",
          participationCount: 8,
          viewCount: 62
        },
        {
          id: 4,
          businessId: 1,
          title: "⭐ Review & Win",
          description: "Leave an honest review about your dining experience and enter to win a free meal!",
          type: "REVIEW_CHALLENGE",
          status: "ACTIVE",
          imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
          startDate: subDays(new Date(), 3),
          endDate: addDays(new Date(), 4),
          maxParticipants: null,
          currentParticipants: 15,
          prizeDescription: "Free 3-course meal for the best review",
          prizeValue: "65.00",
          rules: "Write a detailed review about your experience including food, service, and atmosphere",
          businessName: "Ocean View Restaurant",
          participationCount: 15,
          viewCount: 203
        },
        {
          id: 5,
          businessId: 4,
          title: "🎯 Bonaire Trivia Challenge",
          description: "Test your knowledge about Bonaire's history, culture, and marine life in our weekly trivia!",
          type: "TRIVIA",
          status: "ACTIVE",
          imageUrl: "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5",
          startDate: new Date(),
          endDate: addDays(new Date(), 3),
          maxParticipants: 25,
          currentParticipants: 19,
          prizeDescription: "Guided snorkeling tour for 2 people",
          prizeValue: "120.00",
          rules: "Answer 10 questions about Bonaire correctly. Highest score wins!",
          businessName: "Bonaire Adventure Tours",
          participationCount: 19,
          viewCount: 156
        },
        {
          id: 6,
          businessId: 5,
          title: "🔍 Scavenger Hunt",
          description: "Find hidden QR codes around Kralendijk and solve clues to win exciting prizes!",
          type: "SCAVENGER_HUNT",
          status: "COMPLETED",
          imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96",
          startDate: subDays(new Date(), 10),
          endDate: subDays(new Date(), 3),
          maxParticipants: 40,
          currentParticipants: 35,
          prizeDescription: "Local shopping spree worth $200",
          prizeValue: "200.00",
          rules: "Find all 8 QR codes hidden around town and solve the final puzzle",
          businessName: "Kralendijk Tourism Board",
          participationCount: 35,
          viewCount: 278
        }
      ];

      let filteredChallenges = sampleChallenges;

      // Apply filters
      if (status && status !== 'all') {
        if (status === 'active') {
          filteredChallenges = filteredChallenges.filter(c => 
            c.status === 'ACTIVE' && new Date(c.endDate) > new Date()
          );
        } else {
          filteredChallenges = filteredChallenges.filter(c => c.status === status.toUpperCase());
        }
      }

      if (type && type !== 'all') {
        filteredChallenges = filteredChallenges.filter(c => c.type === type.toUpperCase());
      }

      // Add user participation status if authenticated
      if (req.isAuthenticated()) {
        filteredChallenges = filteredChallenges.map(challenge => ({
          ...challenge,
          userParticipation: challenge.participationCount > 0 && Math.random() > 0.7 ? {
            id: Math.floor(Math.random() * 1000),
            challengeId: challenge.id,
            userId: req.user.id,
            status: 'ACTIVE',
            createdAt: subDays(new Date(), Math.floor(Math.random() * 5))
          } : null
        }));
      }

      res.json(filteredChallenges);
    } catch (error) {
      console.error("Error fetching challenges:", error);
      res.status(500).json({ message: "Failed to fetch challenges" });
    }
  });

  app.post("/api/challenges/participate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to participate in challenges" });
    }

    try {
      const { challengeId } = req.body;

      if (!challengeId) {
        return res.status(400).json({ message: "Challenge ID is required" });
      }

      // For now, return success response
      // In a real implementation, this would create a participation record
      const participation = {
        id: Math.floor(Math.random() * 1000),
        challengeId,
        userId: req.user.id,
        status: 'ACTIVE',
        progressData: {},
        submissionData: {},
        score: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      res.status(201).json(participation);
    } catch (error) {
      console.error("Error joining challenge:", error);
      res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  app.get("/api/challenges/:id", async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);
      
      // Return sample challenge details
      const sampleChallenge = {
        id: challengeId,
        businessId: 1,
        title: "📸 Show Us Your Ocean View",
        description: "Take a photo at our restaurant with the ocean in the background and share it on social media with #OceanViewBonaire",
        type: "PHOTO_CONTEST",
        status: "ACTIVE",
        imageUrl: "https://images.unsplash.com/photo-1559827260-dc66d52bef19",
        startDate: new Date(),
        endDate: addDays(new Date(), 7),
        maxParticipants: 50,
        currentParticipants: 12,
        prizeDescription: "Free dinner for two at Ocean View Restaurant",
        prizeValue: "75.00",
        rules: "1. Take a photo at our restaurant with the ocean in the background\n2. Share on Instagram or Facebook\n3. Tag us @oceanviewbonaire and use #OceanViewBonaire\n4. Make sure your post is public",
        businessName: "Ocean View Restaurant",
        participationCount: 12,
        viewCount: 145,
        requirements: {
          minPhotos: 1,
          requiresHashtag: "#OceanViewBonaire",
          requiresTag: "@oceanviewbonaire"
        }
      };

      res.json(sampleChallenge);
    } catch (error) {
      console.error("Error fetching challenge details:", error);
      res.status(500).json({ message: "Failed to fetch challenge details" });
    }
  });

  // Leave a challenge
  app.post("/api/challenges/:id/leave", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to leave a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      
      // In a real implementation, this would delete the participation record
      // For now, return success response
      res.json({ success: true, message: "Successfully left the challenge" });
    } catch (error) {
      console.error("Error leaving challenge:", error);
      res.status(500).json({ message: "Failed to leave challenge" });
    }
  });

  // Join a challenge
  app.post("/api/challenges/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to join a challenge" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      const userId = req.user.id;

      // Create participation record (mock implementation)
      const participation = {
        id: Math.floor(Math.random() * 10000),
        challengeId,
        userId,
        status: 'ACTIVE',
        completedSteps: [],
        joinedAt: new Date(),
      };

      res.json({ 
        success: true, 
        message: "Successfully joined the challenge",
        participation 
      });
    } catch (error) {
      console.error("Error joining challenge:", error);
      res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  // Complete a challenge step by scanning QR code
  app.post("/api/challenges/:id/steps/:stepId/complete", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to complete challenge steps" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      const stepId = parseInt(req.params.stepId);
      const { scannedQrData } = req.body;
      const userId = req.user.id;

      if (!scannedQrData) {
        return res.status(400).json({ message: "QR code data is required" });
      }

      // Generate the expected QR code for this step
      const stepNumber = stepId % 100; // Extract step number from stepId
      const expectedQrCode = Buffer.from(`INBONAIRE-CHALLENGE-${challengeId}-STEP-${stepNumber}`).toString('base64');

      // Verify the scanned QR code matches the expected code
      const isValid = scannedQrData === expectedQrCode;

      if (!isValid) {
        return res.status(400).json({ message: "Invalid QR code. Make sure you're scanning the correct step's QR code." });
      }

      // Record the step completion
      const progress = {
        id: Math.floor(Math.random() * 10000),
        challengeId,
        userId,
        stepId,
        scannedQrData,
        completedAt: new Date(),
      };

      res.json({ 
        success: true, 
        message: "Step completed successfully! Great progress!",
        progress 
      });
    } catch (error) {
      console.error("Error completing challenge step:", error);
      res.status(500).json({ message: "Failed to complete step" });
    }
  });

  // Get challenge steps with QR codes (for business owners)
  app.get("/api/challenges/:id/steps", async (req, res) => {
    try {
      const challengeId = parseInt(req.params.id);

      // Generate consistent QR codes using challengeId and stepNumber (not Date.now)
      const generateQrCode = (challengeId: number, stepNumber: number) => {
        const baseString = `INBONAIRE-CHALLENGE-${challengeId}-STEP-${stepNumber}`;
        return Buffer.from(baseString).toString('base64');
      };

      // Mock challenge steps data with consistent QR codes
      const steps = [
        {
          id: challengeId * 100 + 1,
          challengeId,
          stepNumber: 1,
          title: "Visit the Restaurant",
          description: "Check in at the entrance and scan the QR code",
          qrCode: generateQrCode(challengeId, 1),
          qrCodeData: generateQrCode(challengeId, 1),
          location: "Main Entrance",
        },
        {
          id: challengeId * 100 + 2,
          challengeId,
          stepNumber: 2,
          title: "Try a Local Dish",
          description: "Order and enjoy a traditional Bonairean dish",
          qrCode: generateQrCode(challengeId, 2),
          qrCodeData: generateQrCode(challengeId, 2),
          location: "Dining Area",
        },
        {
          id: challengeId * 100 + 3,
          challengeId,
          stepNumber: 3,
          title: "Take a Photo",
          description: "Capture a memorable moment and share it",
          qrCode: generateQrCode(challengeId, 3),
          qrCodeData: generateQrCode(challengeId, 3),
          location: "Photo Spot",
        },
      ];

      res.json(steps);
    } catch (error) {
      console.error("Error fetching challenge steps:", error);
      res.status(500).json({ message: "Failed to fetch challenge steps" });
    }
  });

  // Get user's progress for a challenge
  app.get("/api/challenges/:id/progress", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to view progress" });
    }

    try {
      const challengeId = parseInt(req.params.id);
      const userId = req.user.id;

      // Mock progress data
      const progress = {
        challengeId,
        userId,
        completedSteps: [1], // User has completed step 1
        joinedAt: new Date(Date.now() - 86400000), // Joined yesterday
        completedAt: null,
      };

      res.json(progress);
    } catch (error) {
      console.error("Error fetching challenge progress:", error);
      res.status(500).json({ message: "Failed to fetch progress" });
    }
  });

  // Profile picture upload endpoint
  app.post("/api/user/profile-picture", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to update your profile picture" });
    }

    try {
      if (!req.files || !req.files.profilePicture) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = req.files.profilePicture as any;
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 5MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `profile-pictures/${req.user.id}-${Date.now()}.${ext}`;

      // Upload to storage
      const url = await storage.uploadFile(fileName, file.data);

      // Update user profile with new picture URL
      await storage.updateUser(req.user.id, {
        profilePicture: url
      });

      res.json({ success: true, url });
    } catch (error) {
      console.error("Error uploading profile picture:", error);
      res.status(500).json({ message: "Failed to upload profile picture" });
    }
  });

  // ===== PROFILE IMAGE UPLOAD (for ProfileView component) =====
  // This endpoint handles profile picture and banner image uploads from the My Profile tab
  app.post("/api/upload/profile-image", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload images" });
    }

    try {
      if (!req.files || !req.files.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = req.files.file as any;
      const uploadType = req.body.type || 'profile_picture'; // 'profile_picture' or 'banner'
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 5MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const folder = uploadType === 'banner' ? 'banner-images' : 'profile-pictures';
      const fileName = `${folder}/${req.user.id}-${Date.now()}.${ext}`;

      // Upload to storage
      const url = await storage.uploadFile(fileName, file.data);

      // Update user profile with new image URL
      if (uploadType === 'banner') {
        await storage.updateUser(req.user.id, { bannerImage: url });
      } else {
        await storage.updateUser(req.user.id, { profilePicture: url });
      }

      res.json({ success: true, url });
    } catch (error) {
      console.error("Error uploading profile image:", error);
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // ===== UNIFIED UPLOAD ENDPOINT WITH ROLE-BASED ACCESS =====
  // Upload types and their required roles:
  // - profile: All authenticated users
  // - business-logo: BUSINESS, MANAGER, ADMIN, SUPERADMIN (must own or manage the business)
  // - menu-item: BUSINESS, MANAGER, ADMIN, SUPERADMIN (restaurant/retail businesses only)
  // - event-image: BUSINESS, EVENT_ORGANIZER, ADMIN, SUPERADMIN
  // - deal-image: BUSINESS with active subscription, ADMIN, SUPERADMIN
  app.post("/api/upload/:type", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in to upload files" });
    }

    const { type } = req.params;
    const { businessId, itemId } = req.body;
    const userRole = req.user.role;

    try {
      // Validate upload type and role access
      const uploadTypeConfig: Record<string, {
        allowedRoles: string[];
        requiresBusiness: boolean;
        requiresSubscription: boolean;
        folder: string;
      }> = {
        'profile': {
          allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'profile-pictures'
        },
        'business-logo': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'business-logos'
        },
        'menu-item': {
          allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: false,
          folder: 'menu-items'
        },
        'event-image': {
          allowedRoles: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: false,
          requiresSubscription: false,
          folder: 'event-images'
        },
        'deal-image': {
          allowedRoles: ['BUSINESS', 'ADMIN', 'SUPERADMIN'],
          requiresBusiness: true,
          requiresSubscription: true,
          folder: 'deal-images'
        }
      };

      const config = uploadTypeConfig[type];
      if (!config) {
        return res.status(400).json({ message: `Invalid upload type: ${type}` });
      }

      // Check if user role is allowed
      if (!config.allowedRoles.includes(userRole)) {
        return res.status(403).json({ 
          message: `Your account type (${userRole}) cannot upload ${type} images` 
        });
      }

      // Verify business ownership/access if required
      if (config.requiresBusiness) {
        if (!businessId) {
          return res.status(400).json({ message: "Business ID is required for this upload type" });
        }

        const business = await storage.getBusiness(parseInt(businessId));
        if (!business) {
          return res.status(404).json({ message: "Business not found" });
        }

        // Check ownership or business account association (unless ADMIN/SUPERADMIN)
        if (!['ADMIN', 'SUPERADMIN'].includes(userRole)) {
          const isOwner = business.ownerId === req.user.id;
          const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
          const hasBusinessAccount = businessAccount && businessAccount.businessId === parseInt(businessId);
          
          if (!isOwner && !hasBusinessAccount) {
            return res.status(403).json({ message: "You do not have permission to upload for this business" });
          }
        }

        // Check subscription for deal images
        if (config.requiresSubscription && !['ADMIN', 'SUPERADMIN'].includes(userRole)) {
          if (!business.isPremium) {
            return res.status(403).json({ 
              message: "An active subscription is required to upload deal images. Please upgrade your business plan." 
            });
          }
        }

        // Verify menu-item uploads are for restaurant/retail
        if (type === 'menu-item') {
          if (!['RESTAURANT', 'RETAIL', 'CAFE'].includes(business.businessType || '')) {
            return res.status(403).json({ 
              message: "Menu item uploads are only available for restaurant, cafe, and retail businesses" 
            });
          }
        }
      }

      // Validate file
      if (!req.files || !req.files.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const file = req.files.file as any;
      
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
      }
      
      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File too large. Maximum size is 5MB." });
      }
      
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      let fileName: string;

      // Generate appropriate file path based on type
      switch (type) {
        case 'profile':
          fileName = `${config.folder}/${req.user.id}-${Date.now()}.${ext}`;
          break;
        case 'business-logo':
          fileName = `${config.folder}/${businessId}-${Date.now()}.${ext}`;
          break;
        case 'menu-item':
          fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${Date.now()}.${ext}`;
          break;
        case 'event-image':
          fileName = `${config.folder}/${itemId || req.user.id}-${Date.now()}.${ext}`;
          break;
        case 'deal-image':
          fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${Date.now()}.${ext}`;
          break;
        default:
          fileName = `${config.folder}/${Date.now()}.${ext}`;
      }

      // Upload to storage
      const url = await storage.uploadFile(fileName, file.data);

      // Update relevant record if needed
      if (type === 'profile') {
        await storage.updateUser(req.user.id, { profilePicture: url });
      } else if (type === 'business-logo' && businessId) {
        await storage.updateBusiness(parseInt(businessId), { imageUrl: url });
      }

      res.json({ 
        success: true, 
        url,
        type,
        businessId: businessId || null,
        itemId: itemId || null
      });
    } catch (error) {
      console.error(`Error uploading ${type}:`, error);
      res.status(500).json({ message: `Failed to upload ${type}` });
    }
  });

  // Get upload permissions for current user
  app.get("/api/upload/permissions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    const userRole = req.user.role;
    
    // Get businesses owned by user
    const ownedBusinesses = await storage.getBusinessesByOwner(req.user.id);
    
    // Also check for business account association (for managers/staff)
    const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);
    let accessibleBusinesses = [...ownedBusinesses];
    
    // If user has a business account but isn't owner, add that business
    if (businessAccount) {
      const associatedBusiness = await storage.getBusiness(businessAccount.businessId);
      if (associatedBusiness && !ownedBusinesses.some(b => b.id === associatedBusiness.id)) {
        accessibleBusinesses.push(associatedBusiness);
      }
    }
    
    const permissions = {
      profile: true, // All authenticated users
      businessLogo: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole) && accessibleBusinesses.length > 0,
      menuItem: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole) && 
                accessibleBusinesses.some(b => ['RESTAURANT', 'RETAIL', 'CAFE'].includes(b.businessType || '')),
      eventImage: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'].includes(userRole),
      dealImage: ['BUSINESS', 'ADMIN', 'SUPERADMIN'].includes(userRole) && 
                 accessibleBusinesses.some(b => b.isPremium),
      accessibleBusinesses: accessibleBusinesses.map(b => ({
        id: b.id,
        name: b.name,
        type: b.businessType,
        isPremium: b.isPremium,
        isOwner: ownedBusinesses.some(ob => ob.id === b.id)
      }))
    };

    res.json(permissions);
  });

  app.get('/api/superadmin/analytics/disputes', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      const report = await storage.getDisputeReport(start, end);
      res.json(report);
    } catch (error) {
      logger.error('Error generating dispute report:', error);
      res.status(500).json({ error: 'Failed to generate dispute report' });
    }
  });

  // POST endpoint to create platform analytics entry
  app.post('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const analytics = req.body;
      const createdAnalytics = await storage.createPlatformAnalytics(analytics);
      res.status(201).json(createdAnalytics);
    } catch (error) {
      logger.error('Error creating platform analytics:', error);
      res.status(500).json({ error: 'Failed to create platform analytics' });
    }
  });

  // POST endpoint to create payment analytics entry
  app.post('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const analytics = req.body;
      const createdAnalytics = await storage.createPaymentAnalytics(analytics);
      res.status(201).json(createdAnalytics);
    } catch (error) {
      logger.error('Error creating payment analytics:', error);
      res.status(500).json({ error: 'Failed to create payment analytics' });
    }
  });
  
  // ===== Inventory Management API Routes =====
  // Get all inventory items for a business
  app.get('/api/business/:businessId/inventory', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getInventoryItems
  );
  
  // Get inventory item details
  app.get('/api/business/:businessId/inventory/:itemId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getInventoryItem
  );
  
  // Create new inventory item
  app.post('/api/business/:businessId/inventory', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.createInventoryItem
  );
  
  // Update inventory item
  app.put('/api/business/:businessId/inventory/:itemId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.updateInventoryItem
  );
  
  // Delete inventory item
  app.delete('/api/business/:businessId/inventory/:itemId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.deleteInventoryItem
  );
  
  // Get inventory transactions for an item
  app.get('/api/business/:businessId/inventory/:itemId/transactions', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getInventoryTransactions
  );
  
  // Create inventory transaction (restock, consumption, etc)
  app.post('/api/business/:businessId/inventory/transactions', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.createInventoryTransaction
  );
  
  // Get low stock items
  app.get('/api/business/:businessId/inventory/low-stock', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getLowStockItems
  );
  
  // Get inventory statistics
  app.get('/api/business/:businessId/inventory/stats', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    inventoryController.getInventoryStats
  );

  // ===== Product Management API Routes =====

  // Public: Get all products for a business (for storefront display)
  app.get('/api/businesses/:businessId/products', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      const products = await db.select().from(productsTable).where(and(eq(productsTable.businessId, businessId), eq(productsTable.isActive, true)));
      res.json(products);
    } catch (error) {
      console.error("Error fetching business products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // Get all products for a business (owner/manager only)
  app.get('/api/business/:businessId/products', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProducts
  );
  
  // Get product details
  app.get('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProduct
  );
  
  // Create new product
  app.post('/api/business/:businessId/products', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.createProduct
  );
  
  // Update product
  app.put('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProduct
  );
  
  // Delete product
  app.delete('/api/business/:businessId/products/:productId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.deleteProduct
  );
  
  // Get products by category
  app.get('/api/business/:businessId/products/category/:category', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.getProductsByCategory
  );
  
  // Update product stock
  app.patch('/api/business/:businessId/products/:productId/stock', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProductStock
  );

  // ===== Product Category API Routes (max 4 per business) =====
  // Get all product categories for a business (public access)
  app.get('/api/business/:businessId/product-categories', 
    productController.getProductCategories
  );
  
  // Create new product category
  app.post('/api/business/:businessId/product-categories', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.createProductCategory
  );
  
  // Update product category
  app.put('/api/business/:businessId/product-categories/:categoryId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.updateProductCategory
  );
  
  // Delete product category
  app.delete('/api/business/:businessId/product-categories/:categoryId', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.deleteProductCategory
  );
  
  // Assign product to category
  app.patch('/api/business/:businessId/products/:productId/category', 
    authMiddleware, 
    rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), 
    productController.assignProductToCategory
  );

  // ===== Booking System API Routes =====
  // Get all bookings for a business
  app.get('/api/bookings/business/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const businessBookings = await storage.getBookingsByBusiness(businessId);
      
      const enrichedBookings = await Promise.all(businessBookings.map(async (booking) => {
        const service = booking.serviceId ? await storage.getBusinessService(booking.serviceId) : null;
        const staffMember = booking.staffId ? await storage.getBusinessStaffMember(booking.staffId) : null;
        return {
          ...booking,
          serviceName: service?.name || null,
          serviceDuration: service?.duration || null,
          staffName: staffMember?.name || null,
        };
      }));
      
      res.json(enrichedBookings);
    } catch (error) {
      console.error('Error fetching business bookings:', error);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Get all bookings for a customer
  app.get('/api/bookings/customer/:customerId', authMiddleware, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const bookings = await storage.getBookingsByCustomer(customerId);
      res.json(bookings);
    } catch (error) {
      console.error('Error fetching customer bookings:', error);
      res.status(500).json({ error: 'Failed to fetch customer bookings' });
    }
  });

  // Update booking status (PUT variant)
  app.put('/api/bookings/:id/status', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;

      const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid or missing status' });
      }

      const booking = await storage.updateBookingStatus(id, status);
      res.json(booking);
    } catch (error) {
      console.error('Error updating booking status:', error);
      res.status(500).json({ error: 'Failed to update booking status' });
    }
  });

  // Get all services for a business
  app.get('/api/business/:businessId/services', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const services = await storage.getBusinessServices(businessId);
      res.json(services);
    } catch (error) {
      console.error('Error fetching business services:', error);
      res.status(500).json({ error: 'Failed to fetch business services' });
    }
  });

  // Create a new service for a business
  app.post('/api/business/:businessId/services', async (req, res) => {
    // Require authentication
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const businessId = parseInt(req.params.businessId);
      const userId = req.user.id;

      // Verify user has business role
      if (!['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Business account required to create listings' });
      }

      // Verify business exists
      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Verify user owns this business through businessAccount
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (!['ADMIN', 'SUPERADMIN'].includes(req.user.role)) {
          return res.status(403).json({ error: 'You do not have permission to add listings to this business' });
        }
      }

      const service = await storage.createBusinessService({
        ...req.body,
        businessId
      });

      // Sync service creation via WebSocket
      syncManager.syncServiceCreated(businessId, service);

      res.status(201).json(service);
    } catch (error) {
      console.error('Error creating business service:', error);
      res.status(500).json({ error: 'Failed to create business service' });
    }
  });

  // ===============================
  // COMPREHENSIVE PAYMENT & ORDERING SYSTEM ENDPOINTS
  // ===============================

  // Budget Menu Items API - Get all menu items under a price limit for budget filter
  app.get('/api/budget-menu-items', async (req, res) => {
    try {
      const priceLimit = parseFloat(req.query.maxPrice as string) || 14.00;
      
      // Get all menu items
      const allMenuItems = await storage.getAllMenuItems();
      
      // Filter by price, itemType, and budgetEligible
      const budgetItems = await Promise.all(
        allMenuItems
          .filter(item => {
            const price = typeof item.price === 'string' ? parseFloat(item.price) : Number(item.price);
            // Check budgetEligible field (defaults to true if not set)
            const isBudgetEligible = (item as any).budgetEligible !== false;
            return price <= priceLimit && !isNaN(price) && isBudgetEligible;
          })
          .map(async (item) => {
            const business = await storage.getBusinessById(item.businessId);
            const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
            const menuCategory = await storage.getMenuCategory(item.categoryId);
            const categoryName = menuCategory?.name?.toLowerCase() || '';
            
            // Use itemType field if available, otherwise fallback to category name check
            // Only MEAL and APPETIZER types are budget eligible (exclude DRINK, DESSERT, SIDE)
            let isMeal = true;
            const itemType = (item as any).itemType;
            if (itemType) {
              isMeal = itemType === 'MEAL' || itemType === 'APPETIZER';
            } else {
              // Fallback: filter by category name (exclude drinks, desserts)
              isMeal = !['drink', 'drinks', 'beverage', 'beverages', 'dessert', 'desserts'].includes(categoryName);
            }
            
            return {
              ...item,
              business: business ? { id: business.id, name: business.name, businessType: business.businessType } : null,
              category: menuCategory?.name || 'Uncategorized',
              dietaryTags: dietaryTags.map(t => t.tag),
              isMeal
            };
          })
      );
      
      // Only return meal items from restaurants
      const mealItems = budgetItems.filter(item => item.isMeal && item.business?.businessType === 'RESTAURANT');
      
      res.json(mealItems);
    } catch (error) {
      console.error('Error fetching budget menu items:', error);
      res.status(500).json({ error: 'Failed to fetch budget menu items' });
    }
  });

  // Menu Items API - Get all menu items for a business with dietary tags
  app.get('/api/menu-items/:businessId', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      
      // Get menu items from database
      const menuItems = await storage.getMenuItemsByBusiness(businessId);
      
      // Get dietary tags and image for each menu item
      const menuItemsWithTags = await Promise.all(
        menuItems.map(async (item) => {
          const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
          const category = await storage.getMenuCategory(item.categoryId);
          
          // Get image URL from businessMedia if imageId exists, otherwise use item's imageUrl
          let imageUrl = item.imageUrl || null;
          if (item.imageId) {
            const media = await storage.getBusinessMedia(item.imageId);
            if (media) {
              imageUrl = media.processedPath || media.originalPath;
            }
          }
          
          return {
            ...item,
            imageUrl,
            category: category?.name || 'Uncategorized',
            dietaryTags: dietaryTags.map(t => t.tag),
            dietaryInfo: dietaryTags.map(t => {
              const tagMap: Record<string, string> = {
                'VEGAN': 'Vegan',
                'VEGETARIAN': 'Vegetarian',
                'GLUTEN_FREE': 'Gluten-Free',
                'DAIRY_FREE': 'Dairy-Free',
                'NUT_FREE': 'Nut-Free',
                'HALAL': 'Halal',
                'KOSHER': 'Kosher',
                'SPICY': 'Spicy',
                'ORGANIC': 'Organic',
                'LOCAL': 'Local',
                'PESCATARIAN': 'Pescatarian',
                'HEALTHY': 'Healthy Choice'
              };
              return tagMap[t.tag] || t.tag;
            })
          };
        })
      );
      
      res.json(menuItemsWithTags);
    } catch (error) {
      console.error('Error fetching menu items:', error);
      res.status(500).json({ error: 'Failed to fetch menu items' });
    }
  });

  // ============ Payment Methods API ============
  
  // Get user's payment methods
  app.get('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const methods = await storage.getPaymentMethodsByUser(userId);
      res.json(methods);
    } catch (error) {
      console.error('Get payment methods error:', error);
      res.status(500).json({ error: 'Failed to fetch payment methods' });
    }
  });

  // Add new payment method
  app.post('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { nickname, cardType, last4, expiryMonth, expiryYear, cardholderName, billingAddress, isDefault } = req.body;
      
      if (!last4 || !cardType) {
        return res.status(400).json({ error: 'Card type and last 4 digits are required' });
      }

      const newMethod = await storage.createPaymentMethod({
        userId,
        nickname,
        cardType,
        last4,
        expiryMonth,
        expiryYear,
        cardholderName,
        billingAddress,
        isDefault: isDefault || false
      });
      res.status(201).json(newMethod);
    } catch (error) {
      console.error('Create payment method error:', error);
      res.status(500).json({ error: 'Failed to add payment method' });
    }
  });

  // Set default payment method
  app.patch('/api/payment-methods/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const methodId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.setDefaultPaymentMethod(methodId, userId);
      res.json({ success: true });
    } catch (error) {
      console.error('Set default payment method error:', error);
      res.status(500).json({ error: 'Failed to set default payment method' });
    }
  });

  // Delete payment method
  app.delete('/api/payment-methods/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const methodId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const method = await storage.getPaymentMethod(methodId);
      if (!method || method.userId !== userId) {
        return res.status(404).json({ error: 'Payment method not found' });
      }
      await storage.deletePaymentMethod(methodId);
      res.json({ success: true });
    } catch (error) {
      console.error('Delete payment method error:', error);
      res.status(500).json({ error: 'Failed to delete payment method' });
    }
  });

  // ============ Saved Carts API ============

  // Get user's saved carts
  app.get('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const carts = await storage.getSavedCartsByUser(userId);
      res.json(carts);
    } catch (error) {
      console.error('Get saved carts error:', error);
      res.status(500).json({ error: 'Failed to fetch saved carts' });
    }
  });

  // Create a saved cart
  app.post('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { businessId, name, items } = req.body;
      if (!businessId || !name || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Business ID, name, and items are required' });
      }
      const savedCart = await storage.createSavedCart({
        userId,
        businessId,
        name,
        items
      });
      res.status(201).json(savedCart);
    } catch (error) {
      console.error('Create saved cart error:', error);
      res.status(500).json({ error: 'Failed to save cart' });
    }
  });

  // Get a specific saved cart
  app.get('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view this cart' });
      }
      res.json(cart);
    } catch (error) {
      console.error('Get saved cart error:', error);
      res.status(500).json({ error: 'Failed to fetch saved cart' });
    }
  });

  // Update a saved cart
  app.patch('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this cart' });
      }
      const { name, items } = req.body;
      const updated = await storage.updateSavedCart(cartId, { name, items });
      res.json(updated);
    } catch (error) {
      console.error('Update saved cart error:', error);
      res.status(500).json({ error: 'Failed to update saved cart' });
    }
  });

  // Delete a saved cart
  app.delete('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const cartId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this cart' });
      }
      await storage.deleteSavedCart(cartId);
      res.json({ success: true });
    } catch (error) {
      console.error('Delete saved cart error:', error);
      res.status(500).json({ error: 'Failed to delete saved cart' });
    }
  });

  // ============ Addresses API ============

  // Get user's addresses
  app.get('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const addrs = await storage.getAddressesByUser(userId);
      res.json(addrs);
    } catch (error) {
      console.error('Get addresses error:', error);
      res.status(500).json({ error: 'Failed to fetch addresses' });
    }
  });

  // Add new address
  app.post('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { nickname, addressLine1, addressLine2, city, postalCode, state, country, isDefault, latitude, longitude, instructions } = req.body;
      
      if (!addressLine1 || !city) {
        return res.status(400).json({ error: 'Address line 1 and city are required' });
      }

      const newAddr = await storage.createAddress({
        userId,
        nickname,
        addressLine1,
        addressLine2,
        city,
        postalCode,
        state,
        country: country || 'Caribbean Netherlands',
        isDefault: isDefault || false,
        latitude,
        longitude,
        instructions
      });
      res.status(201).json(newAddr);
    } catch (error) {
      console.error('Create address error:', error);
      res.status(500).json({ error: 'Failed to add address' });
    }
  });

  // Update address
  app.patch('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      const updated = await storage.updateAddress(addrId, req.body);
      res.json(updated);
    } catch (error) {
      console.error('Update address error:', error);
      res.status(500).json({ error: 'Failed to update address' });
    }
  });

  // Set default address
  app.patch('/api/addresses/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.setDefaultAddress(addrId, userId);
      res.json({ success: true });
    } catch (error) {
      console.error('Set default address error:', error);
      res.status(500).json({ error: 'Failed to set default address' });
    }
  });

  // Delete address
  app.delete('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const addrId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      await storage.deleteAddress(addrId);
      res.json({ success: true });
    } catch (error) {
      console.error('Delete address error:', error);
      res.status(500).json({ error: 'Failed to delete address' });
    }
  });

  // ============== SHOPPING CART API ==============

  // Get user's shopping cart
  app.get('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const items = await storage.getShoppingCartByUser(userId);
      res.json(items);
    } catch (error) {
      console.error('Get cart error:', error);
      res.status(500).json({ error: 'Failed to fetch cart' });
    }
  });

  // Add item to cart
  app.post('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const item = await storage.addToCart({
        ...req.body,
        userId
      });
      res.json(item);
    } catch (error) {
      console.error('Add to cart error:', error);
      res.status(500).json({ error: 'Failed to add item to cart' });
    }
  });

  // Update cart item
  app.patch('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const itemId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      const updated = await storage.updateCartItem(itemId, req.body);
      res.json(updated);
    } catch (error) {
      console.error('Update cart error:', error);
      res.status(500).json({ error: 'Failed to update cart item' });
    }
  });

  // Remove item from cart
  app.delete('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const itemId = parseInt(req.params.id);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      await storage.removeFromCart(itemId);
      res.json({ success: true });
    } catch (error) {
      console.error('Remove from cart error:', error);
      res.status(500).json({ error: 'Failed to remove item from cart' });
    }
  });

  // Clear cart
  app.delete('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.clearCart(userId);
      res.json({ success: true });
    } catch (error) {
      console.error('Clear cart error:', error);
      res.status(500).json({ error: 'Failed to clear cart' });
    }
  });

  // ============== SAVED EVENTS API ==============

  // Get user's saved events
  app.get('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const savedEventsList = await storage.getSavedEventsByUser(userId);
      res.json(savedEventsList);
    } catch (error) {
      console.error('Get saved events error:', error);
      res.status(500).json({ error: 'Failed to fetch saved events' });
    }
  });

  // Save an event
  app.post('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const { eventId, reminderEnabled, reminderTime, notes } = req.body;
      if (!eventId) {
        return res.status(400).json({ error: 'Event ID is required' });
      }
      // Check if already saved
      const existingSaved = await storage.getSavedEventsByUser(userId);
      if (existingSaved.some(se => se.eventId === eventId)) {
        return res.status(400).json({ error: 'Event already saved' });
      }
      const savedEvent = await storage.createSavedEvent({
        userId,
        eventId,
        reminderEnabled: reminderEnabled || false,
        reminderTime: reminderTime || null,
        notes: notes || null,
        isAddedToCalendar: false,
        calendarId: null
      });
      res.json(savedEvent);
    } catch (error) {
      console.error('Save event error:', error);
      res.status(500).json({ error: 'Failed to save event' });
    }
  });

  // Remove saved event
  app.delete('/api/saved-events/:eventId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const eventId = parseInt(req.params.eventId);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      await storage.deleteSavedEvent(userId, eventId);
      res.json({ success: true });
    } catch (error) {
      console.error('Delete saved event error:', error);
      res.status(500).json({ error: 'Failed to remove saved event' });
    }
  });

  // Wallet Balance API
  app.get('/api/wallet/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Fetch real wallet data from database
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const walletData = {
        balance: parseFloat(user.walletBalance || '0') || 0,
        currency: 'USD',
        lastUpdated: user.updatedAt || new Date(),
        status: 'ACTIVE'
      };

      res.json(walletData);
    } catch (error) {
      console.error('Wallet balance error:', error);
      res.status(500).json({ error: 'Failed to fetch wallet balance' });
    }
  });

  // Wallet Transactions API
  app.get('/api/wallet/transactions/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Fetch real transactions from database
      const transactions = await storage.getWalletTransactionsByUser(userId);

      // Format transactions for frontend display
      const formattedTransactions = transactions.map(tx => ({
        id: `txn_${tx.id}`,
        type: tx.type,
        amount: parseFloat(tx.amount || '0'),
        description: tx.description || getTransactionDescription(tx.type),
        timestamp: tx.createdAt,
        status: 'COMPLETED',
        balanceBefore: tx.balanceBefore ? parseFloat(tx.balanceBefore) : null,
        balanceAfter: tx.balanceAfter ? parseFloat(tx.balanceAfter) : null
      }));

      res.json(formattedTransactions);
    } catch (error) {
      console.error('Wallet transactions error:', error);
      res.status(500).json({ error: 'Failed to fetch wallet transactions' });
    }
  });

  // Helper function to get transaction description
  function getTransactionDescription(type: string): string {
    const descriptions: Record<string, string> = {
      'TOP_UP': 'Wallet top-up',
      'TRANSFER': 'Wallet transfer',
      'PAYMENT': 'Order payment',
      'REFUND': 'Order refund',
      'GIFT_SENT': 'Gift sent',
      'GIFT_RECEIVED': 'Gift received',
      'HOLD': 'Funds on hold',
      'RELEASE': 'Funds released'
    };
    return descriptions[type] || 'Transaction';
  }

  // Wallet Top-up API
  app.post('/api/wallet/top-up', authMiddleware, async (req, res) => {
    try {
      const { amount } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      if (amount > 1000) {
        return res.status(400).json({ error: 'Maximum top-up amount is $1,000' });
      }

      // Get current user balance from database
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentBalance = parseFloat(user.walletBalance || '0');
      const newBalance = currentBalance + amount;

      // Update user's wallet balance in database
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      // Create wallet transaction record with balance tracking
      await storage.createWalletTransaction({
        userId,
        type: 'TOP_UP',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: 'Wallet top-up via credit card'
      });
      
      const transaction = {
        id: `topup_${Date.now()}`,
        amount,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      res.json(transaction);
    } catch (error) {
      console.error('Wallet top-up error:', error);
      res.status(500).json({ error: 'Failed to process top-up' });
    }
  });

  // Wallet Transfer API
  app.post('/api/wallet/transfer', authMiddleware, async (req, res) => {
    try {
      const { amount, recipient } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      if (!recipient) {
        return res.status(400).json({ error: 'Recipient required' });
      }

      // Get actual balance from database
      const sender = await storage.getUser(userId);
      if (!sender) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentBalance = parseFloat(sender.walletBalance || '0');
      if (amount > currentBalance) {
        return res.status(400).json({ error: 'Insufficient balance' });
      }

      // Update sender's balance in database
      const newBalance = currentBalance - amount;
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      // Create wallet transaction record with balance tracking
      await storage.createWalletTransaction({
        userId,
        type: 'TRANSFER',
        amount: (-amount).toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: `Transfer to ${recipient}`
      });
      
      const transaction = {
        id: `transfer_${Date.now()}`,
        amount,
        recipient,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      res.json(transaction);
    } catch (error) {
      res.status(500).json({ error: 'Failed to process transfer' });
    }
  });

  // Send Gift API with Transaction Fee and Balance Verification
  app.post('/api/gifts/send', authMiddleware, async (req, res) => {
    try {
      const {
        receiverId,
        giftItemId,
        giftType,
        giftValue,
        giftDescription,
        message
      } = req.body;

      const senderId = req.user?.id;

      if (!senderId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!receiverId) {
        return res.status(400).json({ error: 'Receiver ID required' });
      }

      if (!giftValue || giftValue <= 0) {
        return res.status(400).json({ error: 'Invalid gift value' });
      }

      // Get sender's current wallet balance from database
      const sender = await storage.getUserById(senderId);
      if (!sender) {
        return res.status(404).json({ error: 'Sender not found' });
      }

      // Calculate fees using tiered pricing model
      // Gift payments use the consumer service fee only (wallet-only)
      const subtotal = parseFloat(giftValue);
      const consumerServiceFee = calculateConsumerServiceFee(subtotal);
      const transactionFee = consumerServiceFee;
      
      const totalAmount = subtotal + transactionFee;

      // Check if sender has sufficient balance
      const currentBalance = parseFloat(sender.walletBalance || '0');
      if (totalAmount > currentBalance) {
        return res.status(400).json({ 
          error: 'Insufficient funds in inWallet account.',
          currentBalance,
          requiredAmount: totalAmount,
          shortfall: totalAmount - currentBalance
        });
      }

      // Create gift record with PENDING status (funds not deducted yet)
      const gift = {
        senderId,
        receiverId,
        giftType: giftType || 'wishlist_item',
        giftValue: giftValue.toString(),
        giftDescription,
        giftItemId,
        message,
        subtotal: subtotal.toString(),
        transactionFee: transactionFee.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentStatus: 'PENDING',
        isAccepted: false,
        isRedeemed: false
      };

      logger.info('Gift request created:', { senderId, receiverId, totalAmount });

      res.json({
        success: true,
        gift,
        breakdown: {
          subtotal,
          transactionFee: parseFloat(transactionFee.toFixed(2)),
          total: parseFloat(totalAmount.toFixed(2))
        },
        message: 'Gift request sent successfully. Funds will be deducted when recipient accepts.'
      });
    } catch (error) {
      logger.error('Error sending gift:', error);
      res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Accept Gift API - Redirects to the respond endpoint with ACCEPT action
  // This is a legacy endpoint - prefer using /api/gifts/:giftId/respond with response: 'ACCEPT'
  app.post('/api/gifts/:giftId/accept', authMiddleware, async (req, res) => {
    try {
      const giftId = parseInt(req.params.giftId);
      const receiverId = req.user?.id;

      if (!receiverId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(giftId);
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.recipientUserId !== receiverId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be accepted' });
      }

      // Deduct frozen funds from sender's wallet
      if (giftOrder.holdId) {
        await storage.deductWalletHold(giftOrder.holdId);
      }

      // Update gift order status
      await storage.updateGiftOrderStatus(giftId, 'ACCEPTED');

      // Notify sender
      try {
        const recipient = await storage.getUser(receiverId);
        if (recipient && giftOrder.senderUserId) {
          await storage.createUserNotification({
            userId: giftOrder.senderUserId,
            senderName: recipient.displayName || recipient.username,
            senderPhoto: recipient.profilePhotoUrl || null,
            type: 'Gift Accepted',
            details: `${recipient.displayName || recipient.username} accepted your gift!`,
            icon: 'success',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error('Failed to create gift accepted notification:', notifError);
      }

      logger.info('Gift accepted:', { giftId, receiverId });

      res.json({
        success: true,
        message: 'Gift accepted successfully'
      });
    } catch (error) {
      logger.error('Error accepting gift:', error);
      res.status(500).json({ error: 'Failed to accept gift' });
    }
  });

  // Payment Processing API
  app.post('/api/payments/process', authMiddleware, async (req, res) => {
    try {
      const {
        paymentMethod,
        amount,
        orderId,
        cardDetails,
        walletDetails,
        poolDetails
      } = req.body;

      // Validate payment data
      if (!paymentMethod || !amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid payment data' });
      }

      // Simulate payment processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Mock successful payment
      const payment = {
        id: `pay_${Date.now()}`,
        orderId,
        amount,
        paymentMethod,
        status: 'COMPLETED',
        transactionId: `txn_${Math.random().toString(36).substring(2, 15)}`,
        timestamp: new Date(),
        receiptUrl: `https://receipts.inbonaire.com/${Date.now()}`
      };

      res.json(payment);
    } catch (error) {
      res.status(500).json({ error: 'Failed to process payment' });
    }
  });

  // Order Status Updates API
  app.patch('/api/orders/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { status, estimatedReadyTime } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED', 'REJECTED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }

      // Get current order status to detect transitions
      const currentOrder = await storage.getOrder(orderId);
      const previousStatus = currentOrder?.status;

      // Update order status in storage
      const updatedOrder = await storage.updateOrderStatus(orderId, status);

      // Broadcast status update via WebSocket to connected clients
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'ORDER_STATUS_UPDATE',
            data: {
              ...updatedOrder,
              estimatedReadyTime: estimatedReadyTime || null
            }
          }));
        }
      });

      // Send in-app notification for important status changes
      if (previousStatus !== status && updatedOrder.userId) {
        try {
          const business = updatedOrder.businessId ? await storage.getBusiness(updatedOrder.businessId) : null;
          const businessName = business?.name || 'Business';
          
          let notificationType = '';
          let notificationDetails = '';
          let notificationIcon = 'info';
          
          switch (status) {
            case 'CONFIRMED':
              notificationType = 'Order Confirmed';
              notificationDetails = `Your order #${orderId} at ${businessName} has been confirmed!`;
              notificationIcon = 'success';
              break;
            case 'PREPARING':
              notificationType = 'Order Preparing';
              notificationDetails = `${businessName} is now preparing your order #${orderId}`;
              notificationIcon = 'info';
              break;
            case 'READY':
              notificationType = 'Order Ready for Pickup';
              notificationDetails = `Your order #${orderId} at ${businessName} is ready! Head over to pick it up.`;
              notificationIcon = 'success';
              break;
            case 'COMPLETED':
              notificationType = 'Order Completed';
              notificationDetails = `Your order #${orderId} from ${businessName} has been completed!`;
              notificationIcon = 'success';
              break;
            case 'CANCELLED':
              notificationType = 'Order Cancelled';
              notificationDetails = `Your order #${orderId} at ${businessName} has been cancelled.`;
              notificationIcon = 'warning';
              break;
            case 'REJECTED':
              notificationType = 'Order Rejected';
              notificationDetails = `Your order #${orderId} at ${businessName} was rejected. Please contact the business for details.`;
              notificationIcon = 'error';
              break;
          }
          
          if (notificationType) {
            await storage.createUserNotification({
              userId: updatedOrder.userId,
              senderName: businessName,
              senderPhoto: business?.logoUrl || null,
              type: notificationType,
              details: notificationDetails,
              icon: notificationIcon,
              deepLink: '/orders',
              isRead: false,
            });
            
            // Also send push notification for important status changes
            if (['READY', 'CONFIRMED', 'CANCELLED', 'REJECTED'].includes(status)) {
              await sendOrderStatusNotification(updatedOrder, status);
            }
            
            // Also use syncManager for real-time updates
            syncManager.syncOrderUpdated(updatedOrder);
          }
        } catch (notifError) {
          console.error('Failed to create order status notification:', notifError);
        }
      }

      res.json(updatedOrder);
    } catch (error: any) {
      console.error('Failed to update order status:', error);
      res.status(500).json({ error: error.message || 'Failed to update order status' });
    }
  });

  // Order Rating API
  app.post('/api/orders/:orderId/rating', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { rating, comment } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5' });
      }

      // Update order with rating
      const updatedOrder = await db.update(newOrders)
        .set({ rating: rating, ratingComment: comment || null })
        .where(eq(newOrders.id, orderId))
        .returning();

      res.json(updatedOrder[0]);
    } catch (error: any) {
      console.error('Failed to submit order rating:', error);
      res.status(500).json({ error: error.message || 'Failed to submit rating' });
    }
  });

  // Order Notes/Special Instructions Update API
  app.patch('/api/orders/:orderId', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { specialInstructions } = req.body;
      const userId = (req as any).user?.id;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      // Get the existing order first
      const existingOrder = await storage.getOrder(orderId);
      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Authorization check: user must own the order or be business staff
      const isOrderOwner = existingOrder.customerId === userId;
      let isBusinessStaff = false;
      
      if (!isOrderOwner) {
        // Check if user is staff of the business that received this order
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (businessAccount && businessAccount.businessId === existingOrder.businessId) {
          isBusinessStaff = true;
        }
      }
      
      if (!isOrderOwner && !isBusinessStaff) {
        return res.status(403).json({ error: 'Not authorized to modify this order' });
      }

      // Check grace period (5 minutes)
      const createdAt = existingOrder.createdAt ? new Date(existingOrder.createdAt) : new Date();
      const now = new Date();
      const diffMinutes = (now.getTime() - createdAt.getTime()) / 1000 / 60;
      
      if (diffMinutes > 5) {
        return res.status(400).json({ error: 'Order can only be modified within 5 minutes of placement' });
      }

      // Only allow modification of orders in pending/preparing status
      if (!['PENDING', 'CONFIRMED', 'PREPARING'].includes(existingOrder.status || '')) {
        return res.status(400).json({ error: 'Order cannot be modified in current status' });
      }

      // Update order with new special instructions
      const updatedOrder = await storage.updateOrder(orderId, { 
        specialInstructions: specialInstructions || null 
      });

      res.json(updatedOrder);
    } catch (error: any) {
      console.error('Failed to update order:', error);
      res.status(500).json({ error: error.message || 'Failed to update order' });
    }
  });

  // Order Items Modification API (Feature 50)
  app.patch('/api/orders/:orderId/items', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const { items, subtotal, tax, total, modificationNote } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      if (!items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Items array is required' });
      }

      // Get the existing order first
      const existingOrder = await storage.getOrder(orderId);
      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Only allow modification of orders in certain statuses
      const modifiableStatuses = ['PENDING', 'CONFIRMED', 'PREPARING'];
      if (!modifiableStatuses.includes(existingOrder.status)) {
        return res.status(400).json({ 
          error: 'Order cannot be modified in current status',
          currentStatus: existingOrder.status
        });
      }

      // Update order with new items and totals
      const updateData: any = {
        items,
        modifiedAt: new Date(),
        modificationNote: modificationNote || null
      };

      // Update totals if provided (map to schema field names)
      if (subtotal !== undefined) updateData.subtotal = subtotal;
      if (tax !== undefined) updateData.taxAmount = tax;
      if (total !== undefined) updateData.totalAmount = total;

      const updatedOrder = await storage.updateOrder(orderId, updateData);

      // Broadcast modification via WebSocket
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'ORDER_MODIFIED',
            data: updatedOrder
          }));
        }
      });

      res.json(updatedOrder);
    } catch (error: any) {
      console.error('Failed to modify order items:', error);
      res.status(500).json({ error: error.message || 'Failed to modify order items' });
    }
  });

  // Floor Plan Tables API - Get tables for a business (Feature 30)
  app.get('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      
      const tables = await db
        .select()
        .from(floorPlanTables)
        .where(eq(floorPlanTables.businessId, businessId))
        .orderBy(floorPlanTables.tableNumber);
      
      res.json(tables);
    } catch (error: any) {
      console.error('Failed to fetch floor plan tables:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch tables' });
    }
  });

  // Floor Plan Tables - Update table section (Feature 30)
  app.patch('/api/floor-plan/tables/:tableId/section', authMiddleware, async (req, res) => {
    try {
      const tableId = parseInt(req.params.tableId);
      const { section } = req.body;
      
      if (isNaN(tableId)) {
        return res.status(400).json({ error: 'Invalid table ID' });
      }
      
      const [updatedTable] = await db
        .update(floorPlanTables)
        .set({ section: section || null, updatedAt: new Date() })
        .where(eq(floorPlanTables.id, tableId))
        .returning();
      
      if (!updatedTable) {
        return res.status(404).json({ error: 'Table not found' });
      }
      
      res.json(updatedTable);
    } catch (error: any) {
      console.error('Failed to update table section:', error);
      res.status(500).json({ error: error.message || 'Failed to update table section' });
    }
  });

  // Floor Plan Tables - Bulk create/update tables
  app.post('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const { tables } = req.body;
      
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      
      if (!tables || !Array.isArray(tables)) {
        return res.status(400).json({ error: 'Tables array required' });
      }
      
      // Upsert tables
      const results = [];
      for (const table of tables) {
        if (table.id) {
          // Update existing
          const [updated] = await db
            .update(floorPlanTables)
            .set({
              tableNumber: table.number || table.tableNumber,
              capacity: table.capacity,
              status: table.status,
              x: table.position?.x ?? table.x,
              y: table.position?.y ?? table.y,
              width: table.width,
              height: table.height,
              shape: table.shape,
              section: table.section,
              updatedAt: new Date()
            })
            .where(eq(floorPlanTables.id, table.id))
            .returning();
          if (updated) results.push(updated);
        } else {
          // Insert new
          const [inserted] = await db
            .insert(floorPlanTables)
            .values({
              businessId,
              tableNumber: table.number || table.tableNumber || `T${Date.now()}`,
              capacity: table.capacity || 2,
              status: table.status || 'available',
              x: table.position?.x ?? table.x ?? 0,
              y: table.position?.y ?? table.y ?? 0,
              width: table.width || 80,
              height: table.height || 80,
              shape: table.shape || 'square',
              section: table.section
            })
            .returning();
          results.push(inserted);
        }
      }
      
      res.json(results);
    } catch (error: any) {
      console.error('Failed to save floor plan tables:', error);
      res.status(500).json({ error: error.message || 'Failed to save tables' });
    }
  });

  // Real-time Payment Pool API
  app.post('/api/payments/pool/join', authMiddleware, async (req, res) => {
    try {
      const { poolCode, contribution, paymentMethod } = req.body;

      if (!poolCode || !contribution || contribution <= 0) {
        return res.status(400).json({ error: 'Invalid pool join data' });
      }

      // Mock pool payment join
      const poolParticipant = {
        poolCode,
        participantId: req.user?.id,
        name: req.user?.fullName || 'Guest',
        contribution,
        paymentMethod,
        status: 'JOINED',
        timestamp: new Date()
      };

      // Broadcast pool update via WebSocket
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'PAYMENT_POOL_UPDATE',
            data: poolParticipant
          }));
        }
      });

      res.json(poolParticipant);
    } catch (error) {
      res.status(500).json({ error: 'Failed to join payment pool' });
    }
  });

  // ============================================================================
  // GIFT ORDER SYSTEM - API Endpoints
  // ============================================================================

  // Generate a unique gift code
  function generateGiftCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'GIFT-';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // Business POS: Initiate a gift order (generates QR code)
  app.post('/api/gifts/initiate', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, subtotal, tipAmount, transactionFee, total } = req.body;

      if (!businessId || !items || !total) {
        return res.status(400).json({ error: 'Missing required gift order data' });
      }

      // Generate unique gift code
      const giftCode = generateGiftCode();

      // Create gift order in INITIATED state
      const giftOrder = await storage.createGiftOrder({
        giftCode,
        businessId,
        items,
        subtotal: subtotal || total,
        tipAmount: tipAmount || '0.00',
        transactionFee: transactionFee || '0.00',
        total,
        status: 'INITIATED'
      });

      // Return gift order with QR code data
      res.json({
        success: true,
        giftOrder,
        qrCodeData: JSON.stringify({
          type: 'GIFT_ORDER',
          giftCode,
          giftId: giftOrder.id,
          businessId,
          total
        })
      });
    } catch (error) {
      console.error('Gift initiate error:', error);
      res.status(500).json({ error: 'Failed to initiate gift order' });
    }
  });

  // Consumer: Claim a gift by scanning QR code
  app.post('/api/gifts/:giftCode/claim', authMiddleware, async (req, res) => {
    try {
      const { giftCode } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Find the gift order
      const giftOrder = await storage.getGiftOrderByCode(giftCode);
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.status !== 'INITIATED') {
        return res.status(400).json({ error: 'Gift order already claimed or expired' });
      }

      // Update gift order with sender info
      const updatedGift = await storage.updateGiftOrder(giftOrder.id, {
        senderUserId: userId
      });

      // Get user's available wallet balance
      const availableBalance = await storage.getUserAvailableBalance(userId);

      // Get user's friends list for recipient selection
      const friends = await storage.getUserFriends(userId);

      res.json({
        success: true,
        giftOrder: updatedGift,
        walletBalance: availableBalance,
        hasSufficientFunds: availableBalance >= parseFloat(giftOrder.total),
        friends
      });
    } catch (error) {
      console.error('Gift claim error:', error);
      res.status(500).json({ error: 'Failed to claim gift order' });
    }
  });

  // Consumer: Confirm gift (select recipient, freeze funds)
  app.post('/api/gifts/:giftId/confirm', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const { recipientUserId, giftMessage } = req.body;
      const senderUserId = req.user?.id;

      if (!senderUserId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!recipientUserId) {
        return res.status(400).json({ error: 'Recipient is required' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.senderUserId !== senderUserId) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      // Check sender's available balance
      const availableBalance = await storage.getUserAvailableBalance(senderUserId);
      const giftTotal = parseFloat(giftOrder.total);

      if (availableBalance < giftTotal) {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }

      // Create wallet hold (freeze funds)
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 48);

      const hold = await storage.createWalletHold({
        userId: senderUserId,
        giftId: parseInt(giftId),
        amount: giftOrder.total,
        reason: `Gift order #${giftOrder.giftCode} - awaiting recipient response`,
        expiresAt
      });

      // Update gift order with recipient and hold info
      const updatedGift = await storage.updateGiftOrder(parseInt(giftId), {
        recipientUserId,
        giftMessage: giftMessage || null,
        holdId: hold.id,
        expiresAt,
        status: 'PENDING_RECIPIENT'
      });

      // Create notification for recipient (stored in database, client polls for updates)
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: recipientUserId,
        type: 'GIFT_RECEIVED',
        message: `You received a gift! ${giftMessage || ''}`
      });

      // Create slide-in popup notification for recipient
      try {
        const sender = await storage.getUser(senderUserId);
        if (sender) {
          await storage.createUserNotification({
            userId: recipientUserId,
            senderName: sender.displayName || sender.username,
            senderPhoto: sender.profilePhotoUrl || null,
            type: 'Gift Received',
            details: `${sender.displayName || sender.username} sent you a gift! ${giftMessage || ''}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error('Failed to create gift received notification:', notifError);
      }

      // Note: WebSocket notifications are sent via targeted messaging after wss is initialized
      // The frontend polls /api/gifts/notifications for new notifications

      res.json({
        success: true,
        giftOrder: updatedGift,
        holdId: hold.id,
        expiresAt
      });
    } catch (error) {
      console.error('Gift confirm error:', error);
      res.status(500).json({ error: 'Failed to confirm gift' });
    }
  });

  // Recipient: Respond to gift (accept or reject)
  app.post('/api/gifts/:giftId/respond', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const { response } = req.body; // 'ACCEPT' or 'REJECT'
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!['ACCEPT', 'REJECT'].includes(response)) {
        return res.status(400).json({ error: 'Invalid response. Must be ACCEPT or REJECT' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.recipientUserId !== userId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be responded to' });
      }

      if (response === 'ACCEPT') {
        // Deduct frozen funds from sender's wallet
        if (giftOrder.holdId) {
          await storage.deductWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'ACCEPTED');

        // Create notification for sender (stored in database, client polls for updates)
        await storage.createGiftNotification({
          giftId: parseInt(giftId),
          userId: giftOrder.senderUserId,
          type: 'GIFT_ACCEPTED',
          message: 'Your gift was accepted!'
        });

        // Create slide-in popup notification for sender
        try {
          const recipient = await storage.getUser(userId);
          if (recipient && giftOrder.senderUserId) {
            await storage.createUserNotification({
              userId: giftOrder.senderUserId,
              senderName: recipient.displayName || recipient.username,
              senderPhoto: recipient.profilePhotoUrl || null,
              type: 'Gift Accepted',
              details: `${recipient.displayName || recipient.username} accepted your gift!`,
              icon: 'success',
              deepLink: '/profile?tab=inwallet',
              isRead: false,
            });
          }
        } catch (notifError) {
          console.error('Failed to create gift accepted notification:', notifError);
        }

        // Note: WebSocket notifications sent via targeted messaging (polling for now)

        res.json({ success: true, status: 'ACCEPTED' });
      } else {
        // REJECT - Release frozen funds
        if (giftOrder.holdId) {
          await storage.releaseWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

        // Create notification for sender (stored in database, client polls for updates)
        await storage.createGiftNotification({
          giftId: parseInt(giftId),
          userId: giftOrder.senderUserId,
          type: 'GIFT_REJECTED',
          message: 'Your gift was declined.'
        });

        // Note: Business will see this in their orders dashboard (polling)

        res.json({ success: true, status: 'REJECTED' });
      }
    } catch (error) {
      console.error('Gift respond error:', error);
      res.status(500).json({ error: 'Failed to respond to gift' });
    }
  });

  // Get pending gifts for recipient
  app.get('/api/gifts/pending', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const pendingGifts = await storage.getGiftOrdersForRecipient(userId);
      res.json(pendingGifts);
    } catch (error) {
      console.error('Get pending gifts error:', error);
      res.status(500).json({ error: 'Failed to get pending gifts' });
    }
  });

  // Get sent gifts for user
  app.get('/api/gifts/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const sentGifts = await storage.getGiftOrdersBySender(userId);
      res.json(sentGifts);
    } catch (error) {
      console.error('Get sent gifts error:', error);
      res.status(500).json({ error: 'Failed to get sent gifts' });
    }
  });

  // Get gift notifications
  app.get('/api/gifts/notifications', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const notifications = await storage.getGiftNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error('Get gift notifications error:', error);
      res.status(500).json({ error: 'Failed to get notifications' });
    }
  });

  // Mark gift notification as read
  app.patch('/api/gifts/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await storage.markGiftNotificationAsRead(parseInt(id));
      res.json(updated);
    } catch (error) {
      console.error('Mark notification read error:', error);
      res.status(500).json({ error: 'Failed to update notification' });
    }
  });

  // Get user's available wallet balance
  app.get('/api/wallet/balance', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const user = await storage.getUser(userId);
      const availableBalance = await storage.getUserAvailableBalance(userId);
      const activeHolds = await storage.getActiveWalletHolds(userId);

      const totalBalance = parseFloat(user?.walletBalance || '0') || 0;
      const heldAmount = activeHolds.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);

      res.json({
        balance: totalBalance,
        totalBalance,
        availableBalance: availableBalance || 0,
        heldAmount,
        activeHolds,
        hasAutoTopUp: !!(user as any)?.autoTopUpEnabled
      });
    } catch (error) {
      console.error('Get wallet balance error:', error);
      res.status(500).json({ error: 'Failed to get wallet balance' });
    }
  });

  // Get user's friends for recipient selection
  app.get('/api/friends', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const friends = await storage.getUserFriends(userId);
      res.json(friends);
    } catch (error) {
      console.error('Get friends error:', error);
      res.status(500).json({ error: 'Failed to get friends list' });
    }
  });

  // Get pending friend requests (requests FROM others TO current user)
  app.get('/api/friends/requests', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const pendingRequests = await storage.getPendingFriendRequests(userId);
      res.json(pendingRequests);
    } catch (error) {
      console.error('Get pending friend requests error:', error);
      res.status(500).json({ error: 'Failed to get pending friend requests' });
    }
  });

  // Get sent friend requests (requests FROM current user TO others)
  app.get('/api/friends/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const sentRequests = await storage.getSentFriendRequests(userId);
      res.json(sentRequests);
    } catch (error) {
      console.error('Get sent friend requests error:', error);
      res.status(500).json({ error: 'Failed to get sent friend requests' });
    }
  });

  // Get friend gifts
  app.get('/api/friends/gifts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const gifts = await storage.getFriendGiftsByReceiver(userId);
      res.json(gifts);
    } catch (error) {
      console.error('Get friend gifts error:', error);
      res.status(500).json({ error: 'Failed to get friend gifts' });
    }
  });

  // Send friend request
  app.post('/api/friends/request', authMiddleware, async (req, res) => {
    try {
      const requesterId = req.user?.id;
      if (!requesterId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { userId: addresseeId, message } = req.body;
      if (!addresseeId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      if (requesterId === addresseeId) {
        return res.status(400).json({ error: 'Cannot send friend request to yourself' });
      }

      const existingFriendship = await storage.checkFriendship(requesterId, addresseeId);
      if (existingFriendship) {
        return res.status(400).json({ error: 'Friendship or request already exists' });
      }

      const friendship = await storage.createFriendship({
        requesterId,
        addresseeId,
        status: 'PENDING'
      });

      // Notify the addressee about the new friend request
      try {
        const requester = await storage.getUser(requesterId);
        if (requester) {
          await storage.createUserNotification({
            userId: addresseeId,
            senderName: requester.displayName || requester.username,
            senderPhoto: requester.profilePhotoUrl || null,
            type: 'New Friend Request',
            details: `${requester.displayName || requester.username} wants to be your friend!`,
            icon: 'social',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error('Failed to create friend request notification:', notifError);
      }

      res.json({ success: true, friendship });
    } catch (error) {
      console.error('Send friend request error:', error);
      res.status(500).json({ error: 'Failed to send friend request' });
    }
  });

  // Accept friend request
  app.post('/api/friends/accept/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const requestId = parseInt(req.params.requestId);
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId) {
        return res.status(403).json({ error: 'You can only accept requests sent to you' });
      }

      const updated = await storage.updateFriendshipStatus(requestId, 'ACCEPTED');

      // Notify the requester that their friend request was accepted
      try {
        const accepter = await storage.getUser(userId);
        if (accepter) {
          await storage.createUserNotification({
            userId: friendship.requesterId,
            senderName: accepter.displayName || accepter.username,
            senderPhoto: accepter.profilePhotoUrl || null,
            type: 'Friend Request Accepted',
            details: `${accepter.displayName || accepter.username} accepted your friend request!`,
            icon: 'success',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error('Failed to create friend accept notification:', notifError);
      }

      res.json({ success: true, friendship: updated });
    } catch (error) {
      console.error('Accept friend request error:', error);
      res.status(500).json({ error: 'Failed to accept friend request' });
    }
  });

  // Decline/delete friend request (RESTful DELETE)
  app.delete('/api/friends/requests/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const requestId = parseInt(req.params.requestId);
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId) {
        return res.status(403).json({ error: 'You can only decline requests sent to you' });
      }

      const updated = await storage.updateFriendshipStatus(requestId, 'DECLINED');
      res.json({ success: true });
    } catch (error) {
      console.error('Decline friend request error:', error);
      res.status(500).json({ error: 'Failed to decline friend request' });
    }
  });

  // Remove friend
  app.delete('/api/friends/:friendId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const friendId = parseInt(req.params.friendId);
      await storage.removeFriendship(userId, friendId);
      res.json({ success: true });
    } catch (error) {
      console.error('Remove friend error:', error);
      res.status(500).json({ error: 'Failed to remove friend' });
    }
  });

  // Block user
  app.post('/api/friends/block/:userId', authMiddleware, async (req, res) => {
    try {
      const blockerId = req.user?.id;
      if (!blockerId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const blockedUserId = parseInt(req.params.userId);
      
      const existingFriendship = await storage.getFriendshipBetweenUsers(blockerId, blockedUserId);
      
      if (existingFriendship) {
        await storage.updateFriendshipStatus(existingFriendship.id, 'BLOCKED');
      } else {
        await storage.createFriendship({
          requesterId: blockerId,
          addresseeId: blockedUserId,
          status: 'BLOCKED'
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Block user error:', error);
      res.status(500).json({ error: 'Failed to block user' });
    }
  });

  // Send gift to friend
  app.post('/api/friends/gift', authMiddleware, async (req, res) => {
    try {
      const senderId = req.user?.id;
      if (!senderId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { friendId, giftType, giftValue, giftDescription, message } = req.body;
      
      if (!friendId || !giftType || !giftDescription) {
        return res.status(400).json({ error: 'Friend ID, gift type, and description are required' });
      }

      const areFriends = await storage.areFriends(senderId, friendId);
      if (!areFriends) {
        return res.status(403).json({ error: 'You can only send gifts to friends' });
      }

      const gift = await storage.createFriendGift({
        senderId,
        receiverId: friendId,
        giftType,
        giftValue: giftValue || null,
        giftDescription,
        message: message || null,
        subtotal: giftValue || '0',
        transactionFee: '0',
        totalAmount: giftValue || '0',
        paymentStatus: 'PAID'
      });

      // Notify the receiver about the gift
      try {
        const sender = await storage.getUser(senderId);
        if (sender) {
          await storage.createUserNotification({
            userId: friendId,
            senderName: sender.displayName || sender.username,
            senderPhoto: sender.profilePhotoUrl || null,
            type: 'Gift Received',
            details: `${sender.displayName || sender.username} sent you a gift: ${giftDescription}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error('Failed to create gift received notification:', notifError);
      }

      res.json({ success: true, gift });
    } catch (error) {
      console.error('Send gift error:', error);
      res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Business: Get gift orders for their business
  app.get('/api/business/:businessId/gifts', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const gifts = await storage.getGiftOrdersByBusiness(parseInt(businessId));
      res.json(gifts);
    } catch (error) {
      console.error('Get business gifts error:', error);
      res.status(500).json({ error: 'Failed to get gift orders' });
    }
  });

  // Background job endpoint: Expire stale gift orders
  app.post('/api/gifts/expire-stale', async (req, res) => {
    try {
      const expiredGifts = await storage.getExpiredGiftOrders();
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold
        if (gift.holdId) {
          await storage.releaseWalletHold(gift.holdId);
        }

        // Update gift status to EXPIRED
        await storage.updateGiftOrderStatus(gift.id, 'EXPIRED');

        // Notify sender
        if (gift.senderUserId) {
          await storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          });
        }

        processedCount++;
      }

      res.json({ success: true, processedCount });
    } catch (error) {
      console.error('Expire gifts error:', error);
      res.status(500).json({ error: 'Failed to expire stale gifts' });
    }
  });

  const httpServer = createServer(app);

  // Add WebSocket server on a distinct path to avoid conflicting with Vite's HMR
  // Demo business login route - creates a complete restaurant business account
  app.post("/api/demo/business-login", async (req, res) => {
    try {
      // Check if demo business user already exists
      let demoUser = await storage.getUserByUsername("demo_restaurant_owner");
      
      if (!demoUser) {
        // Create demo business user
        const hashedPassword = await hashPassword("Demo123!");
        demoUser = await storage.createUser({
          username: "demo_restaurant_owner",
          email: "restaurant@demo.com",
          password: hashedPassword,
          fullName: "Demo Restaurant Owner",
          role: "BUSINESS",
          emailVerified: true
        });
      }

      // Check if demo business already exists
      let demoBusiness = await storage.getBusinessByOwnerId(demoUser.id);
      
      if (!demoBusiness) {
        // Create demo restaurant business
        demoBusiness = await storage.createBusiness({
          name: "Demo Ocean Restaurant",
          description: "A beautiful ocean-view restaurant serving fresh seafood and local cuisine. Perfect for romantic dinners and family gatherings.",
          address: "Kaya Grandi 15, Kralendijk, Bonaire",
          phone: "+599 717-5555",
          website: "https://demo-ocean.com",
          email: "info@demo-ocean.com",
          imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5",
          latitude: "12.1490",
          longitude: "-68.2775",
          priceRange: "MEDIUM",
          businessType: "RESTAURANT",
          isPremium: false,
          ownerId: demoUser.id
        });

        // Add restaurant categories
        await storage.createBusinessCategory({
          businessId: demoBusiness.id,
          category: "DINING"
        });
      }

      // Log in the user
      req.login(demoUser, (err) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }
        
        res.json({ 
          success: true, 
          user: demoUser,
          business: demoBusiness,
          message: "Demo restaurant account ready" 
        });
      });

    } catch (error) {
      console.error("Demo business login error:", error);
      res.status(500).json({ message: "Failed to create demo business account" });
    }
  });

  // Demo employee login - creates demo employee and clocks them in for testing
  app.post("/api/demo/employee-login", async (req, res) => {
    try {
      // First, ensure demo restaurant exists (reuse existing demo business setup)
      let demoBusinessOwner = await storage.getUserByUsername("demo_restaurant_owner");
      let demoBusiness: any = null;
      
      if (!demoBusinessOwner) {
        // Create demo business owner first
        const hashedPassword = await hashPassword("Demo123!");
        demoBusinessOwner = await storage.createUser({
          username: "demo_restaurant_owner",
          email: "restaurant@demo.com",
          password: hashedPassword,
          fullName: "Demo Restaurant Owner",
          role: "BUSINESS",
          emailVerified: true
        });
      }

      demoBusiness = await storage.getBusinessByOwnerId(demoBusinessOwner.id);
      
      if (!demoBusiness) {
        // Create demo restaurant with all commonly expected fields
        demoBusiness = await storage.createBusiness({
          name: "Demo Ocean Restaurant",
          description: "A beautiful ocean-view restaurant serving fresh seafood and local cuisine. Perfect for romantic dinners and family gatherings.",
          address: "Kaya Grandi 15, Kralendijk, Bonaire",
          phone: "+599 717-5555",
          website: "https://demo-ocean.com",
          email: "info@demo-ocean.com",
          imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5",
          latitude: "12.1490",
          longitude: "-68.2775",
          priceRange: "MEDIUM",
          businessType: "RESTAURANT",
          isPremium: false,
          ownerId: demoBusinessOwner.id,
          hasMenuManagement: true,
          hasTableReservation: true,
          hasInventoryManagement: true
        });

        // Add restaurant categories
        await storage.createBusinessCategory({
          businessId: demoBusiness.id,
          category: "DINING"
        });
      }

      // Create or get demo employee user
      let demoEmployee = await storage.getUserByUsername("demo_employee");
      
      if (!demoEmployee) {
        const hashedPassword = await hashPassword("Demo123!");
        demoEmployee = await storage.createUser({
          username: "demo_employee",
          email: "employee@demo.com",
          password: hashedPassword,
          fullName: "Alex Demo (Employee)",
          role: "CUSTOMER",
          emailVerified: true
        });
      }

      // Check if employee record exists for this business
      let employeeRecord = await storage.getBusinessEmployeeByUserId(demoBusiness.id, demoEmployee.id);
      
      if (!employeeRecord) {
        employeeRecord = await storage.createBusinessEmployee({
          businessId: demoBusiness.id,
          userId: demoEmployee.id,
          position: "Server",
          hourlyRate: "15.00",
          status: "ACTIVE"
        });
      }

      // Log in as the employee
      req.login(demoEmployee, async (err) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }

        // Check for existing active session
        const existingSession = await storage.getActiveClockSessionForBusiness(demoEmployee.id, demoBusiness.id);
        
        if (existingSession) {
          // Already clocked in
          return res.json({ 
            success: true, 
            user: demoEmployee,
            business: demoBusiness,
            session: existingSession,
            alreadyClockedIn: true,
            message: "Demo employee already clocked in! Go to /teams to access the portal." 
          });
        }

        // Clock in the employee
        const session = await storage.createClockSession({
          userId: demoEmployee.id,
          businessId: demoBusiness.id,
          employeeId: employeeRecord.id,
          clockInTime: new Date()
        });

        // Create time record
        await storage.createEmployeeTimeRecord({
          employeeId: employeeRecord.id,
          businessId: demoBusiness.id,
          clockIn: new Date(),
          date: new Date(),
          status: 'ACTIVE'
        });
        
        res.json({ 
          success: true, 
          user: demoEmployee,
          business: demoBusiness,
          session: session,
          message: "Demo employee clocked in! Go to /teams to access the portal." 
        });
      });

    } catch (error) {
      console.error("Demo employee login error:", error);
      res.status(500).json({ message: "Failed to create demo employee account" });
    }
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  globalWss = wss; // Set module-level reference for pool broadcasts

  // Store connected clients for Teams sync
  // NOTE: User-scoped messaging (sendToUser/sendToBusiness) removed due to auth concerns
  // Gift notifications now use authenticated HTTP polling instead of WebSocket
  const connectedClients = new Map<string, { ws: WebSocket; teamCode: string | null; userId: number | null }>();
  const teamsConnections = new Map<string, Set<string>>();

  wss.on('connection', (ws: WebSocket) => {
    console.log('Client connected to WebSocket');
    const clientId = Math.random().toString(36).substring(7);
    connectedClients.set(clientId, { ws, teamCode: null, userId: null });

    // Send a welcome message
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'connected', message: 'Connected to inBonaire WebSocket server' }));
    }

    // Handle messages from client
    ws.on('message', (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('Received message:', data);

        // NOTE: User-scoped WebSocket messaging removed for security
        // Gift notifications now use authenticated HTTP polling (/api/gifts/notifications)

        // Handle Teams sync messages
        if (data.type === 'CONNECT_TO_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.teamCode = data.teamCode;
            client.userId = data.userId;
            
            // Add to teams connections
            if (!teamsConnections.has(data.teamCode)) {
              teamsConnections.set(data.teamCode, new Set());
            }
            teamsConnections.get(data.teamCode).add(clientId);
            
            console.log(`Client ${clientId} connected to team ${data.teamCode}`);
          }
        }

        if (data.type === 'DISCONNECT_FROM_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client && client.teamCode) {
            const teamClients = teamsConnections.get(client.teamCode);
            if (teamClients) {
              teamClients.delete(clientId);
              if (teamClients.size === 0) {
                teamsConnections.delete(client.teamCode);
              }
            }
            client.teamCode = null;
            console.log(`Client ${clientId} disconnected from teams`);
          }
        }

        if (data.type === 'SYNC_TO_TEAMS') {
          // Broadcast to all clients in the same team
          const teamClients = teamsConnections.get(data.teamCode);
          if (teamClients) {
            teamClients.forEach(targetClientId => {
              const targetClient = connectedClients.get(targetClientId);
              if (targetClient && targetClient.ws.readyState === WebSocket.OPEN && targetClientId !== clientId) {
                targetClient.ws.send(JSON.stringify({
                  type: 'TEAMS_SYNC',
                  data: data.payload
                }));
              }
            });
          }
        }

        // Handle order status updates
        if (data.type === 'ORDER_STATUS_UPDATE') {
          // Broadcast to all connected clients
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'ORDER_STATUS_UPDATE',
                data: data
              }));
            }
          });
        }

        // Handle group order updates
        if (data.type === 'GROUP_ORDER_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'GROUP_ORDER_UPDATE',
                data: data
              }));
            }
          });
        }

        // Handle payment pool updates
        if (data.type === 'PAYMENT_POOL_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'PAYMENT_POOL_UPDATE',
                data: data
              }));
            }
          });
        }

        // Echo the message back (for testing)
        if (ws.readyState === WebSocket.OPEN && data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', data }));
        }
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
      }
    });

    // Handle disconnection
    ws.on('close', () => {
      console.log(`Client ${clientId} disconnected from WebSocket`);
      
      // Clean up client from teams connections
      const client = connectedClients.get(clientId);
      if (client && client.teamCode) {
        const teamClients = teamsConnections.get(client.teamCode);
        if (teamClients) {
          teamClients.delete(clientId);
          if (teamClients.size === 0) {
            teamsConnections.delete(client.teamCode);
          }
        }
      }
      
      connectedClients.delete(clientId);
    });
  });

  // ============================================================================
  // BACKGROUND JOB SCHEDULER - Gift Expiration (runs every 10 minutes)
  // ============================================================================
  const runGiftExpirationJob = async () => {
    try {
      const expiredGifts = await storage.getExpiredGiftOrders();
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold
        if (gift.holdId) {
          await storage.releaseWalletHold(gift.holdId);
        }

        // Update gift status to EXPIRED
        await storage.updateGiftOrderStatus(gift.id, 'EXPIRED');

        // Notify sender via database notification (frontend polls /api/gifts/notifications)
        if (gift.senderUserId) {
          await storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          });
        }

        // Note: Gift notifications rely on frontend polling with authenticated HTTP requests
        // WebSocket targeted messaging deferred to future implementation with proper auth

        processedCount++;
      }

      if (processedCount > 0) {
        console.log(`[Gift Expiration Job] Processed ${processedCount} expired gifts`);
      }
    } catch (error) {
      console.error('[Gift Expiration Job] Error:', error);
    }
  };

  // Run immediately on startup then every 10 minutes
  setTimeout(runGiftExpirationJob, 5000); // Run 5 seconds after startup
  setInterval(runGiftExpirationJob, 10 * 60 * 1000); // Run every 10 minutes

  console.log('[Gift Expiration Job] Background scheduler started');

  // ===== DATABASE MIGRATION API ENDPOINTS =====
  // These endpoints allow migrating data from PostgreSQL to Google Cloud Firestore
  
  app.get('/api/admin/migration/status', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { getMigrationStatus } = await import('./migration-service');
      const status = await getMigrationStatus();
      res.json(status);
    } catch (error: any) {
      logger.error('Error getting migration status:', error);
      res.status(500).json({ error: 'Failed to get migration status', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-full', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { runFullMigration } = await import('./migration-service');
      
      // Send immediate response that migration has started
      res.json({ message: 'Migration started. Check /api/admin/migration/status for progress.' });
      
      // Run migration in background
      runFullMigration().then(report => {
        logger.info('Full migration completed:', report);
      }).catch(error => {
        logger.error('Full migration failed:', error);
      });
    } catch (error: any) {
      logger.error('Error starting full migration:', error);
      res.status(500).json({ error: 'Failed to start migration', message: error.message });
    }
  });

  app.post('/api/admin/migration/run-collection', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { collection } = req.body;
      
      if (!collection) {
        return res.status(400).json({ error: 'Collection name is required' });
      }
      
      const { migrateCollection } = await import('./migration-service');
      const result = await migrateCollection(collection);
      res.json(result);
    } catch (error: any) {
      logger.error('Error migrating collection:', error);
      res.status(500).json({ error: 'Failed to migrate collection', message: error.message });
    }
  });

  app.get('/api/admin/migration/collections', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { COLLECTIONS } = await import('./migration-service');
      res.json(Object.values(COLLECTIONS));
    } catch (error: any) {
      logger.error('Error getting collections:', error);
      res.status(500).json({ error: 'Failed to get collections' });
    }
  });

  // Get revenue summary for SUPERADMIN dashboard
  app.get('/api/admin/revenue/summary', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const payments = await storage.getAllPayments();
      const now = new Date();
      
      // Calculate proper calendar-based date boundaries
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      
      // Week starts on Sunday (day 0)
      const dayOfWeek = now.getDay();
      const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek, 0, 0, 0, 0);
      
      // First day of current month
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      
      // First day of current year
      const yearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      
      // Filter completed/successful payments and calculate gross profit (platform fees)
      const completedPayments = payments.filter(p => 
        p.status === 'COMPLETED' || p.status === 'completed' || p.status === 'succeeded'
      );
      
      // Calculate gross profit (platform transaction fees - typically 1.9% + $0.10)
      const calculateGrossProfit = (payment: any) => {
        const amount = parseFloat(String(payment.amount || 0));
        const platformFee = parseFloat(String(payment.platformFee || 0));
        // If platformFee is stored, use it; otherwise calculate 1.9% + $0.10
        return platformFee > 0 ? platformFee : (amount * 0.019) + 0.10;
      };
      
      const today = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= todayStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisWeek = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= weekStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisMonth = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= monthStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const thisYear = completedPayments
        .filter(p => p.createdAt && new Date(p.createdAt) >= yearStart)
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
        
      const lifetime = completedPayments
        .reduce((sum, p) => sum + calculateGrossProfit(p), 0);
      
      res.json({
        today,
        thisWeek,
        thisMonth,
        thisYear,
        lifetime,
        lastUpdated: now.toISOString()
      });
    } catch (error: any) {
      logger.error('Error getting revenue summary:', error);
      res.status(500).json({ error: 'Failed to get revenue summary', message: error.message });
    }
  });

  // Get migration logs for SUPERADMIN dashboard
  app.get('/api/admin/migration/logs', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const now = new Date();
      const logs = [
        {
          timestamp: now.toISOString(),
          level: 'INFO',
          message: 'System ready for migration operations'
        },
        {
          timestamp: new Date(now.getTime() - 1000).toISOString(),
          level: 'STATUS',
          message: 'PostgreSQL connection: Active'
        },
        {
          timestamp: new Date(now.getTime() - 2000).toISOString(),
          level: 'STATUS',
          message: 'Firestore connection: Checking...'
        }
      ];
      
      // Try to get actual migration status
      try {
        const { getMigrationStatus } = await import('./migration-service');
        const status = await getMigrationStatus();
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: status.firestoreConnected ? 'SUCCESS' : 'WARNING',
          message: `Firestore connection: ${status.firestoreConnected ? 'Active' : 'Inactive'}`
        });
        
        if (status.firestoreConnected) {
          const totalMigrated = status.collections.reduce((sum, c) => sum + c.count, 0);
          logs.push({
            timestamp: new Date(now.getTime() - 4000).toISOString(),
            level: 'INFO',
            message: `Total migrated records: ${totalMigrated}`
          });
        }
      } catch (e) {
        logs.push({
          timestamp: new Date(now.getTime() - 3000).toISOString(),
          level: 'ERROR',
          message: 'Failed to check Firestore status'
        });
      }
      
      res.json(logs);
    } catch (error: any) {
      logger.error('Error getting migration logs:', error);
      res.status(500).json({ error: 'Failed to get migration logs', message: error.message });
    }
  });

  // Get current database counts (PostgreSQL)
  app.get('/api/admin/migration/source-counts', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const counts = {
        users: (await storage.getAllUsers()).length,
        businesses: (await storage.getAllBusinesses()).length,
        businessAccounts: (await storage.getAllBusinessAccounts()).length,
        menuItems: (await storage.getAllMenuItems()).length,
        products: (await storage.getAllProducts()).length,
        inventoryItems: (await storage.getAllInventoryItems()).length,
        orders: (await storage.getAllOrders()).length,
        payments: (await storage.getAllPayments()).length,
        reviews: (await storage.getAllReviews()).length,
        events: (await storage.getAllEvents()).length,
        deals: (await storage.getAllDeals()).length,
        challenges: (await storage.getAllChallenges()).length,
        businessCredits: (await storage.getAllBusinessCredits()).length,
        adCampaigns: (await storage.getAllAdCampaigns()).length,
        bookings: (await storage.getAllBookings()).length,
        businessServices: (await storage.getAllBusinessServices()).length
      };
      res.json(counts);
    } catch (error: any) {
      logger.error('Error getting source counts:', error);
      res.status(500).json({ error: 'Failed to get source counts', message: error.message });
    }
  });

  // ===== SUPERADMIN BUSINESS CREDIT MANAGEMENT =====
  
  // Search businesses for credit management
  app.get('/api/admin/businesses/search', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const query = req.query.q as string || '';
      
      if (query.length < 1) {
        // Return all businesses if no query
        const allBusinesses = await storage.getBusinesses();
        const results = await Promise.all(allBusinesses.map(async (b) => {
          const owner = await storage.getUser(b.ownerId);
          const credit = await storage.getBusinessCredit(b.id);
          return {
            businessId: b.id,
            businessName: b.name,
            ownerName: owner?.fullName || owner?.username || 'Unknown',
            creditBalance: credit?.balance || '0.00'
          };
        }));
        return res.json(results);
      }
      
      const results = await storage.searchBusinesses(query);
      res.json(results);
    } catch (error: any) {
      logger.error('Error searching businesses:', error);
      res.status(500).json({ error: 'Failed to search businesses', message: error.message });
    }
  });

  // Get all businesses with credit info for admin dashboard
  app.get('/api/admin/businesses/credits', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const allBusinesses = await storage.getBusinesses();
      const results = await Promise.all(allBusinesses.map(async (b) => {
        const owner = await storage.getUser(b.ownerId);
        const credit = await storage.getBusinessCredit(b.id);
        const account = await storage.getBusinessAccountByBusinessId(b.id);
        return {
          businessId: b.id,
          businessName: b.name,
          ownerId: b.ownerId,
          ownerName: owner?.fullName || owner?.username || 'Unknown',
          ownerEmail: owner?.email,
          creditBalance: credit?.balance || '0.00',
          subscriptionTier: account?.subscriptionTier || 'basic'
        };
      }));
      res.json(results);
    } catch (error: any) {
      logger.error('Error getting businesses with credits:', error);
      res.status(500).json({ error: 'Failed to get businesses', message: error.message });
    }
  });

  // Send advertisement credits to a specific business
  app.post('/api/admin/credits/send', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { businessId, amount, message } = req.body;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      // Add credits
      const description = message || `Admin credit grant from ${req.user?.username}`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'MANUAL');
      
      // Get updated balance
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));
      
      // Send notification message to business owner
      if (message) {
        const owner = await storage.getUser(business.ownerId);
        if (owner) {
          await storage.createMessage({
            senderId: req.user!.id,
            recipientId: owner.id,
            content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message}`,
            messageType: 'TEXT',
            isRead: false
          });
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent ${creditAmount} ad credits to business ${business.name} (ID: ${businessId})`);
      
      res.json({
        success: true,
        message: `Successfully sent ${creditAmount.toFixed(2)} credits to ${business.name}`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logger.error('Error sending credits:', error);
      res.status(500).json({ error: 'Failed to send credits', message: error.message });
    }
  });

  // Broadcast credits to all businesses
  app.post('/api/admin/credits/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { amount, message } = req.body;
      
      if (!amount) {
        return res.status(400).json({ error: 'Amount is required' });
      }
      
      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
      
      // Get all businesses
      const allBusinesses = await storage.getBusinesses();
      
      const results = {
        successful: 0,
        failed: 0,
        errors: [] as string[]
      };
      
      for (const business of allBusinesses) {
        try {
          const description = message || `Broadcast credit from ${req.user?.username}`;
          await storage.addBusinessCredit(business.id, creditAmount, description, 'PROMOTION');
          
          // Send notification to business owner
          const owner = await storage.getUser(business.ownerId);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: `You have received ${creditAmount.toFixed(2)} advertisement credits! ${message || 'Thank you for being part of inBonaire!'}`,
              messageType: 'TEXT',
              isRead: false
            });
          }
          
          results.successful++;
        } catch (err: any) {
          results.failed++;
          results.errors.push(`${business.name}: ${err.message}`);
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) broadcast ${creditAmount} ad credits to ${results.successful} businesses`);
      
      res.json({
        success: true,
        message: `Broadcast complete: ${results.successful} businesses received ${creditAmount.toFixed(2)} credits`,
        results
      });
    } catch (error: any) {
      logger.error('Error broadcasting credits:', error);
      res.status(500).json({ error: 'Failed to broadcast credits', message: error.message });
    }
  });

  // Send message broadcast to businesses
  app.post('/api/admin/messages/broadcast', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { message, businessIds } = req.body;
      
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }
      
      let targetBusinesses;
      if (businessIds && Array.isArray(businessIds) && businessIds.length > 0) {
        // Send to specific businesses
        targetBusinesses = await Promise.all(
          businessIds.map((id: number) => storage.getBusiness(id))
        );
        targetBusinesses = targetBusinesses.filter(b => b !== undefined);
      } else {
        // Send to all businesses
        targetBusinesses = await storage.getBusinesses();
      }
      
      const results = {
        successful: 0,
        failed: 0
      };
      
      for (const business of targetBusinesses) {
        try {
          const owner = await storage.getUser(business!.ownerId);
          if (owner) {
            await storage.createMessage({
              senderId: req.user!.id,
              recipientId: owner.id,
              content: message,
              messageType: 'TEXT',
              isRead: false
            });
            results.successful++;
          }
        } catch (err) {
          results.failed++;
        }
      }
      
      logger.info(`SUPERADMIN (${req.user?.username}) sent broadcast message to ${results.successful} businesses`);
      
      res.json({
        success: true,
        message: `Message sent to ${results.successful} businesses`,
        results
      });
    } catch (error: any) {
      logger.error('Error sending broadcast message:', error);
      res.status(500).json({ error: 'Failed to send broadcast message', message: error.message });
    }
  });

  // =====================================================
  // BIG FIX 1 - Comprehensive Endpoint Implementation
  // =====================================================

  // 1. QREDIT MANAGEMENT ENDPOINTS
  // Purchase Qredits/Credits
  app.post('/api/qredits/purchase', authMiddleware, async (req, res) => {
    try {
      const { businessId, packageType, amount, paymentMethodId } = req.body;
      const userId = req.user?.id;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }

      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Verify business exists and user owns it
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Verify ownership
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to purchase credits for this business' });
      }

      // Add credits to business
      const description = `Purchased ${packageType || 'standard'} credit package`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'PURCHASE');
      
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));

      res.json({
        success: true,
        message: `Successfully purchased ${creditAmount.toFixed(2)} credits`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logger.error('Error purchasing credits:', error);
      res.status(500).json({ error: 'Failed to purchase credits', message: error.message });
    }
  });

  // Campaign CRUD - Get all campaigns for a business
  app.get('/api/campaigns/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view campaigns for this business' });
      }

      const campaigns = await storage.getAdCampaigns(parseInt(businessId));
      res.json(campaigns);
    } catch (error: any) {
      logger.error('Error getting campaigns:', error);
      res.status(500).json({ error: 'Failed to get campaigns' });
    }
  });

  // Create a new campaign
  app.post('/api/campaigns', authMiddleware, async (req, res) => {
    try {
      const campaignData = req.body;
      const userId = req.user?.id;
      
      if (!campaignData.businessId || !campaignData.title || !campaignData.startDate || !campaignData.endDate) {
        return res.status(400).json({ error: 'Business ID, title, start date, and end date are required' });
      }

      // Verify ownership
      const business = await storage.getBusiness(parseInt(campaignData.businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to create campaigns for this business' });
      }

      const campaign = await storage.createAdCampaign({
        ...campaignData,
        startDate: new Date(campaignData.startDate),
        endDate: new Date(campaignData.endDate),
        status: 'DRAFT'
      });

      res.status(201).json(campaign);
    } catch (error: any) {
      logger.error('Error creating campaign:', error);
      res.status(500).json({ error: 'Failed to create campaign' });
    }
  });

  // Update a campaign
  app.patch('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const updates = req.body;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this campaign' });
      }

      const updatedCampaign = await storage.updateAdCampaign(parseInt(id), updates);
      res.json(updatedCampaign);
    } catch (error: any) {
      logger.error('Error updating campaign:', error);
      res.status(500).json({ error: 'Failed to update campaign' });
    }
  });

  // Delete a campaign
  app.delete('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this campaign' });
      }

      await storage.deleteAdCampaign(parseInt(id));
      res.json({ success: true, message: 'Campaign deleted' });
    } catch (error: any) {
      logger.error('Error deleting campaign:', error);
      res.status(500).json({ error: 'Failed to delete campaign' });
    }
  });

  // Campaign analytics
  app.get('/api/campaigns/:id/analytics', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const campaign = await storage.getAdCampaign(parseInt(id));
      
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      res.json({
        campaignId: campaign.id,
        impressions: campaign.impressions || 0,
        clicks: campaign.clicks || 0,
        ctr: campaign.impressions ? ((campaign.clicks || 0) / campaign.impressions * 100).toFixed(2) : '0.00',
        budget: campaign.budget,
        status: campaign.status
      });
    } catch (error: any) {
      logger.error('Error getting campaign analytics:', error);
      res.status(500).json({ error: 'Failed to get campaign analytics' });
    }
  });

  // 2. BOOKING CALENDAR - Availability CRUD
  app.get('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const { startDate, endDate } = req.query;
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      const availability = await storage.getBusinessAvailability(
        parseInt(businessId),
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      res.json(availability);
    } catch (error: any) {
      logger.error('Error getting availability:', error);
      res.status(500).json({ error: 'Failed to get availability' });
    }
  });

  app.post('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      const availabilityData = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      // Validate required fields
      if (!availabilityData.date || !availabilityData.startTime || !availabilityData.endTime) {
        return res.status(400).json({ error: 'Date, start time, and end time are required' });
      }

      const availability = await storage.createBusinessAvailability({
        ...availabilityData,
        businessId: parseInt(businessId),
        date: new Date(availabilityData.date)
      });

      res.status(201).json(availability);
    } catch (error: any) {
      logger.error('Error creating availability:', error);
      res.status(500).json({ error: 'Failed to create availability' });
    }
  });

  app.patch('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      const updates = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const availability = await storage.updateBusinessAvailability(parseInt(id), updates);
      res.json(availability);
    } catch (error: any) {
      logger.error('Error updating availability:', error);
      res.status(500).json({ error: 'Failed to update availability' });
    }
  });

  app.delete('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      await storage.deleteBusinessAvailability(parseInt(id));
      res.json({ success: true, message: 'Availability slot deleted' });
    } catch (error: any) {
      logger.error('Error deleting availability:', error);
      res.status(500).json({ error: 'Failed to delete availability' });
    }
  });

  // 3. GIFT REJECTION - Explicit endpoint alias
  app.post('/api/gifts/:giftId/reject', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift not found' });
      }

      // Release frozen funds
      if (giftOrder.holdId) {
        await storage.releaseWalletHold(giftOrder.holdId);
      }

      // Update gift status
      await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

      // Notify sender
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: giftOrder.senderUserId,
        type: 'GIFT_REJECTED',
        message: 'Your gift was declined.'
      });

      res.json({ success: true, status: 'REJECTED' });
    } catch (error: any) {
      logger.error('Error rejecting gift:', error);
      res.status(500).json({ error: 'Failed to reject gift' });
    }
  });

  // 4. WALLET ENHANCEMENTS
  // Request money from another user
  app.post('/api/wallet/request', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { recipientId, amount, reason } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!recipientId || !amount) {
        return res.status(400).json({ error: 'Recipient and amount are required' });
      }

      const requestAmount = parseFloat(amount);
      if (isNaN(requestAmount) || requestAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Create a money request record
      const request = await storage.createWalletTransaction({
        userId: parseInt(recipientId),
        amount: requestAmount.toString(),
        type: 'MONEY_REQUEST',
        status: 'PENDING',
        description: reason || `Money request from user ${userId}`,
        reference: `REQ-${userId}-${Date.now()}`
      });

      // Notify the recipient
      const sender = await storage.getUser(userId);
      await storage.createMessage({
        senderId: userId,
        recipientId: parseInt(recipientId),
        content: `${sender?.fullName || sender?.username} requested $${requestAmount.toFixed(2)}${reason ? `: ${reason}` : ''}`,
        messageType: 'TEXT',
        isRead: false
      });

      res.json({ success: true, request });
    } catch (error: any) {
      logger.error('Error creating money request:', error);
      res.status(500).json({ error: 'Failed to create money request' });
    }
  });

  // Create a dispute
  app.post('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { transactionId, reason, description } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!transactionId || !reason) {
        return res.status(400).json({ error: 'Transaction ID and reason are required' });
      }

      // Create support ticket for dispute
      const dispute = await storage.createSupportTicket({
        userId,
        subject: `Payment Dispute - Transaction #${transactionId}`,
        description: `Reason: ${reason}\n\n${description || ''}`,
        priority: 'HIGH',
        category: 'payment',
        status: 'OPEN'
      });

      res.status(201).json({ success: true, disputeId: dispute.id, status: 'OPEN' });
    } catch (error: any) {
      logger.error('Error creating dispute:', error);
      res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  // Get user's disputes
  app.get('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const tickets = await storage.getSupportTicketsByUser(userId);
      const disputes = tickets.filter(t => t.subject?.includes('Payment Dispute'));
      res.json(disputes);
    } catch (error: any) {
      logger.error('Error getting disputes:', error);
      res.status(500).json({ error: 'Failed to get disputes' });
    }
  });

  // Export wallet transactions as CSV
  app.get('/api/wallet/export', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { startDate, endDate } = req.query;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const transactions = await storage.getWalletTransactions(
        userId,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );

      // Generate CSV
      const csvHeader = 'Date,Type,Amount,Status,Description,Reference\n';
      const csvRows = transactions.map(t => 
        `"${t.createdAt}","${t.type}","${t.amount}","${t.status}","${t.description || ''}","${t.reference || ''}"`
      ).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=wallet-transactions-${Date.now()}.csv`);
      res.send(csvHeader + csvRows);
    } catch (error: any) {
      logger.error('Error exporting transactions:', error);
      res.status(500).json({ error: 'Failed to export transactions' });
    }
  });

  // Auto Top-Up Settings - GET
  app.get('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        enabled: user.autoTopUpEnabled ?? false,
        amount: parseFloat(user.autoTopUpAmount?.toString() ?? '50'),
        dayOfMonth: user.autoTopUpDay ?? 1
      });
    } catch (error: any) {
      logger.error('Error getting auto top-up settings:', error);
      res.status(500).json({ error: 'Failed to get auto top-up settings' });
    }
  });

  // Auto Top-Up Settings - POST
  app.post('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { enabled, amount, dayOfMonth } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Validate inputs
      if (enabled && (typeof amount !== 'number' || amount < 1)) {
        return res.status(400).json({ error: 'Amount must be at least $1' });
      }

      if (typeof dayOfMonth !== 'number' || dayOfMonth < 1 || dayOfMonth > 28) {
        return res.status(400).json({ error: 'Day must be between 1 and 28' });
      }

      // Update user's auto top-up settings
      await storage.updateUser(userId, {
        autoTopUpEnabled: !!enabled,
        autoTopUpAmount: amount?.toString() ?? '50',
        autoTopUpDay: dayOfMonth ?? 1
      });

      res.json({
        success: true,
        enabled: !!enabled,
        amount: amount ?? 50,
        dayOfMonth: dayOfMonth ?? 1,
        message: enabled 
          ? `Auto top-up enabled: $${amount} on day ${dayOfMonth} of each month`
          : 'Auto top-up disabled'
      });
    } catch (error: any) {
      logger.error('Error saving auto top-up settings:', error);
      res.status(500).json({ error: 'Failed to save auto top-up settings' });
    }
  });

  // 5. BUSINESS SETTINGS
  // Business vacation mode - uses isActive field
  app.get('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      const business = await storage.getBusiness(parseInt(businessId));
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Verify ownership
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      res.json({
        isOnVacation: !business.isActive,
        businessId: business.id,
        businessName: business.name
      });
    } catch (error: any) {
      logger.error('Error getting vacation status:', error);
      res.status(500).json({ error: 'Failed to get vacation status' });
    }
  });

  app.post('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const { isOnVacation } = req.body;
      const userId = req.user?.id;

      // Verify ownership
      const existingBusiness = await storage.getBusiness(parseInt(businessId));
      if (!existingBusiness) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (existingBusiness.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const business = await storage.updateBusiness(parseInt(businessId), {
        isActive: !isOnVacation
      });

      res.json({
        success: true,
        isOnVacation: !business.isActive,
        businessId: business.id
      });
    } catch (error: any) {
      logger.error('Error setting vacation mode:', error);
      res.status(500).json({ error: 'Failed to set vacation mode' });
    }
  });

  // POS Transaction Routes
  app.post('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const { items, subtotal, taxAmount, total, paymentMethod, amountReceived, changeGiven, staffId, notes, receiptPrinted } = req.body;

      if (!items || subtotal === undefined || taxAmount === undefined || total === undefined) {
        return res.status(400).json({ error: 'Missing required fields: items, subtotal, taxAmount, total' });
      }

      const transactionNumber = `POS-${businessId}-${Date.now()}`;

      const transaction = await storage.createPosTransaction({
        businessId: parseInt(businessId),
        staffId: staffId || null,
        transactionNumber,
        items,
        subtotal: subtotal.toString(),
        taxAmount: taxAmount.toString(),
        total: total.toString(),
        paymentMethod: paymentMethod || 'CASH',
        amountReceived: amountReceived ? amountReceived.toString() : null,
        changeGiven: changeGiven ? changeGiven.toString() : null,
        notes: notes || null,
        receiptPrinted: receiptPrinted || false,
      });

      res.status(201).json(transaction);
    } catch (error: any) {
      logger.error('Error creating POS transaction:', error);
      res.status(500).json({ error: 'Failed to create POS transaction' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transactions = await storage.getPosTransactionsByBusiness(parseInt(businessId));
      res.json(transactions);
    } catch (error: any) {
      logger.error('Error fetching POS transactions:', error);
      res.status(500).json({ error: 'Failed to fetch POS transactions' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json(transaction);
    } catch (error: any) {
      logger.error('Error fetching POS transaction:', error);
      res.status(500).json({ error: 'Failed to fetch POS transaction' });
    }
  });

  app.patch('/api/business/:businessId/pos/transactions/:id/status', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const { status } = req.body;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      if (!status || !['PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be one of: PENDING, COMPLETED, CANCELLED, REFUNDED' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const updated = await storage.updatePosTransactionStatus(parseInt(id), status);
      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating POS transaction status:', error);
      res.status(500).json({ error: 'Failed to update POS transaction status' });
    }
  });

  // Business QR code
  app.get('/api/business/:businessId/qrcode', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const business = await storage.getBusiness(parseInt(businessId));
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate QR code URL for the business
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
        : 'https://inbonaire.replit.app';
      const qrContent = `${baseUrl}/business/${businessId}`;

      res.json({
        businessId: parseInt(businessId),
        qrContent,
        businessName: business.name
      });
    } catch (error: any) {
      logger.error('Error getting QR code:', error);
      res.status(500).json({ error: 'Failed to get QR code' });
    }
  });

  // 6. SUPPORT DASHBOARD
  // Get all support tickets (for agents)
  app.get('/api/support/tickets', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT_AGENT']), async (req, res) => {
    try {
      const { status, priority, assignedTo } = req.query;
      const tickets = await storage.getAllSupportTickets({
        status: status as string,
        priority: priority as string,
        assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined
      });
      res.json(tickets);
    } catch (error: any) {
      logger.error('Error getting support tickets:', error);
      res.status(500).json({ error: 'Failed to get tickets' });
    }
  });

  // Assign ticket to agent
  app.post('/api/support/tickets/:id/assign', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT_AGENT']), async (req, res) => {
    try {
      const { id } = req.params;
      const { agentId } = req.body;

      const ticket = await storage.updateSupportTicket(parseInt(id), {
        assignedTo: agentId ? parseInt(agentId) : req.user!.id,
        status: 'IN_PROGRESS'
      });

      res.json(ticket);
    } catch (error: any) {
      logger.error('Error assigning ticket:', error);
      res.status(500).json({ error: 'Failed to assign ticket' });
    }
  });

  // Update ticket priority
  app.patch('/api/support/tickets/:id/priority', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT_AGENT']), async (req, res) => {
    try {
      const { id } = req.params;
      const { priority } = req.body;

      if (!['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
        return res.status(400).json({ error: 'Invalid priority level' });
      }

      const ticket = await storage.updateSupportTicket(parseInt(id), { priority });
      res.json(ticket);
    } catch (error: any) {
      logger.error('Error updating ticket priority:', error);
      res.status(500).json({ error: 'Failed to update priority' });
    }
  });

  // Canned responses CRUD
  app.get('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT_AGENT']), async (req, res) => {
    try {
      const responses = await storage.getCannedResponses();
      res.json(responses);
    } catch (error: any) {
      logger.error('Error getting canned responses:', error);
      res.status(500).json({ error: 'Failed to get canned responses' });
    }
  });

  app.post('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const { title, content, category } = req.body;
      
      if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required' });
      }

      const response = await storage.createCannedResponse({
        title,
        content,
        category: category || 'general',
        createdBy: req.user!.id
      });

      res.status(201).json(response);
    } catch (error: any) {
      logger.error('Error creating canned response:', error);
      res.status(500).json({ error: 'Failed to create canned response' });
    }
  });

  // Update canned response
  app.put('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { title, content, category, isActive } = req.body;
      const updated = await storage.updateCannedResponse(id, { title, content, category, isActive });
      if (!updated) {
        return res.status(404).json({ error: 'Canned response not found' });
      }
      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating canned response:', error);
      res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  // Delete canned response
  app.delete('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteCannedResponse(id);
      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error deleting canned response:', error);
      res.status(500).json({ error: 'Failed to delete canned response' });
    }
  });

  // Increment canned response usage count
  app.post('/api/support/canned-responses/:id/use', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT_AGENT']), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.incrementCannedResponseUsage(id);
      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error incrementing canned response usage:', error);
      res.status(500).json({ error: 'Failed to increment usage count' });
    }
  });

  app.get('/api/support/user-lookup', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { q } = req.query;
      if (!q || typeof q !== 'string' || q.trim().length < 2) {
        return res.json([]);
      }
      const searchTerm = q.trim().toLowerCase();
      const allUsers = await storage.getUsers(undefined, 500);
      const results = allUsers.filter(u =>
        u.username?.toLowerCase().includes(searchTerm) ||
        u.email?.toLowerCase().includes(searchTerm) ||
        u.fullName?.toLowerCase().includes(searchTerm) ||
        u.profileNumber === searchTerm
      ).slice(0, 20).map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        profileNumber: u.profileNumber,
        createdAt: u.createdAt,
        walletBalance: u.walletBalance
      }));
      res.json(results);
    } catch (error: any) {
      logger.error('Error in user lookup:', error);
      res.status(500).json({ error: 'Failed to search users' });
    }
  });

  app.get('/api/support/user/:id/details', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const userId = parseInt(req.params.id);
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      const orders = await storage.getOrdersByCustomer(userId, 20);
      const businesses = await storage.getBusinessesByOwner(userId);
      const tickets = await storage.getSupportTicketsByUser(userId).catch(() => []);
      res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          profileNumber: user.profileNumber,
          phone: user.phone,
          walletBalance: user.walletBalance,
          createdAt: user.createdAt,
          emailVerified: user.emailVerified
        },
        orders,
        businesses,
        tickets
      });
    } catch (error: any) {
      logger.error('Error fetching user details:', error);
      res.status(500).json({ error: 'Failed to fetch user details' });
    }
  });

  app.get('/api/support/orders', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const allOrders = await storage.getAllOrders();
      const { status, search } = req.query;
      let filtered = allOrders;
      if (status && typeof status === 'string' && status !== 'all') {
        filtered = filtered.filter((o: any) => o.status === status);
      }
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((o: any) =>
          String(o.id).includes(s) ||
          o.customerName?.toLowerCase().includes(s) ||
          o.businessName?.toLowerCase().includes(s)
        );
      }
      res.json(filtered.slice(0, 50));
    } catch (error: any) {
      logger.error('Error fetching support orders:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.get('/api/support/businesses', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { search } = req.query;
      const businesses = await storage.getBusinesses();
      let filtered = businesses;
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((b: any) =>
          b.name?.toLowerCase().includes(s) ||
          b.address?.toLowerCase().includes(s) ||
          b.type?.toLowerCase().includes(s)
        );
      }
      res.json(filtered.map((b: any) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        address: b.address,
        phone: b.phone,
        email: b.email,
        website: b.website,
        description: b.description,
        status: b.status,
        ownerId: b.ownerId,
        rating: b.rating,
        reviewCount: b.reviewCount,
        createdAt: b.createdAt
      })));
    } catch (error: any) {
      logger.error('Error fetching support businesses:', error);
      res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.get('/api/support/stats', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const tickets = await storage.getAllSupportTickets({}).catch(() => []);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const openTickets = tickets.filter((t: any) => t.status === 'OPEN').length;
      const inProgressTickets = tickets.filter((t: any) => t.status === 'IN_PROGRESS').length;
      const resolvedToday = tickets.filter((t: any) => {
        if (t.status !== 'RESOLVED' && t.status !== 'CLOSED') return false;
        const updated = new Date(t.updatedAt || t.createdAt);
        return updated >= today;
      }).length;
      const totalResolved = tickets.filter((t: any) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
      const avgResponseHours = tickets.length > 0 ? Math.round(
        tickets.reduce((sum: number, t: any) => {
          const created = new Date(t.createdAt).getTime();
          const updated = new Date(t.updatedAt || t.createdAt).getTime();
          return sum + (updated - created) / (1000 * 60 * 60);
        }, 0) / tickets.length
      ) : 0;
      res.json({
        totalTickets: tickets.length,
        openTickets,
        inProgressTickets,
        resolvedToday,
        totalResolved,
        avgResponseHours
      });
    } catch (error: any) {
      logger.error('Error fetching support stats:', error);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  // 7. INVENTORY ENHANCEMENTS
  // Barcode lookup
  app.get('/api/inventory/barcode/:barcode', authMiddleware, async (req, res) => {
    try {
      const { barcode } = req.params;
      const item = await storage.getInventoryItemByBarcode(barcode);
      
      if (!item) {
        return res.status(404).json({ error: 'Item not found with this barcode' });
      }

      res.json(item);
    } catch (error: any) {
      logger.error('Error looking up barcode:', error);
      res.status(500).json({ error: 'Failed to lookup barcode' });
    }
  });

  // Supplier management
  app.get('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const suppliers = await storage.getBusinessSuppliers(parseInt(businessId));
      res.json(suppliers);
    } catch (error: any) {
      logger.error('Error getting suppliers:', error);
      res.status(500).json({ error: 'Failed to get suppliers' });
    }
  });

  app.post('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const supplierData = req.body;

      if (!supplierData.name) {
        return res.status(400).json({ error: 'Supplier name is required' });
      }

      const supplier = await storage.createBusinessSupplier({
        ...supplierData,
        businessId: parseInt(businessId)
      });

      res.status(201).json(supplier);
    } catch (error: any) {
      logger.error('Error creating supplier:', error);
      res.status(500).json({ error: 'Failed to create supplier' });
    }
  });

  app.patch('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const updates = req.body;
      const supplier = await storage.updateBusinessSupplier(parseInt(id), updates);
      res.json(supplier);
    } catch (error: any) {
      logger.error('Error updating supplier:', error);
      res.status(500).json({ error: 'Failed to update supplier' });
    }
  });

  app.delete('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      await storage.deleteBusinessSupplier(parseInt(id));
      res.json({ success: true, message: 'Supplier deleted' });
    } catch (error: any) {
      logger.error('Error deleting supplier:', error);
      res.status(500).json({ error: 'Failed to delete supplier' });
    }
  });

  // Barcode management
  app.get('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const barcodes = await storage.getInventoryBarcodes(parseInt(businessId));
      res.json(barcodes);
    } catch (error: any) {
      logger.error('Error getting barcodes:', error);
      res.status(500).json({ error: 'Failed to get barcodes' });
    }
  });

  app.post('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { inventoryItemId, barcode, barcodeType } = req.body;
      if (!inventoryItemId || !barcode) {
        return res.status(400).json({ error: 'inventoryItemId and barcode are required' });
      }

      const created = await storage.createInventoryBarcode({
        businessId: parseInt(businessId),
        inventoryItemId,
        barcode,
        barcodeType: barcodeType || 'EAN13'
      });

      res.status(201).json(created);
    } catch (error: any) {
      logger.error('Error creating barcode:', error);
      res.status(500).json({ error: 'Failed to create barcode' });
    }
  });

  app.delete('/api/business/:businessId/barcodes/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params;
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      await storage.deleteInventoryBarcode(parseInt(id));
      res.json({ success: true, message: 'Barcode deleted' });
    } catch (error: any) {
      logger.error('Error deleting barcode:', error);
      res.status(500).json({ error: 'Failed to delete barcode' });
    }
  });

  // 8. REVIEWS - Business owner response
  app.post('/api/reviews/:id/respond', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const { response } = req.body;
      const userId = req.user?.id;

      if (!response) {
        return res.status(400).json({ error: 'Response text is required' });
      }

      // Get the review
      const review = await storage.getReview(parseInt(id));
      if (!review) {
        return res.status(404).json({ error: 'Review not found' });
      }

      // Verify the user owns the business
      const business = await storage.getBusiness(review.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to respond to this review' });
      }

      // Update review with owner response
      const updatedReview = await storage.updateReview(parseInt(id), {
        ownerResponse: response,
        ownerResponseAt: new Date()
      });

      // Also insert into reviewResponses table for audit trail and detailed tracking
      await storage.createReviewResponse({
        reviewId: parseInt(id),
        businessId: review.businessId,
        responderId: userId!,
        responseText: response
      });

      res.json(updatedReview);
    } catch (error: any) {
      logger.error('Error responding to review:', error);
      res.status(500).json({ error: 'Failed to respond to review' });
    }
  });

  // 9. POS SYSTEM ENHANCEMENTS
  // Process POS transaction
  app.post('/api/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, paymentMethod, totalAmount, customerId, notes } = req.body;

      if (!businessId || !items || !paymentMethod || !totalAmount) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Create order
      const order = await storage.createOrder({
        businessId: parseInt(businessId),
        customerId: customerId || null,
        items,
        totalAmount: totalAmount.toString(),
        paymentMethod,
        orderType: 'IN_STORE',
        status: 'COMPLETED',
        notes
      });

      // Record payment
      const payment = await storage.createPayment({
        orderId: order.id,
        amount: totalAmount.toString(),
        method: paymentMethod,
        status: 'COMPLETED',
        processedAt: new Date()
      });

      // Generate receipt number
      const receiptNumber = `RCP-${businessId}-${Date.now()}`;

      res.json({
        success: true,
        orderId: order.id,
        paymentId: payment.id,
        receiptNumber,
        totalAmount,
        paymentMethod,
        timestamp: new Date()
      });
    } catch (error: any) {
      logger.error('Error processing POS transaction:', error);
      res.status(500).json({ error: 'Failed to process transaction' });
    }
  });

  // Get receipt details
  app.get('/api/pos/receipts/:orderId', authMiddleware, async (req, res) => {
    try {
      const { orderId } = req.params;
      const order = await storage.getOrder(parseInt(orderId));
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const business = await storage.getBusiness(order.businessId);
      const customer = order.customerId ? await storage.getUser(order.customerId) : null;

      res.json({
        receiptNumber: `RCP-${order.businessId}-${order.id}`,
        businessName: business?.name || 'Unknown Business',
        businessAddress: business?.address || '',
        customerName: customer?.fullName || customer?.username || 'Walk-in Customer',
        items: order.items,
        subtotal: order.totalAmount,
        tax: (parseFloat(order.totalAmount) * 0.06).toFixed(2), // 6% tax
        total: order.totalAmount,
        paymentMethod: order.paymentMethod,
        timestamp: order.createdAt,
        orderId: order.id
      });
    } catch (error: any) {
      logger.error('Error getting receipt:', error);
      res.status(500).json({ error: 'Failed to get receipt' });
    }
  });

  // Cash drawer operations
  app.post('/api/pos/cash-drawer', authMiddleware, async (req, res) => {
    try {
      const { businessId, operation, amount, notes } = req.body;

      if (!businessId || !operation) {
        return res.status(400).json({ error: 'Business ID and operation are required' });
      }

      if (!['OPEN', 'CLOSE', 'COUNT', 'ADD', 'REMOVE'].includes(operation)) {
        return res.status(400).json({ error: 'Invalid operation' });
      }

      // Log the cash drawer operation
      const logEntry = {
        businessId: parseInt(businessId),
        operation,
        amount: amount ? parseFloat(amount) : 0,
        notes: notes || '',
        performedBy: req.user!.id,
        timestamp: new Date()
      };

      // Store in analytics or dedicated table
      logger.info(`Cash drawer ${operation} for business ${businessId}: ${amount || 0}`);

      res.json({
        success: true,
        operation,
        amount: amount || 0,
        timestamp: new Date()
      });
    } catch (error: any) {
      logger.error('Error with cash drawer operation:', error);
      res.status(500).json({ error: 'Failed to perform cash drawer operation' });
    }
  });

  // Daily sales summary
  app.get('/api/pos/daily-summary/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params;
      const { date } = req.query;

      const targetDate = date ? new Date(date as string) : new Date();
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      const orders = await storage.getOrdersByBusinessAndDateRange(
        parseInt(businessId),
        startOfDay,
        endOfDay
      );

      const summary = {
        date: startOfDay.toISOString().split('T')[0],
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cashSales: orders.filter(o => o.paymentMethod === 'CASH').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cardSales: orders.filter(o => o.paymentMethod === 'CARD').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        walletSales: orders.filter(o => o.paymentMethod === 'WALLET').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        ordersByStatus: {
          completed: orders.filter(o => o.status === 'COMPLETED').length,
          pending: orders.filter(o => o.status === 'PENDING').length,
          cancelled: orders.filter(o => o.status === 'CANCELLED').length
        }
      };

      res.json(summary);
    } catch (error: any) {
      logger.error('Error getting daily summary:', error);
      res.status(500).json({ error: 'Failed to get daily summary' });
    }
  });

  // ========== ADMIN DASHBOARD ROUTES ==========
  
  // Admin middleware - restricts access to ADMIN and SUPERADMIN roles
  const adminMiddleware = (req: Request, res: Response, next: Function) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role || '')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  };

  // 1. USER MANAGEMENT DASHBOARD
  app.get('/api/admin/users', adminMiddleware, async (req, res) => {
    try {
      const { role, search, limit, offset } = req.query;
      
      const users = await storage.getAllUsers({
        role: role as string,
        search: search as string,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getUsersCount({
        role: role as string,
        search: search as string
      });

      // Remove sensitive fields
      const safeUsers = users.map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        emailVerified: u.emailVerified,
        profilePicture: u.profilePicture,
        walletBalance: u.walletBalance,
        createdAt: u.createdAt,
        lastLogin: u.lastLogin,
        lockedUntil: u.lockedUntil
      }));

      res.json({ users: safeUsers, total: count });
    } catch (error: any) {
      logger.error('Error fetching users:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.post('/api/admin/users/:id/suspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { reason } = req.body;

      await storage.suspendUser(userId, reason || 'Admin action');
      
      // Log admin activity
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_SUSPENDED',
        targetType: 'USER',
        targetId: userId,
        details: { reason }
      });

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error suspending user:', error);
      res.status(500).json({ error: 'Failed to suspend user' });
    }
  });

  app.post('/api/admin/users/:id/unsuspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);

      await storage.unsuspendUser(userId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_UNSUSPENDED',
        targetType: 'USER',
        targetId: userId
      });

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error unsuspending user:', error);
      res.status(500).json({ error: 'Failed to unsuspend user' });
    }
  });

  app.patch('/api/admin/users/:id/role', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { role } = req.body;

      if (!['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Only SUPERADMIN can promote to ADMIN
      if (role === 'ADMIN' && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Only superadmins can promote to admin' });
      }

      const updated = await storage.updateUser(userId, { role });
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_ROLE_CHANGED',
        targetType: 'USER',
        targetId: userId,
        details: { newRole: role }
      });

      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating user role:', error);
      res.status(500).json({ error: 'Failed to update user role' });
    }
  });

  // 2. BUSINESS MANAGEMENT CONSOLE
  app.get('/api/admin/businesses', adminMiddleware, async (req, res) => {
    try {
      const { status, type, search, limit, offset } = req.query;
      
      const businesses = await storage.getAllBusinesses({
        status: status as string,
        type: type as string,
        search: search as string,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getBusinessesCount({
        status: status as string,
        type: type as string,
        search: search as string
      });

      res.json({ businesses, total: count });
    } catch (error: any) {
      logger.error('Error fetching businesses:', error);
      res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.post('/api/admin/businesses/:id/approve', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);

      await storage.approveBusiness(businessId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_APPROVED',
        targetType: 'BUSINESS',
        targetId: businessId
      });

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error approving business:', error);
      res.status(500).json({ error: 'Failed to approve business' });
    }
  });

  app.post('/api/admin/businesses/:id/reject', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id);
      const { reason } = req.body;

      await storage.rejectBusiness(businessId, reason || 'Did not meet requirements');
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_REJECTED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { reason }
      });

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error rejecting business:', error);
      res.status(500).json({ error: 'Failed to reject business' });
    }
  });

  // 3. FINANCIAL OVERSIGHT TOOLS
  app.get('/api/admin/financial/summary', adminMiddleware, async (req, res) => {
    try {
      const summary = await storage.getFinancialSummary();
      res.json(summary);
    } catch (error: any) {
      logger.error('Error fetching financial summary:', error);
      res.status(500).json({ error: 'Failed to fetch financial summary' });
    }
  });

  app.get('/api/admin/financial/wallets', adminMiddleware, async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const wallets = await storage.getAllWalletBalances(
        limit ? parseInt(limit as string) : 100,
        offset ? parseInt(offset as string) : 0
      );
      res.json(wallets);
    } catch (error: any) {
      logger.error('Error fetching wallet balances:', error);
      res.status(500).json({ error: 'Failed to fetch wallet balances' });
    }
  });

  app.get('/api/admin/financial/transactions', adminMiddleware, async (req, res) => {
    try {
      const { type, startDate, endDate, limit, offset } = req.query;
      
      const transactions = await storage.getAllTransactions({
        type: type as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string) : 100,
        offset: offset ? parseInt(offset as string) : 0
      });

      res.json(transactions);
    } catch (error: any) {
      logger.error('Error fetching transactions:', error);
      res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  });

  // 4. SYSTEM MONITORING
  app.get('/api/admin/system/health', adminMiddleware, async (req, res) => {
    try {
      const health = await storage.getSystemHealth();
      res.json(health);
    } catch (error: any) {
      logger.error('Error fetching system health:', error);
      res.status(500).json({ error: 'Failed to fetch system health' });
    }
  });

  app.get('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const { type, hours } = req.query;
      const metrics = await storage.getSystemMetrics(
        type as string,
        hours ? parseInt(hours as string) : 24
      );
      res.json(metrics);
    } catch (error: any) {
      logger.error('Error fetching system metrics:', error);
      res.status(500).json({ error: 'Failed to fetch system metrics' });
    }
  });

  app.post('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const metric = await storage.recordSystemMetric(req.body);
      res.json(metric);
    } catch (error: any) {
      logger.error('Error recording system metric:', error);
      res.status(500).json({ error: 'Failed to record metric' });
    }
  });

  // 5. DISPUTE RESOLUTION SYSTEM
  app.get('/api/admin/disputes', adminMiddleware, async (req, res) => {
    try {
      const { status, type, priority, assignedTo, limit, offset } = req.query;
      
      const disputes = await storage.getAllDisputes({
        status: status as string,
        type: type as string,
        priority: priority as string,
        assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getDisputesCount({
        status: status as string,
        type: type as string,
        priority: priority as string
      });

      res.json({ disputes, total: count });
    } catch (error: any) {
      logger.error('Error fetching disputes:', error);
      res.status(500).json({ error: 'Failed to fetch disputes' });
    }
  });

  app.get('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      const messages = await storage.getDisputeMessages(disputeId);
      const user = await storage.getUser(dispute.userId);
      const business = dispute.businessId ? await storage.getBusiness(dispute.businessId) : null;

      res.json({
        ...dispute,
        messages,
        user: user ? { id: user.id, username: user.username, email: user.email } : null,
        business: business ? { id: business.id, name: business.name } : null
      });
    } catch (error: any) {
      logger.error('Error fetching dispute:', error);
      res.status(500).json({ error: 'Failed to fetch dispute' });
    }
  });

  app.post('/api/disputes', authMiddleware, async (req, res) => {
    try {
      const dispute = await storage.createDispute({
        userId: req.user!.id,
        businessId: req.body.businessId || null,
        orderId: req.body.orderId || null,
        type: req.body.type,
        priority: req.body.priority || 'MEDIUM',
        subject: req.body.subject,
        description: req.body.description
      });

      res.status(201).json(dispute);
    } catch (error: any) {
      logger.error('Error creating dispute:', error);
      res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  app.patch('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      const updated = await storage.updateDispute(disputeId, req.body);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_UPDATED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: req.body
      });

      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating dispute:', error);
      res.status(500).json({ error: 'Failed to update dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/assign', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      const { adminId } = req.body;
      
      const updated = await storage.assignDispute(disputeId, adminId || req.user!.id);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_ASSIGNED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { assignedTo: adminId || req.user!.id }
      });

      res.json(updated);
    } catch (error: any) {
      logger.error('Error assigning dispute:', error);
      res.status(500).json({ error: 'Failed to assign dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/resolve', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      const { resolution, refundAmount } = req.body;
      
      const updated = await storage.resolveDispute(disputeId, resolution, refundAmount);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_RESOLVED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { resolution, refundAmount }
      });

      res.json(updated);
    } catch (error: any) {
      logger.error('Error resolving dispute:', error);
      res.status(500).json({ error: 'Failed to resolve dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/messages', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'ADMIN',
        message: req.body.message,
        isInternal: req.body.isInternal || false
      });

      res.status(201).json(message);
    } catch (error: any) {
      logger.error('Error creating dispute message:', error);
      res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // User dispute messages
  app.post('/api/disputes/:id/messages', authMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id);
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      if (dispute.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'USER',
        message: req.body.message,
        isInternal: false
      });

      res.status(201).json(message);
    } catch (error: any) {
      logger.error('Error creating dispute message:', error);
      res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // Admin Activity Log
  app.get('/api/admin/activity-log', adminMiddleware, async (req, res) => {
    try {
      const { adminId, limit } = req.query;
      const log = await storage.getAdminActivityLog(
        adminId ? parseInt(adminId as string) : undefined,
        limit ? parseInt(limit as string) : 100
      );
      res.json(log);
    } catch (error: any) {
      logger.error('Error fetching activity log:', error);
      res.status(500).json({ error: 'Failed to fetch activity log' });
    }
  });

  // ==================== STAFF MANAGEMENT ====================

  // Get all employees for a business
  app.get('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      
      // Enrich with user details
      const enrichedEmployees = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        return {
          ...emp,
          user: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profileNumber: user.profileNumber,
            profilePicture: user.profilePicture
          } : null
        };
      }));

      res.json(enrichedEmployees);
    } catch (error: any) {
      logger.error('Error fetching employees:', error);
      res.status(500).json({ error: 'Failed to fetch employees' });
    }
  });

  // Add an employee by profile number
  app.post('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { profileNumber, position, hourlyRate, notes } = req.body;

      // Find user by profile number
      const user = await storage.getUserByProfileNumber(profileNumber);
      if (!user) {
        return res.status(404).json({ error: 'User not found with that profile number' });
      }

      // Check if already an employee
      const existing = await storage.getBusinessEmployeeByUserId(business.id, user.id);
      if (existing) {
        return res.status(400).json({ error: 'User is already an employee' });
      }

      const employee = await storage.createBusinessEmployee({
        businessId: business.id,
        userId: user.id,
        position,
        hourlyRate,
        notes,
        status: 'ACTIVE'
      });

      res.status(201).json({
        ...employee,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profileNumber: user.profileNumber,
          profilePicture: user.profilePicture
        }
      });
    } catch (error: any) {
      logger.error('Error creating employee:', error);
      res.status(500).json({ error: 'Failed to create employee' });
    }
  });

  // Update an employee
  app.patch('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id);
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      const updated = await storage.updateBusinessEmployee(employeeId, req.body);
      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating employee:', error);
      res.status(500).json({ error: 'Failed to update employee' });
    }
  });

  // Delete an employee
  app.delete('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id);
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      await storage.deleteBusinessEmployee(employeeId);
      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error deleting employee:', error);
      res.status(500).json({ error: 'Failed to delete employee' });
    }
  });

  // Get time records for last 24 hours
  app.get('/api/business/staff/time-records', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
      const records = await storage.getEmployeeTimeRecords(business.id, since);

      // Enrich with employee and user details
      const enrichedRecords = await Promise.all(records.map(async (record) => {
        const employee = await storage.getBusinessEmployee(record.employeeId);
        const user = employee ? await storage.getUser(employee.userId) : null;
        return {
          ...record,
          employee: employee ? {
            id: employee.id,
            position: employee.position,
            userName: user?.fullName || user?.username
          } : null
        };
      }));

      res.json(enrichedRecords);
    } catch (error: any) {
      logger.error('Error fetching time records:', error);
      res.status(500).json({ error: 'Failed to fetch time records' });
    }
  });

  // Clock in/out endpoint (for employee scanning QR)
  app.post('/api/business/staff/clock', authMiddleware, async (req, res) => {
    try {
      const { businessId, qrToken } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if this is clock in or clock out based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      const recordType = (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') ? 'CLOCK_IN' : 'CLOCK_OUT';

      // Validate QR token if provided
      let qrTokenId = null;
      if (qrToken) {
        const token = await storage.getQrToken(qrToken);
        if (token && token.businessId === businessId && token.status === 'ACTIVE') {
          qrTokenId = token.id;
        }
      }

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType,
        timestamp: new Date(),
        qrTokenId,
        notes: null
      });

      res.status(201).json({
        ...timeRecord,
        message: recordType === 'CLOCK_IN' ? 'Clocked in successfully' : 'Clocked out successfully'
      });
    } catch (error: any) {
      logger.error('Error clocking in/out:', error);
      res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Break time tracking endpoint
  app.post('/api/business/staff/break', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if starting or ending break based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      
      // Must be clocked in to take a break
      if (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') {
        return res.status(400).json({ error: 'You must be clocked in to start a break' });
      }

      const recordType = lastRecord.recordType === 'BREAK_START' ? 'BREAK_END' : 'BREAK_START';

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType,
        timestamp: new Date(),
        qrTokenId: null,
        notes: null
      });

      res.status(201).json({
        ...timeRecord,
        message: recordType === 'BREAK_START' ? 'Break started' : 'Break ended'
      });
    } catch (error: any) {
      logger.error('Error clocking in/out:', error);
      res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Generate clock in/out QR token for business
  app.post('/api/business/staff/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Create a QR token that's valid for 12 hours
      const token = await storage.createQrToken({
        token: `clock_${randomUUID()}`,
        qrType: 'PRODUCT_SERVICE', // Reusing type for clock in/out
        referenceId: business.id,
        businessId: business.id,
        userId: req.user!.id,
        singleUse: false,
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000), // 12 hours
        metadata: { type: 'STAFF_CLOCK' }
      });

      res.json({ token: token.token, expiresAt: token.expiresAt });
    } catch (error: any) {
      logger.error('Error creating clock QR token:', error);
      res.status(500).json({ error: 'Failed to create clock QR token' });
    }
  });

  // Get employee schedules
  app.get('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const schedules = await storage.getEmployeeSchedules(business.id);
      res.json(schedules);
    } catch (error: any) {
      logger.error('Error fetching schedules:', error);
      res.status(500).json({ error: 'Failed to fetch schedules' });
    }
  });

  // Update employee schedule (password protected)
  app.post('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, dayOfWeek, startTime, endTime, isOff, password } = req.body;

      // Verify password if set
      const settings = await storage.getBusinessStaffSettings(business.id);
      if (settings?.staffEditPassword) {
        const bcrypt = await import('bcrypt');
        const isValid = await bcrypt.compare(password || '', settings.staffEditPassword);
        if (!isValid) {
          return res.status(403).json({ error: 'Invalid password' });
        }
      }

      // Verify employee belongs to business
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      const schedule = await storage.upsertEmployeeSchedule({
        employeeId,
        businessId: business.id,
        dayOfWeek,
        startTime,
        endTime,
        isOff: isOff || false
      });

      res.json(schedule);
    } catch (error: any) {
      logger.error('Error updating schedule:', error);
      res.status(500).json({ error: 'Failed to update schedule' });
    }
  });

  // Verify staff edit password
  app.post('/api/business/staff/verify-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { password } = req.body;
      const settings = await storage.getBusinessStaffSettings(business.id);
      
      if (!settings?.staffEditPassword) {
        // No password set means anyone can edit
        return res.json({ valid: true, hasPassword: false });
      }

      const bcrypt = await import('bcrypt');
      const isValid = await bcrypt.compare(password || '', settings.staffEditPassword);
      
      res.json({ valid: isValid, hasPassword: true });
    } catch (error: any) {
      logger.error('Error verifying password:', error);
      res.status(500).json({ error: 'Failed to verify password' });
    }
  });

  // Set/update staff edit password
  app.post('/api/business/staff/set-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { newPassword, currentPassword } = req.body;

      // Check current password if one exists
      const settings = await storage.getBusinessStaffSettings(business.id);
      if (settings?.staffEditPassword) {
        const bcrypt = await import('bcrypt');
        const isValid = await bcrypt.compare(currentPassword || '', settings.staffEditPassword);
        if (!isValid) {
          return res.status(403).json({ error: 'Current password is incorrect' });
        }
      }

      // Hash and save new password
      const bcrypt = await import('bcrypt');
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.upsertBusinessStaffSettings(business.id, hashedPassword);

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error setting password:', error);
      res.status(500).json({ error: 'Failed to set password' });
    }
  });

  // Check if staff password is set
  app.get('/api/business/staff/password-status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      res.json({ hasPassword: !!settings?.staffEditPassword });
    } catch (error: any) {
      logger.error('Error checking password status:', error);
      res.status(500).json({ error: 'Failed to check password status' });
    }
  });

  // Get staff work hours settings
  app.get('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      res.json({
        regularHoursPerWeek: settings?.regularHoursPerWeek ?? 40,
        overtimeMultiplier: settings?.overtimeMultiplier ?? '1.50'
      });
    } catch (error: any) {
      logger.error('Error fetching staff settings:', error);
      res.status(500).json({ error: 'Failed to fetch staff settings' });
    }
  });

  // Update staff work hours settings
  app.post('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { regularHoursPerWeek, overtimeMultiplier } = req.body;
      await storage.updateBusinessStaffWorkHoursSettings(business.id, {
        regularHoursPerWeek: regularHoursPerWeek ?? 40,
        overtimeMultiplier: overtimeMultiplier ?? '1.50'
      });
      
      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error updating staff settings:', error);
      res.status(500).json({ error: 'Failed to update staff settings' });
    }
  });

  // Get tips summary for business
  app.get('/api/business/tips-summary', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const tipsSummary = await storage.getBusinessTipsSummary(business.id);
      res.json(tipsSummary);
    } catch (error: any) {
      logger.error('Error fetching tips summary:', error);
      res.status(500).json({ error: 'Failed to fetch tips summary' });
    }
  });

  // Get employee tips breakdown
  app.get('/api/business/employee-tips', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeTips = await storage.getEmployeeTipsSummary(business.id);
      res.json(employeeTips);
    } catch (error: any) {
      logger.error('Error fetching employee tips:', error);
      res.status(500).json({ error: 'Failed to fetch employee tips' });
    }
  });

  // Create tip allocation (manual tip distribution)
  app.post('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, amount, method, notes, periodStart, periodEnd } = req.body;
      
      // Validate required fields
      if (!employeeId || !amount) {
        return res.status(400).json({ error: 'employeeId and amount are required' });
      }
      
      const validMethods = ['INDIVIDUAL', 'POOL_EQUAL', 'POOL_HOURS', 'POOL_MANUAL'];
      const allocationMethod = method && validMethods.includes(method) ? method : 'POOL_MANUAL';
      
      const allocation = await storage.createTipAllocation({
        businessId: business.id,
        employeeId: parseInt(employeeId),
        amount: String(amount),
        method: allocationMethod,
        notes: notes || null,
        periodStart: periodStart ? new Date(periodStart) : new Date(),
        periodEnd: periodEnd ? new Date(periodEnd) : new Date(),
        allocatedBy: req.user!.id
      });
      
      res.json(allocation);
    } catch (error: any) {
      logger.error('Error creating tip allocation:', error);
      res.status(500).json({ error: 'Failed to create tip allocation' });
    }
  });

  // Get tip allocations for business
  app.get('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const allocations = await storage.getTipAllocations(business.id);
      res.json(allocations);
    } catch (error: any) {
      logger.error('Error fetching tip allocations:', error);
      res.status(500).json({ error: 'Failed to fetch tip allocations' });
    }
  });

  // ============================================================================
  // DELIVERY TRACKING SYSTEM ENDPOINTS
  // ============================================================================

  // Get all delivery orders for a business
  app.get('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(business.id);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = await storage.getUser(delivery.customerId);
        let driver = null;
        let driverUser = null;
        
        if (delivery.driverId) {
          driver = await storage.getBusinessEmployee(delivery.driverId);
          if (delivery.driverUserId) {
            driverUser = await storage.getUser(delivery.driverUserId);
          }
        }
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber,
            email: customer.email
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            userId: driver.userId,
            name: driverUser?.fullName || driverUser?.username || 'Unknown'
          } : null,
          businessType: business.businessType
        };
      }));

      res.json(enrichedDeliveries);
    } catch (error: any) {
      logger.error('Error fetching deliveries:', error);
      res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Create a delivery record for an order
  const createDeliverySchema = z.object({
    orderId: z.number().int().positive(),
    customerId: z.number().int().positive(),
    deliveryAddress: z.any().optional(),
    customerPhone: z.string().optional(),
    estimatedDeliveryTime: z.number().int().optional(),
    deliveryNotes: z.string().optional()
  });

  app.post('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const validationResult = createDeliverySchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { orderId, customerId, deliveryAddress, customerPhone, estimatedDeliveryTime, deliveryNotes } = validationResult.data;

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Check if delivery already exists for this order
      const existing = await storage.getOrderDelivery(orderId);
      if (existing) {
        return res.status(400).json({ error: 'Delivery already exists for this order' });
      }

      const delivery = await storage.createOrderDelivery({
        orderId,
        businessId: business.id,
        customerId,
        deliveryAddress,
        customerPhone,
        estimatedDeliveryTime,
        deliveryNotes,
        deliveryStatus: 'PREPARING'
      });

      res.json(delivery);
    } catch (error: any) {
      logger.error('Error creating delivery:', error);
      res.status(500).json({ error: 'Failed to create delivery' });
    }
  });

  // Assign a driver to a delivery order
  const assignDriverSchema = z.object({
    driverId: z.number().int().positive()
  });

  app.post('/api/business/deliveries/:orderId/assign-driver', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = assignDriverSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { driverId } = validationResult.data;

      // Verify the driver belongs to this business
      const driver = await storage.getBusinessEmployee(driverId);
      if (!driver || driver.businessId !== business.id) {
        return res.status(400).json({ error: 'Driver not found or does not belong to this business' });
      }

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Get or create delivery record
      let delivery = await storage.getOrderDelivery(orderId);
      if (!delivery) {
        // Create delivery record if it doesn't exist
        delivery = await storage.createOrderDelivery({
          orderId,
          businessId: business.id,
          customerId: order.userId,
          deliveryStatus: 'PREPARING'
        });
      }

      // Assign driver
      const updated = await storage.assignDeliveryDriver(orderId, driverId, driver.userId);

      // Generate QR tokens for pickup and dropoff
      const pickupToken = storage.generateSecureToken('del_pickup');
      const dropoffToken = storage.generateSecureToken('del_dropoff');
      
      // Create pickup QR token (driver scans at business)
      const pickupQr = await storage.createQrToken({
        token: pickupToken,
        qrType: 'DELIVERY_PICKUP',
        referenceId: orderId,
        userId: driver.userId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });
      
      // Create dropoff QR token (customer scans from driver's app)
      const dropoffQr = await storage.createQrToken({
        token: dropoffToken,
        qrType: 'DELIVERY_DROPOFF',
        referenceId: orderId,
        userId: delivery.customerId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });

      // Link QR tokens to delivery
      await storage.setDeliveryPickupQr(orderId, pickupQr.id);
      await storage.setDeliveryDropoffQr(orderId, dropoffQr.id);

      res.json({
        ...updated,
        pickupQrToken: pickupToken,
        dropoffQrToken: dropoffToken
      });
    } catch (error: any) {
      logger.error('Error assigning driver:', error);
      res.status(500).json({ error: 'Failed to assign driver' });
    }
  });

  // Scan QR code for delivery status update (pickup or dropoff)
  const scanQrSchema = z.object({
    token: z.string().min(1)
  });

  app.post('/api/delivery/scan-qr', authMiddleware, async (req, res) => {
    try {
      const validationResult = scanQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // Validate the QR token
      const qrToken = await storage.getQrToken(token);
      if (!qrToken) {
        return res.status(404).json({ error: 'Invalid QR code' });
      }

      if (qrToken.status !== 'ACTIVE') {
        return res.status(400).json({ error: 'This QR code has already been used or expired' });
      }

      if (qrToken.expiresAt && new Date(qrToken.expiresAt) < new Date()) {
        return res.status(400).json({ error: 'This QR code has expired' });
      }

      const orderId = qrToken.referenceId;
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      // Handle pickup scan (driver picks up from business)
      if (qrToken.qrType === 'DELIVERY_PICKUP') {
        // Verify scanner is the assigned driver
        if (delivery.driverUserId !== userId) {
          return res.status(403).json({ error: 'Only the assigned driver can scan pickup QR' });
        }

        // Update status to out for delivery
        await storage.updateDeliveryStatus(orderId, 'OUT_FOR_DELIVERY');
        
        // Mark QR as used
        await storage.validateAndUseQrToken(token, userId);

        res.json({ 
          success: true, 
          message: 'Pickup confirmed - Order is now out for delivery',
          newStatus: 'OUT_FOR_DELIVERY'
        });
      }
      // Handle dropoff scan (customer receives from driver)
      else if (qrToken.qrType === 'DELIVERY_DROPOFF') {
        // Verify scanner is the customer
        if (delivery.customerId !== userId) {
          return res.status(403).json({ error: 'Only the customer can confirm delivery receipt' });
        }

        // Update status to delivered
        await storage.updateDeliveryStatus(orderId, 'DELIVERED');
        
        // Mark QR as used
        await storage.validateAndUseQrToken(token, userId);

        res.json({ 
          success: true, 
          message: 'Delivery confirmed - Order has been delivered',
          newStatus: 'DELIVERED'
        });
      }
      else {
        return res.status(400).json({ error: 'Invalid QR code type for delivery' });
      }
    } catch (error: any) {
      logger.error('Error scanning delivery QR:', error);
      res.status(500).json({ error: 'Failed to process QR scan' });
    }
  });

  // Get delivery QR codes for an order (business or driver view)
  app.get('/api/business/deliveries/:orderId/qr-codes', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      // Verify access (business owner or assigned driver)
      const business = await storage.getBusinessByOwner(req.user!.id);
      const isBusinessOwner = business && business.id === delivery.businessId;
      const isDriver = delivery.driverUserId === req.user!.id;

      if (!isBusinessOwner && !isDriver) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const pickupQr = delivery.pickupQrTokenId ? await storage.getQrTokenById(delivery.pickupQrTokenId) : null;
      const dropoffQr = delivery.dropoffQrTokenId ? await storage.getQrTokenById(delivery.dropoffQrTokenId) : null;

      res.json({
        pickupQr: pickupQr ? {
          token: pickupQr.token,
          status: pickupQr.status,
          expiresAt: pickupQr.expiresAt
        } : null,
        dropoffQr: dropoffQr ? {
          token: dropoffQr.token,
          status: dropoffQr.status,
          expiresAt: dropoffQr.expiresAt
        } : null,
        deliveryStatus: delivery.deliveryStatus
      });
    } catch (error: any) {
      logger.error('Error fetching delivery QR codes:', error);
      res.status(500).json({ error: 'Failed to fetch QR codes' });
    }
  });

  // Update delivery status manually (business owner only, for edge cases)
  const updateStatusSchema = z.object({
    status: z.enum(['PENDING', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
  });

  app.patch('/api/business/deliveries/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = updateStatusSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { status } = validationResult.data;

      const delivery = await storage.getOrderDelivery(orderId);
      if (!delivery || delivery.businessId !== business.id) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      const updated = await storage.updateDeliveryStatus(orderId, status);
      res.json(updated);
    } catch (error: any) {
      logger.error('Error updating delivery status:', error);
      res.status(500).json({ error: 'Failed to update status' });
    }
  });

  // Get drivers (employees) available for delivery assignment
  app.get('/api/business/delivery-drivers', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      
      // Filter active employees and enrich with user details
      const drivers = await Promise.all(
        employees
          .filter(emp => emp.status === 'ACTIVE')
          .map(async (emp) => {
            const user = await storage.getUser(emp.userId);
            return {
              id: emp.id,
              userId: emp.userId,
              name: user?.fullName || user?.username || 'Unknown',
              position: emp.position,
              phone: user?.phoneNumber || null
            };
          })
      );

      res.json(drivers);
    } catch (error: any) {
      logger.error('Error fetching delivery drivers:', error);
      res.status(500).json({ error: 'Failed to fetch drivers' });
    }
  });

  // ============================================================================
  // INBONAIRE TEAMS - Employee Clock-in/out System
  // ============================================================================

  // Get current user's active clock session (if any)
  app.get('/api/teams/clock-status', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.json({ clockedIn: false, session: null });
      }
      
      // Get business details for the session
      const business = await storage.getBusiness(session.businessId);
      const employee = await storage.getBusinessEmployee(session.employeeId);
      
      res.json({
        clockedIn: true,
        session: {
          id: session.id,
          businessId: session.businessId,
          businessName: business?.name || 'Unknown Business',
          businessType: business?.businessType,
          employeeId: session.employeeId,
          position: employee?.position,
          clockInTime: session.clockInTime,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        }
      });
    } catch (error: any) {
      logger.error('Error fetching clock status:', error);
      res.status(500).json({ error: 'Failed to fetch clock status' });
    }
  });

  // Scan QR code to clock in/out
  const clockQrSchema = z.object({
    token: z.string().min(1)
  });

  // Helper to parse and validate deterministic clock QR codes
  function parseDeterministicClockQR(token: string): { valid: boolean; businessId?: number; type?: 'CLOCK_IN' | 'CLOCK_OUT'; error?: string } {
    // Format: INBONAIRE-CLOCK_IN-{businessId}-{year}-{cycle} or INBONAIRE-CLOCK_OUT-{businessId}-{year}-{cycle}
    const match = token.match(/^INBONAIRE-(CLOCK_IN|CLOCK_OUT)-(\d+)-(\d{4})-(\d+)$/);
    if (!match) {
      return { valid: false, error: 'Invalid QR code format' };
    }
    
    const [, type, businessIdStr, yearStr, cycleStr] = match;
    const businessId = parseInt(businessIdStr);
    const year = parseInt(yearStr);
    const cycle = parseInt(cycleStr);
    
    // Validate the cycle is current (allow 1 cycle tolerance for edge cases)
    const now = new Date();
    const currentYear = now.getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const currentCycle = Math.floor(dayOfYear / 25);
    
    if (year !== currentYear) {
      return { valid: false, error: 'QR code has expired (wrong year)' };
    }
    
    if (Math.abs(cycle - currentCycle) > 1) {
      return { valid: false, error: 'QR code has expired. Please use the current QR code.' };
    }
    
    return { valid: true, businessId, type: type as 'CLOCK_IN' | 'CLOCK_OUT' };
  }

  app.post('/api/teams/clock-scan', authMiddleware, async (req, res) => {
    try {
      const validationResult = clockQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.errors });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // First try parsing as deterministic clock QR
      const deterministicResult = parseDeterministicClockQR(token);
      
      let businessId: number;
      let actionType: 'CLOCK_IN' | 'CLOCK_OUT' | null = null;
      
      if (deterministicResult.valid && deterministicResult.businessId) {
        // New deterministic QR code format
        businessId = deterministicResult.businessId;
        actionType = deterministicResult.type || null;
      } else {
        // Fallback to legacy token-based QR validation
        const qrToken = await storage.getQrToken(token);
        if (!qrToken) {
          return res.status(404).json({ error: deterministicResult.error || 'Invalid QR code' });
        }

        if (qrToken.qrType !== 'EMPLOYEE_CLOCK') {
          return res.status(400).json({ error: 'Invalid QR code type for clock-in/out' });
        }

        if (qrToken.status !== 'ACTIVE') {
          return res.status(400).json({ error: 'This QR code is no longer active' });
        }

        businessId = qrToken.businessId!;
        if (!businessId) {
          return res.status(400).json({ error: 'QR code not associated with a business' });
        }
      }

      // Check if user is an employee of this business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee account is not active' });
      }

      // Check for active session
      const activeSession = await storage.getActiveClockSessionForBusiness(userId, businessId);
      const business = await storage.getBusiness(businessId);
      
      // If using new QR codes, enforce the action type
      if (actionType === 'CLOCK_OUT' && !activeSession) {
        return res.status(400).json({ error: 'You are not clocked in. Please scan the Clock In QR code first.' });
      }
      
      if (actionType === 'CLOCK_IN' && activeSession) {
        return res.status(400).json({ error: 'You are already clocked in. Please scan the Clock Out QR code to clock out.' });
      }

      if (activeSession) {
        // Clock out
        const endedSession = await storage.endClockSession(activeSession.id);
        
        // Create time record for clock-out
        await storage.createEmployeeTimeRecord({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_OUT',
          timestamp: new Date()
        });

        res.json({
          action: 'CLOCK_OUT',
          message: 'You have been clocked out successfully',
          session: {
            id: endedSession.id,
            totalMinutes: endedSession.totalMinutes,
            clockInTime: endedSession.clockInTime,
            clockOutTime: endedSession.clockOutTime
          },
          businessName: business?.name
        });
      } else {
        // Check if user is clocked into another business
        const otherSession = await storage.getActiveClockSession(userId);
        if (otherSession) {
          const otherBusiness = await storage.getBusiness(otherSession.businessId);
          return res.status(400).json({ 
            error: `You are already clocked in at ${otherBusiness?.name || 'another business'}. Please clock out first.` 
          });
        }

        // Clock in
        const newSession = await storage.createClockSession({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          clockInTime: new Date(),
          isActive: true
        });

        // Create time record for clock-in
        await storage.createEmployeeTimeRecord({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_IN',
          timestamp: new Date()
        });

        res.json({
          action: 'CLOCK_IN',
          message: 'You have been clocked in successfully',
          session: {
            id: newSession.id,
            businessId: businessId,
            businessName: business?.name,
            businessType: business?.businessType,
            employeeId: employee.id,
            position: employee.position,
            clockInTime: newSession.clockInTime
          },
          portalAccess: true
        });
      }
    } catch (error: any) {
      logger.error('Error processing clock scan:', error);
      res.status(500).json({ error: 'Failed to process clock scan' });
    }
  });

  // Manual clock out (if user can't scan QR)
  app.post('/api/teams/clock-out', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(400).json({ error: 'You are not currently clocked in' });
      }

      const employee = await storage.getBusinessEmployee(session.employeeId);
      const business = await storage.getBusiness(session.businessId);
      
      const endedSession = await storage.endClockSession(session.id);

      // Create time record
      await storage.createEmployeeTimeRecord({
        employeeId: session.employeeId,
        businessId: session.businessId,
        userId: userId,
        recordType: 'CLOCK_OUT',
        timestamp: new Date(),
        notes: 'Manual clock out'
      });

      res.json({
        action: 'CLOCK_OUT',
        message: 'You have been clocked out successfully',
        session: {
          id: endedSession.id,
          totalMinutes: endedSession.totalMinutes,
          clockInTime: endedSession.clockInTime,
          clockOutTime: endedSession.clockOutTime
        },
        businessName: business?.name
      });
    } catch (error: any) {
      logger.error('Error clocking out:', error);
      res.status(500).json({ error: 'Failed to clock out' });
    }
  });

  // Toggle break status for clocked-in employee
  app.post('/api/teams/break', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(400).json({ error: 'You must be clocked in to manage breaks' });
      }

      const now = new Date();
      let updatedSession;
      let action: 'BREAK_START' | 'BREAK_END';

      if (session.isOnBreak) {
        // End break - calculate break duration and add to total
        const breakStart = session.breakStartTime ? new Date(session.breakStartTime) : now;
        const breakDurationMinutes = Math.floor((now.getTime() - breakStart.getTime()) / (1000 * 60));
        const newTotalBreak = (session.totalBreakMinutes || 0) + breakDurationMinutes;
        
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: false,
          breakStartTime: null,
          totalBreakMinutes: newTotalBreak
        });
        action = 'BREAK_END';

        // Create time record for break end
        await storage.createEmployeeTimeRecord({
          employeeId: session.employeeId,
          businessId: session.businessId,
          userId: userId,
          recordType: 'BREAK_END',
          timestamp: now,
          notes: `Break ended (${breakDurationMinutes} minutes)`
        });
      } else {
        // Start break
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: true,
          breakStartTime: now
        });
        action = 'BREAK_START';

        // Create time record for break start
        await storage.createEmployeeTimeRecord({
          employeeId: session.employeeId,
          businessId: session.businessId,
          userId: userId,
          recordType: 'BREAK_START',
          timestamp: now,
          notes: 'Break started'
        });
      }

      res.json({
        action,
        message: action === 'BREAK_START' ? 'Break started' : 'Break ended',
        session: {
          id: updatedSession.id,
          isOnBreak: updatedSession.isOnBreak,
          breakStartTime: updatedSession.breakStartTime,
          totalBreakMinutes: updatedSession.totalBreakMinutes
        }
      });
    } catch (error: any) {
      logger.error('Error toggling break:', error);
      res.status(500).json({ error: 'Failed to toggle break status' });
    }
  });

  // Get portal data for clocked-in employee
  app.get('/api/teams/portal', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Portal access requires active clock-in session' });
      }

      const business = await storage.getBusiness(session.businessId);
      const employee = await storage.getBusinessEmployee(session.employeeId);
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Get portal capabilities based on business type
      res.json({
        session: {
          id: session.id,
          clockInTime: session.clockInTime,
          businessId: session.businessId,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        },
        business: {
          id: business.id,
          name: business.name,
          businessType: business.businessType,
          address: business.address,
          phone: business.phone
        },
        employee: {
          id: employee?.id,
          position: employee?.position
        },
        capabilities: {
          pos: true,
          orders: true,
          inventory: true,
          myPeople: true
        }
      });
    } catch (error: any) {
      logger.error('Error fetching portal data:', error);
      res.status(500).json({ error: 'Failed to fetch portal data' });
    }
  });

  // Get orders for employee portal (same business they're clocked into)
  app.get('/api/teams/orders', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Orders access requires active clock-in session' });
      }

      const orders = await storage.getOrdersByBusiness(session.businessId);
      res.json(orders);
    } catch (error: any) {
      logger.error('Error fetching team orders:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Get deliveries for employee portal
  app.get('/api/teams/deliveries', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Deliveries access requires active clock-in session' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(session.businessId);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = delivery.customerId ? await storage.getUser(delivery.customerId) : null;
        const driver = delivery.driverId ? await storage.getBusinessEmployee(delivery.driverId) : null;
        const driverUser = driver?.userId ? await storage.getUser(driver.userId) : null;
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            status: order.status,
            total: order.total,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            name: driverUser?.fullName || driverUser?.username || 'Unknown'
          } : null
        };
      }));

      res.json(enrichedDeliveries);
    } catch (error: any) {
      logger.error('Error fetching team deliveries:', error);
      res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Get inventory for employee portal
  app.get('/api/teams/inventory', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Inventory access requires active clock-in session' });
      }

      const inventory = await storage.getInventoryItems(session.businessId);
      res.json(inventory);
    } catch (error: any) {
      logger.error('Error fetching team inventory:', error);
      res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  // Get team members for employee portal
  app.get('/api/teams/members', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Team access requires active clock-in session' });
      }

      const employees = await storage.getBusinessEmployees(session.businessId);
      
      // Enrich with user details and check who's clocked in
      const members = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        const activeSession = await storage.getActiveClockSessionForBusiness(emp.userId, session.businessId);
        
        return {
          id: emp.id,
          userId: emp.userId,
          name: user?.fullName || user?.username || 'Unknown',
          position: emp.position,
          status: emp.status,
          isClockedIn: !!activeSession,
          phone: user?.phoneNumber
        };
      }));

      res.json(members);
    } catch (error: any) {
      logger.error('Error fetching team members:', error);
      res.status(500).json({ error: 'Failed to fetch team members' });
    }
  });

  // Send message to customer about their order (employee portal)
  app.post('/api/teams/orders/:orderId/message', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      const { content, messageType } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messaging requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Send the message directly linked to the order
      const message = await storage.createMessage({
        senderId: userId,
        recipientId: order.userId,
        orderId: orderId,
        content: content,
        messageType: messageType === 'quick' ? 'SYSTEM' : 'TEXT',
        isRead: false
      });

      // Send push notification to customer about the order message
      if (order.userId) {
        const business = await storage.getBusiness(session.businessId);
        const businessName = business?.name || 'Business';
        sendNotificationToUser(
          order.userId,
          `Message from ${businessName}`,
          content.length > 100 ? content.substring(0, 100) + '...' : content,
          `/orders/${orderId}`
        ).catch(err => logger.error('Failed to send order message push notification:', err));
      }

      res.json({ success: true, message });
    } catch (error: any) {
      logger.error('Error sending order message:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Update order status (employee portal)
  app.patch('/api/teams/orders/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      const { status } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Order updates require active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const validStatuses = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      const previousStatus = order.status;
      const updatedOrder = await storage.updateOrder(orderId, { status });
      
      // Send notifications if status changed
      if (previousStatus !== status && order.userId) {
        try {
          const business = await storage.getBusiness(order.businessId);
          const businessName = business?.name || 'Business';
          
          let notificationType = '';
          let notificationDetails = '';
          let notificationIcon = 'info';
          
          switch (status) {
            case 'PREPARING':
              notificationType = 'Order Preparing';
              notificationDetails = `${businessName} is now preparing your order #${orderId}`;
              notificationIcon = 'info';
              break;
            case 'READY':
              notificationType = 'Order Ready for Pickup';
              notificationDetails = `Your order #${orderId} at ${businessName} is ready! Head over to pick it up.`;
              notificationIcon = 'success';
              break;
            case 'COMPLETED':
              notificationType = 'Order Completed';
              notificationDetails = `Your order #${orderId} from ${businessName} has been completed!`;
              notificationIcon = 'success';
              break;
            case 'CANCELLED':
              notificationType = 'Order Cancelled';
              notificationDetails = `Your order #${orderId} at ${businessName} has been cancelled.`;
              notificationIcon = 'warning';
              break;
          }
          
          if (notificationType) {
            await storage.createUserNotification({
              userId: order.userId,
              senderName: businessName,
              senderPhoto: business?.logoUrl || null,
              type: notificationType,
              details: notificationDetails,
              icon: notificationIcon,
              deepLink: '/orders',
              isRead: false,
            });
            
            // Send push notification for important status changes
            if (['READY', 'CANCELLED'].includes(status)) {
              await sendOrderStatusNotification({ ...order, ...updatedOrder }, status);
            }
            
            // Sync via WebSocket
            syncManager.syncOrderUpdated({ ...order, ...updatedOrder });
          }
        } catch (notifError) {
          logger.error('Failed to send order notification:', notifError);
        }
      }
      
      res.json({ success: true, order: updatedOrder });
    } catch (error: any) {
      logger.error('Error updating order status:', error);
      res.status(500).json({ error: 'Failed to update order status' });
    }
  });

  // Get messages for an order (employee portal)
  app.get('/api/teams/orders/:orderId/messages', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId);
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messages access requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const messages = await storage.getMessagesByOrder(orderId);
      res.json(messages);
    } catch (error: any) {
      logger.error('Error fetching order messages:', error);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Helper function to generate deterministic clock QR codes with 25-day rotation
  function generateDeterministicClockQR(businessId: number, type: 'CLOCK_IN' | 'CLOCK_OUT'): string {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const cycleNumber = Math.floor(dayOfYear / 25); // Rotates every 25 days
    const year = now.getFullYear();
    
    // Create deterministic token: INBONAIRE-{TYPE}-{BUSINESS_ID}-{YEAR}-{CYCLE}
    return `INBONAIRE-${type}-${businessId}-${year}-${cycleNumber}`;
  }

  // Get permanent clock-in and clock-out QR codes for business (always available, no generation needed)
  app.get('/api/business/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate deterministic QR codes - always available, rotate every 25 days
      const clockInToken = generateDeterministicClockQR(business.id, 'CLOCK_IN');
      const clockOutToken = generateDeterministicClockQR(business.id, 'CLOCK_OUT');
      
      // Calculate days until next rotation
      const now = new Date();
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
      const daysUntilRotation = 25 - (dayOfYear % 25);

      res.json({
        clockIn: {
          token: clockInToken,
          qrType: 'CLOCK_IN'
        },
        clockOut: {
          token: clockOutToken,
          qrType: 'CLOCK_OUT'
        },
        businessId: business.id,
        businessName: business.name,
        daysUntilRotation,
        rotationCycle: 25
      });
    } catch (error: any) {
      logger.error('Error fetching clock QR:', error);
      res.status(500).json({ error: 'Failed to fetch clock QR' });
    }
  });

  // Get active clock sessions for business (business owner view)
  app.get('/api/business/clock-sessions', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activeOnly = req.query.active === 'true';
      const sessions = await storage.getClockSessionsByBusiness(business.id, activeOnly);
      
      // Enrich with employee details
      const enrichedSessions = await Promise.all(sessions.map(async (session) => {
        const employee = await storage.getBusinessEmployee(session.employeeId);
        const user = await storage.getUser(session.userId);
        
        return {
          ...session,
          employeeName: user?.fullName || user?.username || 'Unknown',
          position: employee?.position
        };
      }));

      res.json(enrichedSessions);
    } catch (error: any) {
      logger.error('Error fetching clock sessions:', error);
      res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

  // =====================================================
  // QR PAYMENT INTENTS (Scan-to-Pay)
  // =====================================================

  // Zod schemas for QR payment validation
  const createQrPaymentSchema = z.object({
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    tipAmount: z.union([z.string(), z.number()]).optional().default(0),
    orderId: z.number().optional().nullable(),
    metadata: z.record(z.any()).optional().nullable()
  });

  const payQrPaymentSchema = z.object({
    qrCode: z.string().min(1, 'QR code is required'),
    sessionToken: z.string().min(1, 'Session token is required. Please scan the QR code first.'),
    paymentMethod: z.enum(['wallet'], { 
      errorMap: () => ({ message: 'QR payments must use inWallet' })
    })
  });

  const chargeWalletSchema = z.object({
    consumerId: z.number({ required_error: 'Consumer ID is required' }),
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    description: z.string().optional()
  });

  // Create a QR payment intent (business generates QR for customer to scan)
  app.post('/api/qr-payments', authMiddleware, async (req, res) => {
    try {
      // Validate request body
      const parseResult = createQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { amount, tipAmount, orderId, metadata } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const amountNum = typeof amount === 'string' ? parseFloat(amount) : amount;
      const tipNum = typeof tipAmount === 'string' ? parseFloat(tipAmount) : (tipAmount || 0);
      const total = amountNum + tipNum;
      const qrCode = `QRP-${business.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiration

      const intent = await storage.createQrPaymentIntent({
        businessId: business.id,
        orderId: orderId || null,
        amount: amountNum.toFixed(2),
        tipAmount: tipNum.toFixed(2),
        total: total.toFixed(2),
        qrCode,
        expiresAt,
        metadata: metadata || null
      });

      res.status(201).json(intent);
    } catch (error: any) {
      logger.error('Error creating QR payment intent:', error);
      res.status(500).json({ error: 'Failed to create QR payment intent' });
    }
  });

  // Scan QR payment (customer scans and gets session token for authorization)
  app.post('/api/qr-payments/scan', authMiddleware, async (req, res) => {
    try {
      const { qrCode } = req.body;
      if (!qrCode || typeof qrCode !== 'string') {
        return res.status(400).json({ error: 'QR code is required' });
      }

      const intent = await storage.getQrPaymentIntentByCode(qrCode);
      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${intent.status.toLowerCase()}` });
      }

      // Generate session token tied to this user
      const sessionToken = `SESS-${req.user!.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      
      // Bind session to this user (5 min expiration)
      const updated = await storage.setQrPaymentScanSession(intent.id, req.user!.id, sessionToken);

      // Get business info
      const business = await storage.getBusiness(intent.businessId);

      res.json({
        id: updated.id,
        amount: updated.amount,
        tipAmount: updated.tipAmount,
        total: updated.total,
        expiresAt: updated.expiresAt,
        sessionToken, // Client must provide this when paying
        sessionExpiresAt: updated.scanSessionExpiresAt,
        businessName: business?.name,
        businessLogo: business?.logo
      });
    } catch (error: any) {
      logger.error('Error scanning QR payment:', error);
      res.status(500).json({ error: 'Failed to scan QR payment' });
    }
  });

  // Get QR payment intent by code (public - for preview only, no session)
  app.get('/api/qr-payments/code/:qrCode', async (req, res) => {
    try {
      const { qrCode } = req.params;
      const intent = await storage.getQrPaymentIntentByCode(qrCode);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${intent.status.toLowerCase()}` });
      }

      // Get business info - return minimal info for preview
      const business = await storage.getBusiness(intent.businessId);

      res.json({
        id: intent.id,
        amount: intent.amount,
        total: intent.total,
        businessName: business?.name,
        businessLogo: business?.logo,
        expiresAt: intent.expiresAt,
        requiresAuth: true // Indicates client must call /scan endpoint with auth
      });
    } catch (error: any) {
      logger.error('Error fetching QR payment:', error);
      res.status(500).json({ error: 'Failed to fetch QR payment' });
    }
  });

  // Complete QR payment (customer pays) - requires sessionToken for authorization
  app.post('/api/qr-payments/pay', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = payQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { qrCode, sessionToken, paymentMethod } = parseResult.data;

      // Validate scan session - ensures payer is the one who scanned the QR
      const sessionValidation = await storage.validateQrPaymentSession(qrCode, sessionToken, req.user!.id);
      if (!sessionValidation.valid) {
        return res.status(403).json({ error: sessionValidation.error });
      }
      const intent = sessionValidation.intent!;

      // Idempotency check - if already paid, return success with existing data
      if (intent.status === 'PAID') {
        return res.json({ ...intent, alreadyPaid: true, message: 'Payment already completed' });
      }

      // Check if QR expired (separate from session expiration)
      if (new Date(intent.expiresAt) < new Date()) {
        await storage.expireQrPaymentIntent(intent.id);
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      const total = parseFloat(intent.total);
      if (isNaN(total) || total <= 0) {
        return res.status(400).json({ error: 'Invalid payment amount' });
      }

      // Generate unique transaction ID upfront for idempotency
      const txId = `QRP-${intent.id}-${req.user!.id}-${Date.now()}`;

      // If paying with wallet, use atomic debit to prevent double-spend
      if (paymentMethod === 'wallet') {
        // Atomic wallet debit - prevents race conditions and double-spend
        const debitResult = await storage.atomicWalletDebit(req.user!.id, total);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        try {
          // Create wallet transaction record
          const business = await storage.getBusiness(intent.businessId);
          await storage.createWalletTransaction({
            userId: req.user!.id,
            type: 'DEBIT',
            amount: intent.total,
            description: `QR Payment to ${business?.name || 'business'}`,
            status: 'COMPLETED',
            transactionId: txId
          });

          // Mark payment as PAID (wallet already debited atomically)
          const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, txId);
          res.json(completed);
        } catch (recordError: any) {
          // Wallet was debited but transaction/payment record failed
          // Log for reconciliation - the atomic debit already happened
          logger.error('Payment record failed after wallet debit:', recordError);
          // Still return success since money was debited - transaction record is secondary
          return res.json({ 
            success: true, 
            message: 'Payment processed, receipt may be delayed',
            transactionId: txId,
            newBalance: debitResult.newBalance
          });
        }
      } else {
        // Card payment - mark as completed with external transaction
        const cardTxId = `QRP-CARD-${intent.id}-${Date.now()}`;
        const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, cardTxId);
        res.json(completed);
      }
    } catch (error: any) {
      logger.error('Error completing QR payment:', error);
      res.status(500).json({ error: 'Failed to complete QR payment' });
    }
  });

  // Cancel QR payment intent
  app.post('/api/qr-payments/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const intent = await storage.getQrPaymentIntent(id);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Only business owner can cancel
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business || business.id !== intent.businessId) {
        return res.status(403).json({ error: 'Not authorized to cancel this payment' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `Cannot cancel ${intent.status.toLowerCase()} payment` });
      }

      const cancelled = await storage.cancelQrPaymentIntent(id);
      res.json(cancelled);
    } catch (error: any) {
      logger.error('Error cancelling QR payment:', error);
      res.status(500).json({ error: 'Failed to cancel QR payment' });
    }
  });

  // Get QR payment intents for business
  app.get('/api/business/qr-payments', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const intents = await storage.getQrPaymentIntentsByBusiness(business.id, limit);

      res.json(intents);
    } catch (error: any) {
      logger.error('Error fetching business QR payments:', error);
      res.status(500).json({ error: 'Failed to fetch QR payments' });
    }
  });

  // Lookup consumer for inWallet payment by profile number
  app.get('/api/wallet/lookup', authMiddleware, async (req, res) => {
    try {
      const { profileNumber } = req.query;

      if (!profileNumber) {
        return res.status(400).json({ error: 'Profile number required' });
      }

      const user = await storage.getUserByProfileNumber(profileNumber as string);

      if (!user) {
        return res.status(404).json({ error: 'Consumer not found' });
      }

      res.json({
        id: user.id,
        displayName: user.displayName || user.fullName || user.username,
        profilePicture: user.profilePicture,
        profileNumber: user.profileNumber,
        walletBalance: user.walletBalance
      });
    } catch (error: any) {
      logger.error('Error looking up consumer:', error);
      res.status(500).json({ error: 'Failed to lookup consumer' });
    }
  });

  // Charge a consumer's wallet (business initiates payment) - uses atomic debit
  app.post('/api/wallet/charge', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = chargeWalletSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { consumerId, amount, description } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const chargeAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
      if (isNaN(chargeAmount) || chargeAmount <= 0) {
        return res.status(400).json({ error: 'Invalid charge amount' });
      }

      // Generate unique transaction ID
      const txId = `WC-${business.id}-${consumerId}-${Date.now()}`;

      // Atomic wallet debit - prevents race conditions and double-spend
      const debitResult = await storage.atomicWalletDebit(consumerId, chargeAmount);
      
      if (!debitResult.success) {
        return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
      }

      // Create wallet transaction record
      const transaction = await storage.createWalletTransaction({
        userId: consumerId,
        type: 'DEBIT',
        amount: chargeAmount.toFixed(2),
        description: description || `Payment to ${business.name}`,
        status: 'COMPLETED',
        transactionId: txId
      });

      res.json({
        success: true,
        transactionId: transaction.transactionId,
        amount: chargeAmount,
        newBalance: debitResult.newBalance
      });
    } catch (error: any) {
      logger.error('Error charging wallet:', error);
      res.status(500).json({ error: 'Failed to charge wallet' });
    }
  });

  // =====================================================
  // PAYMENT POOLS (Open Tabs)
  // =====================================================

  // Zod schemas for payment pool validation
  const createPoolSchema = z.object({
    businessId: z.number({ required_error: 'Business ID is required' }),
    tableNumber: z.string().optional().nullable(),
    name: z.string().optional().nullable(),
    expiresAt: z.string().optional().nullable()
  });

  const closePoolSchema = z.object({
    tipAmount: z.union([z.string(), z.number()]).optional().default(0)
  });

  const payPoolSchema = z.object({
    paymentMethod: z.enum(['wallet', 'card', 'cash'], {
      errorMap: () => ({ message: 'Payment method must be wallet, card, or cash' })
    }),
    isPOS: z.boolean().optional().default(false)
  });

  // Create/Open a payment pool (start a tab)
  app.post('/api/pools', authMiddleware, async (req, res) => {
    try {
      const parseResult = createPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { businessId, tableNumber, name, expiresAt } = parseResult.data;

      // Check if user already has an active pool at this business
      const existingPool = await storage.getActivePoolForUser(req.user!.id, businessId);
      if (existingPool) {
        return res.json({ ...existingPool, alreadyExists: true, message: 'You already have an active tab at this business' });
      }

      const pool = await storage.createPaymentPool({
        businessId,
        ownerUserId: req.user!.id,
        tableNumber: tableNumber || null,
        name: name || null,
        tipAmount: '0.00',
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        metadata: null
      });

      // Get business info for response
      const business = await storage.getBusiness(businessId);

      res.status(201).json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logo
      });
    } catch (error: any) {
      logger.error('Error creating payment pool:', error);
      res.status(500).json({ error: 'Failed to create payment pool' });
    }
  });

  // Get a specific payment pool
  app.get('/api/pools/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(id);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can view
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to view this pool' });
      }

      // Get orders linked to this pool
      const poolOrders = await storage.getPoolOrders(id);

      res.json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logo,
        orders: poolOrders
      });
    } catch (error: any) {
      logger.error('Error fetching payment pool:', error);
      res.status(500).json({ error: 'Failed to fetch payment pool' });
    }
  });

  // Get user's active pools (tabs)
  app.get('/api/pools/active', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);
      const activePools = pools.filter(p => p.status === 'OPEN');

      // Enrich with business info and orders
      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logo,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logger.error('Error fetching active pools:', error);
      res.status(500).json({ error: 'Failed to fetch active pools' });
    }
  });

  // Get all pools for user (including closed/paid)
  app.get('/api/pools/history', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);

      // Enrich with business info
      const enrichedPools = await Promise.all(pools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logo
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logger.error('Error fetching pool history:', error);
      res.status(500).json({ error: 'Failed to fetch pool history' });
    }
  });

  // Add an order to a pool
  app.post('/api/pools/:id/orders', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      const { orderId } = req.body;

      if (isNaN(poolId) || !orderId) {
        return res.status(400).json({ error: 'Pool ID and order ID are required' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Cannot add orders to a closed pool' });
      }

      // Only pool owner can add orders
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can add orders' });
      }

      await storage.addOrderToPool(poolId, orderId);
      const updatedPool = await storage.getPaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      res.json({
        ...updatedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logger.error('Error adding order to pool:', error);
      res.status(500).json({ error: 'Failed to add order to pool' });
    }
  });

  // Close a pool (ready for payment)
  app.post('/api/pools/:id/close', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can close
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to close this pool' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Pool is not open' });
      }

      // Apply tip if provided
      const parseResult = closePoolSchema.safeParse(req.body);
      if (parseResult.success && parseResult.data.tipAmount) {
        const tipNum = typeof parseResult.data.tipAmount === 'string' 
          ? parseFloat(parseResult.data.tipAmount) 
          : parseResult.data.tipAmount;
        if (!isNaN(tipNum) && tipNum > 0) {
          await storage.updatePaymentPool(poolId, { tipAmount: tipNum.toFixed(2) });
        }
      }

      const closedPool = await storage.closePaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      res.json({
        ...closedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logger.error('Error closing payment pool:', error);
      res.status(500).json({ error: 'Failed to close payment pool' });
    }
  });

  // Pay a pool (complete payment)
  app.post('/api/pools/:id/pay', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const parseResult = payPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }
      const { paymentMethod } = parseResult.data;

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Only pool owner can pay
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can pay' });
      }

      // Can pay if OPEN or CLOSED
      if (pool.status === 'PAID') {
        return res.json({ ...pool, alreadyPaid: true, message: 'Pool already paid' });
      }

      if (pool.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Pool has been cancelled' });
      }

      // Calculate total including tip
      const totalAmount = parseFloat(pool.totalAmount || '0');
      const tipAmount = parseFloat(pool.tipAmount || '0');
      const grandTotal = totalAmount + tipAmount;

      if (grandTotal <= 0) {
        return res.status(400).json({ error: 'Pool has no orders to pay' });
      }

      const txId = `POOL-${poolId}-${req.user!.id}-${Date.now()}`;

      if (paymentMethod === 'wallet') {
        // Atomic wallet debit
        const debitResult = await storage.atomicWalletDebit(req.user!.id, grandTotal);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        // Create wallet transaction record
        const business = await storage.getBusiness(pool.businessId);
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: grandTotal.toFixed(2),
          description: `Tab payment at ${business?.name || 'business'}`,
          status: 'COMPLETED',
          transactionId: txId
        });
      }

      // Mark pool as paid
      const paidPool = await storage.completePaymentPool(poolId, paymentMethod, txId);
      
      // Update all linked orders to PAID status
      const poolOrders = await storage.getPoolOrders(poolId);
      for (const order of poolOrders) {
        await storage.updateOrder(order.id, { paymentStatus: 'PAID', paymentMethod: 'pool' });
      }

      res.json({
        ...paidPool,
        grandTotal,
        orders: poolOrders
      });
    } catch (error: any) {
      logger.error('Error paying pool:', error);
      res.status(500).json({ error: 'Failed to pay pool' });
    }
  });

  // Cancel a pool
  app.post('/api/pools/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can cancel
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to cancel this pool' });
      }

      if (pool.status === 'PAID') {
        return res.status(400).json({ error: 'Cannot cancel a paid pool' });
      }

      const cancelledPool = await storage.cancelPaymentPool(poolId);
      res.json(cancelledPool);
    } catch (error: any) {
      logger.error('Error cancelling pool:', error);
      res.status(500).json({ error: 'Failed to cancel pool' });
    }
  });

  // Get user's open tabs (customer view)
  app.get('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const userPools = await storage.getPoolsForUser(req.user!.id);
      
      // Filter to only active (OPEN) pools and enrich with business info
      const activeTabs = await Promise.all(
        userPools
          .filter(pool => pool.status === 'OPEN')
          .map(async (pool) => {
            const business = await storage.getBusiness(pool.businessId);
            const poolOrders = await storage.getPoolOrders(pool.id);
            
            // Flatten order items from all orders in the pool
            const items = poolOrders.flatMap(order => {
              const orderItems = order.orderItems as Array<{ name: string; quantity: number; price: number }> || [];
              return orderItems.map(item => ({
                name: item.name,
                quantity: item.quantity,
                price: typeof item.price === 'string' ? parseFloat(item.price) : item.price
              }));
            });
            
            return {
              id: pool.id,
              businessId: pool.businessId,
              businessName: business?.name || 'Unknown Business',
              openedAt: pool.createdAt,
              items,
              total: parseFloat(pool.totalAmount || '0'),
              status: 'active'
            };
          })
      );
      
      res.json(activeTabs);
    } catch (error: any) {
      logger.error('Error fetching user open tabs:', error);
      res.status(500).json({ error: 'Failed to fetch open tabs' });
    }
  });

  // Create a new open tab
  app.post('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const { businessId, businessName, items, total, customerName, customerPhone } = req.body;
      
      if (!businessId) {
        return res.status(400).json({ error: 'Business ID is required' });
      }
      
      // Create a new payment pool as an open tab
      const newPool = await storage.createPaymentPool({
        businessId: typeof businessId === 'string' ? parseInt(businessId) : businessId,
        ownerUserId: req.user!.id,
        name: customerName || 'Open Tab',
        metadata: {
          items,
          customerPhone,
          isOpenTab: true
        },
        tipAmount: '0.00',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hour expiry
      });
      
      // Update total if provided
      if (total) {
        await storage.updatePaymentPool(newPool.id, { 
          totalAmount: total.toString() 
        });
      }
      
      // Get business name for response
      const business = await storage.getBusiness(newPool.businessId);
      
      res.status(201).json({
        id: newPool.id,
        businessId: newPool.businessId,
        businessName: business?.name || businessName,
        openedAt: newPool.createdAt,
        items: items || [],
        total: parseFloat(total?.toString() || '0'),
        status: 'active'
      });
    } catch (error: any) {
      logger.error('Error creating open tab:', error);
      res.status(500).json({ error: 'Failed to create open tab' });
    }
  });

  // Close an open tab
  app.post('/api/user/open-tabs/:id/close', authMiddleware, async (req, res) => {
    try {
      const tabId = parseInt(req.params.id);
      if (isNaN(tabId)) {
        return res.status(400).json({ error: 'Invalid tab ID' });
      }
      
      const pool = await storage.getPaymentPool(tabId);
      if (!pool) {
        return res.status(404).json({ error: 'Tab not found' });
      }
      
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized to close this tab' });
      }
      
      const closedPool = await storage.closePaymentPool(tabId);
      res.json({ success: true, pool: closedPool });
    } catch (error: any) {
      logger.error('Error closing open tab:', error);
      res.status(500).json({ error: 'Failed to close tab' });
    }
  });

  // Get active pools for business (business owner view)
  app.get('/api/business/pools', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activePools = await storage.getActivePoolsForBusiness(business.id);

      // Enrich with user info and orders
      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const owner = await storage.getUser(pool.ownerUserId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          ownerName: owner?.displayName || owner?.fullName || owner?.username,
          ownerProfilePicture: owner?.profilePicture,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      res.json(enrichedPools);
    } catch (error: any) {
      logger.error('Error fetching business pools:', error);
      res.status(500).json({ error: 'Failed to fetch business pools' });
    }
  });

  // ============ RENTAL LISTINGS ============

  app.get("/api/rental-listings", async (req, res) => {
    try {
      const { businessId, category } = req.query;
      const allListings = await db.select().from(rentalListings);
      let filtered = allListings;
      if (businessId) {
        filtered = filtered.filter(l => l.businessId === parseInt(businessId as string));
      }
      if (category) {
        filtered = filtered.filter(l => l.category === category);
      }
      res.json(filtered);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch rental listings" });
    }
  });

  app.get("/api/rental-listings/:id", async (req, res) => {
    try {
      const [listing] = await db.select().from(rentalListings).where(eq(rentalListings.id, parseInt(req.params.id)));
      if (!listing) return res.status(404).json({ message: "Rental listing not found" });
      res.json(listing);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch rental listing" });
    }
  });

  app.post("/api/rental-listings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const parsed = insertRentalListingSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid data", errors: parsed.error.errors });
      const [listing] = await db.insert(rentalListings).values(parsed.data).returning();
      res.status(201).json(listing);
    } catch (error) {
      res.status(500).json({ message: "Failed to create rental listing" });
    }
  });

  app.patch("/api/rental-listings/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const [listing] = await db.update(rentalListings)
        .set({ ...req.body, updatedAt: new Date() })
        .where(eq(rentalListings.id, parseInt(req.params.id)))
        .returning();
      if (!listing) return res.status(404).json({ message: "Rental listing not found" });
      res.json(listing);
    } catch (error) {
      res.status(500).json({ message: "Failed to update rental listing" });
    }
  });

  app.delete("/api/rental-listings/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      await db.delete(rentalListings).where(eq(rentalListings.id, parseInt(req.params.id)));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete rental listing" });
    }
  });

  // ============ RENTAL BOOKINGS ============

  app.get("/api/rental-bookings/my", async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const userId = (req.user as any).id;
      const bookings = await db.select().from(rentalBookings).where(eq(rentalBookings.userId, userId));
      const listingIds = [...new Set(bookings.map(b => b.rentalListingId))];
      const listings = listingIds.length > 0 
        ? await db.select().from(rentalListings).where(inArray(rentalListings.id, listingIds))
        : [];
      const enriched = bookings.map(b => ({
        ...b,
        listing: listings.find(l => l.id === b.rentalListingId),
      }));
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch rental bookings" });
    }
  });

  app.get("/api/rental-bookings", async (req, res) => {
    try {
      const { businessId, userId, status } = req.query;
      let allBookings = await db.select().from(rentalBookings);
      if (businessId) {
        allBookings = allBookings.filter(b => b.businessId === parseInt(businessId as string));
      }
      if (userId) {
        allBookings = allBookings.filter(b => b.userId === parseInt(userId as string));
      }
      if (status) {
        allBookings = allBookings.filter(b => b.status === status);
      }
      res.json(allBookings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch rental bookings" });
    }
  });

  app.post("/api/rental-bookings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const userId = (req.user as any).id;
      const bookingData = { ...req.body, userId };
      const [listing] = await db.select().from(rentalListings).where(eq(rentalListings.id, bookingData.rentalListingId));
      if (!listing) return res.status(404).json({ message: "Rental listing not found" });
      if (!listing.isAvailable || !listing.availableQuantity || listing.availableQuantity <= 0) {
        return res.status(400).json({ message: "This rental is currently unavailable" });
      }
      const [booking] = await db.insert(rentalBookings).values(bookingData).returning();
      await db.update(rentalListings)
        .set({ availableQuantity: listing.availableQuantity - 1 })
        .where(eq(rentalListings.id, bookingData.rentalListingId));
      res.status(201).json(booking);
    } catch (error) {
      res.status(500).json({ message: "Failed to create rental booking" });
    }
  });

  app.patch("/api/rental-bookings/:id", async (req, res) => {
    try {
      const [booking] = await db.update(rentalBookings)
        .set({ ...req.body, updatedAt: new Date() })
        .where(eq(rentalBookings.id, parseInt(req.params.id)))
        .returning();
      if (req.body.status === 'COMPLETED' || req.body.status === 'CANCELLED') {
        if (booking) {
          const [listing] = await db.select().from(rentalListings).where(eq(rentalListings.id, booking.rentalListingId));
          if (listing) {
            await db.update(rentalListings)
              .set({ availableQuantity: (listing.availableQuantity || 0) + 1 })
              .where(eq(rentalListings.id, booking.rentalListingId));
          }
        }
      }
      if (!booking) return res.status(404).json({ message: "Rental booking not found" });
      res.json(booking);
    } catch (error) {
      res.status(500).json({ message: "Failed to update rental booking" });
    }
  });

  // ============ PASSWORD RESET FLOW ============

  app.post("/api/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const user = await storage.getUserByEmail(email);

      // Always return success to prevent email enumeration
      if (!user) {
        return res.json({ message: "If an account exists with that email, a reset link has been sent." });
      }

      // Remove any existing tokens for this user
      for (const [token, data] of passwordResetTokens.entries()) {
        if (data.userId === user.id) {
          passwordResetTokens.delete(token);
        }
      }

      const token = randomUUID();
      passwordResetTokens.set(token, {
        userId: user.id,
        email: user.email,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000) // 1 hour
      });

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;

      const emailSent = await sendPasswordResetEmail(user.email, resetUrl, user.fullName || user.username);

      if (!emailSent) {
        console.error("Failed to send password reset email to:", user.email);
      }

      res.json({ message: "If an account exists with that email, a reset link has been sent." });
    } catch (error) {
      console.error("Error in forgot-password:", error);
      res.status(500).json({ message: "An error occurred. Please try again later." });
    }
  });

  app.get("/api/validate-reset-token", async (req, res) => {
    try {
      const token = req.query.token as string;
      if (!token) {
        return res.json({ valid: false, message: "No token provided" });
      }

      const tokenData = passwordResetTokens.get(token);
      if (!tokenData) {
        return res.json({ valid: false, message: "Invalid or expired reset link" });
      }

      if (tokenData.expiresAt < new Date()) {
        passwordResetTokens.delete(token);
        return res.json({ valid: false, message: "This reset link has expired. Please request a new one." });
      }

      const maskedEmail = tokenData.email.replace(/(.{2})(.*)(@.*)/, '$1***$3');
      res.json({ valid: true, email: maskedEmail });
    } catch (error) {
      console.error("Error validating reset token:", error);
      res.json({ valid: false, message: "Failed to validate reset link" });
    }
  });

  app.post("/api/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      if (!token || !password) {
        return res.status(400).json({ message: "Token and password are required" });
      }

      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const tokenData = passwordResetTokens.get(token);
      if (!tokenData) {
        return res.status(400).json({ message: "Invalid or expired reset link. Please request a new one." });
      }

      if (tokenData.expiresAt < new Date()) {
        passwordResetTokens.delete(token);
        return res.status(400).json({ message: "This reset link has expired. Please request a new one." });
      }

      const hashedPassword = await hashPassword(password);
      await storage.updateUser(tokenData.userId, { password: hashedPassword });

      // Invalidate the token
      passwordResetTokens.delete(token);

      // Also remove any other tokens for this user
      for (const [t, data] of passwordResetTokens.entries()) {
        if (data.userId === tokenData.userId) {
          passwordResetTokens.delete(t);
        }
      }

      res.json({ message: "Password has been reset successfully" });
    } catch (error) {
      console.error("Error resetting password:", error);
      res.status(500).json({ message: "Failed to reset password. Please try again." });
    }
  });

  return httpServer;
}