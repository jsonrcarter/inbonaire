import express, { type Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, hashPassword } from "./auth";
import { initializePermissions, authMiddleware, rbacMiddleware } from "./rbac";
import { initializeFirebase } from "./firebase";
import { logger } from "./logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import Stripe from 'stripe';
import path from 'path';
import fs from 'fs';
import { fileUploadMiddleware, ensureUploadDirectories, processUploadedFile } from "./file-upload";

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

  // Business Story endpoints
  // Get all stories for a business
  app.get("/api/businesses/:businessId/stories", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      
      const stories = await storage.getBusinessStories(businessId);
      res.json(stories);
    } catch (error) {
      logger.error("Error fetching business stories", { error });
      res.status(500).json({ error: "Failed to fetch business stories" });
    }
  });
  
  // Get a specific story
  app.get("/api/stories/:storyId", async (req, res) => {
    try {
      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid story ID" });
      }
      
      const story = await storage.getBusinessStory(storyId);
      if (!story) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      res.json(story);
    } catch (error) {
      logger.error("Error fetching story", { error });
      res.status(500).json({ error: "Failed to fetch story" });
    }
  });
  
  // Create a new story
  app.post("/api/businesses/:businessId/stories", fileUploadMiddleware, async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      
      // TODO: Add validation to ensure user is authorized to add stories for this business
      
      // Process the uploaded file
      if (!req.files || Object.keys(req.files).length === 0) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      try {
        // Process the file upload
        const { url: mediaUrl, mediaType } = await processUploadedFile(req);
        
        // Create the story with the file URL
        const caption = req.body.caption || null;
        const displayOrder = req.body.displayOrder ? parseInt(req.body.displayOrder) : null;
        
        const newStory = await storage.createBusinessStory({
          businessId,
          mediaUrl,
          mediaType,
          caption,
          displayOrder,
          isActive: true,
          expiresAt: null // Doesn't expire by default
        });
        
        res.status(201).json(newStory);
      } catch (uploadError) {
        logger.error("Error processing file upload", { error: uploadError });
        return res.status(400).json({ error: "Failed to process file upload" });
      }
      
    } catch (error) {
      logger.error("Error creating story", { error });
      res.status(500).json({ error: "Failed to create story" });
    }
  });
  
  // Update a story
  app.patch("/api/stories/:storyId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid story ID" });
      }
      
      // Get the story to check ownership
      const story = await storage.getBusinessStory(storyId);
      if (!story) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      // TODO: Add validation to ensure user is authorized to update this story
      
      const updatedStory = await storage.updateBusinessStory(storyId, req.body);
      if (!updatedStory) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      res.json(updatedStory);
    } catch (error) {
      logger.error("Error updating story", { error });
      res.status(500).json({ error: "Failed to update story" });
    }
  });
  
  // Delete a story
  app.delete("/api/stories/:storyId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid story ID" });
      }
      
      // Get the story to check ownership
      const story = await storage.getBusinessStory(storyId);
      if (!story) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      // TODO: Add validation to ensure user is authorized to delete this story
      
      const deleted = await storage.deleteBusinessStory(storyId);
      if (!deleted) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      res.sendStatus(204);
    } catch (error) {
      logger.error("Error deleting story", { error });
      res.status(500).json({ error: "Failed to delete story" });
    }
  });
  
  // Update story order
  app.post("/api/businesses/:businessId/stories/reorder", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      
      if (!req.body.storyIds || !Array.isArray(req.body.storyIds)) {
        return res.status(400).json({ error: "Invalid story IDs array" });
      }
      
      // TODO: Add validation to ensure user is authorized to reorder stories for this business
      
      const success = await storage.updateBusinessStoryOrder(businessId, req.body.storyIds);
      if (!success) {
        return res.status(400).json({ error: "Failed to reorder stories" });
      }
      
      res.sendStatus(200);
    } catch (error) {
      logger.error("Error reordering stories", { error });
      res.status(500).json({ error: "Failed to reorder stories" });
    }
  });
  
  // Record a story view
  app.post("/api/stories/:storyId/view", async (req, res) => {
    try {
      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid story ID" });
      }
      
      // Get the user ID if authenticated, otherwise use null
      const userId = req.isAuthenticated() ? req.user.id : null;
      
      const story = await storage.getBusinessStory(storyId);
      if (!story) {
        return res.status(404).json({ error: "Story not found" });
      }
      
      // Record the view
      await storage.recordStoryView({
        storyId,
        userId,
        ipAddress: req.ip,
        userAgent: req.get("User-Agent") || null,
        completedViewing: true,
        viewDuration: null, // We don't track view duration in this basic implementation
        viewSource: 'app'
      });
      
      res.sendStatus(200);
    } catch (error) {
      logger.error("Error recording story view", { error });
      res.status(500).json({ error: "Failed to record story view" });
    }
  });
  
  // Business Story Collection endpoints
  // Get all collections for a business
  app.get("/api/businesses/:businessId/collections", async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      
      const collections = await storage.getBusinessStoryCollections(businessId);
      res.json(collections);
    } catch (error) {
      logger.error("Error fetching story collections", { error });
      res.status(500).json({ error: "Failed to fetch story collections" });
    }
  });
  
  // Get stories in a collection
  app.get("/api/collections/:collectionId/stories", async (req, res) => {
    try {
      const collectionId = parseInt(req.params.collectionId);
      if (isNaN(collectionId)) {
        return res.status(400).json({ error: "Invalid collection ID" });
      }
      
      const stories = await storage.getStoriesInCollection(collectionId);
      res.json(stories);
    } catch (error) {
      logger.error("Error fetching stories in collection", { error });
      res.status(500).json({ error: "Failed to fetch stories in collection" });
    }
  });
  
  // Create a collection
  app.post("/api/businesses/:businessId/collections", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const businessId = parseInt(req.params.businessId);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: "Invalid business ID" });
      }
      
      // TODO: Add validation to ensure user is authorized to add collections for this business
      
      const newCollection = await storage.createBusinessStoryCollection({
        businessId,
        ...req.body
      });
      
      res.status(201).json(newCollection);
    } catch (error) {
      logger.error("Error creating collection", { error });
      res.status(500).json({ error: "Failed to create collection" });
    }
  });
  
  // Update a collection
  app.patch("/api/collections/:collectionId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const collectionId = parseInt(req.params.collectionId);
      if (isNaN(collectionId)) {
        return res.status(400).json({ error: "Invalid collection ID" });
      }
      
      // Get the collection to check ownership
      const collection = await storage.getBusinessStoryCollection(collectionId);
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }
      
      // TODO: Add validation to ensure user is authorized to update this collection
      
      const updatedCollection = await storage.updateBusinessStoryCollection(collectionId, req.body);
      if (!updatedCollection) {
        return res.status(404).json({ error: "Collection not found" });
      }
      
      res.json(updatedCollection);
    } catch (error) {
      logger.error("Error updating collection", { error });
      res.status(500).json({ error: "Failed to update collection" });
    }
  });
  
  // Delete a collection
  app.delete("/api/collections/:collectionId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const collectionId = parseInt(req.params.collectionId);
      if (isNaN(collectionId)) {
        return res.status(400).json({ error: "Invalid collection ID" });
      }
      
      // Get the collection to check ownership
      const collection = await storage.getBusinessStoryCollection(collectionId);
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }
      
      // TODO: Add validation to ensure user is authorized to delete this collection
      
      const deleted = await storage.deleteBusinessStoryCollection(collectionId);
      if (!deleted) {
        return res.status(404).json({ error: "Collection not found" });
      }
      
      res.sendStatus(204);
    } catch (error) {
      logger.error("Error deleting collection", { error });
      res.status(500).json({ error: "Failed to delete collection" });
    }
  });
  
  // Add story to collection
  app.post("/api/collections/:collectionId/stories/:storyId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const collectionId = parseInt(req.params.collectionId);
      const storyId = parseInt(req.params.storyId);
      
      if (isNaN(collectionId) || isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid collection or story ID" });
      }
      
      // TODO: Add validation to ensure user is authorized to update this collection
      
      const displayOrder = req.body.displayOrder ? parseInt(req.body.displayOrder) : undefined;
      
      const collectionItem = await storage.addStoryToCollection(collectionId, storyId, displayOrder);
      res.status(201).json(collectionItem);
    } catch (error) {
      logger.error("Error adding story to collection", { error });
      res.status(500).json({ error: "Failed to add story to collection" });
    }
  });
  
  // Remove story from collection
  app.delete("/api/collections/:collectionId/stories/:storyId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const collectionId = parseInt(req.params.collectionId);
      const storyId = parseInt(req.params.storyId);
      
      if (isNaN(collectionId) || isNaN(storyId)) {
        return res.status(400).json({ error: "Invalid collection or story ID" });
      }
      
      // TODO: Add validation to ensure user is authorized to update this collection
      
      const removed = await storage.removeStoryFromCollection(collectionId, storyId);
      if (!removed) {
        return res.status(404).json({ error: "Story not found in collection" });
      }
      
      res.sendStatus(204);
    } catch (error) {
      logger.error("Error removing story from collection", { error });
      res.status(500).json({ error: "Failed to remove story from collection" });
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