import type { Express } from "express";
import { storage } from "../storage";
import { logger, logSecurityEvent } from "../logger";
import { logRouteError, acquirePaymentLock, releasePaymentLock } from "./shared";
import { db } from "../db";
import {
  walletTransactions, payments, users, floorPlanTables, newOrders,
  walletHolds, poolShares, poolParticipants, businessEmployees, inventoryTransactions,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import {
  sendNotificationToUser, sendGiftAcceptedNotification,
  sendGiftReceivedNotification, sendGiftRejectedNotification,
  sendOrderStatusNotification, sendPaymentConfirmationNotification, sendRefundCompletionNotification,
} from "../push-notifications";
import { syncManager } from "../sync-manager";
import { createCharge, createCustomerVault, chargeVault, ensureDollarAmount, verifyCxpayWebhookSignature } from '../cxpayClient';
import { createTransaction as createSentooTransaction, getTransactionStatus as getSentooTransactionStatus, verifyWebhookSignature as verifySentooSignature } from '../sentooClient';
import { sendEmail, sendOrderReceiptEmail, sendOrderStatusEmailToConsumer } from '../gmail';
import { createHash } from 'crypto';
import { calculateConsumerServiceFee } from '../shared/pricing';
import { restoreMenuStockForOrder, restoreCompletedOrderStock } from './order-utils';
import { getGlobalWss } from './realtime';
import WebSocket from 'ws';

export function registerUserCommerceRoutes(app: Express): void {
  // ============ Payment Methods API ============
  
  // Get user's payment methods
  app.get('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const methods = await storage.getPaymentMethodsByUser(userId);
      return res.json(methods);
    } catch (error) {
      logRouteError('Get payment methods error', error, req);
      return res.status(500).json({ error: 'Failed to fetch payment methods' });
    }
  });

  // Add new payment method
  app.post('/api/payment-methods', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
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
      return res.status(201).json(newMethod);
    } catch (error) {
      logRouteError('Create payment method error', error, req);
      return res.status(500).json({ error: 'Failed to add payment method' });
    }
  });

  // Set default payment method
  app.patch('/api/payment-methods/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const methodId = parseInt(req.params.id as string);
      if (isNaN(methodId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.setDefaultPaymentMethod(methodId, userId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Set default payment method error', error, req);
      return res.status(500).json({ error: 'Failed to set default payment method' });
    }
  });

  // Delete payment method
  app.delete('/api/payment-methods/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const methodId = parseInt(req.params.id as string);
      if (isNaN(methodId)) return res.status(400).json({ message: "Invalid ID" });
      // Verify ownership
      const method = await storage.getPaymentMethod(methodId);
      if (!method || method.userId !== userId) {
        return res.status(404).json({ error: 'Payment method not found' });
      }
      await storage.deletePaymentMethod(methodId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Delete payment method error', error, req);
      return res.status(500).json({ error: 'Failed to delete payment method' });
    }
  });

  // ============ Saved Carts API ============

  // Get user's saved carts
  app.get('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const carts = await storage.getSavedCartsByUser(userId);
      return res.json(carts);
    } catch (error) {
      logRouteError('Get saved carts error', error, req);
      return res.status(500).json({ error: 'Failed to fetch saved carts' });
    }
  });

  // Create a saved cart
  app.post('/api/saved-carts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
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
      return res.status(201).json(savedCart);
    } catch (error) {
      logRouteError('Create saved cart error', error, req);
      return res.status(500).json({ error: 'Failed to save cart' });
    }
  });

  // Get a specific saved cart
  app.get('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const cartId = parseInt(req.params.id as string);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view this cart' });
      }
      return res.json(cart);
    } catch (error) {
      logRouteError('Get saved cart error', error, req);
      return res.status(500).json({ error: 'Failed to fetch saved cart' });
    }
  });

  // Update a saved cart
  app.patch('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const cartId = parseInt(req.params.id as string);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this cart' });
      }
      const { name, items } = req.body;
      const updated = await storage.updateSavedCart(cartId, { name, items });
      return res.json(updated);
    } catch (error) {
      logRouteError('Update saved cart error', error, req);
      return res.status(500).json({ error: 'Failed to update saved cart' });
    }
  });

  // Delete a saved cart
  app.delete('/api/saved-carts/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const cartId = parseInt(req.params.id as string);
      if (isNaN(cartId)) return res.status(400).json({ message: "Invalid ID" });
      const cart = await storage.getSavedCartById(cartId);
      if (!cart) {
        return res.status(404).json({ error: 'Saved cart not found' });
      }
      if (cart.userId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this cart' });
      }
      await storage.deleteSavedCart(cartId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Delete saved cart error', error, req);
      return res.status(500).json({ error: 'Failed to delete saved cart' });
    }
  });

  // ============ Addresses API ============

  // Get user's addresses
  app.get('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const addrs = await storage.getAddressesByUser(userId);
      return res.json(addrs);
    } catch (error) {
      logRouteError('Get addresses error', error, req);
      return res.status(500).json({ error: 'Failed to fetch addresses' });
    }
  });

  // Add new address
  app.post('/api/addresses', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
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
      return res.status(201).json(newAddr);
    } catch (error) {
      logRouteError('Create address error', error, req);
      return res.status(500).json({ error: 'Failed to add address' });
    }
  });

  // Update address
  app.patch('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const addrId = parseInt(req.params.id as string);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      const updated = await storage.updateAddress(addrId, req.body);
      return res.json(updated);
    } catch (error) {
      logRouteError('Update address error', error, req);
      return res.status(500).json({ error: 'Failed to update address' });
    }
  });

  // Set default address
  app.patch('/api/addresses/:id/default', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const addrId = parseInt(req.params.id as string);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.setDefaultAddress(addrId, userId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Set default address error', error, req);
      return res.status(500).json({ error: 'Failed to set default address' });
    }
  });

  // Delete address
  app.delete('/api/addresses/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const addrId = parseInt(req.params.id as string);
      if (isNaN(addrId)) return res.status(400).json({ message: "Invalid ID" });
      // Verify ownership
      const addr = await storage.getAddress(addrId);
      if (!addr || addr.userId !== userId) {
        return res.status(404).json({ error: 'Address not found' });
      }
      await storage.deleteAddress(addrId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Delete address error', error, req);
      return res.status(500).json({ error: 'Failed to delete address' });
    }
  });

  // ============== SHOPPING CART API ==============

  // Get user's shopping cart
  app.get('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const items = await storage.getShoppingCartByUser(userId);
      return res.json(items);
    } catch (error) {
      logRouteError('Get cart error', error, req);
      return res.status(500).json({ error: 'Failed to fetch cart' });
    }
  });

  // Add item to cart
  app.post('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const item = await storage.addToCart({
        ...req.body,
        userId
      });
      return res.json(item);
    } catch (error) {
      logRouteError('Add to cart error', error, req);
      return res.status(500).json({ error: 'Failed to add item to cart' });
    }
  });

  // Update cart item
  app.patch('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const itemId = parseInt(req.params.id as string);
      if (isNaN(itemId)) return res.status(400).json({ message: "Invalid ID" });
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      const updated = await storage.updateCartItem(itemId, req.body);
      return res.json(updated);
    } catch (error) {
      logRouteError('Update cart error', error, req);
      return res.status(500).json({ error: 'Failed to update cart item' });
    }
  });

  // Remove item from cart
  app.delete('/api/cart/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const itemId = parseInt(req.params.id as string);
      if (isNaN(itemId)) return res.status(400).json({ message: "Invalid ID" });
      // Verify the cart item belongs to the user
      const cartItems = await storage.getShoppingCartByUser(userId);
      const existingItem = cartItems.find(item => item.id === itemId);
      if (!existingItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      await storage.removeFromCart(itemId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Remove from cart error', error, req);
      return res.status(500).json({ error: 'Failed to remove item from cart' });
    }
  });

  // Clear cart
  app.delete('/api/cart', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      await storage.clearCart(userId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Clear cart error', error, req);
      return res.status(500).json({ error: 'Failed to clear cart' });
    }
  });

  // ============== SAVED EVENTS API ==============

  // Get user's saved events
  app.get('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const savedEventsList = await storage.getSavedEventsByUser(userId);
      return res.json(savedEventsList);
    } catch (error) {
      logRouteError('Get saved events error', error, req);
      return res.status(500).json({ error: 'Failed to fetch saved events' });
    }
  });

  // Save an event
  app.post('/api/saved-events', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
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
      return res.json(savedEvent);
    } catch (error) {
      logRouteError('Save event error', error, req);
      return res.status(500).json({ error: 'Failed to save event' });
    }
  });

  // Remove saved event
  app.delete('/api/saved-events/:eventId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const eventId = parseInt(req.params.eventId as string);
      if (isNaN(eventId)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteSavedEvent(userId, eventId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Delete saved event error', error, req);
      return res.status(500).json({ error: 'Failed to remove saved event' });
    }
  });

  app.get('/api/wallet/balance', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const user = await storage.getUser(userId);
      const availableBalance = await storage.getUserAvailableBalance(userId);
      const activeHolds = await storage.getActiveWalletHolds(userId);

      const totalBalance = parseFloat(user?.walletBalance || '0') || 0;
      const heldAmount = activeHolds.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);

      return res.json({
        balance: totalBalance,
        totalBalance,
        availableBalance: availableBalance || 0,
        heldAmount,
        activeHolds,
        hasAutoTopUp: !!user?.autoTopUpEnabled
      });
    } catch (error) {
      logRouteError('Get wallet balance error', error, req);
      return res.status(500).json({ error: 'Failed to get wallet balance' });
    }
  });

  app.get('/api/wallet/user/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId as string);
      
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

      return res.json(walletData);
    } catch (error) {
      logRouteError('Wallet balance error', error, req);
      return res.status(500).json({ error: 'Failed to fetch wallet balance' });
    }
  });

  // Wallet Transactions API
  app.get('/api/wallet/transactions/:userId', authMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      
      if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Access denied' });
      }

      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;

      // Optional date filters: year, month (1-based), day
      const filterYear = req.query.year ? parseInt(req.query.year as string) : null;
      const filterMonth = req.query.month ? parseInt(req.query.month as string) : null;
      const filterDay = req.query.day ? parseInt(req.query.day as string) : null;

      let startDate: Date | undefined;
      let endDate: Date | undefined;

      if (filterYear) {
        const y = filterYear;
        const m = filterMonth ?? 1;
        const d = filterDay ?? 1;
        if (filterDay && filterMonth) {
          startDate = new Date(y, m - 1, d, 0, 0, 0, 0);
          endDate   = new Date(y, m - 1, d, 23, 59, 59, 999);
        } else if (filterMonth) {
          startDate = new Date(y, m - 1, 1, 0, 0, 0, 0);
          endDate   = new Date(y, m, 0, 23, 59, 59, 999);
        } else {
          startDate = new Date(y, 0, 1, 0, 0, 0, 0);
          endDate   = new Date(y, 11, 31, 23, 59, 59, 999);
        }
      }

      const conditions = [eq(walletTransactions.userId, userId)];
      if (startDate) conditions.push(gte(walletTransactions.createdAt, startDate));
      if (endDate)   conditions.push(sql`${walletTransactions.createdAt} <= ${endDate}`);

      const allTransactions = await db
        .select()
        .from(walletTransactions)
        .where(and(...conditions))
        .orderBy(desc(walletTransactions.createdAt));

      const total = allTransactions.length;
      const paginated = allTransactions.slice(offset, offset + limit);

      // Format transactions for frontend display
      const formattedTransactions = paginated.map(tx => ({
        id: `txn_${tx.id}`,
        type: tx.type,
        amount: parseFloat(tx.amount || '0'),
        description: tx.description || getTransactionDescription(tx.type),
        timestamp: tx.createdAt,
        status: 'COMPLETED',
        balanceBefore: tx.balanceBefore ? parseFloat(tx.balanceBefore) : null,
        balanceAfter: tx.balanceAfter ? parseFloat(tx.balanceAfter) : null,
        orderId: tx.orderId ?? null,
      }));

      return res.json({
        transactions: formattedTransactions,
        hasMore: offset + limit < total,
        total
      });
    } catch (error) {
      logRouteError('Wallet transactions error', error, req);
      return res.status(500).json({ error: 'Failed to fetch wallet transactions' });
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

  // Wallet Top-up API (Card)
  app.post('/api/wallet/top-up/card', authMiddleware, async (req, res) => {
    const userId = req.user!.id;
    const lockKey = `topup-card-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Top-up already in progress. Please wait.' });
    }
    try {
      const { paymentToken, saveCard, billingAddress, payerAuth, binCountry } = req.body;
      const chargeOptions = { billingAddress, payerAuth, binCountry };
      const amount = ensureDollarAmount(Number(req.body.amount));

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      let vaultId = user.cxpayVaultId;
      let chargeResult;

      if (saveCard && paymentToken) {
        const vaultResponse = await createCustomerVault(paymentToken);
        if (!vaultResponse.configured) {
          return res.status(503).json({ configured: false, message: vaultResponse.message });
        }
        if (!vaultResponse.success) {
          return res.status(400).json({ error: vaultResponse.error });
        }
        vaultId = vaultResponse.vaultId!;
        await storage.updateUser(userId, { 
          cxpayVaultId: vaultId,
          preferredPaymentMethod: 'card'
        });
      } else if (!user.preferredPaymentMethod) {
        await storage.updateUser(userId, { preferredPaymentMethod: 'card' });
      }

      logSecurityEvent('payment.initiated', {
        event: 'PAYMENT_INITIATED',
        userId,
        amount,
        currency: 'USD',
        method: 'card',
        purpose: 'wallet_topup',
        provider: 'cxpay',
        savedCard: !!vaultId,
        ip: req.ip,
      });

      if (vaultId) {
        chargeResult = await chargeVault(vaultId, amount, 'Wallet top-up (Saved Card)', chargeOptions);
      } else if (paymentToken) {
        chargeResult = await createCharge(amount, paymentToken, 'Wallet top-up (One-time Card)', chargeOptions);
      } else {
        return res.status(400).json({ error: 'Payment method required' });
      }

      if (!chargeResult.configured) {
        return res.status(503).json({ configured: false, message: chargeResult.message });
      }

      if (!chargeResult.success) {
        logSecurityEvent('payment.failed', {
          event: 'PAYMENT_FAILED',
          userId,
          amount,
          method: 'card',
          purpose: 'wallet_topup',
          provider: 'cxpay',
          error: chargeResult.error,
          ip: req.ip,
        });
        return res.status(400).json({ error: chargeResult.error });
      }

      let newBalance = 0;
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || '0');
        newBalance = currentBalance + amount;

        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, userId));

        await tx.insert(walletTransactions).values({
          userId,
          type: 'CREDIT',
          amount: amount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          description: 'Wallet top-up via Card',
          createdAt: new Date()
        });
      });

      logSecurityEvent('payment.completed', {
        event: 'PAYMENT_COMPLETED',
        userId,
        amount,
        method: 'card',
        purpose: 'wallet_topup',
        provider: 'cxpay',
        transactionId: chargeResult.transactionId,
        newBalance,
        ip: req.ip,
      });

      return res.json({
        success: true,
        transactionId: chargeResult.transactionId,
        amount,
        newBalance,
        timestamp: new Date()
      });
    } catch (error) {
      logRouteError('Wallet top-up card error', error, req);
      logSecurityEvent('payment.failed', {
        event: 'PAYMENT_FAILED',
        userId,
        method: 'card',
        purpose: 'wallet_topup',
        provider: 'cxpay',
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.status(500).json({ error: 'Failed to process card top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Wallet Top-up API (Bank)
  app.post('/api/wallet/top-up/bank', authMiddleware, async (req, res) => {
    const userId = req.user!.id;
    const lockKey = `topup-bank-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Bank top-up already in progress. Please wait.' });
    }
    try {
      const amount = ensureDollarAmount(Number(req.body.amount));

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      if (user.preferredPaymentMethod !== 'bank') {
        await storage.updateUser(userId, { preferredPaymentMethod: 'bank' });
      }

      logSecurityEvent('payment.initiated', {
        event: 'PAYMENT_INITIATED',
        userId,
        amount,
        currency: 'USD',
        method: 'bank',
        purpose: 'wallet_topup',
        provider: 'sentoo',
        ip: req.ip,
      });

      const sentooResponse = await createSentooTransaction(amount, 'Wallet top-up');
      if (!sentooResponse.configured) {
        return res.status(503).json({ configured: false, message: sentooResponse.message });
      }

      if (!sentooResponse.success) {
        logSecurityEvent('payment.failed', {
          event: 'PAYMENT_FAILED',
          userId,
          amount,
          method: 'bank',
          purpose: 'wallet_topup',
          provider: 'sentoo',
          error: sentooResponse.error,
          ip: req.ip,
        });
        return res.status(400).json({ error: sentooResponse.error });
      }

      // Record as PENDING — balance updated upon webhook/confirm
      const currentBalance = parseFloat(user.walletBalance || '0');
      await storage.createWalletTransaction({
        userId,
        type: 'CREDIT',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: currentBalance.toFixed(2), // Same until confirmed
        description: `Wallet top-up via Local Bank (Sentoo: ${sentooResponse.transactionId})`
      });

      return res.json({
        success: true,
        paymentUrl: sentooResponse.paymentUrl,
        transactionId: sentooResponse.transactionId
      });
    } catch (error) {
      logRouteError('Wallet top-up bank error', error, req);
      logSecurityEvent('payment.failed', {
        event: 'PAYMENT_FAILED',
        userId,
        method: 'bank',
        purpose: 'wallet_topup',
        provider: 'sentoo',
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.status(500).json({ error: 'Failed to initiate bank top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Sentoo Webhook — called by Sentoo after a bank payment is completed
  app.post('/api/webhooks/sentoo', async (req, res) => {
    try {
      const webhookSecret = process.env.SENTOO_WEBHOOK_SECRET;
      if (!webhookSecret) {
        logger.error('Sentoo webhook: SENTOO_WEBHOOK_SECRET not configured — rejecting request');
        return res.status(503).json({ error: 'Webhook verification not configured' });
      } else {
        const signature = req.headers['x-sentoo-signature'] as string | undefined;
        if (!signature) {
          logSecurityEvent('Sentoo webhook rejected: missing signature header', {
            ip: req.ip,
            userAgent: req.headers['user-agent'],
            path: req.path,
          });
          return res.status(401).json({ error: 'Missing signature' });
        }
        const rawBody = (req as Express.Request & { rawBody?: Buffer | string }).rawBody || JSON.stringify(req.body);
        if (!verifySentooSignature(String(rawBody), signature, webhookSecret)) {
          logSecurityEvent('Sentoo webhook rejected: invalid HMAC signature', {
            ip: req.ip,
            userAgent: req.headers['user-agent'],
            path: req.path,
          });
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      const { transactionId, status, amount } = req.body;

      if (!transactionId) {
        return res.status(400).json({ error: 'Missing transactionId' });
      }

      logger.info(`Sentoo webhook: transactionId=${transactionId} status=${status}`);

      if (status === 'Success') {
        const webhookUserId = req.body.userId ? parseInt(req.body.userId) : null;
        let pendingTx: any = null;

        if (webhookUserId) {
          pendingTx = await storage.getWalletTransactionByDescription(
            webhookUserId,
            `Sentoo: ${transactionId}`
          );
        }

        if (!pendingTx) {
          const allPending = await db.select()
            .from(walletTransactions)
            .orderBy(desc(walletTransactions.createdAt))
            .limit(200);
          pendingTx = allPending.find(
            (tx: any) => tx.description && tx.description.includes(`Sentoo: ${transactionId}`) && tx.balanceBefore === tx.balanceAfter
          ) || null;
          if (!pendingTx) {
            logger.warn(`Sentoo webhook: no matching pending transaction found for transactionId=${transactionId}. userId from webhook: ${webhookUserId}. Full body: ${JSON.stringify(req.body)}`);
          }
        }

        if (pendingTx) {
          const topUpAmount = parseFloat(pendingTx.amount || '0');
          await db.transaction(async (tx) => {
            const [lockedTx] = await tx.select().from(walletTransactions)
              .where(eq(walletTransactions.id, pendingTx.id)).for('update');
            if (!lockedTx || lockedTx.balanceBefore !== lockedTx.balanceAfter) {
              logger.info(`Sentoo webhook: transaction ${pendingTx.id} already credited, skipping`);
              return;
            }

            const [lockedUser] = await tx.select().from(users).where(eq(users.id, pendingTx.userId)).for('update');
            if (!lockedUser) return;

            const currentBalance = parseFloat(lockedUser.walletBalance || '0');
            const newBalance = currentBalance + topUpAmount;

            await tx.update(users)
              .set({ walletBalance: newBalance.toFixed(2) })
              .where(eq(users.id, pendingTx.userId));

            await tx.update(walletTransactions)
              .set({ balanceAfter: newBalance.toFixed(2) })
              .where(and(eq(walletTransactions.id, pendingTx.id), sql`${walletTransactions.balanceBefore} = ${walletTransactions.balanceAfter}`));

            logger.info(`Sentoo webhook: credited $${topUpAmount} to user ${pendingTx.userId} (new balance: $${newBalance})`);
          });
        }
        const orderId = req.body.orderId;
        if (orderId) {
          const order = await storage.getOrder(parseInt(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              const [lockedOrder] = await tx.select().from(newOrders)
                .where(eq(newOrders.id, order.id)).for('update');
              if (!lockedOrder || lockedOrder.paymentStatus !== 'PENDING') {
                logger.info(`Sentoo webhook: order #${order.id} already updated, skipping`);
                return;
              }
              await tx.update(newOrders)
                .set({ paymentStatus: 'PAID' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'PAID' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`Sentoo webhook: marked order #${order.id} as PAID and payment as PAID`);
            });

            if (order.userId) {
              sendPaymentConfirmationNotification(
                order.userId,
                order.orderNumber || `ORD-${order.id}`,
                String(order.totalAmount || '0')
              ).catch(err => logger.error('Failed to send payment confirmation push:', err));
            }
          }
        }
      } else if (status === 'Cancelled' || status === 'Failed') {

        const orderId = req.body.orderId;
        if (orderId) {
          const order = await storage.getOrder(parseInt(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              await tx.update(newOrders)
                .set({ paymentStatus: 'FAILED', status: 'CANCELLED' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'FAILED' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`Sentoo webhook: marked order #${order.id} as FAILED/CANCELLED due to ${status} status`);
            });
          }
        }
      }

      const rawBodyForHash = (req as Express.Request & { rawBody?: Buffer | string }).rawBody || JSON.stringify(req.body);
      logSecurityEvent('payment.webhook_processed', {
        event: 'PAYMENT_WEBHOOK_PROCESSED',
        provider: 'sentoo',
        transactionId,
        eventType: status,
        payloadHash: createHash('sha256').update(rawBodyForHash).digest('hex'),
        result: 'success',
        affectedUserId: req.body.userId ? parseInt(req.body.userId) : null,
        affectedOrderId: req.body.orderId ? parseInt(req.body.orderId) : null,
        ip: req.ip,
      });

      return res.sendStatus(200);
    } catch (error) {
      logRouteError('Sentoo webhook error', error, req);
      logSecurityEvent('payment.webhook_error', {
        event: 'PAYMENT_WEBHOOK_ERROR',
        provider: 'sentoo',
        result: 'error',
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.sendStatus(500);
    }
  });

  // CXPay Webhook — called by CXPay/Cybersource after a payment event
  app.post('/api/webhooks/cxpay', async (req, res) => {
    try {
      const webhookSecret = process.env.CXPAY_WEBHOOK_SECRET;
      if (!webhookSecret) {
        logger.error('CXPay webhook: CXPAY_WEBHOOK_SECRET not configured — rejecting request');
        return res.status(503).json({ error: 'Webhook verification not configured' });
      }

      const signature = (req.headers['x-cxpay-signature'] || req.headers['v-c-signature']) as string | undefined;
      if (!signature) {
        logSecurityEvent('CXPay webhook rejected: missing signature header', {
          ip: req.ip,
          userAgent: req.headers['user-agent'],
          path: req.path,
        });
        return res.status(401).json({ error: 'Missing signature' });
      }

      const rawBody = (req as Express.Request & { rawBody?: Buffer | string }).rawBody || JSON.stringify(req.body);
      if (!verifyCxpayWebhookSignature(String(rawBody), signature, webhookSecret)) {
        logSecurityEvent('CXPay webhook rejected: invalid HMAC signature', {
          ip: req.ip,
          userAgent: req.headers['user-agent'],
          path: req.path,
        });
        return res.status(401).json({ error: 'Invalid signature' });
      }

      const { id: transactionId, status, clientReferenceInformation } = req.body;
      logger.info(`CXPay webhook: transactionId=${transactionId} status=${status}`, {
        clientRef: clientReferenceInformation?.code,
      });

      let cxAuditOrderId: number | null = null;
      let cxAuditUserId: number | null = null;

      if (status === 'AUTHORIZED' || status === 'COMPLETED') {
        const orderId = clientReferenceInformation?.code
          ? String(clientReferenceInformation.code).replace(/^inbonaire_/, '')
          : null;

        if (orderId && !isNaN(Number(orderId))) {
          const order = await storage.getOrder(Number(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              const [lockedOrder] = await tx.select().from(newOrders)
                .where(eq(newOrders.id, order.id)).for('update');
              if (!lockedOrder || lockedOrder.paymentStatus !== 'PENDING') {
                logger.info(`CXPay webhook: order #${order.id} already updated, skipping`);
                return;
              }
              await tx.update(newOrders)
                .set({ paymentStatus: 'PAID' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'PAID' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`CXPay webhook: marked order #${order.id} as PAID`);
            });

            cxAuditOrderId = order.id;
            cxAuditUserId = order.userId ?? null;

            if (order.userId) {
              sendPaymentConfirmationNotification(
                order.userId,
                order.orderNumber || `ORD-${order.id}`,
                String(order.totalAmount || '0')
              ).catch(err => logger.error('CXPay webhook: failed to send push notification', err));
            }
          }
        }
      } else if (status === 'DECLINED' || status === 'INVALID_REQUEST') {
        logger.warn(`CXPay webhook: payment ${transactionId} declined/invalid`, { status });

        // Mark the order as FAILED so it doesn't stay stuck as PENDING
        const orderId = clientReferenceInformation?.code
          ? String(clientReferenceInformation.code).replace(/^inbonaire_/, '')
          : null;

        if (orderId && !isNaN(Number(orderId))) {
          const order = await storage.getOrder(Number(orderId));
          if (order && order.paymentStatus === 'PENDING') {
            await db.transaction(async (tx) => {
              const [lockedOrder] = await tx.select().from(newOrders)
                .where(eq(newOrders.id, order.id)).for('update');
              if (!lockedOrder || lockedOrder.paymentStatus !== 'PENDING') {
                logger.info(`CXPay webhook: order #${order.id} already updated, skipping`);
                return;
              }
              await tx.update(newOrders)
                .set({ paymentStatus: 'FAILED', status: 'CANCELLED' })
                .where(eq(newOrders.id, order.id));
              await tx.update(payments)
                .set({ status: 'FAILED' })
                .where(and(
                  eq(payments.transactionId, transactionId),
                  eq(payments.status, 'PENDING')
                ));
              logger.info(`CXPay webhook: marked order #${order.id} as FAILED / CANCELLED`);
            });

            cxAuditOrderId = order.id;
            cxAuditUserId = order.userId ?? null;

            if (order.userId) {
              sendNotificationToUser(
                order.userId,
                'Payment Failed',
                `Your order ${order.orderNumber || `ORD-${order.id}`} could not be processed. Please try again or use a different payment method.`,
                '/orders'
              ).catch(err => logger.error('CXPay webhook: failed to send decline notification', err));
            }
          }
        }
      }

      const rawBodyForHashCx = (req as Express.Request & { rawBody?: Buffer | string }).rawBody || JSON.stringify(req.body);
      logSecurityEvent('payment.webhook_processed', {
        event: 'PAYMENT_WEBHOOK_PROCESSED',
        provider: 'cxpay',
        transactionId: req.body.id || req.body.transactionId,
        eventType: req.body.type || req.body.status,
        payloadHash: createHash('sha256').update(rawBodyForHashCx).digest('hex'),
        orderId: cxAuditOrderId,
        userId: cxAuditUserId,
        result: status === 'AUTHORIZED' || status === 'COMPLETED' ? 'success' : 'declined',
        ip: req.ip,
      });

      return res.sendStatus(200);
    } catch (error) {
      logRouteError('CXPay webhook error', error, req);
      logSecurityEvent('payment.webhook_error', {
        event: 'PAYMENT_WEBHOOK_ERROR',
        provider: 'cxpay',
        result: 'error',
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.sendStatus(500);
    }
  });

  // Payment gateway health check — admin only
  app.get('/api/admin/payments/health', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
    const results: Record<string, {
      credentialsPresent: boolean;
      mode: 'live' | 'sandbox' | 'unknown';
      reachable?: boolean;
      latencyMs?: number;
      error?: string;
    }> = {};

    // CXPay / Cybersource
    const hasCxpayRest = !!(process.env.CXPAY_MERCHANT_ID && process.env.CXPAY_REST_KEY_ID && process.env.CXPAY_REST_SHARED_SECRET);
    const hasCxpayLegacy = !!process.env.CXPAY_API_KEY;
    const cxpayBaseUrl = process.env.CXPAY_BASE_URL || 'api.cybersource.com';
    // CyberSource's REST sandbox host is `apitest.cybersource.com` (no "sandbox" substring),
    // so also treat `apitest`/`sandbox`/`test` hosts as sandbox mode.
    const cxpayIsSandbox = /sandbox|apitest|\btest\b/i.test(cxpayBaseUrl);
    const cxpayMode: 'live' | 'sandbox' | 'unknown' = cxpayIsSandbox ? 'sandbox' : (hasCxpayRest || hasCxpayLegacy) ? 'live' : 'unknown';

    if (hasCxpayRest || hasCxpayLegacy) {
      const cxpayStart = Date.now();
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const host = cxpayBaseUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
        const pingRes = await fetch(`https://${host}/health`, { method: 'GET', signal: controller.signal });
        clearTimeout(timeoutId);
        results.cxpay = {
          credentialsPresent: true,
          mode: cxpayMode,
          reachable: pingRes.ok || pingRes.status < 500,
          latencyMs: Date.now() - cxpayStart,
        };
      } catch (err: any) {
        results.cxpay = {
          credentialsPresent: true,
          mode: cxpayMode,
          reachable: false,
          latencyMs: Date.now() - cxpayStart,
          error: err?.name === 'AbortError' ? 'Timed out' : 'Unreachable',
        };
      }
    } else {
      results.cxpay = { credentialsPresent: false, mode: 'unknown' };
    }

    // Sentoo
    const hasSentoo = !!(process.env.SENTOO_MERCHANT_KEY && process.env.SENTOO_MERCHANT_ID);
    const sentooBaseUrl = process.env.SENTOO_BASE_URL || 'https://api.sentoo.io';
    const sentooMode: 'live' | 'sandbox' | 'unknown' = sentooBaseUrl.includes('sandbox') || sentooBaseUrl.includes('test') ? 'sandbox' : hasSentoo ? 'live' : 'unknown';

    if (hasSentoo) {
      const sentooStart = Date.now();
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const pingRes = await fetch(`${sentooBaseUrl.replace(/\/$/, '')}/health`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${process.env.SENTOO_MERCHANT_KEY}`,
            'X-Merchant-Id': process.env.SENTOO_MERCHANT_ID!,
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        results.sentoo = {
          credentialsPresent: true,
          mode: sentooMode,
          reachable: pingRes.ok || pingRes.status < 500,
          latencyMs: Date.now() - sentooStart,
        };
      } catch (err: any) {
        results.sentoo = {
          credentialsPresent: true,
          mode: sentooMode,
          reachable: false,
          latencyMs: Date.now() - sentooStart,
          error: err?.name === 'AbortError' ? 'Timed out' : 'Unreachable',
        };
      }
    } else {
      results.sentoo = { credentialsPresent: false, mode: 'unknown' };
    }

    const allConfigured = results.cxpay.credentialsPresent && results.sentoo.credentialsPresent;
    const anyUnreachable = (results.cxpay.reachable === false) || (results.sentoo.reachable === false);

    return res.json({
      status: allConfigured && !anyUnreachable ? 'ok' : 'degraded',
      gateways: results,
      webhookSecrets: {
        cxpay: !!process.env.CXPAY_WEBHOOK_SECRET,
        sentoo: !!process.env.SENTOO_WEBHOOK_SECRET,
      },
      checkedAt: new Date().toISOString(),
    });
  });

  // Check Sentoo bank payment status (for polling on return page)
  app.get('/api/payment/bank-status', authMiddleware, async (req, res) => {
    try {
      const { transactionId } = req.query as { transactionId?: string };

      if (!transactionId) {
        return res.status(400).json({ error: 'Missing transactionId' });
      }

      // Check locally: if the wallet transaction already has balanceAfter > balanceBefore, it was credited
      const localTx = await storage.getWalletTransactionByDescription(
        req.user!.id,
        `Sentoo: ${transactionId}`
      );
      if (localTx) {
        const before = parseFloat(localTx.balanceBefore || '0');
        const after = parseFloat(localTx.balanceAfter || '0');
        if (after > before) {
          return res.json({ status: 'Success', configured: true });
        }
      }

      // Fall back to Sentoo API status check
      const sentooStatus = await getSentooTransactionStatus(transactionId);
      if (!sentooStatus.configured) {
        return res.json({ status: 'Pending', configured: false });
      }

      if (sentooStatus.status === 'Success' && localTx) {
        const topUpAmount = parseFloat(localTx.amount || '0');
        await db.transaction(async (tx) => {
          const [lockedTx] = await tx.select().from(walletTransactions)
            .where(eq(walletTransactions.id, localTx.id)).for('update');
          if (!lockedTx || lockedTx.balanceBefore !== lockedTx.balanceAfter) {
            return;
          }

          const [lockedUser] = await tx.select().from(users).where(eq(users.id, req.user!.id)).for('update');
          if (!lockedUser) return;

          const currentBalance = parseFloat(lockedUser.walletBalance || '0');
          const newBalance = currentBalance + topUpAmount;

          await tx.update(users)
            .set({ walletBalance: newBalance.toFixed(2) })
            .where(eq(users.id, req.user!.id));

          await tx.update(walletTransactions)
            .set({ balanceAfter: newBalance.toFixed(2) })
            .where(and(eq(walletTransactions.id, localTx.id), sql`${walletTransactions.balanceBefore} = ${walletTransactions.balanceAfter}`));

          logger.info(`Bank status poll: credited $${topUpAmount} to user ${req.user!.id}`);
        });
      }

      return res.json({ status: sentooStatus.status || 'Pending', configured: true });
    } catch (error) {
      logRouteError('Error checking bank payment status', error, req);
      return res.status(500).json({ error: 'Failed to check payment status' });
    }
  });

  // Sentoo POS payment status check (for polling in POS bank-payment flow)
  app.get('/api/payments/sentoo/pos-status', authMiddleware, async (req: any, res: any) => {
    try {
      const { ref, businessId } = req.query as { ref?: string; businessId?: string };
      if (!ref) return res.status(400).json({ error: 'Missing ref' });
      if (businessId) {
        const bizId = Number(businessId);
        const bizAccount = await storage.getBusinessAccountByBusinessId(bizId);
        const userId = req.user!.id;
        const userRole = req.user?.role;
        const isOwner = bizAccount?.userId === userId;
        const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(userRole);
        if (!isOwner && !isAdmin) {
          const [emp] = await db.select().from(businessEmployees)
            .where(and(eq(businessEmployees.businessId, bizId), eq(businessEmployees.userId, userId), eq(businessEmployees.status, 'ACTIVE')));
          if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
        }
      }

      // Check if any order for this business was paid with this sentooRef stored in specialInstructions
      if (businessId) {
        const bizId = Number(businessId);
        const recentOrders = await db.select().from(newOrders)
          .where(and(
            eq(newOrders.businessId, bizId),
            eq(newOrders.paymentMethod, 'bank'),
            sql`${newOrders.specialInstructions}::text LIKE ${'%' + ref + '%'}`
          ))
          .limit(1);
        if (recentOrders.length > 0 && recentOrders[0].status === 'COMPLETED') {
          return res.json({ status: 'verified', orderId: recentOrders[0].id });
        }
      }

      // Fall back: check Sentoo API if configured (ref acts as transactionId lookup)
      const sentooStatus = await getSentooTransactionStatus(ref);
      if (!sentooStatus.configured) {
        return res.json({ status: 'pending', configured: false });
      }
      if (sentooStatus.status === 'Success') {
        return res.json({ status: 'verified', configured: true });
      }
      return res.json({ status: 'pending', configured: true });
    } catch (error) {
      logRouteError('Error checking Sentoo POS status', error, req);
      return res.json({ status: 'pending' });
    }
  });

  // Confirm bank/Sentoo payment for a POS order (server-side mark as COMPLETED)
  app.post('/api/orders/:orderId/confirm-bank-payment', authMiddleware, async (req: any, res: any) => {
    try {
      const orderId = Number(req.params.orderId as string);
      const { sentooRef } = req.body;
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });
      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (order.paymentMethod !== 'bank') return res.status(400).json({ error: 'Order is not a bank payment' });

      // Verify requesting user has access to this business (owner, admin, or active employee)
      const userId = req.user!.id;
      const bizAccount = await storage.getBusinessAccountByBusinessId(order.businessId!);
      const isOwner = bizAccount?.userId === userId;
      const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(req.user?.role);
      let isEmployee = false;
      if (!isOwner && !isAdmin) {
        const [emp] = await db.select().from(businessEmployees)
          .where(and(eq(businessEmployees.businessId, order.businessId!), eq(businessEmployees.userId, userId), eq(businessEmployees.status, 'ACTIVE')));
        if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
        isEmployee = true;
      }

      // Server-side payment verification: check Sentoo/bank status before marking paid
      const ref = sentooRef || (() => {
        try { const si = JSON.parse(order.specialInstructions || '{}'); return si.sentooRef; } catch { return null; }
      })();
      let paymentVerified = false;
      if (ref) {
        try {
          const sentooStatus = await getSentooTransactionStatus(ref);
          if (sentooStatus.configured && sentooStatus.status === 'Success') {
            paymentVerified = true;
          } else if (!sentooStatus.configured) {
            // Sentoo not configured — only owner/admin may manually confirm
            if (isOwner || isAdmin) {
              paymentVerified = true;
            }
          }
        } catch {
          // Sentoo check failed — owner/admin may still confirm
          if (isOwner || isAdmin) paymentVerified = true;
        }
      } else {
        // No ref — only owner/admin can confirm (manual bank transfer)
        if (isOwner || isAdmin) paymentVerified = true;
      }

      if (!paymentVerified) {
        return res.status(402).json({ error: 'Payment not yet verified by Sentoo. Please wait for confirmation or ask a manager to confirm manually.' });
      }

      const updated = await storage.updateOrder(orderId, {
        status: 'COMPLETED',
        paymentStatus: 'PAID',
      });
      logger.info(`POS bank payment confirmed: orderId=${orderId} ref=${ref} confirmedBy=userId:${userId}`);

      // Award loyalty points on POS completion
      try {
        if (updated && updated.userId && updated.businessId) {
          const orderTotal = parseFloat(String(updated.totalAmount || '0'));
          if (orderTotal > 0) {
            await storage.awardLoyaltyPoints(updated.userId, updated.businessId, orderTotal);
          }
        }
      } catch (loyaltyErr) {
        logger.warn(`Failed to award loyalty points for POS order ${orderId}:`, loyaltyErr);
      }

      return res.json(updated);
    } catch (error) {
      logRouteError('Error confirming bank payment', error, req);
      return res.status(500).json({ error: 'Failed to confirm payment' });
    }
  });

  // Wallet Top-up API (Legacy/Generic - Now uses Card by default if amount provided)
  app.post('/api/wallet/top-up', authMiddleware, async (req, res) => {
    const userId = req.user!.id;

    const lockKey = `topup-legacy-${userId}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Top-up already in progress' });
    }

    try {
      const { amount, paymentIntentId, transactionId } = req.body;

      if (!paymentIntentId && !transactionId) {
        return res.status(400).json({ error: "Missing payment verification" });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isBusinessAccount = user.role === 'BUSINESS' || user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN';
      const maxTopUp = isBusinessAccount ? 70000 : 35000;
      if (amount > maxTopUp) {
        return res.status(400).json({ error: `Maximum top-up amount is $${maxTopUp.toLocaleString()}` });
      }

      logSecurityEvent('payment.initiated', {
        event: 'PAYMENT_INITIATED',
        userId,
        amount,
        currency: 'USD',
        method: 'card',
        purpose: 'wallet_topup_legacy',
        externalRef: paymentIntentId || transactionId,
        ip: req.ip,
      });

      let newBalance = 0;
      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const currentBalance = parseFloat(lockedUser.walletBalance || '0');
        newBalance = currentBalance + amount;

        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, userId));

        await tx.insert(walletTransactions).values({
          userId,
          type: 'CREDIT',
          amount: amount.toFixed(2),
          balanceBefore: currentBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          description: 'Wallet top-up via credit card',
          createdAt: new Date()
        });
      });

      logSecurityEvent('payment.completed', {
        event: 'PAYMENT_COMPLETED',
        userId,
        amount,
        method: 'card',
        purpose: 'wallet_topup_legacy',
        externalRef: paymentIntentId || transactionId,
        newBalance,
        ip: req.ip,
      });

      const transaction = {
        id: `topup_${Date.now()}`,
        amount,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      return res.json(transaction);
    } catch (error) {
      logRouteError('Wallet top-up error', error, req);
      logSecurityEvent('payment.failed', {
        event: 'PAYMENT_FAILED',
        userId,
        method: 'card',
        purpose: 'wallet_topup_legacy',
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.status(500).json({ error: 'Failed to process top-up' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  app.post('/api/wallet/withdraw', authMiddleware, async (req, res) => {
    try {
      const { amount } = req.body;
      const userId = req.user!.id;
      const userRole = req.user?.role;

      if (userRole === 'CUSTOMER') {
        return res.status(403).json({ error: 'Withdrawal is not available for consumer accounts. Only business accounts can withdraw funds.' });
      }

      if (userRole !== 'BUSINESS' && userRole !== 'SUPERADMIN' && userRole !== 'ADMIN') {
        return res.status(403).json({ error: 'Withdrawal is only available for business accounts' });
      }

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      const minWithdraw = userRole === 'SUPERADMIN' ? 0 : 50;
      if (amount < minWithdraw) {
        return res.status(400).json({ error: `Minimum withdrawal amount is $${minWithdraw}` });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentBalance = parseFloat(user.walletBalance || '0');
      if (currentBalance < amount) {
        return res.status(400).json({ 
          error: 'Insufficient balance',
          currentBalance,
          requestedAmount: amount
        });
      }

      const newBalance = currentBalance - amount;
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId,
        type: 'DEBIT',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: 'Withdrawal to bank account'
      });

      logSecurityEvent('payment.withdrawal', {
        event: 'WALLET_WITHDRAWAL',
        userId,
        role: userRole,
        amount,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        ip: req.ip,
      });

      return res.json({
        id: `withdraw_${Date.now()}`,
        amount,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      });
    } catch (error) {
      logRouteError('Wallet withdrawal error', error, req);
      return res.status(500).json({ error: 'Failed to process withdrawal' });
    }
  });

  // Wallet Transfer API
  app.post('/api/wallet/transfer', authMiddleware, async (req, res) => {
    try {
      const { amount, recipient } = req.body;
      const userId = req.user!.id;

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      if (!recipient) {
        return res.status(400).json({ error: 'Recipient required' });
      }

      // Verify recipient user exists
      const recipientUser = await storage.getUserByUsername(recipient) || await storage.getUserByEmail(recipient);
      if (!recipientUser) {
        return res.status(404).json({ error: 'Recipient user not found' });
      }

      if (recipientUser.id === userId) {
        return res.status(400).json({ error: 'Cannot transfer to yourself' });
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

      // Debit sender
      const newBalance = currentBalance - amount;
      await storage.updateUser(userId, { walletBalance: newBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId,
        type: 'DEBIT',
        amount: amount.toFixed(2),
        balanceBefore: currentBalance.toFixed(2),
        balanceAfter: newBalance.toFixed(2),
        description: `Transfer to @${recipientUser.username}`
      });

      // Credit recipient
      const recipientBalance = parseFloat(recipientUser.walletBalance || '0');
      const recipientNewBalance = recipientBalance + amount;
      await storage.updateUser(recipientUser.id, { walletBalance: recipientNewBalance.toFixed(2) });

      await storage.createWalletTransaction({
        userId: recipientUser.id,
        type: 'CREDIT',
        amount: amount.toFixed(2),
        balanceBefore: recipientBalance.toFixed(2),
        balanceAfter: recipientNewBalance.toFixed(2),
        description: `Transfer from @${sender.username}`
      });

      const transaction = {
        id: `transfer_${Date.now()}`,
        amount,
        recipient: recipientUser.username,
        newBalance,
        timestamp: new Date(),
        status: 'COMPLETED'
      };

      return res.json(transaction);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to process transfer' });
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

      const senderId = req.user!.id;

      if (!receiverId) {
        return res.status(400).json({ error: 'Receiver ID required' });
      }

      if (!giftValue || giftValue <= 0) {
        return res.status(400).json({ error: 'Invalid gift value' });
      }

      // Get sender's current wallet balance from database
      const sender = await storage.getUser(senderId);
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

      return res.json({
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
      logRouteError('Error sending gift', error, req);
      return res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Accept Gift API - Redirects to the respond endpoint with ACCEPT action
  // This is a legacy endpoint - prefer using /api/gifts/:giftId/respond with response: 'ACCEPT'
  app.post('/api/gifts/:giftId/accept', authMiddleware, async (req, res) => {
    try {
      const giftId = parseInt(req.params.giftId as string);
      if (isNaN(giftId)) return res.status(400).json({ message: "Invalid ID" });
      const receiverId = req.user!.id;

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
          const recipientName = recipient.displayName || recipient.username;
          await storage.createUserNotification({
            userId: giftOrder.senderUserId,
            senderName: recipientName,
            senderPhoto: recipient.profilePicture || null,
            type: 'Gift Accepted',
            details: `${recipientName} accepted your gift!`,
            icon: 'success',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftAcceptedNotification(giftOrder.senderUserId, recipientName)
            .catch(err => logger.error('Failed to send gift accepted push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift accepted notification:', notifError);
      }

      logger.info('Gift accepted:', { giftId, receiverId });

      return res.json({
        success: true,
        message: 'Gift accepted successfully'
      });
    } catch (error) {
      logRouteError('Error accepting gift', error, req);
      return res.status(500).json({ error: 'Failed to accept gift' });
    }
  });

  // Payment Processing API
  app.post('/api/payments/process', authMiddleware, async (req, res) => {
    try {
      const {
        paymentMethod,
        amount,
        orderId,
        cardToken,
        vaultId,
        description,
        billingAddress,
        payerAuth,
        binCountry
      } = req.body;

      if (!paymentMethod || !amount || Number(amount) <= 0) {
        return res.status(400).json({ error: 'Invalid payment data' });
      }

      const normalizedAmount = ensureDollarAmount(Number(amount));
      const userId = req.user!.id;
      let transactionId: string;
      // 'PAID' is the valid completed-state for the new_payment_status enum
      // (PENDING | PAID | FAILED | REFUNDED | PARTIAL). 'COMPLETED' is NOT a
      // valid enum value and was causing every payment INSERT to fail.
      let status = 'PAID';
      let paymentUrl: string | null = null;

      // The payments.order_id column is a 4-byte integer FK. Some POS flows pass a
      // client-generated timestamp id (e.g. Date.now()) that is not a real order row
      // and overflows int4, which made the INSERT fail. Only keep order_id when it is
      // a valid positive 32-bit integer; otherwise store null.
      const parsedOrderId = Number(orderId);
      const safeOrderId =
        Number.isInteger(parsedOrderId) && parsedOrderId > 0 && parsedOrderId <= 2147483647
          ? parsedOrderId
          : null;

      logSecurityEvent('payment.initiated', {
        event: 'PAYMENT_INITIATED',
        userId,
        amount: normalizedAmount,
        currency: 'USD',
        method: paymentMethod,
        orderId: orderId || null,
        ip: req.ip,
      });

      const failPayment = (reason: string, extra: Record<string, any> = {}) => {
        logSecurityEvent('payment.failed', {
          event: 'PAYMENT_FAILED',
          userId,
          amount: normalizedAmount,
          method: paymentMethod,
          orderId: orderId || null,
          reason,
          ip: req.ip,
          ...extra,
        });
      };

      if (paymentMethod === 'wallet' || paymentMethod === 'inWallet') {
        const userRecord = await storage.getUser(userId);
        if (!userRecord) {
          failPayment('WALLET_NOT_FOUND');
          return res.status(404).json({ error: 'Wallet not found' });
        }
        const balance = parseFloat(userRecord.walletBalance?.toString() || '0');
        if (balance < normalizedAmount) {
          failPayment('INSUFFICIENT_WALLET_BALANCE', { balance });
          return res.status(400).json({ error: 'Insufficient wallet balance' });
        }
        await storage.updateUser(userId, { walletBalance: (balance - normalizedAmount).toFixed(2) });
        transactionId = `wallet_${Date.now()}_${userId}`;

      } else if (paymentMethod === 'card' || paymentMethod === 'cxpay') {
        if (!cardToken && !vaultId) {
          failPayment('MISSING_CARD_CREDENTIALS', { provider: 'cxpay' });
          return res.status(400).json({ error: 'Card token or vault ID required for card payment' });
        }
        let result;
        const chargeOptions = { billingAddress, payerAuth, binCountry };
        if (vaultId) {
          result = await chargeVault(vaultId, normalizedAmount, description || `Order #${orderId}`, chargeOptions);
        } else {
          result = await createCharge(normalizedAmount, cardToken, description || `Order #${orderId}`, chargeOptions);
        }
        if (!result.configured) {
          failPayment('PROVIDER_NOT_CONFIGURED', { provider: 'cxpay' });
          return res.status(503).json({ configured: false, message: result.message });
        }
        if (!result.success) {
          failPayment('CARD_DECLINED', { provider: 'cxpay', error: result.error });
          return res.status(402).json({ error: result.error || 'Card payment declined' });
        }
        transactionId = result.transactionId || `cxpay_${Date.now()}`;

      } else if (paymentMethod === 'sentoo' || paymentMethod === 'bank') {
        const sentooResult = await createSentooTransaction(normalizedAmount, description || `Order #${orderId}`);
        if (!sentooResult.configured) {
          failPayment('PROVIDER_NOT_CONFIGURED', { provider: 'sentoo' });
          return res.status(503).json({ configured: false, message: sentooResult.message });
        }
        if (!sentooResult.success) {
          failPayment('BANK_PAYMENT_INITIATION_FAILED', { provider: 'sentoo', error: sentooResult.error });
          return res.status(400).json({ error: sentooResult.error || 'Bank payment could not be initiated' });
        }
        transactionId = sentooResult.transactionId || `sentoo_${Date.now()}`;
        status = 'PENDING';
        paymentUrl = sentooResult.paymentUrl || null;

      } else if (paymentMethod === 'cash') {
        transactionId = `cash_${Date.now()}_${userId}`;

      } else {
        failPayment('UNSUPPORTED_PAYMENT_METHOD');
        return res.status(400).json({ error: `Unsupported payment method: ${paymentMethod}` });
      }

      const payment = await storage.createPayment({
        userId,
        orderId: safeOrderId,
        amount: normalizedAmount.toString(),
        paymentMethod,
        status,
        transactionId,
        description: description || `Payment for order #${orderId}`
      });

      // When a real order was charged successfully, reflect it on the order itself.
      // (POS flows pass synthetic ids that resolve to safeOrderId === null and are skipped.)
      if (safeOrderId && status === 'PAID') {
        try {
          await storage.updateOrderPaymentStatus(safeOrderId, 'PAID');
        } catch (orderUpdateError) {
          logger.warn(
            `Payment succeeded but failed to update order ${safeOrderId} paymentStatus to PAID`,
            { err: orderUpdateError }
          );
        }
      }

      const response: any = {
        ...payment,
        transactionId
      };
      if (paymentUrl) {
        response.paymentUrl = paymentUrl;
      }

      logSecurityEvent(status === 'PENDING' ? 'payment.pending' : 'payment.completed', {
        event: status === 'PENDING' ? 'PAYMENT_PENDING' : 'PAYMENT_COMPLETED',
        userId,
        amount: normalizedAmount,
        method: paymentMethod,
        orderId: orderId || null,
        transactionId,
        status,
        ip: req.ip,
      });

      return res.json(response);
    } catch (error) {
      logRouteError('Payment processing error', error, req);
      logSecurityEvent('payment.failed', {
        event: 'PAYMENT_FAILED',
        userId: req.user?.id,
        amount: Number(req.body?.amount) || undefined,
        method: req.body?.paymentMethod,
        orderId: req.body?.orderId || null,
        error: error instanceof Error ? error.message : String(error),
        ip: req.ip,
      });
      return res.status(500).json({ error: 'Failed to process payment' });
    }
  });

  // Order Status Updates API
  app.patch('/api/orders/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      const { status, estimatedReadyTime } = req.body;

      if (isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED', 'REJECTED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }

      // Get current order and verify authorization
      const currentOrder = await storage.getOrder(orderId);
      if (!currentOrder) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const validTransitions: Record<string, string[]> = {
        PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
        CONFIRMED: ['PREPARING', 'CANCELLED'],
        PREPARING: ['READY', 'CANCELLED'],
        READY: ['COMPLETED', 'CANCELLED'],
        COMPLETED: [],
        CANCELLED: [],
        REJECTED: [],
      };

      const currentStatus = currentOrder.status || 'PENDING';
      const allowedNext = validTransitions[currentStatus] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({
          error: `Invalid status transition from ${currentStatus} to ${status}. Allowed transitions: ${allowedNext.join(', ') || 'none'}`
        });
      }

      const userId = req.user!.id;
      const userRole = req.user!.role;
      const isOrderOwner = currentOrder.userId === userId;
      const isAdmin = ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(userRole || '');

      let isBusinessOwner = false;
      if (currentOrder.businessId) {
        const business = await storage.getBusiness(currentOrder.businessId);
        if (business && business.ownerId === userId) {
          isBusinessOwner = true;
        } else {
          const businessAccount = await storage.getBusinessAccountByUserId(userId);
          isBusinessOwner = !!businessAccount && businessAccount.businessId === currentOrder.businessId;
        }
      }

      if (!isOrderOwner && !isBusinessOwner && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to update this order' });
      }

      // Enforce 5-minute cancellation window for consumer-initiated cancellations
      if (status === 'CANCELLED' && isOrderOwner && !isBusinessOwner && !isAdmin) {
        const orderCreatedAt = currentOrder.createdAt ? new Date(currentOrder.createdAt) : new Date(0);
        if (Date.now() - orderCreatedAt.getTime() > 5 * 60 * 1000) {
          return res.status(400).json({
            error: 'ORDER_CANCELLATION_WINDOW_EXPIRED',
            message: 'Orders can only be cancelled within 5 minutes of placement.'
          });
        }
      }

      const previousStatus = currentOrder.status;

      // For cancellation/rejection of paid orders, handle status update + refund atomically
      let updatedOrder: any;
      const isCancellation = (status === 'CANCELLED' || status === 'REJECTED') && previousStatus !== 'CANCELLED' && previousStatus !== 'REJECTED';
      const orderPaymentMethod = currentOrder.paymentMethod;
      const orderPaymentStatus = currentOrder.paymentStatus;
      const isPaidOrder = orderPaymentStatus === 'PAID';
      const refundAmount = parseFloat(String(currentOrder.totalAmount || '0'));

      if (isCancellation && isPaidOrder && refundAmount > 0) {
        const normalizedPaymentMethod = (orderPaymentMethod || '').toLowerCase();
        const isWalletPayment = normalizedPaymentMethod === 'inwallet' || normalizedPaymentMethod === 'wallet' || normalizedPaymentMethod === 'credits';

        if (isWalletPayment) {
          await db.transaction(async (tx) => {
            await tx.update(newOrders)
              .set({ status, paymentStatus: 'REFUNDED', refundAmount: refundAmount.toFixed(2), updatedAt: new Date() })
              .where(eq(newOrders.id, orderId));

            // Restore stock inside the same transaction
            if (previousStatus === 'COMPLETED') {
              // Full restore: inventory_items.currentStock + menu_items.availableQuantity
              await restoreCompletedOrderStock(tx, currentOrder, req.user?.id ?? null);
            } else {
              // Partial restore: only menu_items.availableQuantity (inventory stock not yet deducted)
              await restoreMenuStockForOrder(tx, currentOrder);
            }

            const [lockedUser] = await tx.select().from(users).where(eq(users.id, currentOrder.userId)).for('update');
            if (!lockedUser) throw new Error('User not found for wallet refund');

            const currentBalance = parseFloat(lockedUser.walletBalance || '0');
            const newBalance = currentBalance + refundAmount;
            const finalBalance = newBalance.toFixed(2);

            await tx.update(users)
              .set({ walletBalance: finalBalance })
              .where(eq(users.id, currentOrder.userId));

            await tx.insert(walletTransactions).values({
              userId: currentOrder.userId,
              type: 'CREDIT',
              amount: refundAmount.toFixed(2),
              balanceBefore: currentBalance.toFixed(2),
              balanceAfter: finalBalance,
              description: `Refund for cancelled order #${currentOrder.orderNumber || orderId}`,
              createdAt: new Date()
            });

            const paymentRecord = await tx.select().from(payments).where(eq(payments.orderId, orderId)).then(r => r[0]);
            if (paymentRecord) {
              await tx.update(payments)
                .set({ disputeStatus: 'APPROVED', disputeResolvedAt: new Date() })
                .where(eq(payments.id, paymentRecord.id));
            }
          });

          updatedOrder = await storage.getOrder(orderId);

          sendRefundCompletionNotification(
            currentOrder.userId,
            currentOrder.orderNumber || `ORD-${orderId}`,
            refundAmount.toFixed(2)
          ).catch(err => logger.error('Failed to send refund push notification:', err));

          logger.info(`Auto wallet refund of $${refundAmount.toFixed(2)} processed for order #${orderId}`);
        } else {
          await db.transaction(async (tx) => {
            await tx.update(newOrders)
              .set({
                status,
                paymentStatus: 'REFUNDED',
                refundAmount: refundAmount.toFixed(2),
                manualPayoutRequired: true,
                updatedAt: new Date()
              })
              .where(eq(newOrders.id, orderId));

            // Restore stock inside the same transaction
            if (previousStatus === 'COMPLETED') {
              await restoreCompletedOrderStock(tx, currentOrder, req.user?.id ?? null);
            } else {
              await restoreMenuStockForOrder(tx, currentOrder);
            }
          });

          updatedOrder = await storage.getOrder(orderId);

          logger.info(`Non-wallet refund of $${refundAmount.toFixed(2)} recorded for order #${orderId} — manual payout required`);
        }
      } else {
        // Non-paid cancellation: wrap in transaction so stock restore and status update are atomic
        await db.transaction(async (tx) => {
          await tx.update(newOrders)
            .set({ status, updatedAt: new Date() })
            .where(eq(newOrders.id, orderId));
          // Restore menu stock for all cancellations (PENDING/CONFIRMED/PREPARING/READY)
          // and full inventory+menu stock if the order reached COMPLETED before cancellation.
          if ((status === 'CANCELLED' || status === 'REJECTED')) {
            if (previousStatus === 'COMPLETED') {
              await restoreCompletedOrderStock(tx, currentOrder, req.user?.id ?? null);
            } else {
              // Only menu_items.availableQuantity — inventory stock is never deducted for non-COMPLETED orders
              await restoreMenuStockForOrder(tx, currentOrder);
            }
          }
        });
        updatedOrder = await storage.getOrder(orderId);
      }

      if (status === 'COMPLETED' && previousStatus !== 'COMPLETED' && currentOrder.businessId) {
        const orderItemsJson = currentOrder.items as unknown[];
        const actorId: number | null = req.user?.id ?? null;
        const orderRef = `Order #${currentOrder.orderNumber || orderId}`;
        if (Array.isArray(orderItemsJson)) {
          for (const item of orderItemsJson as any[]) {
            if (item.inventoryItemId) {
              try {
                const invItem = await storage.getInventoryItem(currentOrder.businessId ?? 0, Number(item.inventoryItemId));
                if (invItem && invItem.currentStock !== null && invItem.currentStock !== undefined) {
                  const qty = item.quantity || 1;
                  const newStock = Math.max(0, (invItem.currentStock || 0) - qty);
                  await storage.updateInventoryItem(item.inventoryItemId, { currentStock: newStock });
                  await db.insert(inventoryTransactions).values({
                    itemId: item.inventoryItemId,
                    businessId: currentOrder.businessId,
                    quantity: -qty,
                    transactionType: 'SALE',
                    performedBy: actorId,
                    notes: 'Sale',
                    reference: orderRef,
                    transactionDate: new Date(),
                  });
                }
              } catch (invError) {
                logger.warn(`Failed to decrement inventory stock for item ${item.inventoryItemId} on completion:`, invError);
              }
            }
          }
        }

        if (currentOrder.userId && currentOrder.totalAmount) {
          try {
            const orderTotal = parseFloat(String(currentOrder.totalAmount));
            if (orderTotal > 0) {
              await storage.awardLoyaltyPoints(currentOrder.userId, currentOrder.businessId, orderTotal);
            }
          } catch (loyaltyError) {
            logger.warn(`Failed to award loyalty points for order ${orderId}:`, loyaltyError);
          }
        }
      }

      if (status === 'COMPLETED' && previousStatus !== 'COMPLETED' && updatedOrder.userId) {
        try {
          const customer = await storage.getUser(updatedOrder.userId);
          if (customer?.email) {
            const biz = updatedOrder.businessId ? await storage.getBusiness(updatedOrder.businessId) : null;
            const bizName = biz?.name || 'Business';
            const bizLogoUrl = biz?.logoUrl || null;
            const customerName = customer.fullName || customer.username || 'Customer';
            sendOrderReceiptEmail(customer.email, {
              id: updatedOrder.id,
              orderNumber: updatedOrder.orderNumber || `ORD-${updatedOrder.id}`,
              totalAmount: updatedOrder.totalAmount || '0',
              subtotal: updatedOrder.subtotal || '0',
              taxAmount: updatedOrder.taxAmount,
              deliveryFee: updatedOrder.deliveryFee,
              transactionFee: updatedOrder.transactionFee,
              tipAmount: updatedOrder.tipAmount,
              items: updatedOrder.items as unknown[] || [],
              paymentMethod: updatedOrder.paymentMethod,
              serviceType: updatedOrder.serviceType,
              createdAt: updatedOrder.createdAt,
            }, bizName, customerName, bizLogoUrl).catch(emailErr => {
              logger.error('Failed to send order receipt email:', emailErr);
            });
          }
        } catch (receiptError) {
          logger.error('Failed to prepare order receipt email:', receiptError);
        }
      }

      // Broadcast status update via WebSocket to connected clients
      getGlobalWss()?.clients.forEach((client: any) => {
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
            
            await sendOrderStatusNotification(updatedOrder, status);

            if (['READY', 'OUT_FOR_DELIVERY'].includes(status)) {
              try {
                const customer = await storage.getUser(updatedOrder.userId);
                if (customer?.email) {
                  const custName = customer.fullName || customer.username || 'Customer';
                  sendOrderStatusEmailToConsumer(customer.email, {
                    id: updatedOrder.id,
                    orderNumber: updatedOrder.orderNumber || `ORD-${updatedOrder.id}`,
                  }, businessName, custName, status).catch(emailErr => {
                    logger.error('Failed to send order status email to consumer:', emailErr);
                  });
                }
              } catch (statusEmailErr) {
                logger.error('Failed to prepare order status email:', statusEmailErr);
              }
            }
            
            // Also use syncManager for real-time updates
            syncManager.syncOrderUpdated(updatedOrder);
          }
        } catch (notifError) {
          logger.error('Failed to create order status notification:', notifError);
        }
      }

      return res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to update order status', error, req);
      return res.status(500).json({ error: error.message || 'Failed to update order status' });
    }
  });

  // Order Rating API
  app.post('/api/orders/:orderId/rating', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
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

      return res.json(updatedOrder[0]);
    } catch (error: any) {
      logRouteError('Failed to submit order rating', error, req);
      return res.status(500).json({ error: error.message || 'Failed to submit rating' });
    }
  });

  // Send email receipt for an order
  app.post('/api/orders/:orderId/send-receipt', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      const { email } = req.body;

      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });
      if (!email || !email.includes('@')) return res.status(400).json({ error: 'Valid email required' });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const business = await storage.getBusiness(order.businessId);
      const businessName = business?.name || 'inBonaire';
      const businessLogoUrl = business?.logoUrl || null;

      const itemRows = (order.items as unknown[] || []).map((item: any) =>
        `<tr><td style="padding:4px 8px">${item.name || 'Item'}</td><td style="padding:4px 8px;text-align:center">${item.quantity || 1}</td><td style="padding:4px 8px;text-align:right">$${parseFloat(item.price || 0).toFixed(2)}</td></tr>`
      ).join('');

      const subtotal = order.subtotal || order.totalAmount || 0;
      const transactionFee = order.transactionFee || 0;
      const tipAmount = order.tipAmount || 0;
      const total = order.totalAmount || 0;
      const orderNumber = order.orderNumber || `#${orderId}`;
      const paymentMethod = order.paymentMethod || 'inWallet';
      const orderDate = new Date(order.createdAt || Date.now()).toLocaleString('en-US', { timeZone: 'America/Kralendijk' });

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><title>Receipt – ${orderNumber}</title></head>
        <body style="font-family:sans-serif;color:#333;max-width:480px;margin:auto;padding:24px">
          <div style="text-align:center;margin-bottom:24px">
            <h2 style="color:#0057a8;margin:0">inBonaire</h2>
            <p style="color:#666;margin:4px 0">Your Receipt</p>
          </div>
          ${businessLogoUrl ? `<div style="text-align:center;margin-bottom:12px"><img src="${businessLogoUrl}" alt="${businessName}" style="max-height:64px;max-width:200px;object-fit:contain;border-radius:4px"></div>` : ''}
          <h3 style="margin-bottom:4px">${businessName}</h3>
          <p style="color:#888;font-size:13px;margin:0">Order ${orderNumber} &bull; ${orderDate}</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
            <thead>
              <tr style="border-bottom:2px solid #eee">
                <th style="text-align:left;padding:4px 8px">Item</th>
                <th style="text-align:center;padding:4px 8px">Qty</th>
                <th style="text-align:right;padding:4px 8px">Price</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>
          <table style="width:100%;font-size:14px;margin-top:8px">
            <tr><td>Subtotal</td><td style="text-align:right">$${parseFloat(subtotal).toFixed(2)}</td></tr>
            ${transactionFee > 0 ? `<tr><td>Service Fee</td><td style="text-align:right">$${parseFloat(transactionFee).toFixed(2)}</td></tr>` : ''}
            ${tipAmount > 0 ? `<tr><td>Tip</td><td style="text-align:right">$${parseFloat(tipAmount).toFixed(2)}</td></tr>` : ''}
            <tr style="font-weight:bold;border-top:2px solid #eee">
              <td style="padding-top:8px">Total</td>
              <td style="text-align:right;padding-top:8px">$${parseFloat(total).toFixed(2)}</td>
            </tr>
          </table>
          <p style="font-size:13px;color:#888;margin-top:16px">Payment method: ${paymentMethod}</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
          <p style="font-size:12px;color:#aaa;text-align:center">Thank you for ordering with inBonaire. Questions? Contact us at support@inbonaire.com</p>
        </body>
        </html>
      `;

      await sendEmail(email, `Your Receipt from ${businessName} – Order ${orderNumber}`, emailHtml);
      return res.json({ success: true, message: 'Receipt sent successfully' });
    } catch (error: any) {
      logRouteError('Failed to send receipt email', error, req);
      return res.status(500).json({ error: error.message || 'Failed to send receipt' });
    }
  });

  // Order Notes/Special Instructions Update API
  app.patch('/api/orders/:orderId', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { specialInstructions } = req.body;
      const userId = req.user!.id;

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

      return res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to update order', error, req);
      return res.status(500).json({ error: error.message || 'Failed to update order' });
    }
  });

  // Order Items Modification API (Feature 50)
  app.patch('/api/orders/:orderId/items', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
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

      // Authorization: order owner, business staff, or admin/superadmin
      const requestingUserId = req.user!.id;
      const requestingUserRole = req.user!.role;
      const isAdmin = requestingUserRole === 'ADMIN' || requestingUserRole === 'SUPERADMIN';
      const isOrderOwner = existingOrder.userId === requestingUserId || existingOrder.customerId === requestingUserId;
      let isBusinessStaff = false;
      if (!isOrderOwner && !isAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(requestingUserId);
        if (businessAccount && businessAccount.businessId === existingOrder.businessId) {
          isBusinessStaff = true;
        }
      }
      if (!isOrderOwner && !isBusinessStaff && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to modify this order' });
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

      // Recompute totals server-side from items + business tax config.
      // Never trust client-provided subtotal/tax/total for order financials.
      const serverSubtotal = parseFloat(
        items.reduce((sum: number, item: any) => {
          const price = parseFloat(item.price) || 0;
          const qty = parseInt(item.quantity) || 1;
          return sum + price * qty;
        }, 0).toFixed(2)
      );
      const business = existingOrder.businessId
        ? await storage.getBusiness(existingOrder.businessId)
        : null;
      // Use current business tax configuration; tax is only applied when explicitly enabled.
      const effectiveTaxRate =
        business?.taxRateEnabled && business?.taxRate
          ? parseFloat(business.taxRate as string)
          : 0;
      const serverTax = parseFloat((serverSubtotal * effectiveTaxRate).toFixed(2));
      const serverTotal = parseFloat((serverSubtotal + serverTax).toFixed(2));

      updateData.subtotal = serverSubtotal;
      updateData.taxAmount = serverTax;
      updateData.totalAmount = serverTotal;

      const updatedOrder = await storage.updateOrder(orderId, updateData);

      // Broadcast modification via WebSocket
      getGlobalWss()?.clients.forEach((client: any) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'ORDER_MODIFIED',
            data: updatedOrder
          }));
        }
      });

      return res.json(updatedOrder);
    } catch (error: any) {
      logRouteError('Failed to modify order items', error, req);
      return res.status(500).json({ error: error.message || 'Failed to modify order items' });
    }
  });

  // Floor Plan Tables API - Get tables for a business (Feature 30)
  app.get('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) {
        return res.status(400).json({ error: 'Invalid business ID' });
      }
      
      const tables = await db
        .select()
        .from(floorPlanTables)
        .where(eq(floorPlanTables.businessId, businessId))
        .orderBy(floorPlanTables.tableNumber);
      
      return res.json(tables);
    } catch (error: any) {
      logRouteError('Failed to fetch floor plan tables', error, req);
      return res.status(500).json({ error: error.message || 'Failed to fetch tables' });
    }
  });

  // Floor Plan Tables - Update table section (Feature 30)
  app.patch('/api/floor-plan/tables/:tableId/section', authMiddleware, async (req, res) => {
    try {
      const tableId = parseInt(req.params.tableId as string);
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
      
      return res.json(updatedTable);
    } catch (error: any) {
      logRouteError('Failed to update table section', error, req);
      return res.status(500).json({ error: error.message || 'Failed to update table section' });
    }
  });

  // Delete Floor Plan Table
  app.delete('/api/floor-plan/tables/:tableId', authMiddleware, async (req, res) => {
    try {
      const tableId = parseInt(req.params.tableId as string);
      if (isNaN(tableId)) {
        return res.status(400).json({ error: 'Invalid table ID' });
      }

      await db
        .delete(floorPlanTables)
        .where(eq(floorPlanTables.id, tableId));

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Failed to delete floor plan table', error, req);
      return res.status(500).json({ error: error.message || 'Failed to delete table' });
    }
  });

  // Floor Plan Tables - Bulk create/update tables
  app.post('/api/floor-plan/tables/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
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
      
      return res.json(results);
    } catch (error: any) {
      logRouteError('Failed to save floor plan tables', error, req);
      return res.status(500).json({ error: error.message || 'Failed to save tables' });
    }
  });

  // Real-time Payment Pool API
}
