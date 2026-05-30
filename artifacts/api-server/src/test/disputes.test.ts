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
  sendBookingConfirmationEmail: vi.fn().mockResolvedValue(true),
  sendPayoutSettlementEmail: vi.fn().mockResolvedValue(true),
}));

vi.mock('../firebase', () => ({
  initializeFirebase: vi.fn(),
  verifyFirebaseToken: vi.fn().mockResolvedValue(null),
  deleteFirebaseStorageFile: vi.fn().mockResolvedValue(undefined),
  uploadToFirebaseStorage: vi.fn().mockResolvedValue(''),
  isFirebaseStorageAvailable: vi.fn().mockReturnValue(false),
  probeFirebaseStorage: vi.fn().mockResolvedValue(false),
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
    getSubscriptionDetails() { return Promise.resolve({ status: 'active', subscriptionType: 'BUSINESS_ACCOUNT' }); }
    createSubscription() { return Promise.resolve({ status: 'active' }); }
    cancelSubscription() { return Promise.resolve(); }
    upgradeSubscription() { return Promise.resolve({ status: 'active' }); }
    checkFreeTrial() { return Promise.resolve(false); }
    joinHappyHourClub() { return Promise.resolve(); }
    cancelHappyHourClub() { return Promise.resolve(); }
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
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

const testTag = `dis_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'DisTest-Pass1!';

let testApp: express.Express;
let consumerUserId: number;
let adminUserId: number;
let testBusinessId: number;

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

  const consumer = await storage.createUser({
    username: `dc_${testTag}`,
    email: `dc_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  consumerUserId = consumer.id;

  const admin = await storage.createUser({
    username: `da_${testTag}`,
    email: `da_${testTag}@test.invalid`,
    role: 'SUPERADMIN',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  adminUserId = admin.id;

  const biz = await storage.createBusiness({
    name: `DBiz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: consumerUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(consumerUserId);
  await storage.deleteUser(adminUserId);
});

// ── POST /api/disputes (consumer-facing) ─────────────────────────────────────

describe('POST /api/disputes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/disputes')
      .send({ type: 'PRODUCT_ISSUE', subject: 'Bad item', description: 'Missing sauce' });
    expect(res.status).toBe(401);
  });

  it('creates a dispute and returns 201 with an id', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/disputes')
      .send({
        type: 'ORDER_ISSUE',
        subject: `Test dispute ${testTag}`,
        description: 'The item was incorrect',
        businessId: testBusinessId,
      })
      .expect(201);

    expect(res.body).toHaveProperty('id');
    expect(typeof res.body.id).toBe('number');
  });

  it('creates a dispute without a businessId (platform-level)', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/disputes')
      .send({
        type: 'PAYMENT_DISPUTE',
        subject: `Platform dispute ${testTag}`,
        description: 'Charged incorrectly',
      })
      .expect(201);

    expect(res.body).toHaveProperty('id');
    expect(res.body.type).toBe('PAYMENT_DISPUTE');
  });
});

// ── POST /api/wallet/disputes (wallet-specific) ───────────────────────────────

describe('POST /api/wallet/disputes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/wallet/disputes')
      .send({ transactionId: 'txn_123', reason: 'Duplicate charge' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when transactionId is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/disputes')
      .send({ reason: 'Duplicate charge' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/transaction id.*reason are required/i);
  });

  it('returns 400 when reason is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/disputes')
      .send({ transactionId: 'txn_abc' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/transaction id.*reason are required/i);
  });

  it('returns 5xx when server encounters an internal error (route missing required userName/userEmail)', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/disputes')
      .send({ transactionId: `txn_${testTag}`, reason: 'Unauthorized charge', description: 'I did not make this payment' });

    expect(res.status).toBeGreaterThanOrEqual(500);
  });
});

// ── GET /api/wallet/disputes ──────────────────────────────────────────────────

describe('GET /api/wallet/disputes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get('/api/wallet/disputes');
    expect(res.status).toBe(401);
  });

  it('returns an array of disputes for the authenticated user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/wallet/disputes').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ── Admin dispute management ──────────────────────────────────────────────────

describe('GET /api/admin/disputes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get('/api/admin/disputes');
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/disputes');
    expect(res.status).toBe(403);
  });

  it('returns dispute list for SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `da_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/disputes').expect(200);
    expect(Array.isArray(res.body.disputes)).toBe(true);
    expect(typeof res.body.total).toBe('number');
  });
});

describe('POST /api/admin/disputes/:id/resolve', () => {
  let disputeId: number;

  beforeAll(async () => {
    const d = await storage.createDispute({
      userId: consumerUserId,
      businessId: null,
      orderId: null,
      type: 'PAYMENT_DISPUTE',
      priority: 'MEDIUM',
      subject: `Resolve test ${testTag}`,
      description: 'Test dispute for resolution',
    });
    disputeId = d.id;
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post(`/api/admin/disputes/${disputeId}/resolve`)
      .send({ resolution: 'Refund issued' });
    expect(res.status).toBe(401);
  });

  it('returns 403 for a regular consumer', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/admin/disputes/${disputeId}/resolve`)
      .send({ resolution: 'Refund issued' });
    expect(res.status).toBe(403);
  });

  it('resolves the dispute for SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `da_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/admin/disputes/${disputeId}/resolve`)
      .send({ resolution: 'Refund issued', refundAmount: 0 })
      .expect(200);

    expect(res.body).toHaveProperty('id');
  });
});

describe('PATCH /api/admin/disputes/:id', () => {
  let patchDisputeId: number;

  beforeAll(async () => {
    const d = await storage.createDispute({
      userId: consumerUserId,
      businessId: null,
      orderId: null,
      type: 'ORDER_ISSUE',
      priority: 'LOW',
      subject: `Patch test ${testTag}`,
      description: 'Test dispute for patching',
    });
    patchDisputeId = d.id;
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .patch(`/api/admin/disputes/${patchDisputeId}`)
      .send({ priority: 'HIGH' });
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `dc_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .patch(`/api/admin/disputes/${patchDisputeId}`)
      .send({ priority: 'HIGH' });
    expect(res.status).toBe(403);
  });

  it('updates the dispute priority for SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `da_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .patch(`/api/admin/disputes/${patchDisputeId}`)
      .send({ priority: 'HIGH' })
      .expect(200);

    expect(res.body).toHaveProperty('id');
  });
});
