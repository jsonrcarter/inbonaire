import type { Express } from "express";
import { storage, BookingCapacityError } from "../storage";
import { db } from "../db";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logger } from "../logger";
import { sendNotificationToUser } from "../push-notifications";
import { sendBookingConfirmationEmail } from "../gmail";
import { syncManager } from "../sync-manager";
import { broadcastToUser } from "./realtime";
import { logRouteError, isBusinessActive } from "./shared";
import { inventoryItems, inventoryTransactions, businesses } from "@workspace/db";
import { eq } from "drizzle-orm";

export function registerBookingRoutes(app: Express): void {
// =====================================================
// BOOKINGS API ROUTES
// =====================================================

// Get all bookings for a business
app.get("/api/business/:businessId/bookings", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const bookings = await storage.getBookingsByBusiness(businessId);
    return res.json(bookings);
  } catch (error) {
    logRouteError('Error fetching business bookings', error, req);
    return res.status(500).json({ message: "Failed to fetch bookings" });
  }
});

// Get a specific booking
app.get("/api/bookings/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid booking ID" });
    const booking = await storage.getBooking(id);
    
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.json(booking);
  } catch (error) {
    logRouteError('Error fetching booking', error, req);
    return res.status(500).json({ message: "Failed to fetch booking" });
  }
});

// Create a new booking
app.post("/api/bookings", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const startTime = new Date(req.body.startTime);
    const endTime = new Date(req.body.endTime);
    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      return res.status(400).json({ message: "Invalid start or end time" });
    }
    if (startTime >= endTime) {
      return res.status(400).json({ message: "Start time must be before end time" });
    }
    // Prevent bookings in the past (allow up to 5 minutes leeway for clock drift)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (startTime < fiveMinutesAgo) {
      return res.status(400).json({ message: "Cannot create a booking in the past" });
    }

    // Block bookings for businesses with inactive subscriptions (shared helper — includes isActive/suspension check)
    if (req.body.businessId) {
      const bookingBusiness = await storage.getBusiness(Number(req.body.businessId));
      if (bookingBusiness && !isBusinessActive(bookingBusiness)) {
        return res.status(403).json({ message: "This business is not currently accepting bookings" });
      }
    }

    // Block bookings when the business has no hours configured for the requested day
    if (req.body.businessId) {
      const configuredHours = await storage.getBusinessHours(Number(req.body.businessId));
      const requestedDay = startTime.getDay(); // 0 = Sunday … 6 = Saturday
      const dayEntry = configuredHours.find(h => h.dayOfWeek === requestedDay);
      if (!dayEntry || dayEntry.isClosed) {
        return res.status(400).json({
          message: "This business is not accepting bookings on that day — operating hours have not been configured."
        });
      }
    }

    const allowedBookingFields = [
      'businessId', 'serviceId', 'staffId', 'fullName',
      'phone', 'email', 'notes', 'status', 'paymentStatus',
      'totalAmount', 'isVirtual', 'virtualMeetingLink', 'customerId',
      'paymentMethod'
    ];
    const bookingData: any = {
      userId: req.user!.id,
      startTime,
      endTime,
    };
    for (const field of allowedBookingFields) {
      if (req.body[field] !== undefined) {
        bookingData[field] = req.body[field];
      }
    }
    
    const booking = await storage.createBooking(bookingData);
    
    // Increment service request count for Popular tag
    if (booking.serviceId) {
      await storage.incrementServiceRequestCount(booking.serviceId);
      await storage.recalculatePopularItems(booking.businessId);
    }
    
    try {
      const business = await storage.getBusiness(booking.businessId);
      if (business) {
        const booker = await storage.getUser(req.user!.id);
        const bookerName = booker?.fullName || booker?.username || 'A customer';

        // Notify business owner (if an owner account exists)
        const ownerAccount = await storage.getBusinessAccountByBusinessId(booking.businessId);
        if (ownerAccount) {
          sendNotificationToUser(
            ownerAccount.userId,
            'New Booking Received',
            `${bookerName} booked at ${business.name}`,
            '/business-dashboard?tab=bookings'
          ).catch(err => logger.error('Failed to send booking push notification:', err));
        }

        // Send confirmation email to the customer — always, regardless of owner account
        const customerEmail = booking.email || booker?.email;
        if (customerEmail) {
          const [staff, service] = await Promise.all([
            booking.staffId ? storage.getBusinessStaffMember(booking.staffId) : Promise.resolve(null),
            booking.serviceId ? storage.getBusinessService(booking.serviceId) : Promise.resolve(null),
          ]);
          sendBookingConfirmationEmail(
            customerEmail,
            {
              id: booking.id,
              businessName: business.name,
              serviceName: service?.name || null,
              staffName: staff?.name || null,
              startTime: booking.startTime,
              endTime: booking.endTime,
              customerName: booking.fullName || bookerName,
              notes: booking.notes || null,
            }
          ).catch(err => logger.error('Failed to send booking confirmation email:', err));
        }
      }
    } catch (notifyErr) {
      logger.warn('Failed to send booking notification:', notifyErr);
    }

    return res.status(201).json(booking);
  } catch (error) {
    if (error instanceof BookingCapacityError) {
      return res.status(409).json({ message: "Sorry, that slot just filled up — please choose another time." });
    }
    logRouteError('Error creating booking', error, req);
    return res.status(500).json({ message: "Failed to create booking" });
  }
});

