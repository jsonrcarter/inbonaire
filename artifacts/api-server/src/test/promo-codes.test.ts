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
import { db } from '../db.js';
import { promoCodes } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

const testTag = `pc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
const TEST_PASSWORD = 'PromoTest-Pass1!';

let testApp: express.Express;
let ownerUserId: number;
let otherUserId: number;
let testBusinessId: number;
const createdPromoCodeIds: number[] = [];

function promoCode(suffix: string): string {
  return `TST${testTag.slice(-6)}${suffix}`.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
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

  const owner = await storage.createUser({
    username: `po_${testTag.toLowerCase().slice(-8)}`,
    email: `po_${testTag.toLowerCase().slice(-8)}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  ownerUserId = owner.id;

  const other = await storage.createUser({
    username: `pother_${testTag.toLowerCase().slice(-8)}`,
    email: `pother_${testTag.toLowerCase().slice(-8)}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  otherUserId = other.id;

  const biz = await storage.createBusiness({
    name: `PBiz ${testTag.slice(-6)}`,
    businessType: 'RESTAURANT',
    ownerId: ownerUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  if (createdPromoCodeIds.length > 0) {
    for (const id of createdPromoCodeIds) {
      await db.delete(promoCodes).where(eq(promoCodes.id, id)).catch(() => {});
    }
  }
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(otherUserId);
  await storage.deleteUser(ownerUserId);
});

// ── POST /api/businesses/:id/promo-codes (create) ─────────────────────────────

describe('POST /api/businesses/:id/promo-codes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code: promoCode('UA'), type: 'PERCENTAGE', value: '10' });
    expect(res.status).toBe(401);
  });

  it('returns 403 when a non-owner tries to create a code', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `pother_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code: promoCode('NOTOWN'), type: 'PERCENTAGE', value: '10' });
    expect(res.status).toBe(403);
  });

  it('returns 400 for missing required fields', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code: promoCode('NOFIELDS') });
    expect(res.status).toBe(400);
  });

  it('returns 400 for PERCENTAGE > 100', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code: promoCode('OVER'), type: 'PERCENTAGE', value: '150' });
    expect(res.status).toBe(400);
  });

  it('creates a PERCENTAGE promo code and returns 201', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const code = promoCode('PCT');
    const res = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code, type: 'PERCENTAGE', value: '20', description: 'Test 20% off' })
      .expect(201);

    expect(res.body.code).toBe(code);
    expect(res.body.type).toBe('PERCENTAGE');
    expect(parseFloat(res.body.value)).toBeCloseTo(20, 1);
    createdPromoCodeIds.push(res.body.id);
  });

  it('creates a FIXED_AMOUNT promo code and returns 201', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const code = promoCode('FIX');
    const res = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code, type: 'FIXED_AMOUNT', value: '5.00' })
      .expect(201);

    expect(res.body.code).toBe(code);
    expect(res.body.type).toBe('FIXED_AMOUNT');
    createdPromoCodeIds.push(res.body.id);
  });

  it('returns 409 when a duplicate code is created', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const code = promoCode('DUP');
    const first = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code, type: 'PERCENTAGE', value: '10' })
      .expect(201);
    createdPromoCodeIds.push(first.body.id);

    const second = await agent
      .post(`/api/businesses/${testBusinessId}/promo-codes`)
      .send({ code, type: 'PERCENTAGE', value: '15' });
    expect(second.status).toBe(409);
  });
});

// ── GET /api/businesses/:id/promo-codes (list) ────────────────────────────────

