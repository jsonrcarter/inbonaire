import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware } from "../rbac";
import {
  rentalListings, rentalBookings, insertRentalListingSchema,
  walletTransactions, users,
} from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { createCharge } from "../cxpayClient";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { deleteFirebaseStorageFile } from "../firebase";
import { deleteObjectStorageFile } from "../cloud-storage";
import { logRouteError, getAdPricing } from "./shared";

export function registerRentalRoutes(app: Express): void {
// ============ RENTAL LISTINGS ============

app.get("/api/rental-listings", async (req, res) => {
  try {
    const { businessId, category } = req.query;
    const filtered = await storage.getRentalListings(
      businessId ? parseInt(businessId as string) : undefined,
      category as string | undefined
    );
    return res.json(filtered);
  } catch (error) {
    logRouteError('Error fetching rental listings', error, req);
    return res.status(500).json({ error: "Failed to fetch rental listings" });
  }
});

app.get("/api/rental-listings/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
    const listing = await storage.getRentalListing(id);
    if (!listing) return res.status(404).json({ error: "Rental listing not found" });
    return res.json(listing);
  } catch (error) {
    logRouteError('Error fetching rental listing', error, req);
    return res.status(500).json({ error: "Failed to fetch rental listing" });
  }
});

app.post("/api/rental-access/purchase", authMiddleware, async (req, res) => {
  try {
    const { businessId, paymentMethod, paymentToken, billingAddress, payerAuth, binCountry } = req.body;
    if (!businessId) return res.status(400).json({ error: "Business ID is required" });

    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ error: "Business not found" });

    if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ error: "Unauthorized" });
    }

    if (business.rentalAccessPaid) {
      return res.status(400).json({ error: "Rental access already purchased" });
    }

    const pricing = await getAdPricing();
    const RENTAL_ACCESS_FEE = pricing.rentalAccess;

    if (paymentMethod === 'card' && paymentToken) {
      const chargeResult = await createCharge(RENTAL_ACCESS_FEE, paymentToken, `Rental access fee - ${business.name}`, { billingAddress, payerAuth, binCountry });
      if (!chargeResult.configured) {
        return res.status(503).json({ configured: false, message: chargeResult.message });
      }
      if (!chargeResult.success) {
        return res.status(400).json({ error: chargeResult.error });
      }
      await storage.createWalletTransaction({
        userId: req.user!.id,
        type: 'DEBIT',
        amount: RENTAL_ACCESS_FEE.toFixed(2),
        description: `Rental access fee (card) - ${business.name}`,
        status: 'COMPLETED',
        referenceId: `rental_access_card_${businessId}`
      });
    } else {
      const user = await storage.getUser(req.user!.id);
      const walletBalance = parseFloat(user?.walletBalance || '0');

      if (walletBalance < RENTAL_ACCESS_FEE) {
        return res.status(400).json({ 
          error: `Insufficient wallet balance. You need $${RENTAL_ACCESS_FEE.toFixed(2)} but have $${walletBalance.toFixed(2)}.`
        });
      }

      const newBalance = walletBalance - RENTAL_ACCESS_FEE;
      await storage.updateUser(req.user!.id, { walletBalance: newBalance.toFixed(2) });
      await storage.createWalletTransaction({
        userId: req.user!.id,
        type: 'DEBIT',
        amount: RENTAL_ACCESS_FEE.toFixed(2),
        description: `Rental access fee - ${business.name}`,
        status: 'COMPLETED',
        referenceId: `rental_access_${businessId}`
      });
    }

    await storage.updateBusiness(businessId, { 
      rentalAccessPaid: true,
      rentalAccessPaidAt: new Date()
    } as any);

    if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_RENTAL_ACCESS_PURCHASE', {
        paymentMethod,
        fee: pricing.rentalAccess,
      }).catch(() => {});
    }

    return res.json({ success: true, message: "Rental access unlocked! You can now create unlimited rental listings." });
  } catch (error: any) {
    logRouteError('Error purchasing rental access', error, req);
    return res.status(500).json({ error: error.message || "Failed to purchase rental access" });
  }
});

app.get("/api/rental-access/status/:businessId", authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ error: "Invalid business ID" });

    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ error: "Business not found" });

    const pricing = await getAdPricing();
    return res.json({ 
      rentalAccessPaid: !!business.rentalAccessPaid,
      fee: pricing.rentalAccess
    });
  } catch (error) {
    logRouteError('Error checking rental access', error, req);
    return res.status(500).json({ error: "Failed to check rental access status" });
  }
});

