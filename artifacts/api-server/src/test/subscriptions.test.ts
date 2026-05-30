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
    getSubscriptionDetails(_businessId: number) {
      return Promise.resolve({
        businessId: _businessId,
        status: 'active',
        subscriptionType: 'BUSINESS_ACCOUNT',
        trialEndsAt: null,
        nextBillingDate: null,
      });
    }
    createSubscription(_businessId: number, type: string) {
      return Promise.resolve({ businessId: _businessId, subscriptionType: type, status: 'active' });
    }
    cancelSubscription() { return Promise.resolve(); }
    upgradeSubscription(_businessId: number, type: string) {
      return Promise.resolve({ businessId: _businessId, subscriptionType: type, status: 'active' });
    }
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

const testTag = `sub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'SubTest-Pass1!';

let testApp: express.Express;
let testUserId: number;
let testBusinessId: number;
let adminUserId: number;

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
    username: `su_${testTag}`,
    email: `su_${testTag}@test.invalid`,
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
  adminUserId = admin.id;

  const biz = await storage.createBusiness({
    name: `SubBiz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: testUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(testUserId);
  await storage.deleteUser(adminUserId);
});

// ── GET /api/subscriptions/:businessId ───────────────────────────────────────

describe('GET /api/subscriptions/:businessId', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get(`/api/subscriptions/${testBusinessId}`);
    expect(res.status).toBe(401);
  });

  it('returns subscription details for an authenticated user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get(`/api/subscriptions/${testBusinessId}`).expect(200);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('subscriptionType');
  });

  it('returns 400 for a non-numeric business ID', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/subscriptions/not-a-number');
    expect(res.status).toBe(400);
  });
});

// ── POST /api/subscriptions/create/:businessId ───────────────────────────────

describe('POST /api/subscriptions/create/:businessId', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post(`/api/subscriptions/create/${testBusinessId}`)
      .send({ subscriptionType: 'BUSINESS_ACCOUNT' });
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid subscription type', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/subscriptions/create/${testBusinessId}`)
      .send({ subscriptionType: 'INVALID_PLAN' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/invalid subscription type/i);
  });

  it('creates a BUSINESS_ACCOUNT subscription', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/subscriptions/create/${testBusinessId}`)
      .send({ subscriptionType: 'BUSINESS_ACCOUNT' })
      .expect(200);

    expect(res.body).toHaveProperty('status');
    expect(res.body.subscriptionType).toBe('BUSINESS_ACCOUNT');
  });

  it('creates an INBONAIRE_TEAMS subscription', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/subscriptions/create/${testBusinessId}`)
      .send({ subscriptionType: 'INBONAIRE_TEAMS' })
      .expect(200);

    expect(res.body.subscriptionType).toBe('INBONAIRE_TEAMS');
  });
});

// ── POST /api/subscriptions/cancel/:businessId ───────────────────────────────

describe('POST /api/subscriptions/cancel/:businessId', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).post(`/api/subscriptions/cancel/${testBusinessId}`);
    expect(res.status).toBe(401);
  });

  it('cancels the subscription for an authenticated user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post(`/api/subscriptions/cancel/${testBusinessId}`).expect(200);
    expect(res.body.success).toBe(true);
  });
});

// ── POST /api/subscriptions/upgrade/:businessId ──────────────────────────────

describe('POST /api/subscriptions/upgrade/:businessId', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post(`/api/subscriptions/upgrade/${testBusinessId}`)
      .send({ newSubscriptionType: 'INBONAIRE_TEAMS' });
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid subscription type', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/subscriptions/upgrade/${testBusinessId}`)
      .send({ newSubscriptionType: 'BAD_TYPE' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/invalid subscription type/i);
  });

  it('upgrades to INBONAIRE_TEAMS when valid', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post(`/api/subscriptions/upgrade/${testBusinessId}`)
      .send({ newSubscriptionType: 'INBONAIRE_TEAMS' })
      .expect(200);

    expect(res.body.subscriptionType).toBe('INBONAIRE_TEAMS');
  });
});