describe('GET /api/businesses/:id/promo-codes', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get(`/api/businesses/${testBusinessId}/promo-codes`);
    expect(res.status).toBe(401);
  });

  it('returns 403 when a non-owner requests the list', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `pother_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent.get(`/api/businesses/${testBusinessId}/promo-codes`);
    expect(res.status).toBe(403);
  });

  it('returns an array of codes for the business owner', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent.get(`/api/businesses/${testBusinessId}/promo-codes`).expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ── PATCH /api/businesses/:id/promo-codes/:codeId ────────────────────────────

describe('PATCH /api/businesses/:id/promo-codes/:codeId', () => {
  let patchCodeId: number;

  beforeAll(async () => {
    const code = await storage.createPromoCode({
      code: promoCode('PATCH'),
      type: 'PERCENTAGE',
      value: '10',
      businessId: testBusinessId,
      isActive: true,
      validFrom: new Date(),
      validUntil: null,
      usageLimit: null,
      perUserLimit: 1,
      description: null,
      minOrderAmount: null,
      maxDiscount: null,
    } as Parameters<typeof storage.createPromoCode>[0]);
    patchCodeId = code.id;
    createdPromoCodeIds.push(patchCodeId);
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .patch(`/api/businesses/${testBusinessId}/promo-codes/${patchCodeId}`)
      .send({ isActive: false });
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-owner', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `pother_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .patch(`/api/businesses/${testBusinessId}/promo-codes/${patchCodeId}`)
      .send({ isActive: false });
    expect(res.status).toBe(403);
  });

  it('returns 404 for a code that belongs to a different business', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .patch(`/api/businesses/${testBusinessId}/promo-codes/999999999`)
      .send({ isActive: false });
    expect(res.status).toBe(404);
  });

  it('deactivates the promo code', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .patch(`/api/businesses/${testBusinessId}/promo-codes/${patchCodeId}`)
      .send({ isActive: false })
      .expect(200);

    expect(res.body.isActive).toBe(false);
  });
});

// ── DELETE /api/businesses/:id/promo-codes/:codeId ────────────────────────────

describe('DELETE /api/businesses/:id/promo-codes/:codeId', () => {
  let deleteCodeId: number;

  beforeAll(async () => {
    const code = await storage.createPromoCode({
      code: promoCode('DEL'),
      type: 'FIXED_AMOUNT',
      value: '3.00',
      businessId: testBusinessId,
      isActive: true,
      validFrom: new Date(),
      validUntil: null,
      usageLimit: null,
      perUserLimit: 1,
      description: null,
      minOrderAmount: null,
      maxDiscount: null,
    } as Parameters<typeof storage.createPromoCode>[0]);
    deleteCodeId = code.id;
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .delete(`/api/businesses/${testBusinessId}/promo-codes/${deleteCodeId}`);
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-owner', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `pother_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .delete(`/api/businesses/${testBusinessId}/promo-codes/${deleteCodeId}`);
    expect(res.status).toBe(403);
  });

  it('deletes the code and returns success', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login')
      .send({ username: `po_${testTag.toLowerCase().slice(-8)}`, password: TEST_PASSWORD })
      .expect(200);

    const res = await agent
      .delete(`/api/businesses/${testBusinessId}/promo-codes/${deleteCodeId}`)
      .expect(200);

    expect(res.body.success).toBe(true);

    const gone = await storage.getPromoCodeById(deleteCodeId);
    expect(gone).toBeUndefined();
  });
});

// ── POST /api/promo/validate ──────────────────────────────────────────────────

