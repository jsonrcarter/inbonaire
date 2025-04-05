import { Express, Request, Response } from "express";
import { storage } from "./storage";
import { z } from "zod";
import { insertMenuSchema, insertMenuCategorySchema, insertMenuItemSchema, insertOrderSchema, insertOrderItemSchema, insertPaymentSchema, insertChatMessageSchema, insertBusinessSchema } from "@shared/schema";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export function registerBusinessRoutes(app: Express) {
  // Register a new business
  app.post("/api/business/register", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "You must be logged in to register a business" });
      }

      // Check if user already has a business
      const existingBusiness = await storage.getBusinessByOwner(req.user.id);
      if (existingBusiness) {
        return res.status(400).json({ error: "You already have a registered business" });
      }

      // Validate business data
      const businessData = insertBusinessSchema.parse({
        ...req.body,
        ownerId: req.user.id,
        subscriptionTier: "BASIC", // Default tier
        isVerified: false
      });

      // Create the business
      const business = await storage.createBusiness(businessData);

      res.status(201).json(business);
    } catch (error) {
      console.error("Error registering business:", error);

      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid business data", details: error.errors });
      }

      res.status(500).json({ error: "Failed to register business" });
    }
  });

  // Authentication middleware for business owners
  function requireBusinessOwner(req: Request, res: Response, next: Function) {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Authentication required" });
    }
    
    // Get business by owner ID
    storage.getBusinessByOwner(req.user.id)
      .then((business) => {
        if (!business) {
          return res.status(403).json({ error: "You don't have a registered business" });
        }
        
        // Add business to request for use in route handlers
        (req as any).business = business;
        next();
      })
      .catch((err) => {
        console.error("Error in business auth middleware:", err);
        res.status(500).json({ error: "Server error" });
      });
  }

  // BUSINESS PROFILE MANAGEMENT

  // Get current business profile
  app.get("/api/business/profile", requireBusinessOwner, async (req, res) => {
    try {
      // Use the business that was added to the request by the middleware
      const business = (req as any).business;
      
      // Get additional business data
      const categories = await storage.getBusinessCategories(business.id);
      const hours = await storage.getBusinessHours(business.id);
      
      res.json({
        ...business,
        categories: categories.map(c => c.category),
        hours
      });
    } catch (error) {
      console.error("Error fetching business profile:", error);
      res.status(500).json({ error: "Failed to fetch business profile" });
    }
  });

  // Update business profile
  app.patch("/api/business/profile", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const updates = req.body;
      
      // Update the business
      const updatedBusiness = await storage.updateBusiness(business.id, updates);
      
      res.json(updatedBusiness);
    } catch (error) {
      console.error("Error updating business profile:", error);
      res.status(500).json({ error: "Failed to update business profile" });
    }
  });

  // Update business hours
  app.post("/api/business/hours/:dayOfWeek", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const dayOfWeek = parseInt(req.params.dayOfWeek);
      const { openTime, closeTime, isClosed } = req.body;
      
      // Find existing hours for this day
      const hours = await storage.getBusinessHours(business.id);
      const existingHours = hours.find(h => h.dayOfWeek === dayOfWeek);
      
      if (existingHours) {
        // Update existing hours
        const updatedHours = {
          ...existingHours,
          openTime,
          closeTime,
          isClosed
        };
        
        // Since we don't have an updateBusinessHours method, we'll delete and recreate
        // In a real app with a database, this would be a simple update
        await storage.createBusinessHours({
          businessId: business.id,
          dayOfWeek,
          openTime,
          closeTime,
          isClosed
        });
        
        res.json(updatedHours);
      } else {
        // Create new hours
        const newHours = await storage.createBusinessHours({
          businessId: business.id,
          dayOfWeek,
          openTime,
          closeTime,
          isClosed
        });
        
        res.json(newHours);
      }
    } catch (error) {
      console.error("Error updating business hours:", error);
      res.status(500).json({ error: "Failed to update business hours" });
    }
  });

  // SUBSCRIPTION MANAGEMENT

  // Get subscription details
  app.get("/api/business/subscription", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      
      res.json({
        tier: business.subscriptionTier,
        startDate: business.subscriptionStartDate,
        endDate: business.subscriptionEndDate,
        isActive: business.subscriptionEndDate ? new Date() <= new Date(business.subscriptionEndDate) : false
      });
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ error: "Failed to fetch subscription details" });
    }
  });

  // Update subscription
  app.post("/api/business/subscription", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const { tier, startDate, endDate } = req.body;
      
      // Validate data
      if (!tier || !startDate || !endDate) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      // Update subscription
      const updatedBusiness = await storage.updateBusinessSubscription(
        business.id, 
        tier, 
        new Date(startDate), 
        new Date(endDate)
      );
      
      res.json({
        tier: updatedBusiness.subscriptionTier,
        startDate: updatedBusiness.subscriptionStartDate,
        endDate: updatedBusiness.subscriptionEndDate,
        isActive: updatedBusiness.subscriptionEndDate ? new Date() <= new Date(updatedBusiness.subscriptionEndDate) : false
      });
    } catch (error) {
      console.error("Error updating subscription:", error);
      res.status(500).json({ error: "Failed to update subscription" });
    }
  });

  // MENU MANAGEMENT

  // Get all menus for a business
  app.get("/api/business/menus", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const menus = await storage.getMenusByBusiness(business.id);
      
      res.json(menus);
    } catch (error) {
      console.error("Error fetching menus:", error);
      res.status(500).json({ error: "Failed to fetch menus" });
    }
  });

  // Create a new menu
  app.post("/api/business/menus", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      
      // Validate menu data
      const menuData = insertMenuSchema.parse({
        ...req.body,
        businessId: business.id
      });
      
      // Create the menu
      const menu = await storage.createMenu(menuData);
      
      res.status(201).json(menu);
    } catch (error) {
      console.error("Error creating menu:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid menu data", details: error.errors });
      }
      
      res.status(500).json({ error: "Failed to create menu" });
    }
  });

  // Get a specific menu with its categories and items
  app.get("/api/business/menus/:menuId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const menuId = parseInt(req.params.menuId);
      
      // Get the menu
      const menu = await storage.getMenu(menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(404).json({ error: "Menu not found" });
      }
      
      // Get categories for this menu
      const categories = await storage.getMenuCategoriesByMenu(menuId);
      
      // Get items for each category
      const categoriesWithItems = await Promise.all(
        categories.map(async (category) => {
          const items = await storage.getMenuItemsByCategory(category.id);
          return {
            ...category,
            items
          };
        })
      );
      
      res.json({
        ...menu,
        categories: categoriesWithItems
      });
    } catch (error) {
      console.error("Error fetching menu:", error);
      res.status(500).json({ error: "Failed to fetch menu" });
    }
  });

  // Update a menu
  app.patch("/api/business/menus/:menuId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const menuId = parseInt(req.params.menuId);
      
      // Get the menu
      const menu = await storage.getMenu(menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(404).json({ error: "Menu not found" });
      }
      
      // Update the menu
      const updatedMenu = await storage.updateMenu(menuId, req.body);
      
      res.json(updatedMenu);
    } catch (error) {
      console.error("Error updating menu:", error);
      res.status(500).json({ error: "Failed to update menu" });
    }
  });

  // Delete a menu
  app.delete("/api/business/menus/:menuId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const menuId = parseInt(req.params.menuId);
      
      // Get the menu
      const menu = await storage.getMenu(menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(404).json({ error: "Menu not found" });
      }
      
      // Delete the menu (will cascade delete categories and items)
      await storage.deleteMenu(menuId);
      
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting menu:", error);
      res.status(500).json({ error: "Failed to delete menu" });
    }
  });

  // Add a category to a menu
  app.post("/api/business/menus/:menuId/categories", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const menuId = parseInt(req.params.menuId);
      
      // Get the menu
      const menu = await storage.getMenu(menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(404).json({ error: "Menu not found" });
      }
      
      // Validate category data
      const categoryData = insertMenuCategorySchema.parse({
        ...req.body,
        menuId
      });
      
      // Create the category
      const category = await storage.createMenuCategory(categoryData);
      
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating menu category:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid category data", details: error.errors });
      }
      
      res.status(500).json({ error: "Failed to create menu category" });
    }
  });

  // Update a category
  app.patch("/api/business/categories/:categoryId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const categoryId = parseInt(req.params.categoryId);
      
      // Get the category
      const category = await storage.getMenuCategory(categoryId);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      // Get the menu to check ownership
      const menu = await storage.getMenu(category.menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(403).json({ error: "Not authorized to update this category" });
      }
      
      // Update the category
      const updatedCategory = await storage.updateMenuCategory(categoryId, req.body);
      
      res.json(updatedCategory);
    } catch (error) {
      console.error("Error updating menu category:", error);
      res.status(500).json({ error: "Failed to update menu category" });
    }
  });

  // Delete a category
  app.delete("/api/business/categories/:categoryId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const categoryId = parseInt(req.params.categoryId);
      
      // Get the category
      const category = await storage.getMenuCategory(categoryId);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      // Get the menu to check ownership
      const menu = await storage.getMenu(category.menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(403).json({ error: "Not authorized to delete this category" });
      }
      
      // Delete the category (will cascade delete items)
      await storage.deleteMenuCategory(categoryId);
      
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting menu category:", error);
      res.status(500).json({ error: "Failed to delete menu category" });
    }
  });

  // Add an item to a category
  app.post("/api/business/categories/:categoryId/items", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const categoryId = parseInt(req.params.categoryId);
      
      // Get the category
      const category = await storage.getMenuCategory(categoryId);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      // Get the menu to check ownership
      const menu = await storage.getMenu(category.menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(403).json({ error: "Not authorized to add items to this category" });
      }
      
      // Validate item data
      const itemData = insertMenuItemSchema.parse({
        ...req.body,
        categoryId
      });
      
      // Create the item
      const item = await storage.createMenuItem(itemData);
      
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating menu item:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid item data", details: error.errors });
      }
      
      res.status(500).json({ error: "Failed to create menu item" });
    }
  });

  // Update a menu item
  app.patch("/api/business/items/:itemId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const itemId = parseInt(req.params.itemId);
      
      // Get the item
      const item = await storage.getMenuItem(itemId);
      
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      
      // Get the category and menu to check ownership
      const category = await storage.getMenuCategory(item.categoryId);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      const menu = await storage.getMenu(category.menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(403).json({ error: "Not authorized to update this item" });
      }
      
      // Update the item
      const updatedItem = await storage.updateMenuItem(itemId, req.body);
      
      res.json(updatedItem);
    } catch (error) {
      console.error("Error updating menu item:", error);
      res.status(500).json({ error: "Failed to update menu item" });
    }
  });

  // Delete a menu item
  app.delete("/api/business/items/:itemId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const itemId = parseInt(req.params.itemId);
      
      // Get the item
      const item = await storage.getMenuItem(itemId);
      
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      
      // Get the category and menu to check ownership
      const category = await storage.getMenuCategory(item.categoryId);
      
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      
      const menu = await storage.getMenu(category.menuId);
      
      if (!menu || menu.businessId !== business.id) {
        return res.status(403).json({ error: "Not authorized to delete this item" });
      }
      
      // Delete the item
      await storage.deleteMenuItem(itemId);
      
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting menu item:", error);
      res.status(500).json({ error: "Failed to delete menu item" });
    }
  });

  // ORDER MANAGEMENT

  // Get all orders for a business
  app.get("/api/business/orders", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const status = req.query.status as string | undefined;
      
      const orders = await storage.getOrdersByBusiness(business.id, status);
      
      // Enhance orders with items
      const enhancedOrders = await Promise.all(
        orders.map(async (order) => {
          const items = await storage.getOrderItemsByOrder(order.id);
          return {
            ...order,
            items
          };
        })
      );
      
      res.json(enhancedOrders);
    } catch (error) {
      console.error("Error fetching orders:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Get a specific order
  app.get("/api/business/orders/:orderId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const orderId = parseInt(req.params.orderId);
      
      // Get the order
      const order = await storage.getOrder(orderId);
      
      if (!order || order.businessId !== business.id) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Get order items
      const items = await storage.getOrderItemsByOrder(orderId);
      
      // Get customer details
      const customer = await storage.getUser(order.userId);
      
      // Get chat messages
      const chatMessages = await storage.getChatMessagesByOrder(orderId);
      
      res.json({
        ...order,
        items,
        customer: customer ? {
          id: customer.id,
          username: customer.username,
          fullName: customer.fullName
        } : null,
        chatMessages
      });
    } catch (error) {
      console.error("Error fetching order:", error);
      res.status(500).json({ error: "Failed to fetch order" });
    }
  });

  // Update order status
  app.patch("/api/business/orders/:orderId/status", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const orderId = parseInt(req.params.orderId);
      const { status } = req.body;
      
      // Validate status
      if (!status) {
        return res.status(400).json({ error: "Status is required" });
      }
      
      // Get the order
      const order = await storage.getOrder(orderId);
      
      if (!order || order.businessId !== business.id) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Update the order status
      const updatedOrder = await storage.updateOrderStatus(orderId, status);
      
      // If status is completed, create a payment record if it doesn't exist
      if (status === 'COMPLETED') {
        const payment = await storage.getPayment(orderId);
        
        if (!payment) {
          await storage.createPayment({
            orderId,
            businessId: business.id,
            userId: order.userId,
            amount: order.total,
            platformFee: order.platformFee,
            businessAmount: order.total - order.platformFee,
            status: 'COMPLETED',
            payoutStatus: 'PENDING',
            paymentMethod: order.paymentMethod || 'CARD'
          });
        }
      }
      
      res.json(updatedOrder);
    } catch (error) {
      console.error("Error updating order status:", error);
      res.status(500).json({ error: "Failed to update order status" });
    }
  });

  // CUSTOMER COMMUNICATIONS

  // Send message to customer
  app.post("/api/business/chat/send", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const { userId, orderId, message } = req.body;
      
      if (!userId || !message) {
        return res.status(400).json({ error: "User ID and message are required" });
      }
      
      // Create chat message
      const chatMessage = await storage.createChatMessage({
        businessId: business.id,
        userId,
        orderId: orderId ? parseInt(orderId) : null,
        message,
        isFromBusiness: true,
        isRead: false
      });
      
      res.status(201).json(chatMessage);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // Get all chat messages with a specific customer
  app.get("/api/business/chat/:userId", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const userId = parseInt(req.params.userId);
      
      // Mark all messages from user as read
      await storage.markChatMessagesAsRead(business.id, userId, true);
      
      // Get all messages
      const messages = await storage.getChatMessagesByBusinessAndUser(business.id, userId);
      
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  // ANALYTICS

  // Get business analytics
  app.get("/api/business/analytics", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default to last 30 days
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();
      
      const analytics = await storage.getBusinessAnalyticsByDateRange(business.id, startDate, endDate);
      
      // Calculate totals
      const totalOrders = analytics.reduce((sum, day) => sum + (day.orderCount || 0), 0);
      const totalRevenue = analytics.reduce((sum, day) => sum + (day.revenue || 0), 0);
      const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
      
      // Get payments data
      const payments = await storage.getPaymentsByBusiness(business.id);
      const pendingPayouts = payments.filter(p => p.payoutStatus === 'PENDING');
      const totalPendingAmount = pendingPayouts.reduce((sum, p) => sum + p.businessAmount, 0);
      
      res.json({
        dailyData: analytics,
        summary: {
          totalOrders,
          totalRevenue,
          avgOrderValue,
          totalPendingAmount,
          pendingPayoutsCount: pendingPayouts.length
        }
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Get business payments
  app.get("/api/business/payments", requireBusinessOwner, async (req, res) => {
    try {
      const business = (req as any).business;
      
      const payments = await storage.getPaymentsByBusiness(business.id);
      
      // Enhance payments with order data
      const enhancedPayments = await Promise.all(
        payments.map(async (payment) => {
          const order = await storage.getOrder(payment.orderId);
          return {
            ...payment,
            order: order ? {
              id: order.id,
              orderNumber: order.orderNumber,
              createdAt: order.createdAt
            } : null
          };
        })
      );
      
      res.json(enhancedPayments);
    } catch (error) {
      console.error("Error fetching payments:", error);
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });
}