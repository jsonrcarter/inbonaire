import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { drivers, orderDeliveries } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { sendNotificationToUser } from "../push-notifications";
import { logRouteError } from "./shared";

export function registerDriverRoutes(app: Express): void {
// ==================== DRIVER ROUTES ====================

// GET /api/driver/orders — assigned delivery orders for the logged-in driver
app.get('/api/driver/orders', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (req.user!.role !== 'DRIVER') { res.status(403).json({ message: 'Driver access only' }); return; }
  try {
    const deliveryList = await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.driverUserId, req.user!.id))
      .orderBy(orderDeliveries.createdAt);
    const enriched = await Promise.all(deliveryList.map(async (d) => {
      const order = await storage.getOrder(d.orderId);
      const business = d.businessId ? await storage.getBusiness(d.businessId) : null;
      const customer = d.customerId ? await storage.getUser(d.customerId) : null;
      const customerName = customer?.fullName || customer?.username || null;
      return { ...d, order, businessName: business?.name, customerName };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching driver orders', error, req);
    return res.status(500).json({ message: 'Failed to fetch driver orders' });
  }
});

// PATCH /api/driver/orders/:orderId/status — advance delivery status
app.patch('/api/driver/orders/:orderId/status', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (req.user!.role !== 'DRIVER') { res.status(403).json({ message: 'Driver access only' }); return; }
  try {
    const orderId = parseInt(req.params.orderId as string);
    const { status } = req.body;
    const [delivery] = await db.select().from(orderDeliveries)
      .where(eq(orderDeliveries.orderId, orderId)).limit(1);
    if (!delivery || delivery.driverUserId !== req.user!.id) {
      return res.status(403).json({ message: 'Not authorized to update this delivery' }); return;
    }
    // Enforce strict forward-only status transitions
    const VALID_TRANSITIONS: Record<string, string[]> = {
      'ASSIGNED':  ['PICKED_UP', 'FAILED'],
      'PICKED_UP': ['IN_TRANSIT', 'FAILED'],
      'IN_TRANSIT': ['DELIVERED', 'FAILED'],
      'DELIVERED': [],
      'FAILED':    [],
      'CANCELLED': [],
    };
    const currentStatus = delivery.deliveryStatus ?? 'ASSIGNED';
    const allowedNext = VALID_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes(String(status))) {
      return res.status(400).json({
        message: `Invalid status transition: ${currentStatus} → ${status}. Allowed: ${allowedNext.join(', ') || 'none'}`,
      }); return;
    }
    const updated = await storage.updateDeliveryStatus(orderId, String(status));
    if (status === 'DELIVERED') {
      await storage.updateOrderStatus(orderId, 'COMPLETED');
    } else if (status === 'IN_TRANSIT' || status === 'PICKED_UP') {
      await storage.updateOrderStatus(orderId, 'OUT_FOR_DELIVERY');
    }
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating driver delivery status', error, req);
    return res.status(500).json({ message: 'Failed to update delivery status' });
  }
});

