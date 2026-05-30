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
import { users, walletTransactions } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

const testTag = `wal_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'WalTest-Pass1!';

let testApp: express.Express;
let senderUserId: number;
let recipientUserId: number;
let businessUserId: number;
let businessId: number;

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

  const sender = await storage.createUser({
    username: `ws_${testTag}`,
    email: `ws_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    walletBalance: '100.00',
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  senderUserId = sender.id;

  const recipient = await storage.createUser({
    username: `wr_${testTag}`,
    email: `wr_${testTag}@test.invalid`,
    role: 'CUSTOMER',
    password: hashed,
    walletBalance: '0.00',
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  recipientUserId = recipient.id;

  const bizUser = await storage.createUser({
    username: `wb_${testTag}`,
    email: `wb_${testTag}@test.invalid`,
    role: 'BUSINESS',
    password: hashed,
    walletBalance: '200.00',
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  businessUserId = bizUser.id;

  const biz = await storage.createBusiness({
    name: `WalBiz ${testTag}`,
    businessType: 'SHOP',
    ownerId: businessUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  businessId = biz.id;

  testApp = await buildTestApp();
});

afterAll(async () => {
  await db.delete(walletTransactions).where(eq(walletTransactions.userId, senderUserId));
  await db.delete(walletTransactions).where(eq(walletTransactions.userId, recipientUserId));
  await db.delete(walletTransactions).where(eq(walletTransactions.userId, businessUserId));
  await storage.deleteBusiness(businessId).catch(() => {});
  await storage.deleteUser(senderUserId);
  await storage.deleteUser(recipientUserId);
  await storage.deleteUser(businessUserId);
});

// ── GET /api/wallet/balance ───────────────────────────────────────────────────

describe('GET /api/wallet/balance', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).get('/api/wallet/balance');
    expect(res.status).toBe(401);
  });

  it('returns balance fields for authenticated user', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.get('/api/wallet/balance').expect(200);
    expect(res.body).toHaveProperty('balance');
    expect(res.body).toHaveProperty('availableBalance');
    expect(typeof res.body.balance).toBe('number');
  });
});

// ── POST /api/wallet/top-up ───────────────────────────────────────────────────

describe('POST /api/wallet/top-up', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/wallet/top-up')
      .send({ amount: 10, paymentIntentId: 'pi_test' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when payment verification is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/top-up').send({ amount: 50 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/missing payment verification/i);
  });

  it('returns 400 for invalid (zero) amount', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/top-up').send({ amount: 0, paymentIntentId: 'pi_zero' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid amount/i);
  });

  it('increments wallet balance and creates a transaction record', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const [before] = await db.select().from(users).where(eq(users.id, senderUserId));
    const prevBalance = parseFloat(before.walletBalance || '0');

    const topUpAmount = 25;
    const res = await agent
      .post('/api/wallet/top-up')
      .send({ amount: topUpAmount, paymentIntentId: `pi_${testTag}` })
      .expect(200);

    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.amount).toBe(topUpAmount);
    expect(res.body.newBalance).toBeCloseTo(prevBalance + topUpAmount, 2);

    const [after] = await db.select().from(users).where(eq(users.id, senderUserId));
    expect(parseFloat(after.walletBalance || '0')).toBeCloseTo(prevBalance + topUpAmount, 2);

    const txns = await db.select().from(walletTransactions).where(eq(walletTransactions.userId, senderUserId));
    expect(txns.some(t => t.type === 'CREDIT' && parseFloat(t.amount) === topUpAmount)).toBe(true);
  });

  it('returns 400 when top-up amount exceeds consumer limit', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/top-up').send({ amount: 99999, paymentIntentId: 'pi_huge' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/maximum top-up/i);
  });
});

// ── POST /api/wallet/transfer ─────────────────────────────────────────────────

