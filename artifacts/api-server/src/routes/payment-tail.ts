import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  payments,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendPaymentConfirmationNotification } from "../push-notifications";
import { getGlobalWss } from "./realtime";
import { randomUUID } from "crypto";
import { z } from "zod";

function broadcastPoolUpdate(poolId: number, poolCode: string | null, eventType: string, data: unknown) {
  const wss = getGlobalWss();
  if (!wss) return;
  wss.clients.forEach((client: import('ws').WebSocket) => {
    if (client.readyState === 1 /* OPEN */) {
      client.send(JSON.stringify({ type: 'POOL_UPDATE', poolId, poolCode, eventType, data }));
    }
  });
}

export function registerPaymentTailRoutes(app: Express): void {
  // =====================================================
  // QR PAYMENT INTENTS (Scan-to-Pay)
  // =====================================================

  // Zod schemas for QR payment validation
  const createQrPaymentSchema = z.object({
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    tipAmount: z.union([z.string(), z.number()]).optional().default(0),
    orderId: z.number().optional().nullable(),
    metadata: z.record(z.any()).optional().nullable()
  });

  const payQrPaymentSchema = z.object({
    qrCode: z.string().min(1, 'QR code is required'),
    sessionToken: z.string().min(1, 'Session token is required. Please scan the QR code first.'),
    paymentMethod: z.enum(['wallet'], { 
      errorMap: () => ({ message: 'QR payments must use inWallet' })
    })
  });

  const chargeWalletSchema = z.object({
    consumerId: z.number({ required_error: 'Consumer ID is required' }),
    amount: z.union([z.string(), z.number()]).refine(val => {
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return !isNaN(num) && num > 0;
    }, { message: 'Amount must be a positive number' }),
    description: z.string().optional()
  });

  // Create a QR payment intent (business generates QR for customer to scan)
  app.post('/api/qr-payments', authMiddleware, async (req, res) => {
    try {
      // Validate request body
      const parseResult = createQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.issues[0].message });
      }
      const { amount, tipAmount, orderId, metadata } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const amountNum = typeof amount === 'string' ? parseFloat(amount) : amount;
      const tipNum = typeof tipAmount === 'string' ? parseFloat(tipAmount) : (tipAmount || 0);
      const total = amountNum + tipNum;
      const qrCode = `QRP-${business.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiration

      const intent = await storage.createQrPaymentIntent({
        businessId: business.id,
        orderId: orderId || null,
        amount: amountNum.toFixed(2),
        tipAmount: tipNum.toFixed(2),
        total: total.toFixed(2),
        qrCode,
        expiresAt,
        metadata: metadata || null
      });

      return res.status(201).json(intent);
    } catch (error: any) {
      logRouteError('Error creating QR payment intent', error, req);
      return res.status(500).json({ error: 'Failed to create QR payment intent' });
    }
  });

  // Scan QR payment (customer scans and gets session token for authorization)
  app.post('/api/qr-payments/scan', authMiddleware, async (req, res) => {
    try {
      const { qrCode } = req.body;
      if (!qrCode || typeof qrCode !== 'string') {
        return res.status(400).json({ error: 'QR code is required' });
      }

      const intent = await storage.getQrPaymentIntentByCode(qrCode);
      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${(intent.status || "").toLowerCase()}` });
      }

      // Generate session token tied to this user
      const sessionToken = `SESS-${req.user!.id}-${Date.now()}-${randomUUID().substring(0, 8).toUpperCase()}`;
      
      // Bind session to this user (5 min expiration)
      const updated = await storage.setQrPaymentScanSession(intent.id, req.user!.id, sessionToken);

      // Get business info
      const business = await storage.getBusiness(intent.businessId);

      return res.json({
        id: updated.id,
        amount: updated.amount,
        tipAmount: updated.tipAmount,
        total: updated.total,
        expiresAt: updated.expiresAt,
        sessionToken, // Client must provide this when paying
        sessionExpiresAt: updated.scanSessionExpiresAt,
        businessName: business?.name,
        businessLogo: business?.logoUrl
      });
    } catch (error: any) {
      logRouteError('Error scanning QR payment', error, req);
      return res.status(500).json({ error: 'Failed to scan QR payment' });
    }
  });

  // Get QR payment intent by code (public - for preview only, no session)
  app.get('/api/qr-payments/code/:qrCode', async (req, res) => {
    try {
      const { qrCode } = req.params as Record<string, string>;
      const intent = await storage.getQrPaymentIntentByCode(qrCode);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Check if expired
      if (new Date(intent.expiresAt) < new Date()) {
        if (intent.status === 'PENDING') {
          await storage.expireQrPaymentIntent(intent.id);
        }
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `QR payment is ${(intent.status || "").toLowerCase()}` });
      }

      // Get business info - return minimal info for preview
      const business = await storage.getBusiness(intent.businessId);

      return res.json({
        id: intent.id,
        amount: intent.amount,
        total: intent.total,
        businessName: business?.name,
        businessLogo: business?.logoUrl,
        expiresAt: intent.expiresAt,
        requiresAuth: true // Indicates client must call /scan endpoint with auth
      });
    } catch (error: any) {
      logRouteError('Error fetching QR payment', error, req);
      return res.status(500).json({ error: 'Failed to fetch QR payment' });
    }
  });

  // Complete QR payment (customer pays) - requires sessionToken for authorization
  app.post('/api/qr-payments/pay', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = payQrPaymentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.issues[0].message });
      }
      const { qrCode, sessionToken, paymentMethod } = parseResult.data;

      // Validate scan session - ensures payer is the one who scanned the QR
      const sessionValidation = await storage.validateQrPaymentSession(qrCode, sessionToken, req.user!.id);
      if (!sessionValidation.valid) {
        return res.status(403).json({ error: sessionValidation.error });
      }
      const intent = sessionValidation.intent!;

      // Idempotency check - if already paid, return success with existing data
      if (intent.status === 'PAID') {
        return res.json({ ...intent, alreadyPaid: true, message: 'Payment already completed' });
      }

      // Check if QR expired (separate from session expiration)
      if (new Date(intent.expiresAt) < new Date()) {
        await storage.expireQrPaymentIntent(intent.id);
        return res.status(410).json({ error: 'QR payment has expired' });
      }

      const total = parseFloat(intent.total);
      if (isNaN(total) || total <= 0) {
        return res.status(400).json({ error: 'Invalid payment amount' });
      }

      // Generate unique transaction ID upfront for idempotency
      const txId = `QRP-${intent.id}-${req.user!.id}-${Date.now()}`;

      // If paying with wallet, use atomic debit to prevent double-spend
      if (paymentMethod === 'wallet') {
        // Atomic wallet debit - prevents race conditions and double-spend
        const debitResult = await storage.atomicWalletDebit(req.user!.id, total);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        try {
          // Create wallet transaction record
          const business = await storage.getBusiness(intent.businessId);
          await storage.createWalletTransaction({
            userId: req.user!.id,
            type: 'DEBIT',
            amount: intent.total,
            description: `QR Payment to ${business?.name || 'business'}`,
            status: 'COMPLETED',
            transactionId: txId
          });

          // Mark payment as PAID (wallet already debited atomically)
          const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, txId);
          return res.json(completed);
        } catch (recordError: any) {
          // Wallet was debited but transaction/payment record failed
          // Log for reconciliation - the atomic debit already happened
          logger.error('Payment record failed after wallet debit:', recordError);
          // Still return success since money was debited - transaction record is secondary
          return res.json({ 
            success: true, 
            message: 'Payment processed, receipt may be delayed',
            transactionId: txId,
            newBalance: debitResult.newBalance
          });
        }
      } else {
        // Card payment - mark as completed with external transaction
        const cardTxId = `QRP-CARD-${intent.id}-${Date.now()}`;
        const completed = await storage.completeQrPayment(intent.id, req.user!.id, paymentMethod, cardTxId);
        return res.json(completed);
      }
    } catch (error: any) {
      logRouteError('Error completing QR payment', error, req);
      return res.status(500).json({ error: 'Failed to complete QR payment' });
    }
  });

  // Cancel QR payment intent
  app.post('/api/qr-payments/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const intent = await storage.getQrPaymentIntent(id);

      if (!intent) {
        return res.status(404).json({ error: 'QR payment not found' });
      }

      // Only business owner can cancel
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business || business.id !== intent.businessId) {
        return res.status(403).json({ error: 'Not authorized to cancel this payment' });
      }

      if (intent.status !== 'PENDING') {
        return res.status(400).json({ error: `Cannot cancel ${(intent.status || "").toLowerCase()} payment` });
      }

      const cancelled = await storage.cancelQrPaymentIntent(id);
      return res.json(cancelled);
    } catch (error: any) {
      logRouteError('Error cancelling QR payment', error, req);
      return res.status(500).json({ error: 'Failed to cancel QR payment' });
    }
  });

  // Get QR payment intents for business
  app.get('/api/business/qr-payments', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const intents = await storage.getQrPaymentIntentsByBusiness(business.id, limit);

      return res.json(intents);
    } catch (error: any) {
      logRouteError('Error fetching business QR payments', error, req);
      return res.status(500).json({ error: 'Failed to fetch QR payments' });
    }
  });

  app.get('/api/wallet/lookup', authMiddleware, async (req, res) => {
    try {
      const { id: walletUserIdParam } = req.query;

      if (!walletUserIdParam) {
        return res.status(400).json({ error: 'User ID required' });
      }

      const walletUserId = parseInt(walletUserIdParam as string, 10);
      if (isNaN(walletUserId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const user = await storage.getUser(walletUserId);

      if (!user) {
        return res.status(404).json({ error: 'Consumer not found' });
      }

      return res.json({
        id: user.id,
        displayName: user.displayName || user.fullName || user.username,
        profilePicture: user.profilePicture,
        walletBalance: user.walletBalance
      });
    } catch (error: any) {
      logRouteError('Error looking up consumer', error, req);
      return res.status(500).json({ error: 'Failed to lookup consumer' });
    }
  });

  // Charge a consumer's wallet (business initiates payment) - uses atomic debit
  app.post('/api/wallet/charge', authMiddleware, async (req, res) => {
    try {
      // Validate with Zod schema
      const parseResult = chargeWalletSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.issues[0].message });
      }
      const { consumerId, amount, description } = parseResult.data;

      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const chargeAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
      if (isNaN(chargeAmount) || chargeAmount <= 0) {
        return res.status(400).json({ error: 'Invalid charge amount' });
      }

      // Generate unique transaction ID
      const txId = `WC-${business.id}-${consumerId}-${Date.now()}`;

      // Atomic wallet debit - prevents race conditions and double-spend
      const debitResult = await storage.atomicWalletDebit(consumerId, chargeAmount);
      
      if (!debitResult.success) {
        return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
      }

      // balanceBefore = newBalance + chargeAmount (atomicWalletDebit returns new balance)
      const balanceAfter = parseFloat(debitResult.newBalance);
      const balanceBefore = balanceAfter + chargeAmount;

      // Create wallet transaction record
      const transaction = await storage.createWalletTransaction({
        userId: consumerId,
        type: 'DEBIT',
        amount: chargeAmount.toFixed(2),
        balanceBefore: balanceBefore.toFixed(2),
        balanceAfter: balanceAfter.toFixed(2),
        description: description || `Payment to ${business.name}`,
        status: 'COMPLETED',
        transactionId: txId
      });

      return res.json({
        success: true,
        transactionId: transaction.transactionId,
        amount: chargeAmount,
        newBalance: debitResult.newBalance
      });
    } catch (error: any) {
      logRouteError('Error charging wallet', error, req);
      return res.status(500).json({ error: 'Failed to charge wallet' });
    }
  });

  // =====================================================
  // PAYMENT POOLS (Open Tabs)
  // =====================================================

  // Zod schemas for payment pool validation
  const createPoolSchema = z.object({
    businessId: z.number({ required_error: 'Business ID is required' }),
    tableNumber: z.string().optional().nullable(),
    name: z.string().optional().nullable(),
    expiresAt: z.string().optional().nullable()
  });

  const closePoolSchema = z.object({
    tipAmount: z.union([z.string(), z.number()]).optional().default(0)
  });

  const payPoolSchema = z.object({
    paymentMethod: z.enum(['wallet', 'card', 'cash'], {
      errorMap: () => ({ message: 'Payment method must be wallet, card, or cash' })
    }),
    isPOS: z.boolean().optional().default(false)
  });

  // Create/Open a payment pool (start a tab)
  app.post('/api/pools', authMiddleware, async (req, res) => {
    try {
      const parseResult = createPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.issues[0].message });
      }
      const { businessId, tableNumber, name, expiresAt } = parseResult.data;

      // Check if user already has an active pool at this business
      const existingPool = await storage.getActivePoolForUser(req.user!.id, businessId);
      if (existingPool) {
        return res.json({ ...existingPool, alreadyExists: true, message: 'You already have an active tab at this business' });
      }

      const pool = await storage.createPaymentPool({
        businessId,
        ownerUserId: req.user!.id,
        tableNumber: tableNumber || null,
        name: name || null,
        tipAmount: '0.00',
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        metadata: null
      });

      // Get business info for response
      const business = await storage.getBusiness(businessId);

      return res.status(201).json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logoUrl
      });
    } catch (error: any) {
      logRouteError('Error creating payment pool', error, req);
      return res.status(500).json({ error: 'Failed to create payment pool' });
    }
  });

  // Get user's active pools (tabs) — MUST be before /:id to avoid shadowing
  app.get('/api/pools/active', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);
      const activePools = pools.filter(p => p.status === 'OPEN');

      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logoUrl,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      return res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching active pools', error, req);
      return res.status(500).json({ error: 'Failed to fetch active pools' });
    }
  });

  // Get all pools for user (including closed/paid) — MUST be before /:id
  app.get('/api/pools/history', authMiddleware, async (req, res) => {
    try {
      const pools = await storage.getPoolsForUser(req.user!.id);

      // Enrich with business info
      const enrichedPools = await Promise.all(pools.map(async (pool) => {
        const business = await storage.getBusiness(pool.businessId);
        return {
          ...pool,
          businessName: business?.name,
          businessLogo: business?.logoUrl
        };
      }));

      return res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching pool history', error, req);
      return res.status(500).json({ error: 'Failed to fetch pool history' });
    }
  });

  // Get a specific payment pool — AFTER static routes to avoid shadowing
  app.get('/api/pools/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(id);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to view this pool' });
      }

      const poolOrders = await storage.getPoolOrders(id);

      return res.json({
        ...pool,
        businessName: business?.name,
        businessLogo: business?.logoUrl,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error fetching payment pool', error, req);
      return res.status(500).json({ error: 'Failed to fetch payment pool' });
    }
  });

  // Add an order to a pool
  app.post('/api/pools/:id/orders', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      const { orderId } = req.body;

      if (isNaN(poolId) || !orderId) {
        return res.status(400).json({ error: 'Pool ID and order ID are required' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Cannot add orders to a closed pool' });
      }

      // Only pool owner can add orders
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can add orders' });
      }

      await storage.addOrderToPool(poolId, orderId);
      const updatedPool = await storage.getPaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      return res.json({
        ...updatedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error adding order to pool', error, req);
      return res.status(500).json({ error: 'Failed to add order to pool' });
    }
  });

  // Close a pool (ready for payment)
  app.post('/api/pools/:id/close', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can close
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to close this pool' });
      }

      if (pool.status !== 'OPEN') {
        return res.status(400).json({ error: 'Pool is not open' });
      }

      // Apply tip if provided
      const parseResult = closePoolSchema.safeParse(req.body);
      if (parseResult.success && parseResult.data.tipAmount) {
        const tipNum = typeof parseResult.data.tipAmount === 'string' 
          ? parseFloat(parseResult.data.tipAmount) 
          : parseResult.data.tipAmount;
        if (!isNaN(tipNum) && tipNum > 0) {
          await storage.updatePaymentPool(poolId, { tipAmount: tipNum.toFixed(2) });
        }
      }

      const closedPool = await storage.closePaymentPool(poolId);
      const poolOrders = await storage.getPoolOrders(poolId);

      return res.json({
        ...closedPool,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error closing payment pool', error, req);
      return res.status(500).json({ error: 'Failed to close payment pool' });
    }
  });

  // Pay a pool (complete payment)
  app.post('/api/pools/:id/pay', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const parseResult = payPoolSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.issues[0].message });
      }
      const { paymentMethod } = parseResult.data;

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Only pool owner can pay
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the pool owner can pay' });
      }

      // Can pay if OPEN or CLOSED
      if (pool.status === 'PAID') {
        return res.status(409).json({ error: 'Pool already paid', alreadyPaid: true });
      }

      if (pool.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Pool has been cancelled' });
      }

      // Calculate total including tip
      const totalAmount = parseFloat(pool.totalAmount || '0');
      const tipAmount = parseFloat(pool.tipAmount || '0');
      const grandTotal = totalAmount + tipAmount;

      if (grandTotal <= 0) {
        return res.status(400).json({ error: 'Pool has no orders to pay' });
      }

      const txId = `POOL-${poolId}-${req.user!.id}-${Date.now()}`;

      if (paymentMethod === 'wallet') {
        // Atomic wallet debit
        const debitResult = await storage.atomicWalletDebit(req.user!.id, grandTotal);
        
        if (!debitResult.success) {
          return res.status(400).json({ error: debitResult.error || 'Insufficient wallet balance' });
        }

        // Create wallet transaction record
        const business = await storage.getBusiness(pool.businessId);
        await storage.createWalletTransaction({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: grandTotal.toFixed(2),
          description: `Tab payment at ${business?.name || 'business'}`,
          status: 'COMPLETED',
          transactionId: txId
        });
      }

      // Mark pool as paid
      const paidPool = await storage.completePaymentPool(poolId, paymentMethod, txId);
      
      // Update all linked orders to PAID status
      const poolOrders = await storage.getPoolOrders(poolId);
      for (const order of poolOrders) {
        await storage.updateOrder(order.id, { paymentStatus: 'PAID', paymentMethod: 'pool' });
        if (order.userId) {
          sendPaymentConfirmationNotification(
            order.userId,
            order.orderNumber || `ORD-${order.id}`,
            String(order.totalAmount || '0')
          ).catch(err => logger.error('Failed to send pool payment confirmation push:', err));
        }
      }

      // Settle any linked pool share record (matched via groupOrderToken = poolCode)
      const poolShareCodes = new Set<string>();
      for (const order of poolOrders) {
        if (order.groupOrderToken) poolShareCodes.add(order.groupOrderToken);
      }
      for (const code of poolShareCodes) {
        const linkedPoolShare = await storage.getPoolShareByCode(code);
        if (linkedPoolShare && linkedPoolShare.status !== 'SETTLED' && linkedPoolShare.status !== 'CANCELLED') {
          await storage.updatePoolShare(linkedPoolShare.id, { status: 'SETTLED' });
          broadcastPoolUpdate(linkedPoolShare.id, linkedPoolShare.poolCode, 'SETTLED', {
            settledBy: 'PAYMENT_POOL',
            settledAt: new Date().toISOString(),
            amount: linkedPoolShare.totalAmount
          });
        }
      }

      return res.json({
        ...paidPool,
        grandTotal,
        orders: poolOrders
      });
    } catch (error: any) {
      logRouteError('Error paying pool', error, req);
      return res.status(500).json({ error: 'Failed to pay pool' });
    }
  });

  // Cancel a pool
  app.post('/api/pools/:id/cancel', authMiddleware, async (req, res) => {
    try {
      const poolId = parseInt(req.params.id as string);
      if (isNaN(poolId)) {
        return res.status(400).json({ error: 'Invalid pool ID' });
      }

      const pool = await storage.getPaymentPool(poolId);
      if (!pool) {
        return res.status(404).json({ error: 'Payment pool not found' });
      }

      // Authorization: pool owner or business owner can cancel
      const business = await storage.getBusiness(pool.businessId);
      const isOwner = pool.ownerUserId === req.user!.id;
      const isBusinessOwner = business?.ownerId === req.user!.id;
      
      if (!isOwner && !isBusinessOwner) {
        return res.status(403).json({ error: 'Not authorized to cancel this pool' });
      }

      if (pool.status === 'PAID') {
        return res.status(400).json({ error: 'Cannot cancel a paid pool' });
      }

      const cancelledPool = await storage.cancelPaymentPool(poolId);
      return res.json(cancelledPool);
    } catch (error: any) {
      logRouteError('Error cancelling pool', error, req);
      return res.status(500).json({ error: 'Failed to cancel pool' });
    }
  });

  // Get user's open tabs (customer view)
  app.get('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const userPools = await storage.getPoolsForUser(req.user!.id);
      
      // Filter to only active (OPEN) pools and enrich with business info
      const activeTabs = await Promise.all(
        userPools
          .filter(pool => pool.status === 'OPEN')
          .map(async (pool) => {
            const business = await storage.getBusiness(pool.businessId);
            const poolOrders = await storage.getPoolOrders(pool.id);
            
            // Flatten order items from all orders in the pool
            const items = poolOrders.flatMap(order => {
              const orderItems = order.orderItems as Array<{ name: string; quantity: number; price: number }> || [];
              return orderItems.map(item => ({
                name: item.name,
                quantity: item.quantity,
                price: typeof item.price === 'string' ? parseFloat(item.price) : item.price
              }));
            });
            
            return {
              id: pool.id,
              businessId: pool.businessId,
              businessName: business?.name || 'Unknown Business',
              openedAt: pool.createdAt,
              items,
              total: parseFloat(pool.totalAmount || '0'),
              status: 'active'
            };
          })
      );
      
      return res.json(activeTabs);
    } catch (error: any) {
      logRouteError('Error fetching user open tabs', error, req);
      return res.status(500).json({ error: 'Failed to fetch open tabs' });
    }
  });

  // Create a new open tab
  app.post('/api/user/open-tabs', authMiddleware, async (req, res) => {
    try {
      const { businessId, businessName, items, total, customerName, customerPhone } = req.body;
      
      if (!businessId) {
        return res.status(400).json({ error: 'Business ID is required' });
      }
      
      // Create a new payment pool as an open tab
      const newPool = await storage.createPaymentPool({
        businessId: typeof businessId === 'string' ? parseInt(businessId) : businessId,
        ownerUserId: req.user!.id,
        name: customerName || 'Open Tab',
        metadata: {
          items,
          customerPhone,
          isOpenTab: true
        },
        tipAmount: '0.00',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hour expiry
      });
      
      // Update total if provided
      if (total) {
        await storage.updatePaymentPool(newPool.id, { 
          totalAmount: total.toString() 
        });
      }
      
      // Get business name for response
      const business = await storage.getBusiness(newPool.businessId);
      
      return res.status(201).json({
        id: newPool.id,
        businessId: newPool.businessId,
        businessName: business?.name || businessName,
        openedAt: newPool.createdAt,
        items: items || [],
        total: parseFloat(total?.toString() || '0'),
        status: 'active'
      });
    } catch (error: any) {
      logRouteError('Error creating open tab', error, req);
      return res.status(500).json({ error: 'Failed to create open tab' });
    }
  });

  // Close an open tab
  app.post('/api/user/open-tabs/:id/close', authMiddleware, async (req, res) => {
    try {
      const tabId = parseInt(req.params.id as string);
      if (isNaN(tabId)) {
        return res.status(400).json({ error: 'Invalid tab ID' });
      }
      
      const pool = await storage.getPaymentPool(tabId);
      if (!pool) {
        return res.status(404).json({ error: 'Tab not found' });
      }
      
      if (pool.ownerUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized to close this tab' });
      }
      
      const closedPool = await storage.closePaymentPool(tabId);
      return res.json({ success: true, pool: closedPool });
    } catch (error: any) {
      logRouteError('Error closing open tab', error, req);
      return res.status(500).json({ error: 'Failed to close tab' });
    }
  });

  // Get active pools for business (business owner view)
  app.get('/api/business/pools', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activePools = await storage.getActivePoolsForBusiness(business.id);

      // Enrich with user info and orders
      const enrichedPools = await Promise.all(activePools.map(async (pool) => {
        const owner = await storage.getUser(pool.ownerUserId);
        const poolOrders = await storage.getPoolOrders(pool.id);
        return {
          ...pool,
          ownerName: owner?.displayName || owner?.fullName || owner?.username,
          ownerProfilePicture: owner?.profilePicture,
          orderCount: poolOrders.length,
          orders: poolOrders
        };
      }));

      return res.json(enrichedPools);
    } catch (error: any) {
      logRouteError('Error fetching business pools', error, req);
      return res.status(500).json({ error: 'Failed to fetch business pools' });
    }
  });

}