app.post("/api/rental-listings", authMiddleware, async (req, res) => {
  try {
    const parsed = insertRentalListingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid data", details: parsed.error.issues });
    
    // Verify ownership
    const userBusiness = await storage.getBusinessByOwner(req.user!.id);
    if (!userBusiness || userBusiness.id !== parsed.data.businessId) {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Not authorized to create listings for this business" });
      }
    }

    // Business type and rental access checks relaxed for beta

    const listing = await storage.createRentalListing(parsed.data);
    return res.status(201).json(listing);
  } catch (error) {
    logRouteError('Error creating rental listing', error, req);
    return res.status(500).json({ error: "Failed to create rental listing" });
  }
});

app.patch("/api/rental-listings/:id", authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
    
    const existing = await storage.getRentalListing(id);
    if (!existing) return res.status(404).json({ error: "Rental listing not found" });

    // Verify ownership
    const userBusiness = await storage.getBusinessByOwner(req.user!.id);
    if (!userBusiness || userBusiness.id !== existing.businessId) {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Not authorized to update this listing" });
      }
    }

    // Restrict to RENTAL business type only (SUPERADMIN bypasses)
    if (req.user!.role !== 'SUPERADMIN' && userBusiness && (userBusiness.businessType as string) !== 'RENTAL') {
      return res.status(403).json({ error: "Only businesses with type RENTAL can manage rental listings" });
    }

    const allowedRentalUpdateFields = [
      'name', 'description', 'category', 'dailyRate', 'weeklyRate',
      'monthlyRate', 'depositAmount', 'isAvailable', 'photos', 'features',
      'specifications', 'location', 'minRentalDays', 'maxRentalDays',
      'insuranceIncluded', 'insuranceFee', 'requiresDeposit', 'rules',
      'quantity', 'availableQuantity'
    ];
    const rentalUpdateData: any = {};
    for (const field of allowedRentalUpdateFields) {
      if (req.body[field] !== undefined) {
        rentalUpdateData[field] = req.body[field];
      }
    }
    const listing = await storage.updateRentalListing(id, rentalUpdateData);
    return res.json(listing);
  } catch (error) {
    logRouteError('Error updating rental listing', error, req);
    return res.status(500).json({ error: "Failed to update rental listing" });
  }
});

app.delete("/api/rental-listings/:id", authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid rental listing ID" });
    
    const existing = await storage.getRentalListing(id);
    if (!existing) return res.status(404).json({ error: "Rental listing not found" });

    // Verify ownership
    const userBusiness = await storage.getBusinessByOwner(req.user!.id);
    if (!userBusiness || userBusiness.id !== existing.businessId) {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: "Not authorized to delete this listing" });
      }
    }

    // Restrict to RENTAL business type only (SUPERADMIN bypasses)
    if (req.user!.role !== 'SUPERADMIN' && userBusiness && (userBusiness.businessType as string) !== 'RENTAL') {
      return res.status(403).json({ error: "Only businesses with type RENTAL can manage rental listings" });
    }

    const photos = existing.photos || [];
    await storage.deleteRentalListing(id);
    return res.json({ success: true });
    // Clean up associated photos from cloud storage (best-effort, after response)
    for (const photoUrl of photos) {
      deleteFirebaseStorageFile(photoUrl).catch(() => {});
      deleteObjectStorageFile(photoUrl).catch(() => {});
    }
  } catch (error) {
    logRouteError('Error deleting rental listing', error, req);
    return res.status(500).json({ error: "Failed to delete rental listing" });
  }
});

// Public endpoint: returns booked date ranges for a specific rental listing (no auth required)
app.get("/api/rental-listings/:id/booked-dates", async (req, res) => {
  try {
    const listingId = parseInt(req.params.id as string);
    if (isNaN(listingId)) return res.status(400).json({ error: "Invalid listing ID" });
    const bookings = await storage.getRentalBookingsByListing(listingId);
    const dates = bookings
      .filter(b => !(["CANCELLED", "REJECTED"] as string[]).includes(b.status as string))
      .map(b => ({ startDate: b.startDate, endDate: b.endDate }));
    return res.json(dates);
  } catch (error) {
    logRouteError("Error fetching booked dates for rental listing", error, req);
    return res.status(500).json({ error: "Failed to fetch booked dates" });
  }
});