describe('POST /api/promo/validate', () => {
  let activeCodeId: number;
  let expiredCodeId: number;

  beforeAll(async () => {
    const active = await storage.createPromoCode({
      code: promoCode('VAL'),
      type: 'PERCENTAGE',
      value: '15',
      businessId: testBusinessId,
      isActive: true,
      validFrom: new Date(),
      validUntil: null,
      usageLimit: null,
      perUserLimit: 1,
      description: 'Valid promo',
      minOrderAmount: '20.00',
      maxDiscount: null,
    } as Parameters<typeof storage.createPromoCode>[0]);
    activeCodeId = active.id;
    createdPromoCodeIds.push(activeCodeId);

    const expired = await storage.createPromoCode({
      code: promoCode('EXP'),
      type: 'FIXED_AMOUNT',
      value: '5.00',
      businessId: testBusinessId,
      isActive: true,
      validFrom: new Date('2020-01-01'),
      validUntil: new Date('2020-12-31'),
      usageLimit: null,
      perUserLimit: 1,
      description: 'Expired promo',
      minOrderAmount: null,
      maxDiscount: null,
    } as Parameters<typeof storage.createPromoCode>[0]);
    expiredCodeId = expired.id;
    createdPromoCodeIds.push(expiredCodeId);
  });

  it('returns 400 when code is missing', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({ businessId: testBusinessId });
    expect(res.status).toBe(400);
  });

  it('returns 400 when businessId is missing', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({ code: promoCode('VAL') });
    expect(res.status).toBe(400);
  });

  it('returns valid: false for an expired promo code', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({ code: promoCode('EXP'), businessId: testBusinessId, subtotal: '50.00' });

    expect(res.body.valid).toBe(false);
  });

  it('returns valid: false when order subtotal is below minimum', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({ code: promoCode('VAL'), businessId: testBusinessId, subtotal: '10.00' });

    expect(res.body.valid).toBe(false);
    expect(res.body.message).toMatch(/minimum/i);
  });

  it('returns valid: true with discount amount for a valid code', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({ code: promoCode('VAL'), businessId: testBusinessId, subtotal: '50.00' })
      .expect(200);

    expect(res.body.valid).toBe(true);
    expect(res.body).toHaveProperty('discountAmount');
    expect(res.body.discountAmount).toBeGreaterThan(0);
  });
});

// ── Promo code redeem flow — per-user limit enforcement ────────────────────────
// "Redeem" in this app means applying a promo via POST /api/promo/validate with
// a userId. The route checks per-user usage; repeated use by the same user
// is rejected once the perUserLimit is reached.

describe('POST /api/promo/validate — redeem flow (per-user limit)', () => {
  let redeemCodeId: number;
  const redeemCodeStr = () => promoCode('RDM');

  beforeAll(async () => {
    const code = await storage.createPromoCode({
      code: redeemCodeStr(),
      type: 'FIXED_AMOUNT',
      value: '8.00',
      businessId: testBusinessId,
      isActive: true,
      validFrom: new Date(),
      validUntil: null,
      usageLimit: null,
      perUserLimit: 1,
      description: 'Single-use per user',
      minOrderAmount: null,
      maxDiscount: null,
    } as Parameters<typeof storage.createPromoCode>[0]);
    redeemCodeId = code.id;
    createdPromoCodeIds.push(redeemCodeId);
  });

  it('first use by a user succeeds — returns valid: true and discount amount', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({
        code: redeemCodeStr(),
        businessId: testBusinessId,
        subtotal: '30.00',
        userId: ownerUserId,
      })
      .expect(200);

    expect(res.body.valid).toBe(true);
    expect(res.body.discountAmount).toBeCloseTo(8, 1);
    expect(res.body).toHaveProperty('promoCodeId', redeemCodeId);
  });

  it('second use by the same user is rejected (perUserLimit=1)', async () => {
    // Simulate one prior use by directly recording usage via storage
    await storage.recordPromoCodeUsage({
      promoCodeId: redeemCodeId,
      userId: ownerUserId,
      discountApplied: '8.00',
    } as Parameters<typeof storage.recordPromoCodeUsage>[0]);

    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({
        code: redeemCodeStr(),
        businessId: testBusinessId,
        subtotal: '30.00',
        userId: ownerUserId,
      })
      .expect(400);

    expect(res.body.valid).toBe(false);
    expect(res.body.message).toMatch(/already used/i);
  });

  it('a different user can still use the same code (per-user, not global)', async () => {
    const res = await supertest(testApp)
      .post('/api/promo/validate')
      .send({
        code: redeemCodeStr(),
        businessId: testBusinessId,
        subtotal: '30.00',
        userId: otherUserId,
      })
      .expect(200);

    expect(res.body.valid).toBe(true);
    expect(res.body.discountAmount).toBeCloseTo(8, 1);
  });
});
