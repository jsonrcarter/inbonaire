import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import supertest from 'supertest';

vi.mock('../push-notifications', () => ({
  initializeVapid: vi.fn().mockResolvedValue(undefined),
  getVapidPublicKey: vi.fn().mockReturnValue('test-vapid-key'),
  sendOrderStatusNotification: vi.fn().mockResolvedValue(undefined),
  sendPaymentConfirmationNotification: vi.fn().mockResolvedValue(undefined),
  sendRefundCompletionNotification: vi.fn().mockResolvedValue(undefined),
  sendNewDealNotification: vi.fn().mockResolvedValue(undefined),
  sendNewEventNotification: vi.fn().mockResolvedValue(undefined),
  sendNotificationToUser: vi.fn().mockResolvedValue(undefined),
  sendGiftReceivedNotification: vi.fn().mockResolvedValue(undefined),
  sendGiftAcceptedNotification: vi.fn().mockResolvedValue(undefined),
  sendGiftRejectedNotification: vi.fn().mockResolvedValue(undefined),
  sendNewMessageNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../gmail', () => ({
  sendEmail: vi.fn().mockResolvedValue(true),
  sendEmailWithCsvAttachment: vi.fn().mockResolvedValue(true),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(true),
  sendOrderReceiptEmail: vi.fn().mockResolvedValue(true),
  sendVerificationEmail: vi.fn().mockResolvedValue(true),
  sendBusinessNewReviewEmail: vi.fn().mockResolvedValue(true),
  sendNewOrderEmailToBusiness: vi.fn().mockResolvedValue(true),
  sendOrderStatusEmailToConsumer: vi.fn().mockResolvedValue(true),
  sendDisputeEmailToBusiness: vi.fn().mockResolvedValue(true),
}));

vi.mock('../firebase', () => ({
  initializeFirebase: vi.fn(),
  verifyFirebaseToken: vi.fn().mockResolvedValue(null),
  deleteFirebaseStorageFile: vi.fn().mockResolvedValue(undefined),
  uploadToFirebaseStorage: vi.fn().mockResolvedValue(''),
}));

vi.mock('../cloud-storage', () => ({
  deleteObjectStorageFile: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../ad-campaign-service', () => ({
  initializeAdCampaigns: vi.fn().mockResolvedValue(undefined),
  getBusinessesWithPremiumStatus: vi.fn().mockResolvedValue([]),
  activateAdCampaign: vi.fn().mockResolvedValue(undefined),
  deactivateAdCampaign: vi.fn().mockResolvedValue(undefined),
  getPremiumStatus: vi.fn().mockReturnValue(false),
}));

vi.mock('../sync-manager', () => ({
  syncManager: {
    syncMenuUpdated: vi.fn(),
    syncOrderCreated: vi.fn(),
    syncOrderUpdated: vi.fn(),
    syncBusinessUpdated: vi.fn(),
    syncInventoryUpdated: vi.fn(),
  },
}));

vi.mock('../content-moderation', () => ({
  contentModerationMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
  checkContent: vi.fn().mockResolvedValue({ flagged: false }),
}));

vi.mock('../translation', () => ({
  translateText: vi.fn().mockResolvedValue(''),
  detectLanguage: vi.fn().mockResolvedValue('en'),
  getTranslationCacheStats: vi.fn().mockReturnValue({}),
  clearTranslationCache: vi.fn(),
  SUPPORTED_LANGUAGES: ['en', 'nl', 'es', 'pap', 'zh'],
}));

vi.mock('../replit_integrations/object_storage', () => ({
  registerObjectStorageRoutes: vi.fn(),
}));

vi.mock('../subscription-service', () => ({
  SubscriptionService: class MockSubscriptionService {
    checkSubscription() { return Promise.resolve({ allowed: true }); }
    checkFeatureAccess() { return Promise.resolve(true); }
  },
}));

vi.mock('../controllers/inventory-controller', async (importOriginal) => {
  return await importOriginal() as Record<string, unknown>;
});

vi.mock('../controllers/product-controller', async (importOriginal) => {
  return await importOriginal() as Record<string, unknown>;
});

vi.mock('../logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logSystemHealth: vi.fn(),
  logSecurityEvent: vi.fn(),
}));