// ============ RENTAL BOOKINGS ============

app.get("/api/rental-bookings/my", authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.id;
    const bookings = await storage.getRentalBookingsByUser(userId);
    const enriched = await Promise.all(bookings.map(async b => {
      const listing = await storage.getRentalListing(b.rentalListingId);
      return { ...b, listing };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching my rental bookings', error, req);
    return res.status(500).json({ error: "Failed to fetch rental bookings" });
  }
});

app.get("/api/rental-bookings", authMiddleware, async (req, res) => {
  try {
    const { businessId, userId, status } = req.query;
    
    // If user is a regular customer, only show their own bookings
    if (req.user!.role === 'CUSTOMER') {
      const userBookings = await storage.getRentalBookingsByUser(req.user!.id);
      return res.json(userBookings);
    }
    
    // If business owner, they should only see bookings for their business
    if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness) return res.status(404).json({ error: 'Business not found for this user' });
      
      const businessBookings = await storage.getRentalBookingsByBusiness(userBusiness.id);
      return res.json(businessBookings);
    }

    // Admin/Support see filtered results
    const allBookings = await storage.getRentalBookings(
      businessId ? parseInt(businessId as string) : undefined,
      userId ? parseInt(userId as string) : undefined,
      status as string | undefined
    );
    return res.json(allBookings);
  } catch (error) {
    logRouteError('Error fetching rental bookings', error, req);
    return res.status(500).json({ error: "Failed to fetch rental bookings" });
  }
});

app.post("/api/rental-bookings", authMiddleware, async (req, res) => {
  try {
    const bookingData = { ...req.body };
    bookingData.userId = req.user!.id;

    const listing = await storage.getRentalListing(bookingData.rentalListingId);
    if (!listing) return res.status(404).json({ error: "Rental listing not found" });
    if (!listing.isAvailable || !listing.availableQuantity || listing.availableQuantity <= 0) {
      return res.status(400).json({ error: "This rental is currently unavailable" });
    }
    bookingData.businessId = listing.businessId;

    if (req.body.customerUserId) {
      const custId = parseInt(req.body.customerUserId);
      const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
      let isBizOwner = false;
      if (['BUSINESS', 'MANAGER'].includes(req.user!.role || '')) {
        const userBusiness = await storage.getBusinessByOwner(req.user!.id);
        isBizOwner = !!(userBusiness && userBusiness.id === listing.businessId);
      }
      if (!isAdmin && !isBizOwner && custId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to create bookings for other users" });
      }
      const customerExists = await storage.getUser(custId);
      if (!customerExists) {
        return res.status(404).json({ error: "Customer user not found" });
      }
      bookingData.customerUserId = custId;
    }

    if (!bookingData.dailyRate && listing.dailyRate) {
      bookingData.dailyRate = listing.dailyRate;
    }

    delete bookingData.depositAmount;
    const depositAmt = (listing.requiresDeposit && listing.depositAmount) ? parseFloat(listing.depositAmount) : 0;
    if (depositAmt > 0) {
      bookingData.depositAmount = depositAmt.toFixed(2);
      bookingData.depositStatus = 'PENDING';
    }

    const result = await db.transaction(async (tx) => {
      if (depositAmt > 0 && bookingData.customerUserId) {
        const [customer] = await tx.select().from(users).where(eq(users.id, bookingData.customerUserId));
        if (customer) {
          const currentBalance = parseFloat(customer.walletBalance || '0');
          if (currentBalance >= depositAmt) {
            await tx.update(users).set({
              walletBalance: (currentBalance - depositAmt).toFixed(2)
            }).where(eq(users.id, customer.id));
            bookingData.depositStatus = 'HELD';
          }
        }
      }

      const [booking] = await tx.insert(rentalBookings).values(bookingData).returning();

      if (depositAmt > 0 && bookingData.depositStatus === 'HELD' && bookingData.customerUserId) {
        await tx.insert(walletTransactions).values({
          userId: bookingData.customerUserId,
          type: 'DEBIT',
          amount: depositAmt.toFixed(2),
          description: `Rental deposit hold - ${listing.name || 'Rental item'} (Booking #${booking.id})`,
          status: 'COMPLETED',
          referenceId: `rental_deposit_hold_${booking.id}`
        } as any);
      }

      await tx.update(rentalListings).set({
        availableQuantity: (listing.availableQuantity || 1) - 1
      }).where(eq(rentalListings.id, listing.id));

      return booking;
    });

    return res.status(201).json(result);
  } catch (error) {
    logRouteError('Error creating rental booking', error, req);
    return res.status(500).json({ error: "Failed to create rental booking" });
  }
});