// POST /api/orders/:orderId/assign-driver — assign a driver to a delivery order
app.post('/api/orders/:orderId/assign-driver', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  const role = req.user!.role ?? '';
  if (!['ADMIN', 'SUPERADMIN', 'BUSINESS', 'MANAGER'].includes(role)) {
    return res.status(403).json({ message: 'Business or admin access required' }); return;
  }
  try {
    const orderId = parseInt(req.params.orderId as string);
    const { driverUserId } = req.body;
    if (!driverUserId) { res.status(400).json({ message: 'driverUserId is required' }); return; }
    const order = await storage.getOrder(orderId);
    if (!order) { res.status(404).json({ message: 'Order not found' }); return; }
    // Enforce business ownership for non-admin callers
    if (['BUSINESS', 'MANAGER'].includes(role)) {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness || userBusiness.id !== order.businessId) {
        return res.status(403).json({ message: 'You do not own this order\'s business' }); return;
      }
    }
    const driverUser = await storage.getUser(Number(driverUserId));
    if (!driverUser || driverUser.role !== 'DRIVER') {
      return res.status(400).json({ message: 'User is not a registered driver' }); return;
    }
    // Enforce that driver is active and roster-compatible with the order's business
    const [driverRecord] = await db.select().from(drivers)
      .where(eq(drivers.userId, driverUser.id)).limit(1);
    if (!driverRecord || !driverRecord.isActive) {
      return res.status(400).json({ message: 'Driver is not active in the driver roster' }); return;
    }
    if (driverRecord.assignedBusinessId !== null && driverRecord.assignedBusinessId !== order.businessId) {
      return res.status(403).json({ message: 'Driver is not assigned to this business' }); return;
    }
    let delivery = await storage.getOrderDelivery(orderId);
    if (!delivery) {
      delivery = await storage.createOrderDelivery({
        orderId,
        businessId: order.businessId,
        customerId: order.userId || 0,
        deliveryStatus: 'PENDING',
        deliveryAddress: (order.deliveryAddress as Record<string, unknown> | null) ?? null,
        customerPhone: null,
        driverId: null,
        driverUserId: null,
        deliveryNotes: null,
        driverPhone: null,
        estimatedDeliveryTime: null,
      });
    }
    const updated = await storage.assignDeliveryDriver(orderId, 0, driverUser.id);
    await storage.updateDeliveryStatus(orderId, 'ASSIGNED');
    await sendNotificationToUser(
      driverUser.id,
      'New Delivery Assigned',
      `You have been assigned delivery order #${orderId}.`,
      '/driver',
      '/images/icon-192x192.svg'
    );
    return res.json(updated);
  } catch (error) {
    logRouteError('Error assigning driver to order', error, req);
    return res.status(500).json({ message: 'Failed to assign driver' });
  }
});

// GET /api/admin/drivers — list all drivers
app.get('/api/admin/drivers', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
    return res.status(403).json({ message: 'Admin access required' }); return;
  }
  try {
    const allDrivers = await db.select().from(drivers);
    const enriched = await Promise.all(allDrivers.map(async (d) => {
      const user = await storage.getUser(d.userId);
      const business = d.assignedBusinessId ? await storage.getBusiness(d.assignedBusinessId) : null;
      const activeDeliveries = await db.select().from(orderDeliveries)
        .where(eq(orderDeliveries.driverUserId, d.userId));
      const activeCount = activeDeliveries.filter(
        (x) => !['DELIVERED', 'FAILED', 'CANCELLED'].includes(x.deliveryStatus ?? '')
      ).length;
      return {
        ...d,
        username: user?.username,
        fullName: user?.fullName,
        email: user?.email,
        phoneNumber: user?.phoneNumber,
        businessName: business?.name,
        activeDeliveryCount: activeCount,
      };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching admin drivers', error, req);
    return res.status(500).json({ message: 'Failed to fetch drivers' });
  }
});

// POST /api/admin/drivers — register a driver (by email or userId)
app.post('/api/admin/drivers', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
    return res.status(403).json({ message: 'Admin access required' }); return;
  }
  try {
    const { userId, email, assignedBusinessId, notes } = req.body;
    let targetUser = userId
      ? await storage.getUser(Number(userId))
      : email
      ? await storage.getUserByEmail(String(email))
      : null;
    // If no existing user found by email, create a provisional driver account
    if (!targetUser && email) {
      const emailStr = String(email).trim().toLowerCase();
      const baseUsername = emailStr.split('@')[0].replace(/[^a-z0-9]/g, '') || 'driver';
      targetUser = await storage.createUser({
        email: emailStr,
        username: `${baseUsername}_${Date.now()}`,
        password: null,
        role: 'DRIVER',
        fullName: notes || null,
        emailVerified: false,
      });
    }
    if (!targetUser) { res.status(404).json({ message: 'User not found and no email provided to invite' }); return; }
    const [existingDriver] = await db.select().from(drivers)
      .where(eq(drivers.userId, targetUser.id)).limit(1);
    if (existingDriver) {
      return res.status(409).json({ message: 'User is already a registered driver' }); return;
    }
    await storage.updateUser(targetUser.id, { role: 'DRIVER' });
    const [newDriver] = await db.insert(drivers).values({
      userId: targetUser.id,
      assignedBusinessId: assignedBusinessId ? Number(assignedBusinessId) : null,
      isActive: true,
      notes: notes || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    await storage.createUserNotification({
      userId: targetUser.id,
      senderName: 'inBonaire',
      type: 'info',
      details: 'You have been registered as a delivery driver on the inBonaire platform.',
      icon: 'truck',
      isRead: false,
    });
    return res.status(201).json(newDriver);
  } catch (error) {
    logRouteError('Error creating driver', error, req);
    return res.status(500).json({ message: 'Failed to create driver' });
  }
});

// PATCH /api/admin/drivers/:userId — activate or deactivate a driver
app.patch('/api/admin/drivers/:userId', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
    return res.status(403).json({ message: 'Admin access required' }); return;
  }
  try {
    const targetUserId = parseInt(req.params.userId as string);
    const { isActive, assignedBusinessId, notes } = req.body;
    const [existingDriver] = await db.select().from(drivers)
      .where(eq(drivers.userId, targetUserId)).limit(1);
    if (!existingDriver) { res.status(404).json({ message: 'Driver not found' }); return; }
    const updateData: {
      updatedAt: Date;
      isActive?: boolean;
      assignedBusinessId?: number | null;
      notes?: string | null;
    } = { updatedAt: new Date() };
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (assignedBusinessId !== undefined) updateData.assignedBusinessId = assignedBusinessId ? Number(assignedBusinessId) : null;
    if (notes !== undefined) updateData.notes = typeof notes === 'string' ? notes : null;
    const [updated] = await db.update(drivers).set(updateData)
      .where(eq(drivers.userId, targetUserId)).returning();
    if (isActive === false) {
      await storage.updateUser(targetUserId, { role: 'CUSTOMER' });
    } else if (isActive === true) {
      await storage.updateUser(targetUserId, { role: 'DRIVER' });
    }
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating driver', error, req);
    return res.status(500).json({ message: 'Failed to update driver' });
  }
});

