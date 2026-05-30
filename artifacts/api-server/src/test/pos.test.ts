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
import { posTransactions, products as productsTable, inventoryItems, posReturns, newOrders } from '@workspace/db';
import { eq, and } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

// ── Test-scoped seed data ────────────────────────────────────────────────────
const testTag = `pos_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'PosTest-Pass1!';

let testUserId: number;
let testBusinessId: number;
let testProductId: number;
let testApp: express.Express;
const INITIAL_STOCK = 30;

function txnNum(suffix: string): string {
  return `TXN-${testTag}-${suffix}`;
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
    username: `pu_${testTag}`,
    email: `pu_${testTag}@test.invalid`,
    role: 'SUPERADMIN',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  testUserId = user.id;

  const biz = await storage.createBusiness({
    name: `POS Biz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: testUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  const product = await storage.createProduct({
    businessId: testBusinessId,
    name: 'Coffee',
    price: '3.50',
    stockQuantity: INITIAL_STOCK,
    inStock: true,
  } as Parameters<typeof storage.createProduct>[0]);
  testProductId = product.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  await db.delete(posReturns).where(eq(posReturns.businessId, testBusinessId));
  await db.delete(newOrders).where(eq(newOrders.businessId, testBusinessId));
  await db.delete(inventoryItems).where(eq(inventoryItems.businessId, testBusinessId));
  await db.delete(posTransactions).where(eq(posTransactions.businessId, testBusinessId));
  await db.delete(productsTable).where(
    and(eq(productsTable.id, testProductId), eq(productsTable.businessId, testBusinessId)),
  );
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(testUserId);
});