app.post("/api/rental-bookings/batch", authMiddleware, async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "No booking items provided" });
    }

    const listingCountMap = new Map<number, number>();
    for (const item of items) {
      listingCountMap.set(item.rentalListingId, (listingCountMap.get(item.rentalListingId) || 0) + 1);
    }

    const listingCache = new Map<number, any>();
    for (const [listingId, requestedCount] of listingCountMap) {
      const listing = await storage.getRentalListing(listingId);
      if (!listing) {
        return res.status(404).json({ error: `Rental listing ${listingId} not found` });
      }
      if (!listing.isAvailable || !listing.availableQuantity || listing.availableQuantity < requestedCount) {
        return res.status(400).json({ error: `${listing.name || 'Rental item'} does not have enough stock (need ${requestedCount}, have ${listing.availableQuantity || 0})` });
      }
      listingCache.set(listingId, listing);
    }

    const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
    const customerUserIds = new Set(items.map((i: any) => i.customerUserId).filter(Boolean));
    if (customerUserIds.size > 1) {
      return res.status(400).json({ error: "All items in a batch must have the same customer" });
    }
    const businessIds = new Set(Array.from(listingCache.values()).map((l: any) => l.businessId));
    if (businessIds.size > 1) {
      return res.status(400).json({ error: "All items must belong to the same business" });
    }

    let validatedCustomerUserId: number | null = null;
    const rawCustId = customerUserIds.size > 0 ? parseInt(Array.from(customerUserIds)[0] as string) : null;
    if (rawCustId) {
      let isBizOwner = false;
      if (['BUSINESS', 'MANAGER'].includes(req.user!.role || '')) {
        const userBusiness = await storage.getBusinessByOwner(req.user!.id);
        const bizId = Array.from(businessIds)[0];
        isBizOwner = !!(userBusiness && userBusiness.id === bizId);
      }
      if (!isAdmin && !isBizOwner && rawCustId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to create bookings for other users" });
      }
      const customerExists = await storage.getUser(rawCustId);
      if (!customerExists) {
        return res.status(404).json({ error: "Customer user not found" });
      }
      validatedCustomerUserId = rawCustId;
    }

    const results = await db.transaction(async (tx) => {
      const bookings = [];
      const listingDecrements = new Map<number, number>();

      for (const item of items) {
        const listing = listingCache.get(item.rentalListingId)!;
        const bookingData: any = {
          rentalListingId: item.rentalListingId,
          businessId: listing.businessId,
          userId: req.user!.id,
          startDate: item.startDate,
          endDate: item.endDate,
          totalAmount: item.totalAmount,
          status: item.status || 'CONFIRMED',
          customerName: item.customerName || null,
          customerPhone: item.customerPhone || null,
          customerEmail: item.customerEmail || null,
          customerIdDoc: item.customerIdDoc || null,
          paymentMethod: item.paymentMethod || null,
          duration: item.duration || null,
          durationType: item.durationType || null,
          pickupLocation: item.pickupLocation || null,
          notes: item.notes || null,
        };
        if (validatedCustomerUserId) {
          bookingData.customerUserId = validatedCustomerUserId;
        }

        if (!bookingData.dailyRate && listing.dailyRate) {
          bookingData.dailyRate = listing.dailyRate;
        }

        const depositAmt = (listing.requiresDeposit && listing.depositAmount) ? parseFloat(listing.depositAmount) : 0;
        if (depositAmt > 0) {
          bookingData.depositAmount = depositAmt.toFixed(2);
          bookingData.depositStatus = 'PENDING';
          if (validatedCustomerUserId) {
            const [customer] = await tx.select().from(users).where(eq(users.id, validatedCustomerUserId));
            if (customer) {
              const currentBalance = parseFloat(customer.walletBalance || '0');
              if (currentBalance >= depositAmt) {
                await tx.update(users).set({
                  walletBalance: (currentBalance - depositAmt).toFixed(2)
                }).where(eq(users.id, customer.id));
                bookingData.depositStatus = 'HELD';
              }
            }
          }
        }

        const [booking] = await tx.insert(rentalBookings).values(bookingData).returning();

        if (depositAmt > 0 && bookingData.depositStatus === 'HELD' && validatedCustomerUserId) {
          await tx.insert(walletTransactions).values({
            userId: validatedCustomerUserId,
            type: 'DEBIT',
            amount: depositAmt.toFixed(2),
            description: `Rental deposit hold - ${listing.name || 'Rental item'} (Booking #${booking.id})`,
            status: 'COMPLETED',
            referenceId: `rental_deposit_hold_${booking.id}`
          } as any);
        }

        listingDecrements.set(listing.id, (listingDecrements.get(listing.id) || 0) + 1);
        bookings.push(booking);
      }

      for (const [listingId, totalDecrement] of listingDecrements) {
        const listing = listingCache.get(listingId)!;
        await tx.update(rentalListings).set({
          availableQuantity: (listing.availableQuantity || totalDecrement) - totalDecrement
        }).where(eq(rentalListings.id, listingId));
      }

      return bookings;
    });

    return res.status(201).json(results);
  } catch (error) {
    logRouteError('Error creating batch rental bookings', error, req);
    return res.status(500).json({ error: "Failed to create rental bookings" });
  }
});

