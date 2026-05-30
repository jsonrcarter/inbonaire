import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import { products as productsTable, businesses } from "@workspace/db";
import { eq, and, or, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import * as productController from "../controllers/product-controller";

export function registerProductRoutes(app: Express): void {
// ===== Product Management API Routes =====

// Public: Get all products for a business (for storefront display)
app.get('/api/businesses/:businessId/products', async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) {
      return res.status(400).json({ error: "Invalid business ID" });
    }
    const products = await db.select().from(productsTable).where(and(eq(productsTable.businessId, businessId), eq(productsTable.isActive, true)));
    return res.json(products);
  } catch (error) {
    logRouteError('Error fetching business products', error, req);
    return res.status(500).json({ error: "Failed to fetch products" });
  }
});

app.get('/api/products/search', async (req, res) => {
  try {
    const q = (req.query.q as string || '').trim().toLowerCase();
    if (!q || q.length < 2) return res.json([]);
    const results = await db.select({
      id: productsTable.id,
      businessId: productsTable.businessId,
      name: productsTable.name,
      description: productsTable.description,
      price: productsTable.price,
      imageUrl: productsTable.imageUrl,
      category: productsTable.category,
      inStock: productsTable.inStock,
      isActive: productsTable.isActive,
    }).from(productsTable).where(
      and(
        eq(productsTable.isActive, true),
        or(
          ilike(productsTable.name, `%${q}%`),
          ilike(productsTable.description, `%${q}%`),
          ilike(productsTable.category, `%${q}%`)
        )
      )
    ).limit(50);
    const enriched = await Promise.all(results.map(async (p) => {
      const biz = await storage.getBusiness(p.businessId);
      return { ...p, businessName: biz?.name || null };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error searching products', error, req);
    return res.status(500).json({ message: "Failed to search products" });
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
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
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
    
    return res.json(enrichedBookings);
  } catch (error) {
    logRouteError('Error fetching business bookings', error, req);
    return res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Get all bookings for a customer
app.get('/api/bookings/customer/:customerId', authMiddleware, async (req, res) => {
  try {
    const customerId = parseInt(req.params.customerId as string);
    if (isNaN(customerId)) return res.status(400).json({ message: "Invalid ID" });
    const bookings = await storage.getBookingsByCustomer(customerId);
    return res.json(bookings);
  } catch (error) {
    logRouteError('Error fetching customer bookings', error, req);
    return res.status(500).json({ error: 'Failed to fetch customer bookings' });
  }
});

// Update booking status (PUT variant)
app.put('/api/bookings/:id/status', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const { status } = req.body;

    const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'CHECKED_IN', 'IN_PROGRESS'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid or missing status' });
    }

    const existingBooking = await storage.getBooking(id);
    if (!existingBooking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const userId = req.user!.id;
    const userRole = req.user?.role;
    if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
      const userBusinesses = await storage.getBusinessesByOwner(userId);
      const ownsBookingBusiness = userBusinesses.some((b: any) => b.id === existingBooking.businessId);
      if (!ownsBookingBusiness) {
        return res.status(403).json({ error: 'Not authorized to update this booking' });
      }
    }

    const booking = await storage.updateBookingStatus(id, status);
    return res.json(booking);
  } catch (error) {
    logRouteError('Error updating booking status', error, req);
    return res.status(500).json({ error: 'Failed to update booking status' });
  }
});

}