// GET /api/admin/active-deliveries — live board of all active deliveries across all businesses
app.get('/api/admin/active-deliveries', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
    return res.status(403).json({ message: 'Admin access required' }); return;
  }
  try {
    const activeDeliveries = await db.select().from(orderDeliveries)
      .where(
        sql`${orderDeliveries.deliveryStatus} NOT IN ('DELIVERED', 'FAILED', 'CANCELLED')`
      )
      .orderBy(orderDeliveries.createdAt);
    const enriched = await Promise.all(activeDeliveries.map(async (d) => {
      const order = await storage.getOrder(d.orderId);
      const business = d.businessId ? await storage.getBusiness(d.businessId) : null;
      const driverUser = d.driverUserId ? await storage.getUser(d.driverUserId) : null;
      const customer = d.customerId ? await storage.getUser(d.customerId) : null;
      return {
        ...d,
        businessName: business?.name ?? null,
        driverName: driverUser?.fullName || driverUser?.username || null,
        customerName: customer?.fullName || customer?.username || null,
        orderTotal: order?.totalAmount ?? null,
        elapsedMs: d.createdAt ? Date.now() - new Date(d.createdAt).getTime() : null,
      };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching admin active deliveries', error, req);
    return res.status(500).json({ message: 'Failed to fetch active deliveries' });
  }
});

// GET /api/business/:businessId/drivers — list drivers available to a business (owner or admin only)
app.get('/api/business/:businessId/drivers', async (req, res) => {
  if (!req.isAuthenticated()) { res.status(401).json({ message: 'Unauthorized' }); return; }
  try {
    const businessId = parseInt(req.params.businessId as string);
    // Restrict to admin roles or the business owner
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role ?? '')) {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness || userBusiness.id !== businessId) {
        return res.status(403).json({ message: 'Not authorized to view drivers for this business' }); return;
      }
    }
    const allDrivers = await db.select().from(drivers)
      .where(eq(drivers.isActive, true));
    const businessDrivers = allDrivers.filter(
      (d) => !d.assignedBusinessId || d.assignedBusinessId === businessId
    );
    const enriched = await Promise.all(businessDrivers.map(async (d) => {
      const user = await storage.getUser(d.userId);
      return {
        ...d,
        username: user?.username,
        fullName: user?.fullName,
        phoneNumber: user?.phoneNumber,
      };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching business drivers', error, req);
    return res.status(500).json({ message: 'Failed to fetch drivers' });
  }
});

// POST submit feedback to inBonaire (public — logged in or not)
}