app.patch("/api/rental-bookings/:id", authMiddleware, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id as string);
    if (isNaN(bookingId)) return res.status(400).json({ message: "Invalid ID" });
    const existingBooking = await storage.getRentalBooking(bookingId);
    
    if (!existingBooking) {
      return res.status(404).json({ error: "Rental booking not found" });
    }

    const isOwner = existingBooking.userId === req.user!.id;
    const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
    
    let isBusinessManager = false;
    if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      isBusinessManager = !!(userBusiness && existingBooking.businessId === userBusiness.id);
    }

    if (!isOwner && !isBusinessManager && !isAdmin) {
      return res.status(403).json({ error: "Unauthorized to modify this booking" });
    }

    const booking = await storage.updateRentalBooking(bookingId, req.body);
    
    if (req.body.status === 'COMPLETED' || req.body.status === 'CANCELLED') {
      const listing = await storage.getRentalListing(booking.rentalListingId);
      if (listing) {
        await storage.updateRentalListing(listing.id, { 
          availableQuantity: (listing.availableQuantity || 0) + 1 
        });
      }
    }
    
    return res.json(booking);
  } catch (error) {
    logRouteError('Error updating rental booking', error, req);
    return res.status(500).json({ error: "Failed to update rental booking" });
  }
});

app.post("/api/rental-bookings/:id/return", authMiddleware, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id as string);
    if (isNaN(bookingId)) return res.status(400).json({ error: "Invalid booking ID" });

    const booking = await storage.getRentalBooking(bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      return res.status(400).json({ error: "This booking has already been completed or cancelled" });
    }

    const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
    let isBusinessManager = false;
    if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      isBusinessManager = !!(userBusiness && booking.businessId === userBusiness.id);
    }
    if (!isBusinessManager && !isAdmin) {
      return res.status(403).json({ error: "Only the business can mark a rental as returned" });
    }

    const { depositAction, retainReason } = req.body;
    const updateData: any = {
      status: 'COMPLETED',
      returnedAt: new Date(),
    };

    const hasDeposit = booking.depositAmount && parseFloat(booking.depositAmount) > 0;
    const depositUnresolved = hasDeposit && booking.depositStatus !== 'REFUNDED' && booking.depositStatus !== 'RETAINED';
    if (depositUnresolved && booking.depositStatus === 'HELD' && !depositAction) {
      return res.status(400).json({ error: "Deposit action required: specify 'refund' or 'retain' for held deposit" });
    }
    if (depositUnresolved) {
      const depositAmt = parseFloat(booking.depositAmount!);
      if (depositAction === 'refund') {
        if (booking.depositStatus !== 'HELD') {
          updateData.depositStatus = 'RETAINED';
          updateData.depositRetainedReason = 'Deposit was never held from wallet - handle refund manually';
        } else {
          const refundUserId = booking.customerUserId || null;
          if (!refundUserId) {
            updateData.depositStatus = 'RETAINED';
            updateData.depositRetainedReason = 'No linked customer account for wallet refund - refund manually';
          } else {
            const customer = await storage.getUser(refundUserId);
            if (!customer) {
              updateData.depositStatus = 'RETAINED';
              updateData.depositRetainedReason = 'Customer account not found - refund manually';
            } else {
              updateData.depositStatus = 'REFUNDED';
              updateData._refundCustomerId = customer.id;
              updateData._refundAmount = depositAmt;
            }
          }
        }
      } else if (depositAction === 'retain') {
        updateData.depositStatus = 'RETAINED';
        updateData.depositRetainedReason = retainReason || 'Damage noted';
        updateData._creditBusinessDeposit = true;
      }
    }

    const updatedBooking = await db.transaction(async (tx) => {
      if (updateData._refundCustomerId && updateData._refundAmount) {
        const [customer] = await tx.select().from(users).where(eq(users.id, updateData._refundCustomerId));
        if (customer) {
          const currentBalance = parseFloat(customer.walletBalance || '0');
          const newBalance = currentBalance + updateData._refundAmount;
          await tx.update(users).set({
            walletBalance: newBalance.toFixed(2)
          }).where(eq(users.id, customer.id));
          await tx.insert(walletTransactions).values({
            userId: customer.id,
            type: 'CREDIT',
            amount: updateData._refundAmount.toFixed(2),
            balanceBefore: currentBalance.toFixed(2),
            balanceAfter: newBalance.toFixed(2),
            description: `Rental deposit refund - Booking #${bookingId}`,
          });
        }
      }

      if (updateData._creditBusinessDeposit && hasDeposit && booking.depositStatus === 'HELD') {
        const biz = await storage.getBusiness(booking.businessId);
        if (biz && biz.ownerId) {
          const [owner] = await tx.select().from(users).where(eq(users.id, biz.ownerId));
          if (owner) {
            const depositAmt = parseFloat(booking.depositAmount!);
            const ownerBalance = parseFloat(owner.walletBalance || '0');
            const ownerNewBalance = ownerBalance + depositAmt;
            await tx.update(users).set({
              walletBalance: ownerNewBalance.toFixed(2)
            }).where(eq(users.id, owner.id));
            await tx.insert(walletTransactions).values({
              userId: owner.id,
              type: 'CREDIT',
              amount: depositAmt.toFixed(2),
              balanceBefore: ownerBalance.toFixed(2),
              balanceAfter: ownerNewBalance.toFixed(2),
              description: `Rental deposit retained - Booking #${bookingId}${updateData.depositRetainedReason ? ` (${updateData.depositRetainedReason})` : ''}`,
            });
          }
        }
      }

      delete updateData._refundCustomerId;
      delete updateData._refundAmount;
      delete updateData._creditBusinessDeposit;

      const listing = await storage.getRentalListing(booking.rentalListingId);
      if (listing) {
        await tx.update(rentalListings).set({
          availableQuantity: (listing.availableQuantity || 0) + 1
        }).where(eq(rentalListings.id, listing.id));
      }

      const [updated] = await tx.update(rentalBookings).set(updateData).where(eq(rentalBookings.id, bookingId)).returning();
      return updated;
    });

    return res.json(updatedBooking);
  } catch (error) {
    logRouteError('Error processing rental return', error, req);
    return res.status(500).json({ error: "Failed to process rental return" });
  }
});