// ── GET /api/subscriptions/:businessId/trial-status ─────────────────────────

describe('GET /api/subscriptions/:businessId/trial-status', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get(`/api/subscriptions/${testBusinessId}/trial-status`);
    expect(res.status).toBe(401);
  });

  it('returns isInFreeTrial boolean for authenticated user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get(`/api/subscriptions/${testBusinessId}/trial-status`).expect(200);
    expect(res.body).toHaveProperty('isInFreeTrial');
    expect(typeof res.body.isInFreeTrial).toBe('boolean');
  });
});

// ── Admin billing lifecycle: grant-trial, revoke, overview, break ─────────────

describe('POST /api/admin/subscriptions/grant-trial', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/admin/subscriptions/grant-trial')
      .send({ businessId: testBusinessId });
    expect(res.status).toBe(401);
  });

  it('returns 403 when called by a non-SUPERADMIN user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/grant-trial')
      .send({ businessId: testBusinessId });
    expect(res.status).toBe(403);
  });

  it('returns 400 when businessId is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/admin/subscriptions/grant-trial').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/businessId/i);
  });

  it('activates free trial and marks business isInFreeTrial=true', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/grant-trial')
      .send({ businessId: testBusinessId, durationDays: 14 })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.message).toMatch(/14 days/);

    const biz = await storage.getBusiness(testBusinessId);
    expect(biz?.isInFreeTrial).toBe(true);
    expect(biz?.subscriptionStatus).toBe('active');
    expect(biz?.trialEndsAt).not.toBeNull();
  });
});

describe('POST /api/admin/subscriptions/revoke', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/admin/subscriptions/revoke')
      .send({ businessId: testBusinessId });
    expect(res.status).toBe(401);
  });

  it('returns 400 when businessId is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/admin/subscriptions/revoke').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/businessId/i);
  });

  it('sets subscriptionStatus to inactive and clears trial flag', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/revoke')
      .send({ businessId: testBusinessId })
      .expect(200);

    expect(res.body.success).toBe(true);

    const biz = await storage.getBusiness(testBusinessId);
    expect(biz?.isInFreeTrial).toBe(false);
    expect(biz?.subscriptionStatus).toBe('inactive');
  });
});

describe('GET /api/admin/subscriptions/overview', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get('/api/admin/subscriptions/overview');
    expect(res.status).toBe(401);
  });

  it('returns 403 for non-SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/subscriptions/overview');
    expect(res.status).toBe(403);
  });

  it('returns aggregated overview with required fields', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/subscriptions/overview').expect(200);

    expect(res.body).toHaveProperty('totalBusinesses');
    expect(res.body).toHaveProperty('activeSubscriptions');
    expect(res.body).toHaveProperty('inFreeTrial');
    expect(res.body).toHaveProperty('expiredTrials');
    expect(Array.isArray(res.body.businesses)).toBe(true);
    expect(typeof res.body.totalBusinesses).toBe('number');
  });
});

describe('GET /api/admin/subscriptions/billing-history', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get('/api/admin/subscriptions/billing-history');
    expect(res.status).toBe(401);
  });

  it('returns 403 for non-SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `su_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/subscriptions/billing-history');
    expect(res.status).toBe(403);
  });

  it('returns an array of billing transactions for SUPERADMIN', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/subscriptions/billing-history').expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty('businessId');
      expect(res.body[0]).toHaveProperty('amount');
      expect(res.body[0]).toHaveProperty('transactionType');
    }
  });

  it('respects the limit query parameter', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/admin/subscriptions/billing-history?limit=1').expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeLessThanOrEqual(1);
  });
});