// ── Helpers ───────────────────────────────────────────────────────────────────
async function seedTxn(suffix: string, overrides: Record<string, unknown> = {}) {
  return storage.createPosTransaction({
    businessId: testBusinessId,
    transactionNumber: txnNum(suffix),
    items: [{ productId: testProductId, name: 'Coffee', price: '3.50', quantity: 2 }],
    subtotal: '7.00',
    taxAmount: '0.42',
    total: '7.42',
    paymentMethod: 'CASH',
    status: 'COMPLETED',
    ...overrides,
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('POS Transactions — real PostgreSQL', () => {

  describe('createPosTransaction', () => {
    it('inserts a COMPLETED transaction and returns a DB-assigned id', async () => {
      const txn = await seedTxn('create');

      expect(txn.id).toBeTypeOf('number');
      expect(txn.status).toBe('COMPLETED');
      expect(txn.businessId).toBe(testBusinessId);

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(fromDb).toBeDefined();
      expect(fromDb.transactionNumber).toBe(txnNum('create'));
      expect(fromDb.total).toBe('7.42');
      expect(fromDb.paymentMethod).toBe('CASH');
    });

    it('getPosTransactionsByBusiness returns all transactions for the business', async () => {
      const t1 = await seedTxn('list-a');
      const t2 = await seedTxn('list-b');

      const results: Array<{ id: number }> = await storage.getPosTransactionsByBusiness(testBusinessId);
      const ids = results.map((t) => t.id);
      expect(ids).toContain(t1.id);
      expect(ids).toContain(t2.id);
    });

    it('records a CARD payment method correctly', async () => {
      const txn = await seedTxn('card-pay', { paymentMethod: 'CARD' });

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(fromDb.paymentMethod).toBe('CARD');
    });

    it('records cash-with-change correctly', async () => {
      const txn = await storage.createPosTransaction({
        businessId: testBusinessId,
        transactionNumber: txnNum('change'),
        items: [{ name: 'Coffee', price: '3.50', quantity: 1 }],
        subtotal: '3.50',
        taxAmount: '0.21',
        total: '3.71',
        paymentMethod: 'CASH',
        amountReceived: '5.00',
        changeGiven: '1.29',
        status: 'COMPLETED',
      });

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(fromDb.amountReceived).toBe('5.00');
      expect(fromDb.changeGiven).toBe('1.29');
    });
  });

  describe('updatePosTransactionStatus — refunds', () => {
    it('transitions COMPLETED → REFUNDED and persists to the database', async () => {
      const txn = await seedTxn('refund');

      const updated = await storage.updatePosTransactionStatus(txn.id, 'REFUNDED');
      expect(updated.status).toBe('REFUNDED');

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(fromDb.status).toBe('REFUNDED');
    });

    it('transitions COMPLETED → CANCELLED and persists to the database', async () => {
      const txn = await seedTxn('cancel-txn');

      await storage.updatePosTransactionStatus(txn.id, 'CANCELLED');

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(fromDb.status).toBe('CANCELLED');
    });
  });

  describe('product stock management', () => {
    it('updateProduct decrements stockQuantity and persists to DB', async () => {
      const before = await storage.getProduct(testBusinessId, testProductId);
      const prevStock: number = before?.stockQuantity ?? INITIAL_STOCK;

      const sold = 3;
      await storage.updateProduct(testProductId, { stockQuantity: prevStock - sold });

      const after = await storage.getProduct(testBusinessId, testProductId);
      expect(after?.stockQuantity).toBe(prevStock - sold);

      await storage.updateProduct(testProductId, { stockQuantity: prevStock });
    });

    it('inStock flag flips to false when stockQuantity reaches zero', async () => {
      await storage.updateProduct(testProductId, { stockQuantity: 0, inStock: false });

      const fromDb = await storage.getProduct(testBusinessId, testProductId);
      expect(fromDb?.stockQuantity).toBe(0);
      expect(fromDb?.inStock).toBe(false);

      await storage.updateProduct(testProductId, { stockQuantity: INITIAL_STOCK, inStock: true });
    });
  });

  describe('POST /api/business/:businessId/pos-returns — real route with DB assertions', () => {
    it('restocks inventoryItem.currentStock for a non-damaged item via the real route', async () => {
      const INV_INITIAL = 5;
      const ORDER_QTY = 3;
      const RETURN_QTY = 2;

      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `RetInv-${testTag}`,
        currentStock: INV_INITIAL,
      }).returning();

      const [origOrder] = await db.insert(newOrders).values({
        userId: testUserId,
        businessId: testBusinessId,
        orderNumber: `ORD-RET-${testTag}`,
        status: 'COMPLETED' as const,
        serviceType: 'PICKUP' as const,
        totalAmount: '10.50',
        subtotal: '10.50',
        taxAmount: '0',
        deliveryFee: '0',
        transactionFee: '0',
        tipAmount: '0',
        paymentStatus: 'PAID' as const,
        paymentMethod: 'cash',
        items: [{ inventoryItemId: invItem.id, name: 'Widget', price: '3.50', quantity: ORDER_QTY }],
      }).returning();

      const agent = supertest.agent(testApp);
      await agent
        .post('/api/login')
        .send({ username: `pu_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      const res = await agent
        .post(`/api/business/${testBusinessId}/pos-returns`)
        .send({
          originalOrderId: origOrder.id,
          items: [{ inventoryItemId: invItem.id, name: 'Widget', quantity: RETURN_QTY }],
          resolutionType: 'WALLET',
          restockItems: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBeTypeOf('number');

      const [after] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      expect(after.currentStock).toBe(INV_INITIAL + RETURN_QTY);

      const returns = await db.select().from(posReturns).where(eq(posReturns.originalOrderId, origOrder.id));
      expect(returns).toHaveLength(1);
      expect(parseFloat(returns[0].refundAmount)).toBeCloseTo(RETURN_QTY * 3.50, 2);
    });

    it('does NOT restock when isDamaged is true on the returned item', async () => {
      const INV_INITIAL = 8;

      const [invItem] = await db.insert(inventoryItems).values({
        businessId: testBusinessId,
        name: `RetInvDmg-${testTag}`,
        currentStock: INV_INITIAL,
      }).returning();

      const [origOrder] = await db.insert(newOrders).values({
        userId: testUserId,
        businessId: testBusinessId,
        orderNumber: `ORD-DMG-${testTag}`,
        status: 'COMPLETED' as const,
        serviceType: 'PICKUP' as const,
        totalAmount: '3.50',
        subtotal: '3.50',
        taxAmount: '0',
        deliveryFee: '0',
        transactionFee: '0',
        tipAmount: '0',
        paymentStatus: 'PAID' as const,
        paymentMethod: 'cash',
        items: [{ inventoryItemId: invItem.id, name: 'Widget', price: '3.50', quantity: 1 }],
      }).returning();

      const agent = supertest.agent(testApp);
      await agent
        .post('/api/login')
        .send({ username: `pu_${testTag}`, password: TEST_PASSWORD })
        .expect(200);

      const res = await agent
        .post(`/api/business/${testBusinessId}/pos-returns`)
        .send({
          originalOrderId: origOrder.id,
          items: [{ inventoryItemId: invItem.id, name: 'Widget', quantity: 1, isDamaged: true }],
          resolutionType: 'WALLET',
          restockItems: false,
        });

      expect(res.status).toBe(200);

      const [after] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, invItem.id));
      expect(after.currentStock).toBe(INV_INITIAL);
    });

    it('returns 401 when caller is not authenticated', async () => {
      const res = await supertest(testApp)
        .post(`/api/business/${testBusinessId}/pos-returns`)
        .send({ originalOrderId: 1, items: [{ inventoryItemId: 1, name: 'x', quantity: 1 }] });

      expect(res.status).toBe(401);
    });
  });

  describe('discount calculation via POS transaction total', () => {
    it('records a discounted total correctly (10% off)', async () => {
      const subtotal = 10.0;
      const discounted = subtotal * 0.9;
      const tax = parseFloat((discounted * 0.06).toFixed(2));
      const total = parseFloat((discounted + tax).toFixed(2));

      const txn = await storage.createPosTransaction({
        businessId: testBusinessId,
        transactionNumber: txnNum('discount-pct'),
        items: [{ name: 'Widget', price: '10.00', quantity: 1 }],
        subtotal: discounted.toFixed(2),
        taxAmount: tax.toFixed(2),
        total: total.toFixed(2),
        paymentMethod: 'CASH',
        notes: '10% discount applied',
        status: 'COMPLETED',
      });

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(parseFloat(fromDb.subtotal)).toBeCloseTo(9.0, 2);
      expect(parseFloat(fromDb.total)).toBeLessThan(subtotal);
    });

    it('records a fixed-amount discount correctly ($5 off $20)', async () => {
      const subtotal = 20.0;
      const discountAmt = 5.0;
      const afterDiscount = subtotal - discountAmt;
      const tax = parseFloat((afterDiscount * 0.06).toFixed(2));
      const total = parseFloat((afterDiscount + tax).toFixed(2));

      const txn = await storage.createPosTransaction({
        businessId: testBusinessId,
        transactionNumber: txnNum('discount-fixed'),
        items: [{ name: 'Widget', price: '20.00', quantity: 1 }],
        subtotal: afterDiscount.toFixed(2),
        taxAmount: tax.toFixed(2),
        total: total.toFixed(2),
        paymentMethod: 'CASH',
        notes: '$5 fixed discount',
        status: 'COMPLETED',
      });

      const fromDb = await storage.getPosTransaction(txn.id);
      expect(parseFloat(fromDb.subtotal)).toBeCloseTo(15.0, 2);
    });
  });
});