app.get("/api/rental-bookings/overdue", authMiddleware, async (req, res) => {
  try {
    const { businessId } = req.query;
    const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');

    let allBookings: any[];
    if (businessId) {
      const bId = parseInt(businessId as string);
      if (!isAdmin) {
        const userBusiness = await storage.getBusinessByOwner(req.user!.id);
        if (!userBusiness || userBusiness.id !== bId) {
          return res.status(403).json({ error: "Not authorized to view overdue rentals for this business" });
        }
      }
      allBookings = await storage.getRentalBookingsByBusiness(bId);
    } else if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      if (!userBusiness) return res.json([]);
      allBookings = await storage.getRentalBookingsByBusiness(userBusiness.id);
    } else if (isAdmin) {
      allBookings = await storage.getRentalBookings();
    } else {
      return res.json([]);
    }

    const now = new Date();
    const overdueBookings = allBookings
      .filter((b: any) => {
        const isActive = ['CONFIRMED', 'ACTIVE'].includes(b.status);
        const isPastDue = new Date(b.endDate) < now;
        const noLateFeeCharged = !b.lateFeeStatus || b.lateFeeStatus === 'PENDING';
        return isActive && isPastDue && noLateFeeCharged;
      })
      .map((b: any) => {
        const endDate = new Date(b.endDate);
        const daysOverdue = Math.ceil((now.getTime() - endDate.getTime()) / (1000 * 60 * 60 * 24));
        const dailyRate = parseFloat(b.dailyRate || '0');
        const calculatedLateFee = dailyRate * daysOverdue;
        return {
          ...b,
          daysOverdue,
          calculatedLateFee: calculatedLateFee.toFixed(2),
        };
      });

    return res.json(overdueBookings);
  } catch (error) {
    logRouteError('Error fetching overdue rentals', error, req);
    return res.status(500).json({ error: "Failed to fetch overdue rentals" });
  }
});