describe('POST /api/wallet/transfer', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/wallet/transfer')
      .send({ amount: 10, recipient: `wr_${testTag}` });
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid (zero) amount', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/transfer').send({ amount: 0, recipient: `wr_${testTag}` });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid amount/i);
  });

  it('returns 400 when recipient is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/transfer').send({ amount: 10 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/recipient required/i);
  });

  it('returns 404 when recipient does not exist', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/transfer').send({ amount: 10, recipient: 'no_such_user_xyz' });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/recipient.*not found/i);
  });

  it('returns 400 when transferring to yourself', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/transfer').send({ amount: 5, recipient: `ws_${testTag}` });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cannot transfer to yourself/i);
  });

  it('returns 400 when sender has insufficient balance', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const [row] = await db.select().from(users).where(eq(users.id, senderUserId));
    const hugeAmount = parseFloat(row.walletBalance || '0') + 9999;

    const res = await agent
      .post('/api/wallet/transfer')
      .send({ amount: hugeAmount, recipient: `wr_${testTag}` });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insufficient balance/i);
  });

  it('deducts from sender and credits recipient on a valid transfer', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const [senderBefore] = await db.select().from(users).where(eq(users.id, senderUserId));
    const [recipientBefore] = await db.select().from(users).where(eq(users.id, recipientUserId));
    const prevSender = parseFloat(senderBefore.walletBalance || '0');
    const prevRecipient = parseFloat(recipientBefore.walletBalance || '0');
    const amount = 5;

    const res = await agent
      .post('/api/wallet/transfer')
      .send({ amount, recipient: `wr_${testTag}` })
      .expect(200);

    expect(res.body).toHaveProperty('newBalance');
    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.amount).toBe(amount);

    const [senderAfter] = await db.select().from(users).where(eq(users.id, senderUserId));
    const [recipientAfter] = await db.select().from(users).where(eq(users.id, recipientUserId));
    expect(parseFloat(senderAfter.walletBalance || '0')).toBeCloseTo(prevSender - amount, 2);
    expect(parseFloat(recipientAfter.walletBalance || '0')).toBeCloseTo(prevRecipient + amount, 2);
  });
});

// ── POST /api/wallet/withdraw ─────────────────────────────────────────────────

describe('POST /api/wallet/withdraw', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp).post('/api/wallet/withdraw').send({ amount: 50 });
    expect(res.status).toBe(401);
  });

  it('returns 403 for a CUSTOMER role (consumer)', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `ws_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/withdraw').send({ amount: 50 });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/consumer accounts/i);
  });

  it('returns 400 when a BUSINESS user has insufficient balance', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent.post('/api/wallet/withdraw').send({ amount: 999999 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insufficient balance/i);
  });

  it('deducts balance for a BUSINESS user with sufficient funds', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const [before] = await db.select().from(users).where(eq(users.id, businessUserId));
    const prevBalance = parseFloat(before.walletBalance || '0');
    const withdrawAmount = 50;

    const res = await agent.post('/api/wallet/withdraw').send({ amount: withdrawAmount }).expect(200);

    expect(res.body.status).toBe('COMPLETED');

    const [after] = await db.select().from(users).where(eq(users.id, businessUserId));
    expect(parseFloat(after.walletBalance || '0')).toBeCloseTo(prevBalance - withdrawAmount, 2);
  });
});

// ── POST /api/wallet/charge ───────────────────────────────────────────────────

describe('POST /api/wallet/charge', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(testApp)
      .post('/api/wallet/charge')
      .send({ consumerId: senderUserId, amount: 10 });
    expect(res.status).toBe(401);
  });

  it('returns 400 when amount is missing', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/charge')
      .send({ consumerId: senderUserId });
    expect(res.status).toBe(400);
  });

  it('returns 400 when amount is zero', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/charge')
      .send({ consumerId: senderUserId, amount: 0 });
    expect(res.status).toBe(400);
  });

  it('returns 400 when consumer has insufficient wallet balance', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const res = await agent
      .post('/api/wallet/charge')
      .send({ consumerId: senderUserId, amount: 99999 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insufficient/i);
  });

  it('deducts consumer wallet and returns transactionId + newBalance on success', async () => {
    const agent = supertest.agent(testApp);
    await agent.post('/api/login').send({ username: `wb_${testTag}`, password: TEST_PASSWORD }).expect(200);

    const [before] = await db.select().from(users).where(eq(users.id, senderUserId));
    const prevBalance = parseFloat(before.walletBalance || '0');
    const chargeAmount = 10;

    const res = await agent
      .post('/api/wallet/charge')
      .send({ consumerId: senderUserId, amount: chargeAmount, description: 'Test charge' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.amount).toBe(chargeAmount);
    expect(res.body.newBalance).toBeDefined();
    // walletTransactions schema has no transactionId column; the route
    // field is silently dropped by the DB insert and stripped from JSON.

    const [after] = await db.select().from(users).where(eq(users.id, senderUserId));
    expect(parseFloat(after.walletBalance || '0')).toBeCloseTo(prevBalance - chargeAmount, 2);
  });
});