// Create a reservation (alias for bookings used by Restaurant POS)
app.post("/api/reservations", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const {
      businessId, customerName, customerPhone, customerEmail,
      reservationDate, reservationTime, partySize, tableId, notes, status
    } = req.body;

    if (!businessId || !customerName || !reservationDate || !reservationTime) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const startTime = new Date(`${reservationDate}T${reservationTime}`);
    if (isNaN(startTime.getTime())) {
      return res.status(400).json({ message: "Invalid reservation date or time" });
    }
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (startTime < fiveMinutesAgo) {
      return res.status(400).json({ message: "Cannot create a reservation in the past" });
    }
    const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

    const bookingData = {
      businessId,
      userId: req.user!.id,
      customerName,
      customerPhone: customerPhone || '',
      customerEmail: customerEmail || '',
      startTime,
      endTime,
      partySize: partySize || 1,
      tableId: tableId || null,
      notes: notes || '',
      status: status || 'CONFIRMED',
      type: 'RESERVATION',
    };

    const booking = await storage.createBooking(bookingData as any);
    
    try {
      const business = await storage.getBusiness(businessId);
      if (business) {
        const ownerAccount = await storage.getBusinessAccountByBusinessId(businessId);
        if (ownerAccount) {
          sendNotificationToUser(
            ownerAccount.userId,
            'New Reservation',
            `${customerName} reserved a table for ${partySize || 1} at ${business.name}`,
            '/business-dashboard?tab=bookings'
          ).catch(err => logger.error('Failed to send reservation push notification:', err));
        }
      }
    } catch (notifyErr) {
      logger.warn('Failed to send reservation notification:', notifyErr);
    }
    
    return res.status(201).json(booking);
  } catch (error) {
    if (error instanceof BookingCapacityError) {
      return res.status(409).json({ message: "Sorry, that slot just filled up — please choose another time." });
    }
    logRouteError('Error creating reservation', error, req);
    return res.status(500).json({ message: "Failed to create reservation" });
  }
});

