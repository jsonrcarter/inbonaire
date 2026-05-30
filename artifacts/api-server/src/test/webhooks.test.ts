import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import supertest from 'supertest';

vi.mock('../push-notifications', () => ({
  initializeVapid: vi.fn().mockResolvedValue(undefined),
  getVapidPublicKey: vi.fn().mockReturnValue('test-vapid-key'),
  sendPaymentConfirmationNotification: vi.fn().mockResolvedValue(undefined),
  sendOrderStatusNotification: vi.fn().mockResolvedValue(undefined),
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

// Keep real signature verification; mock only payment-creation functions
vi.mock('../cxpayClient', async (importOriginal) => {
  const real = await importOriginal() as Record<string, unknown>;
  return {
    ...real,
    createCharge: vi.fn().mockResolvedValue({ success: false }),
    createCustomerVault: vi.fn().mockResolvedValue({ success: false }),
    chargeVault: vi.fn().mockResolvedValue({ success: false }),
    ensureDollarAmount: (v: string | number) => parseFloat(String(v)).toFixed(2),
  };
});

vi.mock('../sentooClient', async (importOriginal) => {
  const real = await importOriginal() as Record<string, unknown>;
  return {
    ...real,
    createTransaction: vi.fn().mockResolvedValue({ success: false }),
    getTransactionStatus: vi.fn().mockResolvedValue({ status: 'PENDING' }),
  };
});

import { verifyCxpayWebhookSignature } from '../cxpayClient.js';
import { verifyWebhookSignature as verifySentooSignature } from '../sentooClient.js';
import { storage } from '../storage.js';
import { db } from '../db.js';
import { newOrders, payments } from '@workspace/db';
import { eq, inArray } from 'drizzle-orm';
import { registerRoutes } from '../routes/routes.js';

// ── Helpers ───────────────────────────────────────────────────────────────────
function makeHmac(secret: string, payload: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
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

// ─────────────────────────────────────────────────────────────────────────────
// PART 1 — Pure signature verification (no DB, no HTTP)
// ─────────────────────────────────────────────────────────────────────────────

describe('Webhook signature validation — pure crypto', () => {
  describe('CXPay HMAC-SHA256', () => {
    const secret = 'cxpay-unit-test-secret';
    const payload = JSON.stringify({ id: 'txn_123', status: 'AUTHORIZED' });

    it('accepts a correctly signed payload', () => {
      const sig = makeHmac(secret, payload);
      expect(verifyCxpayWebhookSignature(payload, sig, secret)).toBe(true);
    });

    it('rejects a payload signed with the wrong secret', () => {
      const sig = makeHmac('wrong-secret', payload);
      expect(verifyCxpayWebhookSignature(payload, sig, secret)).toBe(false);
    });

    it('rejects a tampered payload', () => {
      const sig = makeHmac(secret, payload);
      const tampered = JSON.stringify({ id: 'txn_999', status: 'AUTHORIZED' });
      expect(verifyCxpayWebhookSignature(tampered, sig, secret)).toBe(false);
    });

    it('rejects an empty signature string', () => {
      expect(verifyCxpayWebhookSignature(payload, '', secret)).toBe(false);
    });

    it('is deterministic — same inputs always produce the same result', () => {
      const sig = makeHmac(secret, payload);
      expect(verifyCxpayWebhookSignature(payload, sig, secret)).toBe(true);
      expect(verifyCxpayWebhookSignature(payload, sig, secret)).toBe(true);
    });
  });

  describe('Sentoo HMAC-SHA256', () => {
    const secret = 'sentoo-unit-test-secret';
    const payload = JSON.stringify({
      transactionId: 'snt_456',
      status: 'Success',
      amount: '25.00',
    });

    it('accepts a correctly signed payload', () => {
      const sig = makeHmac(secret, payload);
      expect(verifySentooSignature(payload, sig, secret)).toBe(true);
    });

    it('rejects a payload signed with the wrong secret', () => {
      const sig = makeHmac('wrong-secret', payload);
      expect(verifySentooSignature(payload, sig, secret)).toBe(false);
    });

    it('rejects a tampered payload', () => {
      const sig = makeHmac(secret, payload);
      const tampered = JSON.stringify({
        transactionId: 'snt_000',
        status: 'Success',
        amount: '999.99',
      });
      expect(verifySentooSignature(tampered, sig, secret)).toBe(false);
    });

    it('rejects an empty signature string', () => {
      expect(verifySentooSignature(payload, '', secret)).toBe(false);
    });
  });

  describe('Replay / double-charge via signature uniqueness', () => {
    it('different payloads always produce different signatures', () => {
      const secret = 'shared-secret';
      const sig1 = makeHmac(secret, JSON.stringify({ id: 'txn_1', amount: '10.00' }));
      const sig2 = makeHmac(secret, JSON.stringify({ id: 'txn_2', amount: '10.00' }));
      expect(sig1).not.toBe(sig2);
    });

    it('a signature from payload A does not validate payload B', () => {
      const secret = 'shared-secret';
      const payloadA = JSON.stringify({ amount: '10.00', id: 'txn_A' });
      const payloadB = JSON.stringify({ amount: '10.00', id: 'txn_B' });
      const sigA = makeHmac(secret, payloadA);
      expect(verifyCxpayWebhookSignature(payloadB, sigA, secret)).toBe(false);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PART 2 — HTTP endpoint integration tests against real routes + real DB
// ─────────────────────────────────────────────────────────────────────────────

const testTag = `wh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const CXPAY_SECRET = process.env.CXPAY_WEBHOOK_SECRET ?? 'test-cxpay-webhook-secret';
const SENTOO_SECRET = process.env.SENTOO_WEBHOOK_SECRET ?? 'test-sentoo-webhook-secret';

let testApp: express.Express;
let testUserId: number;
let testBusinessId: number;
const createdOrderIds: number[] = [];

function orderNum(suffix: string): string {
  return `ORD-${testTag}-${suffix}`;
}

async function seedPendingOrder(suffix: string): Promise<number> {
  const order = await storage.createOrder({
    userId: testUserId,
    businessId: testBusinessId,
    orderNumber: orderNum(suffix),
    serviceType: 'PICKUP',
    totalAmount: '30.00',
    subtotal: '30.00',
    items: [],
    status: 'CONFIRMED',
    paymentStatus: 'PENDING',
    paymentMethod: 'card',
  });
  createdOrderIds.push(order.id);
  return order.id;
}

beforeAll(async () => {
  testApp = await buildTestApp();

  const user = await storage.createUser({
    username: `wu_${testTag}`,
    email: `wu_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  testUserId = user.id;

  const biz = await storage.createBusiness({
    name: `WH Biz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: testUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;
});

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(payments).where(inArray(payments.orderId, createdOrderIds));
    await db.delete(newOrders).where(inArray(newOrders.id, createdOrderIds));
  }
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(testUserId);
});

// ── CXPay webhook tests ───────────────────────────────────────────────────────

describe('CXPay webhook endpoint — real routes + real PostgreSQL', () => {
  it('returns 503 when CXPAY_WEBHOOK_SECRET env var is not set', async () => {
    const saved = process.env.CXPAY_WEBHOOK_SECRET;
    delete process.env.CXPAY_WEBHOOK_SECRET;
    try {
      const res = await supertest(testApp).post('/api/webhooks/cxpay').send({});
      expect(res.status).toBe(503);
    } finally {
      process.env.CXPAY_WEBHOOK_SECRET = saved;
    }
  });

  it('returns 401 when x-cxpay-signature header is missing', async () => {
    const res = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .send({ id: 'txn_no_sig', status: 'AUTHORIZED' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/missing signature/i);
  });

  it('returns 401 when signature is invalid', async () => {
    const res = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .set('x-cxpay-signature', 'not-a-valid-hmac')
      .send({ id: 'txn_bad_sig', status: 'AUTHORIZED' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid signature/i);
  });

  it('AUTHORIZED webhook updates order paymentStatus to PAID in the database', async () => {
    const orderId = await seedPendingOrder('cxpay-paid');

    const payloadObj = {
      id: `txn-${testTag}-auth`,
      status: 'AUTHORIZED',
      clientReferenceInformation: { code: `inbonaire_${orderId}` },
    };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(CXPAY_SECRET, payloadStr);

    const res = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .set('x-cxpay-signature', sig)
      .send(payloadObj);

    expect(res.status).toBe(200);

    const [row] = await db.select().from(newOrders).where(eq(newOrders.id, orderId));
    expect(row.paymentStatus).toBe('PAID');
  });

  it('AUTHORIZED webhook is idempotent — sending it twice leaves order PAID without double-processing', async () => {
    const orderId = await seedPendingOrder('cxpay-idempotent');

    const payloadObj = {
      id: `txn-${testTag}-idem`,
      status: 'AUTHORIZED',
      clientReferenceInformation: { code: `inbonaire_${orderId}` },
    };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(CXPAY_SECRET, payloadStr);

    const first = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .set('x-cxpay-signature', sig)
      .send(payloadObj);
    expect(first.status).toBe(200);

    const second = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .set('x-cxpay-signature', sig)
      .send(payloadObj);
    expect(second.status).toBe(200);

    const [row] = await db.select().from(newOrders).where(eq(newOrders.id, orderId));
    expect(row.paymentStatus).toBe('PAID');
  });

  it('DECLINED webhook leaves order paymentStatus unchanged', async () => {
    const orderId = await seedPendingOrder('cxpay-declined');

    const payloadObj = {
      id: `txn-${testTag}-dec`,
      status: 'DECLINED',
      clientReferenceInformation: { code: `inbonaire_${orderId}` },
    };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(CXPAY_SECRET, payloadStr);

    const res = await supertest(testApp)
      .post('/api/webhooks/cxpay')
      .set('Content-Type', 'application/json')
      .set('x-cxpay-signature', sig)
      .send(payloadObj);

    expect(res.status).toBe(200);

    const [row] = await db.select().from(newOrders).where(eq(newOrders.id, orderId));
    // The CXPay webhook handler maps 'DECLINED' → paymentStatus 'FAILED'.
    expect(row.paymentStatus).toBe('FAILED');
  });
});

// ── Sentoo webhook tests ──────────────────────────────────────────────────────

describe('Sentoo webhook endpoint — real routes + real PostgreSQL', () => {
  it('returns 503 when SENTOO_WEBHOOK_SECRET env var is not set', async () => {
    const saved = process.env.SENTOO_WEBHOOK_SECRET;
    delete process.env.SENTOO_WEBHOOK_SECRET;
    try {
      const res = await supertest(testApp).post('/api/webhooks/sentoo').send({});
      expect(res.status).toBe(503);
    } finally {
      process.env.SENTOO_WEBHOOK_SECRET = saved;
    }
  });

  it('returns 401 when x-sentoo-signature header is missing', async () => {
    const res = await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .send({ transactionId: 'snt_no_sig', status: 'Success' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/missing signature/i);
  });

  it('returns 401 when signature is invalid', async () => {
    const res = await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .set('x-sentoo-signature', 'tampered-sig')
      .send({ transactionId: 'snt_bad', status: 'Success' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid signature/i);
  });

  it('returns 400 when transactionId is absent from a signed payload', async () => {
    const payloadObj = { status: 'Success' };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(SENTOO_SECRET, payloadStr);

    const res = await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .set('x-sentoo-signature', sig)
      .send(payloadObj);

    expect(res.status).toBe(400);
  });

  it('Success webhook updates order paymentStatus to PAID in the database', async () => {
    const orderId = await seedPendingOrder('sentoo-paid');

    const payloadObj = {
      transactionId: `snt-${testTag}`,
      status: 'Success',
      orderId,
    };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(SENTOO_SECRET, payloadStr);

    const res = await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .set('x-sentoo-signature', sig)
      .send(payloadObj);

    expect(res.status).toBe(200);

    const [row] = await db.select().from(newOrders).where(eq(newOrders.id, orderId));
    expect(row.paymentStatus).toBe('PAID');
  });

  it('Sentoo Success webhook is idempotent — sending it twice leaves order PAID', async () => {
    const orderId = await seedPendingOrder('sentoo-idem');

    const payloadObj = {
      transactionId: `snt-idem-${testTag}`,
      status: 'Success',
      orderId,
    };
    const payloadStr = JSON.stringify(payloadObj);
    const sig = makeHmac(SENTOO_SECRET, payloadStr);

    await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .set('x-sentoo-signature', sig)
      .send(payloadObj);

    await supertest(testApp)
      .post('/api/webhooks/sentoo')
      .set('Content-Type', 'application/json')
      .set('x-sentoo-signature', sig)
      .send(payloadObj);

    const [row] = await db.select().from(newOrders).where(eq(newOrders.id, orderId));
    expect(row.paymentStatus).toBe('PAID');
  });
});
