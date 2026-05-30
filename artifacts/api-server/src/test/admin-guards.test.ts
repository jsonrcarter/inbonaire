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
import { users } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

// ─────────────────────────────────────────────────────────────────────────────
const testTag = `ag_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'AdminGuard-Pass1!';

let testApp: express.Express;
let customerUserId: number;
let adminUserId: number;
let testBusinessId: number;

async function buildTestApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);
  return app;
}

beforeAll(async () => {
  testApp = await buildTestApp();
  const hashed = await hashPassword(TEST_PASSWORD);

  const customer = await storage.createUser({
    username: `cust_${testTag}`,
    email: `cust_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  customerUserId = customer.id;

  const admin = await storage.createUser({
    username: `admin_${testTag}`,
    email: `admin_${testTag}@test.invalid`,
    role: 'SUPERADMIN',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  adminUserId = admin.id;

  const biz = await storage.createBusiness({
    name: `AG Biz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: adminUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;
});

afterAll(async () => {
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(adminUserId);
  await storage.deleteUser(customerUserId);
});

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
async function loginAs(username: string): Promise<ReturnType<typeof supertest.agent>> {
  const agent = supertest.agent(testApp);
  await agent
    .post('/api/login')
    .send({ username, password: TEST_PASSWORD })
    .expect(200);
  return agent;
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('Admin RBAC guards — real routes + real PostgreSQL', () => {

  // ── Auth lifecycle ─────────────────────────────────────────────────────────

  describe('Auth lifecycle via real registerRoutes + real DB', () => {
    it('POST /api/login with valid credentials returns 200 and user in body', async () => {
      const res = await supertest(testApp)
        .post('/api/login')
        .send({ username: `admin_${testTag}`, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.username).toBe(`admin_${testTag}`);
      expect(res.body.role).toBe('SUPERADMIN');
    });

    it('POST /api/login with wrong password returns 401', async () => {
      const res = await supertest(testApp)
        .post('/api/login')
        .send({ username: `admin_${testTag}`, password: 'wrong-password' });

      expect(res.status).toBe(401);
    });

    it('POST /api/login with unknown username returns 401', async () => {
      const res = await supertest(testApp)
        .post('/api/login')
        .send({ username: 'no-such-user', password: TEST_PASSWORD });

      expect(res.status).toBe(401);
    });

    it('GET /api/user returns 401 before login', async () => {
      const res = await supertest(testApp).get('/api/user');
      expect(res.status).toBe(401);
    });

    it('GET /api/user returns the logged-in user after login, verified against DB', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      const res = await agent.get('/api/user');
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(customerUserId);
      expect(res.body.role).toBe('CUSTOMER');

      const fromDb = await storage.getUser(customerUserId);
      expect(fromDb?.id).toBe(customerUserId);
      expect(fromDb?.role).toBe('CUSTOMER');
    });

    it('POST /api/logout clears the session — GET /api/user returns 401 after', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/user')).status).toBe(200);

      await agent.post('/api/logout').expect(200);

      const after = await agent.get('/api/user');
      expect(after.status).toBe(401);
    });

    it('POST /api/register with a unique username+email creates a user in the DB (201)', async () => {
      const unique = `reg_${testTag}`;
      const res = await supertest(testApp)
        .post('/api/register')
        .send({
          username: unique,
          email: `${unique}@test.invalid`,
          password: TEST_PASSWORD,
        });

      expect(res.status).toBe(201);
      expect(res.body.username).toBe(unique);

      const fromDb = await storage.getUserByUsername(unique);
      expect(fromDb).toBeDefined();
      expect(fromDb!.username).toBe(unique);

      if (fromDb) await storage.deleteUser(fromDb.id);
    });

    it('POST /api/register rejects duplicate username with 400', async () => {
      const res = await supertest(testApp)
        .post('/api/register')
        .send({
          username: `cust_${testTag}`,
          email: `different_${testTag}@test.invalid`,
          password: TEST_PASSWORD,
        });

      expect(res.status).toBe(400);
    });

    it('POST /api/register rejects duplicate email with 400', async () => {
      const res = await supertest(testApp)
        .post('/api/register')
        .send({
          username: `totally_new_${testTag}`,
          email: `cust_${testTag}@test.invalid`,
          password: TEST_PASSWORD,
        });

      expect(res.status).toBe(400);
    });
  });

  // ── Business registration integration ─────────────────────────────────────

  describe('Business registration — register user then set up business account', () => {
    it('registers a CUSTOMER then successfully sets up a business via POST /api/business/setup', async () => {
      const bizUsername = `biz_u_${testTag}`;
      const bizEmail = `biz_u_${testTag}@test.invalid`;

      // Step 1: register new CUSTOMER user
      const regRes = await supertest(testApp)
        .post('/api/register')
        .send({ username: bizUsername, email: bizEmail, password: TEST_PASSWORD });
      expect(regRes.status).toBe(201);
      const newUserId: number = regRes.body.id;

      // Mark email as verified so the login gate passes (new accounts post-cutoff require it)
      await db.update(users).set({ emailVerified: true }).where(eq(users.id, newUserId));

      // Step 2: login
      const agent = supertest.agent(testApp);
      await agent.post('/api/login').send({ username: bizUsername, password: TEST_PASSWORD }).expect(200);

      // Step 3: set up business account
      const setupRes = await agent.post('/api/business/setup').send({
        business: {
          name: `Test Biz ${testTag}`,
          businessType: 'RESTAURANT',
          email: bizEmail,
          phone: '+5999000001',
          address: 'Kaya Grandi 1, Kralendijk',
          description: 'Integration test business',
        },
        businessAccount: {},
      });

      expect(setupRes.status).toBe(200);
      expect(setupRes.body.business).toBeDefined();
      expect(setupRes.body.business.name).toBe(`Test Biz ${testTag}`);

      // Step 4: verify business was persisted to the database
      const createdBizId: number = setupRes.body.business.id;
      const fromDb = await storage.getBusiness(createdBizId);
      expect(fromDb).toBeDefined();
      expect(fromDb!.name).toBe(`Test Biz ${testTag}`);

      // Clean up
      await storage.deleteBusiness(createdBizId);
      await storage.deleteUser(newUserId);
    });

    it('POST /api/business/setup returns 401 when not authenticated', async () => {
      const res = await supertest(testApp).post('/api/business/setup').send({
        business: { name: 'x', businessType: 'RESTAURANT', email: 'x@x.com' },
        businessAccount: {},
      });
      expect(res.status).toBe(401);
    });

    it('POST /api/business/setup returns 403 when user role is SUPERADMIN (not CUSTOMER or BUSINESS)', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.post('/api/business/setup').send({
        business: { name: 'x', businessType: 'RESTAURANT', email: 'x@x.com' },
        businessAccount: {},
      });
      expect(res.status).toBe(403);
    });
  });

  // ── 401 for unauthenticated access to protected endpoints ──────────────────

  describe('Unauthenticated requests are rejected with 401', () => {
    type HttpMethod = 'get' | 'put' | 'post' | 'delete';
    type EndpointEntry = { method: HttpMethod; path: string };

    const protectedEndpoints: EndpointEntry[] = [
      { method: 'get', path: '/api/admin/ads' },
      { method: 'get', path: '/api/admin/pricing-config' },
      { method: 'get', path: '/api/admin/deals' },
      { method: 'get', path: '/api/admin/events' },
      { method: 'get', path: '/api/admin/returns' },
      { method: 'get', path: '/api/admin/payments/health' },
      { method: 'put', path: '/api/admin/pricing-config' },
    ];

    for (const { method, path } of protectedEndpoints) {
      it(`${method.toUpperCase()} ${path} → 401 when not logged in`, async () => {
        const res = await supertest(testApp)[method](path);
        expect(res.status).toBe(401);
      });
    }

    it('GET /api/user → 401 when not logged in', async () => {
      expect((await supertest(testApp).get('/api/user')).status).toBe(401);
    });
  });

  // ── 403 for CUSTOMER on admin endpoints ────────────────────────────────────

  describe('CUSTOMER role is rejected with 403 on admin-only endpoints', () => {
    it('GET /api/admin/ads → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/ads')).status).toBe(403);
    });

    it('GET /api/admin/pricing-config → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/pricing-config')).status).toBe(403);
    });

    it('GET /api/admin/deals → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/deals')).status).toBe(403);
    });

    it('GET /api/admin/events → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/events')).status).toBe(403);
    });

    it('GET /api/admin/returns → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/returns')).status).toBe(403);
    });

    it('GET /api/admin/payments/health → 403', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      expect((await agent.get('/api/admin/payments/health')).status).toBe(403);
    });

    it('PUT /api/admin/pricing-config → 403 for CUSTOMER (SUPERADMIN-only)', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      const res = await agent.put('/api/admin/pricing-config').send({ platformFeePercentage: '5' });
      expect(res.status).toBe(403);
    });

    it('POST /api/business/:id/pos-returns → 403 for CUSTOMER', async () => {
      const agent = await loginAs(`cust_${testTag}`);
      const res = await agent
        .post(`/api/business/${testBusinessId}/pos-returns`)
        .send({ originalOrderId: 1, items: [{ inventoryItemId: 1, name: 'x', quantity: 1 }] });
      expect(res.status).toBe(403);
    });
  });

  // ── SUPERADMIN passes the RBAC guard ───────────────────────────────────────

  describe('SUPERADMIN role passes RBAC guard (status is not 401 or 403)', () => {
    it('GET /api/admin/ads → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/ads');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('GET /api/admin/pricing-config → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/pricing-config');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('GET /api/admin/deals → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/deals');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('GET /api/admin/events → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/events');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('GET /api/admin/returns → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/returns');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('GET /api/admin/payments/health → authorized', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent.get('/api/admin/payments/health');
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('PUT /api/admin/pricing-config → authorized (SUPERADMIN-only endpoint)', async () => {
      const agent = await loginAs(`admin_${testTag}`);
      const res = await agent
        .put('/api/admin/pricing-config')
        .send({ platformFeePercentage: '5', deliveryFeePercentage: '2' });
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });
  });
});