// Get user's businesses (for tours/attractions and other features)
app.get("/api/my-businesses", authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.id;
    // Get all businesses where this user is the owner
    const ownedBusinesses = await storage.getBusinessesByOwner(userId);

    // Also get the business linked via business_accounts (staff/manager access)
    const businessAccount = await storage.getBusinessAccountByUserId(userId);
    if (businessAccount) {
      const accountBusiness = await storage.getBusiness(businessAccount.businessId);
      if (accountBusiness && !ownedBusinesses.some(b => b.id === accountBusiness.id)) {
        ownedBusinesses.push(accountBusiness);
      }
    }

    return res.json(ownedBusinesses);
  } catch (error) {
    logRouteError('Error fetching user businesses', error, req);
    return res.status(500).json({ message: "Failed to fetch businesses" });
  }
});

// Inventory shortcut routes (client sends without :businessId in path)
app.post('/api/business/inventory', authMiddleware, async (req, res) => {
  try {
    const requestedBusinessId = parseInt(req.body.businessId);
    if (!requestedBusinessId || isNaN(requestedBusinessId)) {
      return res.status(400).json({ error: 'businessId is required' });
    }
    const userRole = req.user?.role;
    if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const business = await storage.getBusiness(requestedBusinessId);
      const isOwner = business?.ownerId === req.user!.id;
      const hasAccess = businessAccount && businessAccount.businessId === requestedBusinessId;
      // Allow active clocked-in employees too
      let isClockedIn = false;
      if (!isOwner && !hasAccess) {
        const session = await storage.getActiveClockSessionForBusiness(req.user!.id, requestedBusinessId);
        isClockedIn = !!session;
      }
      if (!isOwner && !hasAccess && !isClockedIn) {
        return res.status(403).json({ error: 'Not authorized for this business' });
      }
    }
    const item = await storage.createInventoryItem({
      ...req.body,
      businessId: requestedBusinessId,
    });
    // Broadcast real-time sync update
    syncManager.syncInventoryUpdated(requestedBusinessId, { action: 'created', item });
    return res.status(201).json(item);
  } catch (error) {
    logRouteError('Error creating inventory item via shortcut', error, req);
    return res.status(500).json({ error: 'Failed to create inventory item' });
  }
});

app.patch('/api/business/inventory/:itemId', authMiddleware, async (req, res) => {
  try {
    const itemId = parseInt(req.params.itemId as string);
    if (isNaN(itemId)) {
      return res.status(400).json({ error: 'Invalid item ID' });
    }
    const userRole = req.user?.role;
    if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
      let businessId: number | undefined;
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (businessAccount) {
        businessId = businessAccount.businessId;
      } else {
        const session = await storage.getActiveClockSession(req.user!.id);
        if (session) businessId = session!.businessId;
      }
      if (!businessId) {
        return res.status(403).json({ error: 'No business account found' });
      }
      // Verify the item actually belongs to this user's business
      const existingItem = await storage.getInventoryItem(businessId, itemId);
      if (!existingItem) {
        return res.status(403).json({ error: 'Item not found or not authorized' });
      }
    }
    // Fetch previous stock BEFORE the update so we can compute the delta.
    // Use a direct DB query here (not storage.getInventoryItem) so we don't
    // need to know businessId upfront for admin/superadmin callers.
    const [prevRow] = await db
      .select({ currentStock: inventoryItems.currentStock, businessId: inventoryItems.businessId })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, itemId));

    const item = await storage.updateInventoryItem(itemId, req.body);
    const updatedBusinessId = item.businessId || prevRow?.businessId || 0;
    // Atomically write a ADJUSTMENT transaction when currentStock changes
    if (typeof req.body.currentStock === 'number' && updatedBusinessId && prevRow) {
      const prevStock = prevRow.currentStock ?? 0;
      const delta = req.body.currentStock - prevStock;
      if (delta !== 0) {
        try {
          await db.insert(inventoryTransactions).values({
            itemId,
            businessId: updatedBusinessId,
            quantity: delta,
            transactionType: 'ADJUSTMENT',
            performedBy: req.user?.id ?? null,
            notes: delta > 0 ? 'Manual stock increase' : 'Manual stock decrease',
            reference: null,
            transactionDate: new Date(),
          });
        } catch (txErr) {
          logger.warn(`Failed to record stock adjustment transaction for item ${itemId}:`, txErr);
        }
      }
    }
    // Sync linked product and menu item stock based on inventory quantity
    if (typeof req.body.currentStock === 'number') {
      try {
        await storage.syncProductStockFromInventory(itemId, req.body.currentStock);
      } catch (syncError) {
        logRouteError('Product stock sync failed during inventory shortcut update', syncError, req);
        return res.status(500).json({
          error: 'Inventory updated but product stock sync failed. Please retry the update.',
          item,
          syncError: syncError instanceof Error ? syncError.message : String(syncError)
        });
      }
      try {
        await storage.syncMenuItemsFromInventory(itemId, req.body.currentStock);
      } catch (syncError) {
        logger.warn(`Menu item stock sync failed during inventory update for item ${itemId}:`, syncError);
      }
    }
    // Broadcast real-time sync update (authoritative businessId from persisted item)
    syncManager.syncInventoryUpdated(updatedBusinessId, { action: 'updated', item });
    return res.json(item);
  } catch (error) {
    logRouteError('Error updating inventory item via shortcut', error, req);
    return res.status(500).json({ error: 'Failed to update inventory item' });
  }
});