vi.mock('../cxpayClient', () => ({
  createCharge: vi.fn().mockResolvedValue({ success: false }),
  createCustomerVault: vi.fn().mockResolvedValue({ success: false }),
  chargeVault: vi.fn().mockResolvedValue({ success: false }),
  ensureDollarAmount: (v: string | number) => parseFloat(String(v)).toFixed(2),
  verifyCxpayWebhookSignature: () => false,
}));

vi.mock('../sentooClient', () => ({
  createTransaction: vi.fn().mockResolvedValue({ success: false }),
  getTransactionStatus: vi.fn().mockResolvedValue({ status: 'PENDING' }),
  verifyWebhookSignature: () => false,
}));

import { storage } from '../storage.js';
import { db } from '../db.js';
import { newOrders, payments, inventoryItems, posReturns, menuItems, menuCategories, users } from '@workspace/db';
import { eq, inArray } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

// ── Test-scoped seed data ────────────────────────────────────────────────────
const testTag = `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'OrdTest-Pass1!';

let testUserId: number;
let testAdminUserId: number;
let testBusinessId: number;
let testApp: express.Express;

function orderNum(suffix: string): string {
  return `ORD-${testTag}-${suffix}`;
}

async function buildTestApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({
    verify: (req: any, _res, buf) => { req.rawBody = buf.toString('utf8'); },
  }));
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);
  return app;
}

beforeAll(async () => {
  const hashed = await hashPassword(TEST_PASSWORD);
  const user = await storage.createUser({
    username: `u_${testTag}`,
    email: `u_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  testUserId = user.id;

  const admin = await storage.createUser({
    username: `sa_${testTag}`,
    email: `sa_${testTag}@test.invalid`,
    role: 'SUPERADMIN',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  testAdminUserId = admin.id;

  const biz = await storage.createBusiness({
    name: `Biz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: testUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  const rows = await db
    .select({ id: newOrders.id })
    .from(newOrders)
    .where(eq(newOrders.businessId, testBusinessId));

  if (rows.length > 0) {
    const ids = rows.map((r) => r.id);
    await db.delete(posReturns).where(inArray(posReturns.originalOrderId, ids));
    await db.delete(payments).where(inArray(payments.orderId, ids));
    await db.delete(newOrders).where(inArray(newOrders.id, ids));
  }

  await db.delete(inventoryItems).where(eq(inventoryItems.businessId, testBusinessId));
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(testAdminUserId);
  await storage.deleteUser(testUserId);
});

// ── Helpers ───────────────────────────────────────────────────────────────────
async function seedOrder(suffix: string, overrides: Record<string, unknown> = {}) {
  return storage.createOrder({
    userId: testUserId,
    businessId: testBusinessId,
    orderNumber: orderNum(suffix),
    serviceType: 'PICKUP',
    totalAmount: '20.00',
    subtotal: '20.00',
    items: [{ name: 'Item', price: '20.00', quantity: 1 }],
    status: 'PENDING',
    paymentStatus: 'PENDING',
    paymentMethod: 'cash',
    ...overrides,
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Order lifecycle — real PostgreSQL', () => {

  describe('createOrder', () => {
    it('persists a PENDING order and returns a DB-assigned id', async () => {
      const order = await seedOrder('create');

      expect(order.id).toBeTypeOf('number');
      expect(order.status).toBe('PENDING');
      expect(order.paymentStatus).toBe('PENDING');

      const [row] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(row).toBeDefined();
      expect(row.userId).toBe(testUserId);
      expect(row.businessId).toBe(testBusinessId);
      expect(row.orderNumber).toBe(orderNum('create'));
      expect(row.serviceType).toBe('PICKUP');
      expect(row.subtotal).toBe('20.00');
    });

    it('getOrder returns undefined for a non-existent id', async () => {
      const missing = await storage.getOrder(999_999_998);
      expect(missing).toBeUndefined();
    });

    it('getOrdersByBusinessId returns all orders for the business', async () => {
      const o1 = await seedOrder('list-a');
      const o2 = await seedOrder('list-b');

      const results: Array<{ id: number }> = await storage.getOrdersByBusinessId(testBusinessId);
      const ids = results.map((o) => o.id);
      expect(ids).toContain(o1.id);
      expect(ids).toContain(o2.id);
    });
  });

  describe('updateOrder — status transitions', () => {
    it('PENDING → CONFIRMED is persisted to the database', async () => {
      const order = await seedOrder('confirm');

      await storage.updateOrder(order.id, { status: 'CONFIRMED' });

      const [row] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(row.status).toBe('CONFIRMED');
    });

    it('PENDING → CANCELLED is persisted to the database', async () => {
      const order = await seedOrder('cancel');

      await storage.updateOrder(order.id, { status: 'CANCELLED' });

      const fetched = await storage.getOrder(order.id);
      expect(fetched?.status).toBe('CANCELLED');
    });

    it('DELIVERED → CANCELLED is persisted to the database', async () => {
      const order = await seedOrder('delivered-cancel', {
        status: 'DELIVERED',
        paymentStatus: 'PAID',
      });

      await storage.updateOrder(order.id, { status: 'CANCELLED' });

      const [row] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(row.status).toBe('CANCELLED');
    });

    it('full lifecycle PENDING→CONFIRMED→DELIVERED reflects all DB transitions', async () => {
      const order = await seedOrder('full-lifecycle');

      await storage.updateOrder(order.id, { status: 'CONFIRMED' });
      const [confirmed] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(confirmed.status).toBe('CONFIRMED');

      await storage.updateOrder(order.id, { status: 'PREPARING' });
      const [preparing] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(preparing.status).toBe('PREPARING');

      await storage.updateOrder(order.id, { status: 'DELIVERED' });
      const [delivered] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(delivered.status).toBe('DELIVERED');
    });
  });

  describe('updateOrderPaymentStatus', () => {
    it('updates paymentStatus to PAID and persists to the database', async () => {
      const order = await seedOrder('pay-status');

      await storage.updateOrderPaymentStatus(order.id, 'PAID');

      const [row] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(row.paymentStatus).toBe('PAID');
    });

    it('updates paymentStatus to REFUNDED and persists to the database', async () => {
      const order = await seedOrder('pay-refund', { paymentStatus: 'PAID' });

      await storage.updateOrderPaymentStatus(order.id, 'REFUNDED');

      const [row] = await db.select().from(newOrders).where(eq(newOrders.id, order.id));
      expect(row.paymentStatus).toBe('REFUNDED');
    });
  });

  describe('double-charge prevention via payments unique constraint', () => {
    it('payments.orderId unique constraint rejects a second payment row for the same order', async () => {
      const order = await seedOrder('double-charge');

      await storage.createPayment({
        orderId: order.id,
        amount: '20.00',
        platformFee: '3.50',
        merchantAmount: '16.50',
        paymentMethod: 'card',
        transactionId: `txn-${testTag}-dc`,
        status: 'PAID',
      });

      const afterFirst = await db.select().from(payments).where(eq(payments.orderId, order.id));
      expect(afterFirst).toHaveLength(1);

      await expect(
        db.insert(payments).values({
          orderId: order.id,
          amount: '20.00',
          platformFee: '3.50',
          merchantAmount: '16.50',
          paymentMethod: 'card',
          transactionId: `txn-${testTag}-dc-dup`,
          status: 'PAID' as 'PAID',
        }).returning(),
      ).rejects.toThrow();

      const afterSecond = await db.select().from(payments).where(eq(payments.orderId, order.id));
      expect(afterSecond).toHaveLength(1);
    });
  });

  describe('PATCH /api/orders/:orderId/status → COMPLETED decrements inventoryItem.currentStock', () => {
    it('decrements inventoryItem.currentStock when the real status endpoint marks an order COMPLETED', async () => {
      const QTY = 2;
      const INITIAL_STOCK = 10;

      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `Inv-${testTag}`,
        currentStock: INITIAL_STOCK,
      }).returning();

      try {
        const order = await seedOrder('inv-decrement', {
          status: 'READY',
          items: [{ name: 'Widget', price: '10.00', quantity: QTY, inventoryItemId: invItem.id }],
        });

        const agent = supertest.agent(testApp);
        await agent
          .post('/api/login')
          .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
          .expect(200);

        const res = await agent
          .patch(`/api/orders/${order.id}/status`)
          .send({ status: 'COMPLETED' })
          .expect(200);

        expect(res.body).toMatchObject({ status: 'COMPLETED' });

        const [after] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
        expect(after.currentStock).toBe(INITIAL_STOCK - QTY);
      } finally {
        await db.delete(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      }
    });

    it('floors inventory at zero when sold quantity exceeds available stock', async () => {
      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `Inv-floor-${testTag}`,
        currentStock: 1,
      }).returning();

      try {
        const order = await seedOrder('inv-floor', {
          status: 'READY',
          items: [{ name: 'Widget', price: '10.00', quantity: 5, inventoryItemId: invItem.id }],
        });

        const agent = supertest.agent(testApp);
        await agent
          .post('/api/login')
          .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
          .expect(200);

        await agent
          .patch(`/api/orders/${order.id}/status`)
          .send({ status: 'COMPLETED' })
          .expect(200);

        const [after] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
        expect(after.currentStock).toBe(0);
      } finally {
        await db.delete(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      }
    });

    it('returns 400 for an invalid status transition (PENDING → COMPLETED)', async () => {
      const order = await seedOrder('bad-transition', { status: 'PENDING' });

      const agent = supertest.agent(testApp);
      await agent
        .post('/api/login')
        .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      const res = await agent
        .patch(`/api/orders/${order.id}/status`)
        .send({ status: 'COMPLETED' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/invalid status transition/i);
    });

    it('returns 401 for an unauthenticated status update', async () => {
      const order = await seedOrder('unauth-status', { status: 'READY' });

      const res = await supertest(testApp)
        .patch(`/api/orders/${order.id}/status`)
        .send({ status: 'COMPLETED' });

      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/orders/:orderId/status → CANCELLED does NOT decrement inventory', () => {
    it('cancelling a READY order leaves inventoryItem.currentStock unchanged', async () => {
      const INITIAL_STOCK = 15;
      const QTY = 3;

      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `Inv-cancel-${testTag}`,
        currentStock: INITIAL_STOCK,
      }).returning();

      const order = await seedOrder('inv-cancel', {
        status: 'READY',
        items: [{ name: 'Widget', price: '10.00', quantity: QTY, inventoryItemId: invItem.id }],
      });

      const agent = supertest.agent(testApp);
      await agent
        .post('/api/login')
        .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      await agent
        .patch(`/api/orders/${order.id}/status`)
        .send({ status: 'CANCELLED' })
        .expect(200);

      const [after] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      expect(after.currentStock).toBe(INITIAL_STOCK);
    });
  });

  describe('POST /api/orders — stock validation at order creation', () => {
    let testCategoryId: number;
    const createdMenuItemIds: number[] = [];
    // Single authenticated agent shared across all tests to avoid rate-limit hits
    let authAgent: ReturnType<typeof supertest.agent>;

    beforeAll(async () => {
      const [cat] = await db.insert(menuCategories).values({
        businessId: testBusinessId,
        name: `Cat-${testTag}`,
      }).returning();
      testCategoryId = cat.id;

      // Ensure the test user passes the email-verification gate
      await db.update(users).set({ emailVerified: true }).where(eq(users.id, testUserId));

      authAgent = supertest.agent(testApp);
      await authAgent.post('/api/login')
        .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
        .expect(200);
    });

    afterAll(async () => {
      if (createdMenuItemIds.length > 0) {
        await db.delete(menuItems).where(inArray(menuItems.id, createdMenuItemIds));
      }
      await db.delete(menuCategories).where(eq(menuCategories.id, testCategoryId));
    });

    async function insertMenuItem(overrides: Record<string, unknown> = {}) {
      const [item] = await db.insert(menuItems).values({
        businessId: testBusinessId,
        categoryId: testCategoryId,
        name: `MenuItem-${Date.now()}-${Math.random()}`,
        price: '10.00',
        ...overrides,
      } as any).returning();
      createdMenuItemIds.push(item.id);
      return item;
    }

    it('returns 409 OUT_OF_STOCK when inStock is false', async () => {
      const item = await insertMenuItem({ inStock: false });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 1, price: '10.00' }],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('OUT_OF_STOCK');
      expect(res.body.outOfStockItems).toHaveLength(1);
      expect(res.body.outOfStockItems[0].itemId).toBe(item.id);
    });

    it('returns 409 OUT_OF_STOCK for MANUAL mode with null availableQuantity', async () => {
      const item = await insertMenuItem({ quantityMode: 'MANUAL', availableQuantity: null, inStock: true });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 1, price: '10.00' }],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('OUT_OF_STOCK');
    });

    it('returns 409 OUT_OF_STOCK for MANUAL mode with availableQuantity 0', async () => {
      const item = await insertMenuItem({ quantityMode: 'MANUAL', availableQuantity: 0, inStock: false });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 1, price: '10.00' }],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('OUT_OF_STOCK');
    });

    it('returns 409 INSUFFICIENT_STOCK when requested quantity exceeds available', async () => {
      const item = await insertMenuItem({ quantityMode: 'MANUAL', availableQuantity: 2, inStock: true });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 5, price: '10.00' }],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('INSUFFICIENT_STOCK');
      expect(res.body.outOfStockItems[0].available).toBe(2);
      expect(res.body.outOfStockItems[0].requested).toBe(5);
    });

    it('collects ALL out-of-stock items before rejecting (not just first)', async () => {
      const itemA = await insertMenuItem({ inStock: false, name: `OOS-A-${testTag}` });
      const itemB = await insertMenuItem({ inStock: false, name: `OOS-B-${testTag}` });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [
          { id: itemA.id, quantity: 1, price: '10.00' },
          { id: itemB.id, quantity: 1, price: '10.00' },
        ],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      expect(res.status).toBe(409);
      expect(res.body.outOfStockItems).toHaveLength(2);
    });

    it('allows order when quantityMode is NEUTRAL and availableQuantity is null', async () => {
      const item = await insertMenuItem({ quantityMode: 'NEUTRAL', availableQuantity: null, inStock: true });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 1, price: '10.00' }],
        serviceType: 'PICKUP',
        paymentMethod: 'cash',
      });

      // Should NOT be blocked by stock validation (409 with stock code)
      // Cash orders go through but may fail for other reasons — we just ensure
      // it's not rejected for stock reasons.
      expect(res.status).not.toBe(409);
    });

    it('POS order with orderType but no serviceType is not rejected by the server (regression: missing serviceType caused DB enum 500)', async () => {
      // POS screens send `orderType` (e.g. 'DINE-IN') but omit `serviceType`.
      // The route must derive serviceType from orderType so the DB insert succeeds.
      const item = await insertMenuItem({ quantityMode: 'NEUTRAL', availableQuantity: null, inStock: true });

      const res = await authAgent.post('/api/orders').send({
        businessId: testBusinessId,
        items: [{ id: item.id, quantity: 1, price: '10.00' }],
        orderType: 'DINE-IN', // POS field — no serviceType
        paymentMethod: 'cash',
      });

      // Must not 500 (DB constraint) or 400 (unknown body field rejection).
      // A 409 (stock/promo) or 2xx is fine — we're verifying the serviceType
      // derivation doesn't throw before those business-logic checks.
      expect(res.status).not.toBe(500);
      expect(res.status).not.toBe(400);
    });
  });

  describe('COMPLETED → POS return restores inventoryItem.currentStock', () => {
    it('decrement on COMPLETED then restore via pos-return yields original stock', async () => {
      const INITIAL_STOCK = 20;
      const ORDER_QTY = 4;

      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `Inv-restore-${testTag}`,
        currentStock: INITIAL_STOCK,
      }).returning();

      const order = await seedOrder('inv-restore', {
        status: 'READY',
        items: [{ name: 'Widget', price: '5.00', quantity: ORDER_QTY, inventoryItemId: invItem.id }],
      });

      // Step 1 — mark COMPLETED as CUSTOMER (order owner) → stock decrements
      const customerAgent = supertest.agent(testApp);
      await customerAgent
        .post('/api/login')
        .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      await customerAgent
        .patch(`/api/orders/${order.id}/status`)
        .send({ status: 'COMPLETED' })
        .expect(200);

      const [afterComplete] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      expect(afterComplete.currentStock).toBe(INITIAL_STOCK - ORDER_QTY);

      // Step 2 — process POS return as SUPERADMIN → stock restores
      const adminAgent = supertest.agent(testApp);
      await adminAgent
        .post('/api/login')
        .send({ username: `sa_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      const returnRes = await adminAgent
        .post(`/api/business/${testBusinessId}/pos-returns`)
        .send({
          originalOrderId: order.id,
          items: [{ inventoryItemId: invItem.id, name: 'Widget', quantity: ORDER_QTY }],
          resolutionType: 'WALLET',
          restockItems: true,
        });

      expect(returnRes.status).toBe(200);
      expect(returnRes.body.id).toBeTypeOf('number');

      const [afterReturn] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      expect(afterReturn.currentStock).toBe(INITIAL_STOCK);
    });
  });
});
