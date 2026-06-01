import type { Express } from "express";
import { storage } from "../storage";
import { logger, logSecurityEvent } from "../logger";
import { logRouteError, acquirePaymentLock, releasePaymentLock } from "./shared";
import { db } from "../db";
import {
  users, businesses, payments, walletTransactions, userNotifications,
  bookings, messages, floorPlanTables, menuItems, newOrders, menuItemDietaryTags,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { hashPassword } from "../auth";
import { TRANSACTION_FEES } from "../shared/pricing";
import { detectLanguage, translateText, getTranslationCacheStats, SUPPORTED_LANGUAGES } from "../translation";
import { sendEmail, sendVerificationEmail } from "../gmail";
import { restoreCompletedOrderStock } from "./order-utils";
import { sendRefundCompletionNotification } from "../push-notifications";
import { z } from "zod";
import { randomUUID } from "crypto";
import { generateFlexMicroformKey } from "../cxpayClient";

const verifyEmailResendHistory = new Map<number, number[]>();
const VERIFY_EMAIL_RESEND_MAX_PER_HOUR = 3;
const VERIFY_EMAIL_RESEND_WINDOW_MS = 60 * 60 * 1000;
const VERIFY_EMAIL_RESEND_MIN_INTERVAL_MS = 60_000;

export function registerAdminUserMgmtRoutes(app: Express): void {
  // Complete payout account setup — grants $40 Advertisement Credit on first completion
  app.post("/api/business/:id/complete-payout", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });

      const { bankName, accountNumber } = req.body;
      if (!bankName || !accountNumber) {
        return res.status(400).json({ message: "Bank name and account number are required" });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      if (business.payoutConnected) {
        return res.status(400).json({ message: "Payout account is already completed" });
      }

      // Save bank details to business account
      const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
      if (businessAccount) {
        await storage.updateBusinessAccount(businessAccount.id, { bankName, accountNumber });
      }

      // Mark payout as connected
      await storage.updateBusiness(businessId, { payoutConnected: true });

      // Grant $40 payout completion bonus (adds to existing balance, not a new row)
      try {
        await storage.addBusinessCredit(businessId, 40, 'Payout account setup bonus — $40 in advertisement credits', 'PROMOTION');
      } catch (creditError) {
        logger.error('Failed to grant payout completion bonus credit:', creditError);
      }

      // Send success notification
      try {
        await db.insert(userNotifications).values({
          userId: business.ownerId,
          senderName: 'inBonaire',
          type: 'success',
          icon: 'bell',
          details: 'Your payout account is complete! $40 in advertisement credits have been added to your account.',
          deepLink: '/business-dashboard?tab=ads',
          isRead: false
        } as any);
      } catch (notifError) {
        logger.error('Failed to send payout complete notification:', notifError);
      }

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_PAYOUT_ACCOUNT_SETUP', {
          bankName,
        }).catch(() => {});
      }

      return res.json({ success: true, message: "Payout account completed. $40 in advertisement credits have been added." });
    } catch (error: any) {
      logRouteError('Error completing payout account', error, req);
      return res.status(500).json({ message: error.message || "Failed to complete payout account" });
    }
  });

  app.put("/api/business/:id/quick-messages", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      
      if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      const { messages } = req.body;
      if (!Array.isArray(messages)) return res.status(400).json({ message: "Messages must be an array" });

      const quickMessageSchema = z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(100),
        message: z.string().min(1).max(500),
        color: z.string().optional(),
      });
      const validated = z.array(quickMessageSchema).max(20).safeParse(messages);
      if (!validated.success) {
        return res.status(400).json({ message: "Invalid message format", errors: validated.error.flatten() });
      }
      
      await storage.updateBusiness(businessId, { quickMessages: validated.data });

      if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
        logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_QUICK_MESSAGES_EDIT', {
          messageCount: validated.data.length,
        }).catch(() => {});
      }

      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "Failed to update quick messages" });
    }
  });

  app.get("/api/businesses/:id/available-slots", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      const dateStr = req.query.date as string;
      const staffIdParam = req.query.staffId as string | undefined;
      const staffId = staffIdParam !== undefined ? parseInt(staffIdParam, 10) : undefined;

      if (isNaN(businessId) || !dateStr) {
        return res.status(400).json({ message: "Invalid business ID or date" });
      }

      if (staffIdParam !== undefined && (!/^\d+$/.test(staffIdParam) || isNaN(staffId!))) {
        return res.status(400).json({ message: "Invalid staffId" });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });

      const date = new Date(dateStr);
      const dayOfWeek = date.getDay();
      const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayName = dayNames[dayOfWeek];

      // --- Staff schedule filtering ---
      // When a staffId is supplied, use that staff member's working hours instead of
      // business hours, and count only that person's existing bookings for conflicts.
      if (staffId && !isNaN(staffId)) {
        const staffMember = await storage.getBusinessStaffMember(staffId);
        if (!staffMember || staffMember.businessId !== businessId) {
          return res.status(404).json({ message: "Staff member not found" });
        }

        // Block if staff has approved time-off covering this date (1b server-side enforcement)
        if (staffMember.linkedEmployeeId) {
          const timeOffRecords = await storage.getApprovedTimeOffForEmployee(staffMember.linkedEmployeeId);
          const isOnLeave = timeOffRecords.some(r => dateStr >= r.startDate && dateStr <= r.endDate);
          if (isOnLeave) {
            return res.json([]);
          }
        }

        const schedule = (staffMember.weeklySchedule as Array<{
          dayOfWeek: number; startTime: string; endTime: string; isOff: boolean;
        }> | null | undefined) ?? [];

        const daySchedule = schedule.find(s => s.dayOfWeek === dayOfWeek);

        // Staff has no schedule entry for this day, or is marked off → no slots
        if (!daySchedule || daySchedule.isOff) {
          return res.json([]);
        }

        const parsedOpen = daySchedule.startTime.split(':').map(Number);
        const parsedClose = daySchedule.endTime.split(':').map(Number);
        if (parsedOpen.length < 2 || parsedClose.length < 2) return res.json([]);

        const [openHour, openMin] = parsedOpen;
        const [closeHour, closeMin] = parsedClose;
        const slotDuration = 30;

        const startOfDay = new Date(dateStr);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateStr);
        endOfDay.setHours(23, 59, 59, 999);

        // Only look at bookings for this specific staff member
        const staffBookings = await db.select().from(bookings).where(
          and(
            eq(bookings.businessId, businessId),
            eq(bookings.staffId, staffId),
            lt(bookings.startTime, endOfDay),
            gt(bookings.endTime, startOfDay)
          )
        );

        const slots = [];
        let currentHour = openHour;
        let currentMin = openMin;

        while (currentHour < closeHour || (currentHour === closeHour && currentMin < closeMin)) {
          const timeStr = `${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`;
          const slotStart = new Date(dateStr);
          slotStart.setHours(currentHour, currentMin, 0, 0);
          const slotEnd = new Date(slotStart);
          slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

          const isBooked = staffBookings.some(booking => {
            const bStart = new Date(booking.startTime);
            const bEnd = new Date(booking.endTime);
            return slotStart < bEnd && bStart < slotEnd;
          });

          slots.push({
            time: timeStr,
            available: !isBooked,
            staffId,
            label: isBooked ? "Booked" : "Available",
          });

          currentMin += slotDuration;
          if (currentMin >= 60) {
            currentHour += Math.floor(currentMin / 60);
            currentMin = currentMin % 60;
          }
        }

        return res.json(slots);
      }

      // --- No staffId: fall back to business operating hours + table capacity ---
      const opHours = business.operatingHours as Record<string, unknown>;
      if (!opHours) return res.json([]);

      let openHour = 0, openMin = 0, closeHour = 0, closeMin = 0;
      if (opHours) {
        let openStr: string | undefined;
        let closeStr: string | undefined;

        if (Array.isArray(opHours)) {
          const found = opHours.find((h: any) => h.dayOfWeek === dayOfWeek);
          if (!found || found.isClosed) return res.json([]);
          openStr = found.openTime;
          closeStr = found.closeTime;
        } else if (typeof opHours === 'object') {
          const dayEntry = opHours[dayName];
          if (!dayEntry) return res.json([]);
          if (typeof dayEntry === 'string') {
            if (dayEntry.toUpperCase() === 'CLOSED') return res.json([]);
            const parts = dayEntry.split('-');
            openStr = parts[0]?.trim();
            closeStr = parts[1]?.trim();
          } else if (typeof dayEntry === 'object') {
            const dayObj = dayEntry as Record<string, unknown>;
            if (dayObj.closed || dayObj.isClosed) return res.json([]);
            openStr = dayObj.open as string | undefined || dayObj.openTime as string | undefined;
            closeStr = dayObj.close as string | undefined || dayObj.closeTime as string | undefined;
          }
        }

        if (!openStr || !closeStr) return res.json([]);
        const parsedOpen = openStr.split(':').map(Number);
        const parsedClose = closeStr.split(':').map(Number);
        if (parsedOpen.length >= 2 && parsedClose.length >= 2) {
          [openHour, openMin] = parsedOpen;
          [closeHour, closeMin] = parsedClose;
        }
      }
      const slotDuration = 30; // Default 30 mins

      // Fetch existing bookings for this business on this date
      const startOfDay = new Date(dateStr);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(dateStr);
      endOfDay.setHours(23, 59, 59, 999);

      const existingBookings = await db.select().from(bookings).where(
        and(
          eq(bookings.businessId, businessId),
          lt(bookings.startTime, endOfDay),
          gt(bookings.endTime, startOfDay)
        )
      );

      const activeTables = await db.select().from(floorPlanTables).where(
        eq(floorPlanTables.businessId, businessId)
      );
      const tableCount = activeTables.length > 0 ? activeTables.length : null;

      const slots = [];
      let currentHour = openHour;
      let currentMin = openMin;

      while (currentHour < closeHour || (currentHour === closeHour && currentMin < closeMin)) {
        const timeStr = `${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`;
        const slotStart = new Date(dateStr);
        slotStart.setHours(currentHour, currentMin, 0, 0);
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

        // Count how many bookings overlap this slot
        const overlapCount = existingBookings.filter(booking => {
          const bStart = new Date(booking.startTime);
          const bEnd = new Date(booking.endTime);
          return (slotStart < bEnd && bStart < slotEnd);
        }).length;

        // A slot is full only when occupied bookings reach the table count.
        // If there is no floor plan (tableCount === null) the business has no
        // known capacity — never expose availability; all slots stay unavailable.
        const isFull = tableCount === null ? true : overlapCount >= tableCount;
        const tablesLeft = tableCount !== null ? Math.max(0, tableCount - overlapCount) : 0;

        slots.push({
          time: timeStr,
          available: !isFull,
          ...(tableCount !== null && { tablesAvailable: tablesLeft }),
          label: isFull ? "Full" : "Available"
        });

        currentMin += slotDuration;
        if (currentMin >= 60) {
          currentHour += Math.floor(currentMin / 60);
          currentMin = currentMin % 60;
        }
      }

      return res.json(slots);
    } catch (error) {
      logRouteError('Error fetching available slots', error, req);
      return res.status(500).json({ message: "Failed to fetch available slots" });
    }
  });

  app.get("/api/businesses/:id/dietary-tags", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      
      const tags = await db.select({
        tag: menuItemDietaryTags.tag
      })
      .from(menuItemDietaryTags)
      .innerJoin(menuItems, eq(menuItemDietaryTags.menuItemId, menuItems.id))
      .where(eq(menuItems.businessId, businessId));
      
      const uniqueTags = Array.from(new Set(tags.map(t => t.tag)));
      return res.json(uniqueTags);
    } catch (error) {
      logRouteError('Error fetching dietary tags', error, req);
      return res.status(500).json({ message: "Failed to fetch dietary tags" });
    }
  });

  app.get("/api/payment/flex-key", authMiddleware, async (req, res) => {
    try {
      const origin =
        (req.headers.origin as string | undefined) ||
        `https://${req.headers.host}`;
      const result = await generateFlexMicroformKey(origin);
      if (!result.configured) {
        return res.status(503).json({ configured: false });
      }
      if (result.error || !result.captureContext) {
        return res
          .status(500)
          .json({ configured: true, error: result.error || "Failed to generate payment key." });
      }
      return res.json({
        configured: true,
        captureContext: result.captureContext,
        isSandbox: result.isSandbox,
      });
    } catch (error) {
      logRouteError("Error generating Flex Microform key", error, req);
      return res.status(500).json({ configured: true, error: "Failed to initialise payment form." });
    }
  });

  app.get("/api/payment/config", authMiddleware, async (req, res) => {
    const flexMicroformEnabled = !!(
      process.env.CXPAY_MERCHANT_ID &&
      process.env.CXPAY_REST_KEY_ID &&
      process.env.CXPAY_REST_SHARED_SECRET
    );
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      return res.json({
        flexMicroformEnabled,
        preferredPaymentMethod: user?.preferredPaymentMethod || null,
        onlineFeeRate: TRANSACTION_FEES.ONLINE_ORDERS.consumerServiceFee,
        offlineFeeRate: {
          percentage: TRANSACTION_FEES.IN_PERSON.percentageFee,
          fixed: TRANSACTION_FEES.IN_PERSON.fixedFee,
        },
      });
    } catch (error) {
      return res.json({
        flexMicroformEnabled,
        preferredPaymentMethod: null,
        onlineFeeRate: TRANSACTION_FEES.ONLINE_ORDERS.consumerServiceFee,
        offlineFeeRate: {
          percentage: TRANSACTION_FEES.IN_PERSON.percentageFee,
          fixed: TRANSACTION_FEES.IN_PERSON.fixedFee,
        },
      });
    }
  });

  app.post("/api/translation/translate", authMiddleware, async (req, res) => {
    try {
      const { text, targetLanguage, sourceLanguage, context } = req.body;
      if (!text || !targetLanguage) {
        return res.status(400).json({ message: "text and targetLanguage are required" });
      }
      const detectedSource = sourceLanguage || await detectLanguage(text);
      const translatedText = await translateText(text, targetLanguage, detectedSource, context);
      return res.json({ translatedText, sourceLanguage: detectedSource, targetLanguage });
    } catch (error) {
      logRouteError("Translation failed", error, req);
      return res.status(500).json({ message: "Translation failed" });
    }
  });

  app.get("/api/translation/stats", async (req, res) => {
    try {
      const stats = getTranslationCacheStats();
      return res.json({ cacheSize: stats.size, supportedLanguages: stats.languages });
    } catch (error) {
      logRouteError("Failed to get translation stats", error, req);
      return res.status(500).json({ message: "Failed to get translation stats" });
    }
  });

  app.get("/api/translation/languages", (req, res) => {
    try {
      return res.json(SUPPORTED_LANGUAGES);
    } catch (error) {
      logRouteError("Failed to get supported languages", error, req);
      return res.status(500).json({ message: "Failed to get supported languages" });
    }
  });

  // Support actions: Reset user password
  app.post("/api/support/users/:id/reset-password", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid user ID" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (!user.email) return res.status(400).json({ message: "Cannot reset password: user has no email address on file" });

      // Generate a cryptographically random temporary password — never use a fixed constant
      const tempPassword = randomUUID().replace(/-/g, '').slice(0, 16);
      const hashedPassword = await hashPassword(tempPassword);

      await storage.updateUser(userId, { password: hashedPassword, passwordResetRequired: true });

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>Your password has been reset</h2>
          <p>Hi ${user.fullName || user.username},</p>
          <p>Your account password has been reset by our support team. Your temporary password is:</p>
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; font-size: 18px; font-family: monospace; text-align: center; margin: 20px 0;">
            <strong>${tempPassword}</strong>
          </div>
          <p>Please log in with this temporary password. You will be required to set a new password immediately before you can continue.</p>
          <p style="color: #666; font-size: 13px;">If you did not request this reset, please contact support immediately.</p>
        </div>
      `;
      sendEmail(user.email, 'inBonaire — Your password has been reset', emailHtml).catch((e) =>
        logger.error('Failed to send password reset email:', e)
      );

      return res.json({ success: true, message: "Password has been reset. The user will receive an email with their temporary password." });
    } catch (error) {
      logRouteError('Error resetting user password', error, req);
      return res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Support actions: Refund order
  app.post("/api/orders/:id/request-refund", authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.id as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const { reason } = req.body;

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      if (order.userId !== req.user!.id) {
        return res.status(403).json({ message: "You can only request refunds for your own orders" });
      }

      if (order.paymentStatus !== 'PAID') {
        return res.status(400).json({ message: "Only paid orders can be refunded" });
      }

      if (order.status !== 'COMPLETED') {
        return res.status(400).json({ message: "Only completed orders can be refunded" });
      }

      if (order.disputeStatus) {
        return res.status(400).json({ message: `Cannot request refund: dispute is already ${order.disputeStatus}` });
      }

      if (order.paymentStatus === 'REFUNDED') {
        return res.status(400).json({ message: "This order has already been refunded" });
      }

      // Atomically: mark payment disputed + restore stock + cancel order.
      // order.status === 'COMPLETED' is guaranteed by the guard above, so stock
      // was always deducted before this point.  Any error rolls back all three.
      await db.transaction(async (tx) => {
        const payment = await tx.select().from(payments).where(eq(payments.orderId, orderId)).then((r: any[]) => r[0]);
        if (payment) {
          await tx.update(payments)
            .set({
              isDisputed: true,
              disputeStatus: 'PENDING',
              disputeReason: reason || 'Customer requested refund',
            })
            .where(eq(payments.id, payment.id));
        }
        await restoreCompletedOrderStock(tx, order, req.user?.id ?? null);
        await tx.update(newOrders)
          .set({ status: 'CANCELLED', updatedAt: new Date() })
          .where(eq(newOrders.id, orderId));
      });

      return res.json({ success: true, message: "Refund request submitted for review" });
    } catch (error) {
      logRouteError('Error requesting refund', error, req);
      return res.status(500).json({ message: "Failed to submit refund request" });
    }
  });

  app.post("/api/support/orders/:id/refund", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    const lockKey = `refund-${req.params.id as string}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ message: "Refund already in progress for this order" });
    }
    try {
      const orderId = parseInt(req.params.id as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      if (order.disputeStatus !== 'PENDING') {
        return res.status(400).json({ message: "Only orders with a pending refund request can be approved" });
      }

      if (order.paymentStatus === 'REFUNDED') {
        return res.status(400).json({ message: "This order has already been refunded" });
      }

      if (order.paymentStatus !== 'PAID') {
        return res.status(400).json({ message: "Only paid orders can be refunded" });
      }

      const refundAmount = parseFloat(order.totalAmount || "0");

      let finalBalance = '0';
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, order.userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || "0");
        const newBalance = currentBalance + refundAmount;
        finalBalance = newBalance.toFixed(2);

        await tx.update(users)
          .set({ walletBalance: finalBalance })
          .where(eq(users.id, order.userId));

        // Restore stock atomically if the order was still COMPLETED when the refund
        // was approved (e.g. admin set disputeStatus=PENDING directly, bypassing the
        // customer request-refund path that normally handles the restore).
        if (order.status === 'COMPLETED') {
          await restoreCompletedOrderStock(tx, order, req.user?.id ?? null);
        }

        await tx.update(newOrders)
          .set({ status: 'CANCELLED', paymentStatus: 'REFUNDED' })
          .where(eq(newOrders.id, orderId));

        const paymentRecord = await tx.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
        if (paymentRecord) {
          await tx.update(payments)
            .set({ disputeStatus: 'APPROVED', disputeResolvedAt: new Date() })
            .where(eq(payments.id, paymentRecord.id));
        }

        await tx.insert(walletTransactions).values({
          userId: order.userId,
          type: 'CREDIT',
          amount: refundAmount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: finalBalance,
          description: `Refund for order #${order.orderNumber || orderId}`,
          createdAt: new Date()
        });
      });

      sendRefundCompletionNotification(
        order.userId,
        order.orderNumber || `ORD-${orderId}`,
        refundAmount.toFixed(2)
      ).catch(err => logger.error('Failed to send refund push notification:', err));

      return res.json({ success: true, newBalance: finalBalance });
    } catch (error) {
      logRouteError('Error refunding order', error, req);
      return res.status(500).json({ message: "Failed to refund order" });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  app.post("/api/support/orders/:id/partial-refund", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    const lockKey = `refund-${req.params.id as string}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ message: "Refund already in progress for this order" });
    }
    try {
      const orderId = parseInt(req.params.id as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const { items, customAmount, reason } = req.body as {
        items?: Array<{ itemIndex: number; name: string; qty: number; amount: number }>;
        customAmount?: number;
        reason?: string;
      };

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      if (order.paymentStatus === 'REFUNDED') {
        return res.status(400).json({ message: "This order has already been fully refunded" });
      }
      if (order.paymentStatus !== 'PAID' && order.paymentStatus !== 'PARTIAL') {
        return res.status(400).json({ message: "Only paid orders can be partially refunded" });
      }

      const originalTotal = parseFloat(order.totalAmount || "0");
      const alreadyRefunded = parseFloat(order.refundAmount || "0");
      const maxRefundable = originalTotal - alreadyRefunded;

      // Determine refund amount: either from selected items or custom override
      let refundAmt = 0;
      let refundLineItems: Array<{ itemIndex: number; name: string; qty: number; amount: number }> = [];

      if (customAmount != null && customAmount > 0) {
        refundAmt = parseFloat(customAmount.toFixed(2));
        refundLineItems = items || [];
      } else if (items && items.length > 0) {
        refundAmt = items.reduce((s, it) => s + (it.amount || 0), 0);
        refundLineItems = items;
      }

      if (refundAmt <= 0) {
        return res.status(400).json({ message: "Refund amount must be greater than zero" });
      }
      if (refundAmt > maxRefundable + 0.005) {
        return res.status(400).json({
          message: `Refund amount $${refundAmt.toFixed(2)} exceeds remaining refundable amount $${maxRefundable.toFixed(2)}`
        });
      }

      // Accumulate refund_items history
      const existingRefundItems: any[] = Array.isArray(order.refundItems) ? order.refundItems : [];
      const newRefundEntry = {
        processedAt: new Date().toISOString(),
        processedBy: req.user?.id,
        amount: refundAmt,
        reason: reason || null,
        items: refundLineItems,
      };
      const updatedRefundItems = [...existingRefundItems, newRefundEntry];

      const newRefundTotal = alreadyRefunded + refundAmt;
      const isFullyRefunded = newRefundTotal >= originalTotal - 0.005;

      let finalBalance = '0';
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, order.userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || "0");
        const newBalance = currentBalance + refundAmt;
        finalBalance = newBalance.toFixed(2);

        await tx.update(users)
          .set({ walletBalance: finalBalance })
          .where(eq(users.id, order.userId));

        // Restore stock for refunded items only (scoped to their menu item IDs)
        if (refundLineItems.length > 0) {
          const orderItems: any[] = Array.isArray(order.items) ? order.items : [];
          for (const refundItem of refundLineItems) {
            const orderItem = orderItems[refundItem.itemIndex];
            if (!orderItem) continue;
            const menuItemId: number | undefined = orderItem.id ?? orderItem.itemId ?? orderItem.menuItemId;
            if (!menuItemId) continue;
            const [menuRow] = await tx
              .select({ availableQuantity: menuItems.availableQuantity })
              .from(menuItems)
              .where(eq(menuItems.id, menuItemId));
            if (menuRow && menuRow.availableQuantity !== null && menuRow.availableQuantity !== undefined) {
              const qty = refundItem.qty || 1;
              const restored = (menuRow.availableQuantity || 0) + qty;
              await tx.update(menuItems)
                .set({ availableQuantity: restored, inStock: restored > 0 })
                .where(eq(menuItems.id, menuItemId));
            }
          }
        }

        await tx.update(newOrders)
          .set({
            refundAmount: newRefundTotal.toFixed(2),
            refundItems: updatedRefundItems,
            paymentStatus: isFullyRefunded ? 'REFUNDED' : 'PARTIAL',
            ...(isFullyRefunded ? { status: 'CANCELLED' } : {}),
          } as any)
          .where(eq(newOrders.id, orderId));

        await tx.insert(walletTransactions).values({
          userId: order.userId,
          type: 'CREDIT',
          amount: refundAmt.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: finalBalance,
          description: `Partial refund for order #${order.orderNumber || orderId}${reason ? `: ${reason}` : ''}`,
          createdAt: new Date()
        });
      });

      sendRefundCompletionNotification(
        order.userId,
        order.orderNumber || `ORD-${orderId}`,
        refundAmt.toFixed(2)
      ).catch(err => logger.error('Failed to send partial refund push notification:', err));

      return res.json({
        success: true,
        refundedAmount: refundAmt,
        totalRefunded: newRefundTotal,
        newBalance: finalBalance,
        paymentStatus: isFullyRefunded ? 'REFUNDED' : 'PARTIAL',
      });
    } catch (error) {
      logRouteError('Error processing partial refund', error, req);
      return res.status(500).json({ message: "Failed to process partial refund" });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  app.post("/api/support/orders/:id/reject-refund", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const orderId = parseInt(req.params.id as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid order ID" });

      const { reason } = req.body;

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });

      const paymentRecord = await db.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
      if (paymentRecord?.disputeStatus !== 'PENDING') {
        return res.status(400).json({ message: "Only orders with a pending refund request can be rejected" });
      }

      if (paymentRecord) {
        await db.update(payments)
          .set({
            disputeStatus: 'REJECTED',
            disputeReason: reason || 'Refund request rejected by support',
            disputeResolvedAt: new Date()
          })
          .where(eq(payments.id, paymentRecord.id));
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error rejecting refund', error, req);
      return res.status(500).json({ message: "Failed to reject refund request" });
    }
  });

  // Knowledge Base: Update article with tags
  app.patch("/api/knowledge-base/articles/:id", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const articleId = parseInt(req.params.id as string);
      if (isNaN(articleId)) return res.status(400).json({ message: "Invalid article ID" });

      const { title, content, category, isPublished, tags } = req.body;
      
      const updates: any = {};
      if (title !== undefined) updates.title = title;
      if (content !== undefined) updates.content = content;
      if (category !== undefined) updates.category = category;
      if (isPublished !== undefined) updates.isPublished = isPublished;
      if (tags !== undefined) updates.tags = tags;

      const updatedArticle = await storage.updateKnowledgeBaseArticle(articleId, updates);
      return res.json(updatedArticle);
    } catch (error) {
      logRouteError('Error updating KB article', error, req);
      return res.status(500).json({ message: "Failed to update article" });
    }
  });

  // User contact info endpoint for auto-filling order information
  app.get("/api/user/contact-info", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // For now, we'll return basic user info. In the future, this could be expanded
      // to include phone numbers from a separate contacts table
      const contactInfo = {
        name: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || "",
      };

      return res.json(contactInfo);
    } catch (error) {
      logRouteError('Error fetching user contact info', error, req);
      return res.status(500).json({ message: "Error fetching contact info" });
    }
  });

  app.get("/api/verify-email/:token", async (req, res) => {
    try {
      const { token } = req.params as Record<string, string>;
      if (!token || token.length < 10) {
        return res.status(400).json({ error: 'Invalid verification token' });
      }

      const user = await storage.verifyUserByToken(token);
      if (!user) {
        logSecurityEvent('email.verification_invalid_token', {
          event: 'EMAIL_VERIFICATION_INVALID_TOKEN',
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        return res.status(400).json({ error: 'Invalid or expired verification token' });
      }

      logSecurityEvent('email.verification_completed', {
        event: 'EMAIL_VERIFICATION_COMPLETED',
        userId: user.id,
        email: user.email,
        role: user.role,
        ip: req.ip,
      });
      const accountTypeParam = user.role === 'BUSINESS' ? '&accountType=BUSINESS' : '';
      return res.redirect(`/auth?verified=true${accountTypeParam}`);
    } catch (error: any) {
      logRouteError('Error verifying email token', error, req);
      return res.status(500).json({ error: 'Failed to verify email' });
    }
  });

  // POST /api/auth/resend-verification — canonical authenticated resend path (alias below)
  async function handleVerifyEmailResend(req: any, res: any) {
    try {
      const userId = req.user!.id;
      const now = Date.now();

      // Prune timestamps older than the 1-hour window, then enforce limits.
      const history = (verifyEmailResendHistory.get(userId) ?? []).filter(
        (t) => now - t < VERIFY_EMAIL_RESEND_WINDOW_MS
      );

      if (history.length >= VERIFY_EMAIL_RESEND_MAX_PER_HOUR) {
        const oldest = Math.min(...history);
        const retryAfterSec = Math.ceil((VERIFY_EMAIL_RESEND_WINDOW_MS - (now - oldest)) / 1000);
        return res.status(429).json({
          error: `You have used all ${VERIFY_EMAIL_RESEND_MAX_PER_HOUR} resend attempts for this hour. Please try again later.`,
          retryAfter: retryAfterSec,
          attemptsUsed: history.length,
          maxAttempts: VERIFY_EMAIL_RESEND_MAX_PER_HOUR,
        });
      }

      // Also enforce a minimum interval between consecutive sends.
      const lastSent = history.length > 0 ? Math.max(...history) : 0;
      if (now - lastSent < VERIFY_EMAIL_RESEND_MIN_INTERVAL_MS) {
        const retryAfterSec = Math.ceil((VERIFY_EMAIL_RESEND_MIN_INTERVAL_MS - (now - lastSent)) / 1000);
        return res.status(429).json({
          error: 'Please wait before requesting another verification email.',
          retryAfter: retryAfterSec,
          attemptsUsed: history.length,
          maxAttempts: VERIFY_EMAIL_RESEND_MAX_PER_HOUR,
        });
      }

      // Validate user state before consuming a rate-limit slot.
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: 'User not found' });

      if (!user.email) return res.status(400).json({ error: 'No email address on file' });

      if (user.emailVerified) {
        return res.status(409).json({
          error: 'Your email address is already verified.',
          code: 'EMAIL_ALREADY_VERIFIED',
        });
      }

      // All state checks passed — record this attempt now.
      history.push(now);
      verifyEmailResendHistory.set(userId, history);

      const token = await storage.regenerateVerificationToken(userId);
      if (!token) return res.status(500).json({ error: 'Failed to generate verification token' });

      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.headers.host || 'inbonaire.com';
      const verifyUrl = `${protocol}://${host}/api/verify-email/${token}`;

      const sent = await sendVerificationEmail(user.email, verifyUrl, user.fullName || user.username);
      if (!sent) {
        logSecurityEvent('email.verification_send_failed', {
          event: 'EMAIL_VERIFICATION_SEND_FAILED',
          userId,
          email: user.email,
          ip: req.ip,
        });
        return res.status(500).json({ error: 'Failed to send verification email' });
      }

      logSecurityEvent('email.verification_resent', {
        event: 'EMAIL_VERIFICATION_RESENT',
        userId,
        email: user.email,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });
      return res.json({ success: true, message: 'Verification email sent', attemptsUsed: history.length, maxAttempts: VERIFY_EMAIL_RESEND_MAX_PER_HOUR });
    } catch (error: any) {
      logRouteError('Error resending verification email', error, req);
      return res.status(500).json({ error: 'Failed to send verification email' });
    }
  }

  // Register both path variants so existing callers and new callers both work.
  app.post("/api/verify-email/resend", authMiddleware, handleVerifyEmailResend);
  app.post("/api/auth/resend-verification", authMiddleware, handleVerifyEmailResend);

  // User privacy settings endpoint
  app.patch("/api/user/privacy", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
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
      return res.json({ success: true, message: "Privacy settings updated" });
    } catch (error) {
      logRouteError('Error updating privacy settings', error, req);
      return res.status(500).json({ message: "Error updating privacy settings" });
    }
  });

  app.get("/api/customers/lookup", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const { id } = req.query;

      if (!id || typeof id !== 'string') {
        return res.status(400).json({ message: "User ID is required" });
      }

      const userId = parseInt(id, 10);
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID format. Must be a number." });
      }

      const user = await storage.getUser(userId);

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
          logger.error("Error fetching order statistics:", orderError);
        }
      }

      // Calculate if top client (10+ orders or $500+ spent)
      const isTopClient = completedOrdersCount >= 10 || totalSpent >= 500;

      const customerProfile = {
        id: user.id,
        fullName: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || null,
        profilePicture: user.profilePicture,
        totalOrders: completedOrdersCount,
        loyaltyPoints: 0,
        isTopClient,
        lastVisit: user.lastActive?.toISOString() || user.lastLogin?.toISOString(),
        walletBalance: parseFloat(user.walletBalance || '0'),
      };

      return res.json(customerProfile);
    } catch (error) {
      logRouteError('Error looking up customer', error, req);
      return res.status(500).json({ message: "Error looking up customer" });
    }
  });

  // Generate or get the user's profile QR token
  app.post("/api/profile/qr-token", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    if (req.user!.role !== 'CUSTOMER') {
      return res.status(403).json({ message: "Profile QR codes are only available for consumer accounts" });
    }

    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (user.profileQrToken) {
        return res.json({ profileQrToken: user.profileQrToken });
      }

      const token = `pqr_${randomUUID().replace(/-/g, '')}`;
      const updated = await storage.updateUser(userId, { profileQrToken: token });
      return res.json({ profileQrToken: updated.profileQrToken });
    } catch (error) {
      logRouteError('Error generating profile QR token', error, req);
      return res.status(500).json({ message: "Failed to generate profile QR token" });
    }
  });

  // Regenerate the user's profile QR token (invalidates the old one)
  app.post("/api/profile/qr-token/regenerate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }
    if (req.user!.role !== 'CUSTOMER') {
      return res.status(403).json({ message: "Profile QR codes are only available for consumer accounts" });
    }

    try {
      const userId = req.user!.id;
      const token = `pqr_${randomUUID().replace(/-/g, '')}`;
      const updated = await storage.updateUser(userId, { profileQrToken: token });
      return res.json({ profileQrToken: updated.profileQrToken });
    } catch (error) {
      logRouteError('Error regenerating profile QR token', error, req);
      return res.status(500).json({ message: "Failed to regenerate profile QR token" });
    }
  });

  // Resolve INBONAIRE-USER-<userId> token to public profile data for universal QR scanner
  app.get("/api/qr/user-profile", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "You must be logged in" });
    }
    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ error: "Token is required" });
      }
      if (!token.startsWith('INBONAIRE-USER-')) {
        return res.status(400).json({ error: "Invalid token format" });
      }
      const userIdStr = token.replace('INBONAIRE-USER-', '');
      const targetUserId = parseInt(userIdStr, 10);
      if (isNaN(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: "Invalid user ID in token" });
      }
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }
      const viewerId = req.user!.id;
      if (viewerId === targetUserId) {
        return res.json({
          isSelf: true,
          userId: targetUserId,
          displayName: targetUser.displayName || targetUser.fullName || targetUser.username,
          username: targetUser.username,
          avatar: targetUser.profilePicture || null,
          friendStatus: null,
          friendshipId: null,
        });
      }

      // Enforce existing profile visibility rules before exposing any identity data
      const visibility = targetUser.profileVisibility as string | undefined;
      if (visibility === 'PRIVATE') {
        return res.status(403).json({ error: "This profile is private" });
      }
      if (visibility === 'FRIENDS_ONLY') {
        const areFriends = await storage.checkFriendship(viewerId, targetUserId);
        if (!areFriends) {
          return res.status(403).json({ error: "This profile is only visible to friends" });
        }
      }

      const friendship = await storage.getFriendshipBetweenUsers(viewerId, targetUserId);
      return res.json({
        isSelf: false,
        userId: targetUserId,
        displayName: targetUser.displayName || targetUser.fullName || targetUser.username,
        username: targetUser.username,
        avatar: targetUser.profilePicture || null,
        friendStatus: friendship?.status || null,
        friendshipId: friendship?.id || null,
      });
    } catch (error) {
      logRouteError('Error resolving user profile QR', error, req);
      return res.status(500).json({ error: "Failed to resolve user profile" });
    }
  });

  // Look up a user by their profile QR token
  app.get("/api/customers/lookup-by-qr", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "You must be logged in" });
    }

    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: "Token is required" });
      }

      if (!/^pqr_[a-f0-9]{32}$/.test(token)) {
        return res.status(400).json({ message: "Invalid profile QR token format" });
      }

      const user = await storage.getUserByProfileQrToken(token);
      if (!user) {
        return res.status(404).json({ message: "Customer not found" });
      }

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
          logger.error("Error fetching order statistics:", orderError);
        }
      }

      const isTopClient = completedOrdersCount >= 10 || totalSpent >= 500;

      const customerProfile = {
        id: user.id,
        fullName: user.fullName || user.username,
        email: user.email,
        phone: user.phoneNumber || null,
        profilePicture: user.profilePicture,
        totalOrders: completedOrdersCount,
        loyaltyPoints: 0,
        isTopClient,
        lastVisit: user.lastActive?.toISOString() || user.lastLogin?.toISOString()
      };

      return res.json(customerProfile);
    } catch (error) {
      logRouteError('Error looking up customer by QR token', error, req);
      return res.status(500).json({ message: "Error looking up customer" });
    }
  });
}