app.delete('/api/business/inventory/:itemId', authMiddleware, async (req, res) => {
  try {
    const itemId = parseInt(req.params.itemId as string);
    if (isNaN(itemId)) {
      return res.status(400).json({ error: 'Invalid item ID' });
    }
    let businessId: number | undefined;
    const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
    if (businessAccount) {
      businessId = businessAccount.businessId;
    } else {
      const session = await storage.getActiveClockSession(req.user!.id);
      if (session) businessId = session!.businessId;
    }
    if (!businessId) {
      return res.status(403).json({ error: 'No business account found' });
    }
    await storage.deleteInventoryItem(businessId, itemId);
    // Broadcast real-time sync update
    syncManager.syncInventoryUpdated(businessId, { action: 'deleted', itemId });
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error deleting inventory item via shortcut', error, req);
    return res.status(500).json({ error: 'Failed to delete inventory item' });
  }
});

app.get('/api/business/inventory', authMiddleware, async (req, res) => {
  try {
    let businessId: number | undefined;
    const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
    if (businessAccount) {
      businessId = businessAccount.businessId;
    } else {
      const session = await storage.getActiveClockSession(req.user!.id);
      if (session) businessId = session!.businessId;
    }
    if (!businessId) {
      return res.json([]);
    }
    const items = await storage.getInventoryItems(businessId);
    return res.json(items || []);
  } catch (error) {
    logRouteError('Error fetching inventory via shortcut', error, req);
    return res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

// Update a booking
app.patch("/api/bookings/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const booking = await storage.getBooking(id);
    
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    // Check ownership
    if (booking.userId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Not authorized to update this booking" });
    }

    const allowedBookingUpdateFields = [
      'startTime', 'endTime', 'serviceId', 'staffId',
      'fullName', 'phone', 'email',
      'notes', 'status', 'paymentStatus', 'totalAmount',
      'isVirtual', 'virtualMeetingLink'
    ];
    const bookingUpdateData: any = {};
    for (const field of allowedBookingUpdateFields) {
      if (req.body[field] !== undefined) {
        bookingUpdateData[field] = req.body[field];
      }
    }
    if (bookingUpdateData.startTime && typeof bookingUpdateData.startTime === 'string') {
      bookingUpdateData.startTime = new Date(bookingUpdateData.startTime);
    }
    if (bookingUpdateData.endTime && typeof bookingUpdateData.endTime === 'string') {
      bookingUpdateData.endTime = new Date(bookingUpdateData.endTime);
    }
    const updated = await storage.updateBooking(id, bookingUpdateData);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating booking', error, req);
    return res.status(500).json({ message: "Failed to update booking" });
  }
});

// Update booking status
app.patch("/api/bookings/:id/status", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({ message: "Status is required" });
    }

    const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'CHECKED_IN', 'IN_PROGRESS'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const booking = await storage.getBooking(id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const userId = req.user!.id;
    const userRole = req.user?.role;
    if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
      const userBusinesses = await storage.getBusinessesByOwner(userId);
      const ownsBookingBusiness = userBusinesses.some((b: any) => b.id === booking.businessId);
      if (!ownsBookingBusiness) {
        return res.status(403).json({ message: "Not authorized to update this booking" });
      }
    }

    const updated = await storage.updateBookingStatus(id, status);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating booking status', error, req);
    return res.status(500).json({ message: "Failed to update booking status" });
  }
});

