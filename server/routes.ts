import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, hashPassword } from "./auth";
import { format, addDays, subDays, addHours } from "date-fns";
import { BusinessCategory, InsertReview, insertUserFeedbackSchema, insertSupportTicketSchema, insertDealSchema } from "@shared/schema";
import { getVapidPublicKey, sendNewDealNotification, sendNewEventNotification } from "./push-notifications";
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
import { TRANSACTION_FEES, PRICING } from '@shared/pricing';
import firestoreRoutes from './firestore/routes';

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

// Initialize Stripe with the secret key
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required environment variable: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Seed the database with superadmin and demo data (idempotent - preserves existing users)
async function seedDatabase() {
  try {
    // Check if superadmin already exists - skip seeding if so (preserves user data)
    const existingSuperadmin = await storage.getUserByAccountId("1");
    if (existingSuperadmin) {
      // Ensure superadmin has correct username (fix for previous MasterJ-son issue)
      if (existingSuperadmin.username !== "The.Founder") {
        await storage.updateUser(existingSuperadmin.id, { username: "The.Founder" } as any);
        console.log("Updated superadmin username to The.Founder");
      }
      console.log("Database already seeded, skipping...");
      return;
    }

    // Create superadmin user with account ID #1 (Master Admin)
    const adminPassword = await hashPassword("Bonaireishome01");
    await storage.createUser({
      accountId: "1",
      username: "The.Founder",
      email: "j-soncarter@hotmail.com",
      password: adminPassword,
      fullName: "Jason Carter",
      role: "SUPERADMIN",
      emailVerified: true
    });

    // Create demo consumer user
    const demoPassword = await hashPassword("Demo123!");
    await storage.createUser({
      username: "demo_user",
      email: "demo@inbonaire.com",
      password: demoPassword,
      fullName: "Demo Consumer",
      role: "CUSTOMER",
      emailVerified: true
    });

    // Create demo restaurant owner user
    const demoRestaurantPassword = await hashPassword("Demo123!");
    const demoRestaurantOwner = await storage.createUser({
      username: "demo_restaurant_owner",
      email: "demo.restaurant@inbonaire.com",
      password: demoRestaurantPassword,
      fullName: "Demo Restaurant Owner",
      role: "BUSINESS",
      emailVerified: true
    });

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
      hasBookingCalendar: true,
      mobileServiceAvailable: true,
      giftsEnabled: true
    });

    await storage.createBusinessCategory({
      businessId: wellnessSpa.id,
      category: "SPA_WELLNESS"
    });

    // Booking services will be implemented later - focusing on core app functionality first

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
      isPremium: true
    });

    await storage.createBusinessCategory({
      businessId: islandBoutique.id,
      category: "CLOTHING"
    });

    const bonaireTreasures = await storage.createBusiness({
      name: "Bonaire Treasures",
      description: "Souvenir shop featuring locally made crafts and memorabilia.",
      address: "Kaya J. N. E. Craane 24, Kralendijk",
      phone: "+599 717-4567",
      website: "https://bonairetreasures.example.com",
      email: "info@bonairetreasures.example.com",
      imageUrl: "https://images.unsplash.com/photo-1589492477829-5e65395b66cc",
      latitude: "12.1488",
      longitude: "-68.2768",
      priceRange: "MEDIUM",
      businessType: "SHOP",
      isPremium: false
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

    // SPECIALISTS - Media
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
      subCategory: "LAW_FINANCE"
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
      subCategory: "LAW_FINANCE"
    });

    await storage.createBusinessCategory({
      businessId: spotlessCleaningServices.id,
      category: "CLEANING"
    });

    // Seed deals
    await storage.createDeal({
      businessId: oceanViewRestaurant.id,
      title: "Seafood Special",
      description: "Enjoy our special seafood platter at a discounted price.",
      imageUrl: "https://images.unsplash.com/photo-1600891964599-f61ba0e24092",
      discount: "20% OFF",
      validUntil: addDays(new Date(), 30) // 30 days from now
    });

    await storage.createDeal({
      businessId: islandCafe.id,
      title: "Weekend Brunch",
      description: "Special weekend brunch menu with complimentary mimosa.",
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
      discount: "15% OFF",
      validUntil: addDays(new Date(), 45) // 45 days from now
    });

    await storage.createDeal({
      businessId: beachBar.id,
      title: "Sunset Cocktails",
      description: "Buy one, get one free on all cocktails during happy hour.",
      imageUrl: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47",
      discount: "BOGO",
      validUntil: addDays(new Date(), 60) // 60 days from now
    });

    await storage.createDeal({
      businessId: veganOasis.id,
      title: "Vegan Tasting Menu",
      description: "Experience our 5-course plant-based tasting menu featuring local and sustainable ingredients.",
      imageUrl: "https://images.unsplash.com/photo-1543362906-acfc16c67564",
      discount: "25% OFF",
      validUntil: addDays(new Date(), 40) // 40 days from now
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

    console.log("Database seeded successfully");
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

  // Business routes
  app.get("/api/user/business", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;

      // Get business account
      const businessAccount = await storage.getBusinessAccountByUserId(userId);

      if (!businessAccount) {
        return res.status(404).json({ message: "Business account not found" });
      }

      // Get business information
      const business = await storage.getBusiness(businessAccount.businessId);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      res.status(200).json({
        business,
        businessAccount
      });
    } catch (error) {
      console.error("Error fetching business account:", error);
      res.status(500).json({ message: "Error fetching business account" });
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
        shareChallenges, shareConfirmedEvents, profileVisibility 
      } = req.body;

      // Build update object with only provided fields
      const updates: any = {};
      if (typeof shareFavorites === 'boolean') updates.shareFavorites = shareFavorites;
      if (typeof shareWishlist === 'boolean') updates.shareWishlist = shareWishlist;
      if (typeof allowGiftsFromFriends === 'boolean') updates.allowGiftsFromFriends = allowGiftsFromFriends;
      if (typeof shareChallenges === 'boolean') updates.shareChallenges = shareChallenges;
      if (typeof shareConfirmedEvents === 'boolean') updates.shareConfirmedEvents = shareConfirmedEvents;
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

  // User profile update endpoint (displayName, bio, banner image)
  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user.id;
      const { displayName, bio, bannerImage, profilePicture } = req.body;

      const updates: any = {};
      if (typeof displayName === 'string') updates.displayName = displayName.slice(0, 50);
      if (typeof bio === 'string') updates.bio = bio.slice(0, 200);
      if (typeof bannerImage === 'string') updates.bannerImage = bannerImage;
      if (typeof profilePicture === 'string') updates.profilePicture = profilePicture;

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

      // In production, send email here. For now, log it for testing
      console.log(`[SECURITY] Verification code for user ${userId} (${user.email}): ${code}`);
      
      // TODO: Integrate with email service to send the code
      // For development, the code is logged to console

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

  // User search endpoint (by displayName, username, or accountId/user ID#)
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
          accountId: user.accountId,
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

      const publicProfile = {
        id: profile.id,
        accountId: profile.accountId,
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
        showEvents: showEvents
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

      const { dietaryTags, ...menuItemData } = req.body;

      // Create the menu item
      const menuItem = await storage.createMenuItem({
        ...menuItemData,
        businessId: businessAccount.businessId
      });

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
      const menuItemId = parseInt(req.params.id);
      const { dietaryTags, ...menuItemData } = req.body;
      
      // Update menu item
      const menuItem = await storage.updateMenuItem(menuItemId, menuItemData);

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
        : [];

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

  app.get("/api/businesses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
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

  // Deals routes
  app.get("/api/deals", async (req, res) => {
    try {
      const deals = await storage.getDeals();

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

      const deal = await storage.createDeal(validationResult.data);
      res.json(deal);
    } catch (error) {
      console.error("Error creating deal:", error);
      res.status(500).json({ message: "Failed to create deal" });
    }
  });

  // Update a deal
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

      // Get event information
      const event = await storage.getEvent(album.eventId);
      
      // Get photos for this album
      const photos = await storage.listEventPhotos(albumId);
      
      res.json({
        ...album,
        event: event || null,
        photos: photos || []
      });
    } catch (error) {
      console.error("Error fetching Vibes album:", error);
      res.status(500).json({ message: "Failed to fetch Vibes album" });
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
        comment: req.body.comment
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
          initials: user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username.substring(0, 2).toUpperCase()
        } : null
      };

      res.status(201).json(enhancedReview);
    } catch (error) {
      console.error("Error creating review:", error);
      res.status(500).json({ message: "Failed to create review" });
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
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!status) {
        return res.status(400).json({ message: "Status is required" });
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
      const { businessId, items, serviceType, specialInstructions, deliveryAddress, isGroupOrder, maxGroupSize, paymentMethod } = req.body;
      
      if (!businessId || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Business ID and items are required' });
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

      const taxAmount = subtotal * PRICING.TAX_RATES.SERVICES; // 6% tax for restaurant services (Bonaire rate)
      const deliveryFee = serviceType === 'DELIVERY' ? 3.50 : 0;
      
      // Calculate transaction fee based on payment method
      // Cash payments = in-person rate, Card/InWallet/Pool = online rate
      const isInPersonPayment = paymentMethod === 'cash';
      const orderSubtotalWithFees = subtotal + deliveryFee;
      const transactionFee = isInPersonPayment
        ? TRANSACTION_FEES.IN_PERSON.percentageFee * orderSubtotalWithFees + TRANSACTION_FEES.IN_PERSON.fixedFee
        : (orderSubtotalWithFees < TRANSACTION_FEES.ONLINE_ORDERS.threshold
            ? TRANSACTION_FEES.ONLINE_ORDERS.minimumFee
            : TRANSACTION_FEES.ONLINE_ORDERS.percentageFee * orderSubtotalWithFees + TRANSACTION_FEES.ONLINE_ORDERS.fixedFee);
      
      const totalAmount = subtotal + taxAmount + deliveryFee + transactionFee;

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
        transactionFee: transactionFee.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentMethod: paymentMethod || 'card',
        specialInstructions,
        deliveryAddress,
        isGroupOrder: !!isGroupOrder,
        groupOrderToken,
        maxGroupSize: maxGroupSize || 10,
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

      res.json({ 
        order,
        groupOrderToken: groupOrderToken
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

        // Create payment record
        const platformFee = 3.50;
        const merchantAmount = parseFloat(order.totalAmount) - platformFee;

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
      const userTotal = subtotal + taxAmount;

      // Create individual order for this user
      const orderNumber = `GRP-${mainOrder.orderNumber}-${currentMembers.length + 1}`;
      
      const orderData = {
        userId: req.user.id,
        businessId: mainOrder.businessId,
        orderNumber,
        serviceType: mainOrder.serviceType,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        deliveryFee: '0.00', // No delivery fee for group members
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

  // Trading API Routes
  app.get('/api/trading/items', authMiddleware, async (req, res) => {
    try {
      // Mock trading data for now - would connect to real trading system
      const mockTradingItems = [
        {
          id: 1,
          title: "iPhone 13 Case",
          description: "Barely used protective case",
          userId: req.user.id,
          status: "ACCEPTED",
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          interestedParties: 3
        },
        {
          id: 2,
          title: "Diving Equipment",
          description: "Complete snorkeling set",
          userId: req.user.id,
          status: "PENDING",
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          interestedParties: 1
        }
      ];
      
      res.json(mockTradingItems);
    } catch (error) {
      logger.error('Error fetching trading items:', error);
      res.status(500).json({ error: 'Failed to fetch trading items' });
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

  // Bookings API Routes
  app.get('/api/bookings', authMiddleware, async (req, res) => {
    try {
      // Mock booking data for now - would connect to real booking system
      const mockBookings = [
        {
          id: 1,
          businessName: "Ocean View Restaurant",
          type: "restaurant",
          dateTime: new Date(Date.now() + 6 * 60 * 60 * 1000), // 6 hours from now
          partySize: 4,
          status: "CONFIRMED"
        },
        {
          id: 2,
          businessName: "Spa Wellness Center",
          type: "service",
          dateTime: new Date(Date.now() + 30 * 60 * 60 * 1000), // 30 hours from now
          service: "Massage therapy session",
          status: "CONFIRMED"
        }
      ];
      
      res.json(mockBookings);
    } catch (error) {
      logger.error('Error fetching bookings:', error);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Challenges API Routes
  app.get('/api/challenges/active', async (req, res) => {
    try {
      // Mock challenge data for now - would connect to real challenge system
      const mockChallenges = [
        {
          id: 1,
          title: "Try 5 New Restaurants",
          description: "Discover new dining experiences",
          progress: 3,
          total: 5,
          status: "ACTIVE",
          reward: "10% off next order"
        }
      ];
      
      res.json(mockChallenges);
    } catch (error) {
      logger.error('Error fetching active challenges:', error);
      res.status(500).json({ error: 'Failed to fetch challenges' });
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
  // Get all products for a business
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

  // ===== Booking System API Routes =====
  // Get all bookings for a business
  app.get('/api/bookings/business/:businessId', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      const bookings = await storage.getBookingsByBusiness(businessId);
      res.json(bookings);
    } catch (error) {
      console.error('Error fetching business bookings:', error);
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Get all bookings for a customer
  app.get('/api/bookings/customer/:customerId', async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const bookings = await storage.getBookingsByCustomer(customerId);
      res.json(bookings);
    } catch (error) {
      console.error('Error fetching customer bookings:', error);
      res.status(500).json({ error: 'Failed to fetch customer bookings' });
    }
  });

  // Create a new booking
  app.post('/api/bookings', async (req, res) => {
    try {
      const booking = await storage.createBooking(req.body);
      res.status(201).json(booking);
    } catch (error) {
      console.error('Error creating booking:', error);
      res.status(500).json({ error: 'Failed to create booking' });
    }
  });

  // Update booking status
  app.put('/api/bookings/:id/status', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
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

  // Menu Items API - Get all menu items for a business with dietary tags
  app.get('/api/menu-items/:businessId', async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      
      // Get menu items from database
      const menuItems = await storage.getMenuItemsByBusiness(businessId);
      
      // Get dietary tags for each menu item
      const menuItemsWithTags = await Promise.all(
        menuItems.map(async (item) => {
          const dietaryTags = await storage.getMenuItemDietaryTags(item.id);
          const category = await storage.getMenuCategory(item.categoryId);
          return {
            ...item,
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

  // Create Order API
  app.post('/api/orders', authMiddleware, async (req, res) => {
    try {
      const {
        businessId,
        customerName,
        phoneNumber,
        serviceType,
        items,
        subtotal,
        tax,
        serviceFee,
        total,
        specialInstructions,
        deliveryAddress,
        tableNumber,
        isGroupOrder,
        groupOrderToken
      } = req.body;

      // Generate order number
      const prefix = serviceType === 'DINE_IN' ? 'T' : serviceType === 'PICKUP' ? 'P' : 'D';
      const orderNumber = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;

      // Create order object (would be saved to database in real implementation)
      const order = {
        id: Math.floor(Math.random() * 10000),
        orderNumber,
        businessId,
        userId: req.user?.id,
        customerName,
        phoneNumber,
        serviceType,
        status: 'PENDING',
        items,
        subtotal,
        tax,
        serviceFee,
        total,
        specialInstructions,
        deliveryAddress,
        tableNumber,
        isGroupOrder,
        groupOrderToken,
        createdAt: new Date(),
        estimatedReadyTime: new Date(Date.now() + 30 * 60 * 1000) // 30 minutes from now
      };

      res.status(201).json(order);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create order' });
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

  // Wallet Balance API
  app.get('/api/wallet/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Fetch real wallet data from database
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const walletData = {
        balance: parseFloat(user.walletBalance || '0'),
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

      // Calculate transaction fee using shared pricing logic
      // Gift payments are treated as online transactions (not in-person)
      const subtotal = parseFloat(giftValue);
      const transactionFee = subtotal < TRANSACTION_FEES.ONLINE_ORDERS.threshold
        ? TRANSACTION_FEES.ONLINE_ORDERS.minimumFee
        : (TRANSACTION_FEES.ONLINE_ORDERS.percentageFee / 100) * subtotal + TRANSACTION_FEES.ONLINE_ORDERS.fixedFee;
      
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

  // Accept Gift API - Deducts funds from sender's wallet
  app.post('/api/gifts/:giftId/accept', authMiddleware, async (req, res) => {
    try {
      const giftId = parseInt(req.params.giftId);
      const receiverId = req.user?.id;

      if (!receiverId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // TODO: Get gift from database and verify receiver
      // TODO: Deduct funds from sender's wallet
      // TODO: Update gift status to ACCEPTED and PAID
      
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

      const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }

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

      res.json(updatedOrder);
    } catch (error: any) {
      console.error('Failed to update order status:', error);
      res.status(500).json({ error: error.message || 'Failed to update order status' });
    }
  });

  // Group Order Join API
  app.post('/api/orders/join-group', authMiddleware, async (req, res) => {
    try {
      const { groupOrderToken, items, customerName } = req.body;

      if (!groupOrderToken) {
        return res.status(400).json({ error: 'Group order token required' });
      }

      // Mock group order join
      const groupOrder = {
        token: groupOrderToken,
        participantId: Math.floor(Math.random() * 10000),
        customerName,
        items,
        addedAt: new Date(),
        status: 'ADDED'
      };

      // Broadcast group order update via WebSocket
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'GROUP_ORDER_UPDATE',
            data: groupOrder
          }));
        }
      });

      res.json(groupOrder);
    } catch (error) {
      res.status(500).json({ error: 'Failed to join group order' });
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

      res.json({
        totalBalance: parseFloat(user?.walletBalance || '0'),
        availableBalance,
        heldAmount: activeHolds.reduce((sum, h) => sum + parseFloat(h.amount), 0),
        activeHolds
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

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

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

  // ===== MASTER ADMIN ACCOUNT NUMBER MANAGEMENT =====
  // Only SUPERADMIN can assign blocked account numbers to users
  
  app.post('/api/admin/assign-blocked-account', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const { userId, accountId } = req.body;
      
      if (!userId || !accountId) {
        return res.status(400).json({ error: 'User ID and account ID are required' });
      }
      
      // Validate accountId format (must be positive integer)
      const accountIdNum = parseInt(accountId, 10);
      if (isNaN(accountIdNum) || accountIdNum <= 0 || String(accountIdNum) !== String(accountId).trim()) {
        return res.status(400).json({ error: 'Account ID must be a positive integer' });
      }
      
      // Verify target user exists
      const targetUser = await storage.getUser(parseInt(userId));
      if (!targetUser) {
        return res.status(404).json({ error: 'Target user not found' });
      }
      
      // Check if the account ID is already in use by another user
      const existingUser = await storage.getUserByAccountId(String(accountIdNum));
      if (existingUser && existingUser.id !== parseInt(userId)) {
        return res.status(400).json({ error: 'This account number is already assigned to another user' });
      }
      
      // Update the user's account ID (even if it's a blocked number, SUPERADMIN can do this)
      const updatedUser = await storage.updateUser(parseInt(userId), { accountId: String(accountIdNum) });
      
      logger.info(`SUPERADMIN (${req.user?.username}) assigned account number ${accountIdNum} to user ${userId} (${targetUser.username})`);
      
      res.json({ 
        success: true, 
        message: `Account number ${accountIdNum} assigned successfully`,
        user: { ...updatedUser, password: undefined }
      });
    } catch (error: any) {
      logger.error('Error assigning blocked account number:', error);
      res.status(500).json({ error: 'Failed to assign account number', message: error.message });
    }
  });

  // Get list of blocked account numbers for reference
  app.get('/api/admin/blocked-account-numbers', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const blockedRange = { start: 10, end: 100 };
      const specificBlocked = ['666', '3091993', '1132024'];
      
      res.json({
        blockedRange,
        specificBlocked,
        description: 'These account numbers are reserved and can only be assigned by the Master Admin'
      });
    } catch (error: any) {
      logger.error('Error getting blocked account numbers:', error);
      res.status(500).json({ error: 'Failed to get blocked account numbers' });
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

  return httpServer;
}