app.post("/api/rental-bookings/:id/late-fee", authMiddleware, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id as string);
    if (isNaN(bookingId)) return res.status(400).json({ error: "Invalid booking ID" });

    const booking = await storage.getRentalBooking(bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    if (booking.lateFeeStatus === 'CHARGED') {
      return res.status(400).json({ error: "Late fee has already been charged for this booking" });
    }

    if (!['CONFIRMED', 'ACTIVE'].includes(booking.status || '')) {
      return res.status(400).json({ error: "Late fees can only be charged on active/confirmed bookings" });
    }

    const now = new Date();
    if (new Date(booking.endDate) >= now) {
      return res.status(400).json({ error: "This booking is not yet overdue" });
    }

    const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(req.user!.role || '');
    let isBusinessManager = false;
    if (req.user!.role === 'BUSINESS' || req.user!.role === 'MANAGER') {
      const userBusiness = await storage.getBusinessByOwner(req.user!.id);
      isBusinessManager = !!(userBusiness && booking.businessId === userBusiness.id);
    }
    if (!isBusinessManager && !isAdmin) {
      return res.status(403).json({ error: "Only the business can charge late fees" });
    }

    const { amount } = req.body;
    const feeAmount = parseFloat(amount);
    if (isNaN(feeAmount) || feeAmount <= 0) {
      return res.status(400).json({ error: "Invalid late fee amount" });
    }

    const updatedBooking = await db.transaction(async (tx) => {
      let lateFeeStatus = 'OUTSTANDING';
      let customerDebited = false;

      if (booking.customerUserId) {
        const [customer] = await tx.select().from(users).where(eq(users.id, booking.customerUserId));
        if (customer) {
          const customerBalance = parseFloat(customer.walletBalance || '0');
          if (customerBalance >= feeAmount) {
            const newBalance = customerBalance - feeAmount;
            await tx.update(users).set({
              walletBalance: newBalance.toFixed(2)
            }).where(eq(users.id, customer.id));
            await tx.insert(walletTransactions).values({
              userId: customer.id,
              type: 'DEBIT',
              amount: feeAmount.toFixed(2),
              balanceBefore: customerBalance.toFixed(2),
              balanceAfter: newBalance.toFixed(2),
              description: `Late fee charged - Rental Booking #${bookingId}`,
            });
            customerDebited = true;
            lateFeeStatus = 'CHARGED';
          }
        }
      }

      if (customerDebited) {
        const biz = await storage.getBusiness(booking.businessId);
        if (biz && biz.ownerId) {
          const [owner] = await tx.select().from(users).where(eq(users.id, biz.ownerId));
          if (owner) {
            const ownerBalance = parseFloat(owner.walletBalance || '0');
            const ownerNewBalance = ownerBalance + feeAmount;
            await tx.update(users).set({
              walletBalance: ownerNewBalance.toFixed(2)
            }).where(eq(users.id, owner.id));
            await tx.insert(walletTransactions).values({
              userId: owner.id,
              type: 'CREDIT',
              amount: feeAmount.toFixed(2),
              balanceBefore: ownerBalance.toFixed(2),
              balanceAfter: ownerNewBalance.toFixed(2),
              description: `Late fee received - Rental Booking #${bookingId}`,
            });
          }
        }
      }

      const [updated] = await tx.update(rentalBookings).set({
        lateFeeAmount: feeAmount.toFixed(2),
        lateFeeStatus,
      }).where(eq(rentalBookings.id, bookingId)).returning();
      return updated;
    });

    return res.json(updatedBooking);
  } catch (error) {
    logRouteError('Error charging late fee', error, req);
    return res.status(500).json({ error: "Failed to charge late fee" });
  }
});

}