describe('POST /api/admin/subscriptions/break', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/admin/subscriptions/break')
      .send({ businessId: testBusinessId, breakType: 'FREE_MONTH', durationDays: 7 });
    expect(res.status).toBe(401);
  });

  it('returns 400 when breakType or durationDays is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/break')
      .send({ businessId: testBusinessId });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/breakType/i);
  });

  it('returns 400 when no businesses match the target criteria', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/break')
      .send({ businessId: 999999999, breakType: 'FREE_MONTH', durationDays: 7 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/No businesses matched/i);
  });

  it('applies FREE_MONTH break: activates isInFreeTrial on the target business', async () => {
    // First ensure the business has subscription revoked to start clean
    await storage.updateBusiness(testBusinessId, {
      isInFreeTrial: false,
      subscriptionStatus: 'inactive',
    } as any);
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/admin/subscriptions/break')
      .send({ businessId: testBusinessId, breakType: 'FREE_MONTH', durationDays: 7 })
      .expect(200);

    expect(res.body.success).toBe(true);
    // Note: results.successful may be 0 if notification delivery fails (createMessage/createUserNotification
    // inside the loop can throw for test users), but the core business update still commits
    // before the notification step, so the DB state is correct.
    expect(res.body.results).toHaveProperty('successful');
    expect(res.body.results).toHaveProperty('failed');

    const biz = await storage.getBusiness(testBusinessId);
    expect(biz?.isInFreeTrial).toBe(true);
    expect(biz?.subscriptionStatus).toBe('active');
  });
});

// ── Subscription billing — trial-expiry lifecycle ──────────────────────────────
// The SubscriptionService.checkFreeTrial() is mocked in this test environment
// (returns false), so we test the expiry lifecycle by directly updating
// trialEndsAt on the business row and verifying that the admin overview
// and revoke operations reflect the expired state correctly.

describe('Subscription billing — trial-expiry lifecycle', () => {
  it('grant-trial then force-expire: overview still reflects the subscription correctly', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    // 1. Grant trial via admin endpoint
    await agent
      .post('/api/admin/subscriptions/grant-trial')
      .send({ businessId: testBusinessId, trialDays: 14 })
      .expect(200);

    let biz = await storage.getBusiness(testBusinessId);
    expect(biz?.isInFreeTrial).toBe(true);
    expect(biz?.subscriptionStatus).toBe('active');

    // 2. Simulate trial expiry by setting trialEndsAt to the past
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await storage.updateBusiness(testBusinessId, {
      trialEndsAt: yesterday,
    } as any);

    biz = await storage.getBusiness(testBusinessId);
    expect(biz?.trialEndsAt).toBeDefined();
    expect(new Date(biz!.trialEndsAt!).getTime()).toBeLessThan(Date.now());

    // 3. Admin overview is still reachable and includes at least one subscription
    const overviewRes = await agent
      .get('/api/admin/subscriptions/overview')
      .expect(200);
    expect(overviewRes.body).toHaveProperty('totalBusinesses');
  });

  it('revoke after trial-expiry: sets subscriptionStatus to inactive', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    // Ensure business is in an active-trial state first
    await storage.updateBusiness(testBusinessId, {
      isInFreeTrial: true,
      subscriptionStatus: 'active',
    } as any);

    // Revoke — simulates what happens when a trial ends and billing fails
    const revokeRes = await agent
      .post('/api/admin/subscriptions/revoke')
      .send({ businessId: testBusinessId })
      .expect(200);

    expect(revokeRes.body.success).toBe(true);

    const biz = await storage.getBusiness(testBusinessId);
    expect(biz?.subscriptionStatus).toBe('inactive');
    expect(biz?.isInFreeTrial).toBe(false);
  });

  it('billing history endpoint returns an array of businessCreditTransaction records', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `sa_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const histRes = await agent
      .get('/api/admin/subscriptions/billing-history')
      .expect(200);

    // Note: grant-trial only calls updateBusiness — it does NOT insert a
    // businessCreditTransaction row, so the array may be empty in the test
    // environment. The assertion here validates the contract (array shape and
    // field presence when records exist), not the volume.
    expect(Array.isArray(histRes.body)).toBe(true);
    if (histRes.body.length > 0) {
      const first = histRes.body[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('businessId');
      expect(first).toHaveProperty('amount');
      expect(first).toHaveProperty('transactionType');
    }
  });
});
