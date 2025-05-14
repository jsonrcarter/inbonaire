import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, hashPassword } from "./auth";
import { initializePermissions, authMiddleware, rbacMiddleware } from "./rbac";
import { initializeFirebase } from "./firebase";
import { logger } from "./logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import Stripe from 'stripe';

// Initialize Stripe with the secret key
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required environment variable: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Function to seed the database with superadmin account
async function seedDatabase() {
  try {
    // Clear existing data
    await storage.clearAllData();

    // Create superadmin user
    const superadminPassword = await hashPassword("Bonaireishome01");
    const superadmin = await storage.createUser({
      username: "MasterJ-son",
      email: "j-soncarter@hotmail.com",
      password: superadminPassword,
      fullName: "Jason Carter",
      role: "SUPERADMIN",
      emailVerified: true
    });

    console.log("Database seeded successfully - superadmin account created");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);
  
  // Initialize Firebase Admin for notifications and auth
  initializeFirebase();
  
  // Initialize RBAC permissions
  await initializePermissions();
  
  // Try to seed the database with superadmin account
  try {
    await seedDatabase();
  } catch (error) {
    logger.error("Error seeding database during startup", { error });
  }

  // API Routes
  
  // User routes
  app.get("/api/user/profile", authMiddleware, async (req, res) => {
    try {
      res.json(req.user);
    } catch (error) {
      res.status(500).json({ error: "Failed to get user profile" });
    }
  });
  
  // Business routes
  app.get("/api/businesses", async (req, res) => {
    try {
      const businesses = await storage.getBusinessesByType(req.query.type as string || "ALL");
      res.json(businesses);
    } catch (error) {
      res.status(500).json({ error: "Failed to get businesses" });
    }
  });
  
  app.get("/api/businesses/:id", async (req, res) => {
    try {
      const business = await storage.getBusiness(parseInt(req.params.id));
      if (!business) return res.status(404).json({ error: "Business not found" });
      res.json(business);
    } catch (error) {
      res.status(500).json({ error: "Failed to get business" });
    }
  });
  
  // Analytics routes (superadmin access only)
  app.get("/api/analytics/platform", rbacMiddleware(["SUPERADMIN"]), async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();
      res.json({ message: "Analytics endpoints are not fully implemented yet" });
    } catch (error) {
      res.status(500).json({ error: "Failed to get platform analytics" });
    }
  });

  // Stripe webhook
  app.post("/api/webhook/stripe", async (req, res) => {
    try {
      // Implement your Stripe webhook handling
      res.sendStatus(200);
    } catch (error) {
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Create an HTTP server
  const httpServer = createServer(app);
  
  // Set up WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws: WebSocket) => {
    logger.info('New WebSocket connection established');
    
    ws.on('message', (message: Buffer) => {
      try {
        const parsedMessage = JSON.parse(message.toString());
        logger.info('Received WebSocket message', { type: parsedMessage.type });
        
        // Echo back for now
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ 
            type: 'ECHO', 
            data: parsedMessage,
            timestamp: new Date().toISOString()
          }));
        }
      } catch (error) {
        logger.error('Error processing WebSocket message', { error });
      }
    });
    
    ws.on('close', () => {
      logger.info('WebSocket connection closed');
    });
  });

  return httpServer;
}