// Cancel a booking
app.post("/api/bookings/:id/cancel", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const { reason } = req.body;
    
    const booking = await storage.getBooking(id);
    
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    // Check ownership: allow booking creator, business owner, or superadmin
    let isBusinessOwner = false;
    if (booking.businessId) {
      const bookingBusiness = await storage.getBusiness(booking.businessId);
      if (bookingBusiness && bookingBusiness.ownerId === req.user!.id) {
        isBusinessOwner = true;
      }
      if (!isBusinessOwner) {
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        if (businessAccount && businessAccount.businessId === booking.businessId) {
          isBusinessOwner = true;
        }
      }
    }
    if (booking.userId !== req.user!.id && !isBusinessOwner && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Not authorized to cancel this booking" });
    }

    const cancelled = await storage.cancelBooking(id, reason);
    return res.json(cancelled);
  } catch (error) {
    logRouteError('Error cancelling booking', error, req);
    return res.status(500).json({ message: "Failed to cancel booking" });
  }
});

// Send a reminder notification for an upcoming booking (consumer-triggered, within 24h)
app.post("/api/bookings/:id/reminder", authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid booking ID" });

    const booking = await storage.getBooking(id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (booking.userId !== req.user!.id) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const startTime = booking.startTime;
    if (!startTime) return res.status(400).json({ message: "Booking has no scheduled time" });

    const startMs = new Date(startTime).getTime();
    const now = Date.now();
    const in24h = now + 24 * 60 * 60 * 1000;
    if (startMs < now || startMs > in24h) {
      return res.status(400).json({ message: "Booking is not within the 24-hour reminder window" });
    }

    const user = await storage.getUser(req.user!.id);
    const userName = user?.fullName || user?.username || 'A customer';
    const formattedTime = new Date(startTime).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' });

    if (booking.businessId) {
      const bizRows = await db
        .select({ ownerId: businesses.ownerId, name: businesses.name })
        .from(businesses)
        .where(eq(businesses.id, booking.businessId))
        .limit(1);
      if (bizRows[0]) {
        broadcastToUser(bizRows[0].ownerId!, {
          type: 'BOOKING_REMINDER',
          data: { bookingId: id, userId: req.user!.id, userName, startTime, businessName: bizRows[0].name },
        });
        sendNotificationToUser(
          bizRows[0].ownerId!,
          `Upcoming booking: ${userName}`,
          `${userName} has a booking at ${formattedTime}`,
          `/my-business/bookings`
        ).catch(() => {});
      }
    }

    // Also remind the user themselves
    sendNotificationToUser(
      req.user!.id,
      'Booking reminder',
      `Your booking is coming up at ${formattedTime}`,
      `/bookings`
    ).catch(() => {});

    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error sending booking reminder', error, req);
    return res.status(500).json({ message: "Failed to send booking reminder" });
  }
});

// Delete a booking (admin only)
app.delete("/api/bookings/:id", async (req, res) => {
  if (!req.isAuthenticated() || req.user!.role !== 'SUPERADMIN') {
    return res.status(403).json({ message: "Admin access required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    await storage.deleteBooking(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting booking', error, req);
    return res.status(500).json({ message: "Failed to delete booking" });
  }
});

}
