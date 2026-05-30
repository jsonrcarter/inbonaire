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
  isFirebaseStorageAvailable: vi.fn().mockReturnValue(false),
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
import { bookings, floorPlanTables, businessStaff, businesses } from '@workspace/db';
import { eq, inArray } from 'drizzle-orm';
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

const testTag = `bk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'BkTest-Pass1!';

let testUserId: number;
let testBusinessId: number;
let testApp: express.Express;

async function buildTestApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({
    verify: (req: any, _res, buf) => { req.rawBody = buf.toString('utf8'); },
  }));
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);
  return app;
}

async function loginAgent() {
  const agent = supertest.agent(testApp);
  await agent
    .post('/api/login')
    .send({ username: `u_${testTag}`, password: TEST_PASSWORD })
    .expect(200);
  return agent;
}

function futureSlot(offsetHours = 24) {
  const start = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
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

  const biz = await storage.createBusiness({
    name: `BkBiz ${testTag}`,
    businessType: 'RESTAURANT',
    ownerId: testUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  testBusinessId = biz.id;

  // Set subscription active so isBusinessActive() passes in booking route
  await db.update(businesses).set({ subscriptionStatus: 'active' } as any).where(eq(businesses.id, testBusinessId));

  // Seed business hours for all 7 days so the booking day check passes
  for (let day = 0; day < 7; day++) {
    await storage.createBusinessHours({ businessId: testBusinessId, dayOfWeek: day, openTime: '08:00', closeTime: '22:00', isClosed: false } as any);
  }

  testApp = await buildTestApp();
});

afterAll(async () => {
  const bookingRows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.businessId, testBusinessId));

  if (bookingRows.length > 0) {
    await db.delete(bookings).where(inArray(bookings.id, bookingRows.map(r => r.id)));
  }

  await db.delete(floorPlanTables).where(eq(floorPlanTables.businessId, testBusinessId));
  await storage.deleteBusiness(testBusinessId);
  await storage.deleteUser(testUserId);
});

describe('POST /api/bookings — concurrent booking protection', () => {
  it('allows a booking when the business has no floor plan', async () => {
    const agent = await loginAgent();
    const slot = futureSlot(25);

    const res = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        fullName: 'Test Guest',
        phone: '5990001111',
        ...slot,
        status: 'PENDING',
      });

    expect(res.status).toBe(201);

    // Clean up
    await db.delete(bookings).where(eq(bookings.id, res.body.id));
  });

  it('allows booking up to the floor plan capacity', async () => {
    // Set up 2 tables for this business
    const [table1] = await db.insert(floorPlanTables).values({
      businessId: testBusinessId,
      tableNumber: 'T1',
      capacity: 4,
      status: 'available',
    }).returning();
    const [table2] = await db.insert(floorPlanTables).values({
      businessId: testBusinessId,
      tableNumber: 'T2',
      capacity: 4,
      status: 'available',
    }).returning();

    try {
      const agent = await loginAgent();
      const slot = futureSlot(48);

      const res1 = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'Guest A', phone: '5990001111', ...slot, status: 'PENDING' });
      expect(res1.status).toBe(201);

      const res2 = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'Guest B', phone: '5990002222', ...slot, status: 'PENDING' });
      expect(res2.status).toBe(201);

      // Clean up bookings
      await db.delete(bookings).where(inArray(bookings.id, [res1.body.id, res2.body.id]));
    } finally {
      await db.delete(floorPlanTables).where(inArray(floorPlanTables.id, [table1.id, table2.id]));
    }
  });

  it('returns 409 when the last table is taken', async () => {
    // Set up exactly 1 table
    const [table] = await db.insert(floorPlanTables).values({
      businessId: testBusinessId,
      tableNumber: 'T-Solo',
      capacity: 4,
      status: 'available',
    }).returning();

    try {
      const agent = await loginAgent();
      const slot = futureSlot(72);

      // Fill the only table
      const first = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'First Guest', phone: '5990001111', ...slot, status: 'PENDING' });
      expect(first.status).toBe(201);

      // Second attempt for the same slot should be rejected
      const second = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'Late Guest', phone: '5990003333', ...slot, status: 'PENDING' });
      expect(second.status).toBe(409);
      expect(second.body.message).toMatch(/slot just filled up/i);

      // Clean up first booking
      await db.delete(bookings).where(eq(bookings.id, first.body.id));
    } finally {
      await db.delete(floorPlanTables).where(eq(floorPlanTables.id, table.id));
    }
  });

  it('does not count cancelled bookings toward capacity', async () => {
    const [table] = await db.insert(floorPlanTables).values({
      businessId: testBusinessId,
      tableNumber: 'T-Cancel',
      capacity: 4,
      status: 'available',
    }).returning();

    try {
      const agent = await loginAgent();
      const slot = futureSlot(96);

      // Create a booking and cancel it
      const cancelled = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'Canceller', phone: '5990001111', ...slot, status: 'PENDING' });
      expect(cancelled.status).toBe(201);

      await storage.updateBookingStatus(cancelled.body.id, 'CANCELLED');

      // A new booking for the same slot should succeed because the previous is cancelled
      const fresh = await agent
        .post('/api/bookings')
        .send({ businessId: testBusinessId, serviceId: 1, fullName: 'New Guest', phone: '5990004444', ...slot, status: 'PENDING' });
      expect(fresh.status).toBe(201);

      await db.delete(bookings).where(inArray(bookings.id, [cancelled.body.id, fresh.body.id]));
    } finally {
      await db.delete(floorPlanTables).where(eq(floorPlanTables.id, table.id));
    }
  });

  it('returns 409 for concurrent requests racing to book the last table', async () => {
    const [table] = await db.insert(floorPlanTables).values({
      businessId: testBusinessId,
      tableNumber: 'T-Race',
      capacity: 4,
      status: 'available',
    }).returning();

    try {
      const slot = futureSlot(120);

      // Two agents racing simultaneously
      const agent1 = await loginAgent();
      const agent2 = await loginAgent();

      const [res1, res2] = await Promise.all([
        agent1.post('/api/bookings').send({
          businessId: testBusinessId, serviceId: 1, fullName: 'Racer A', phone: '5990001111', ...slot, status: 'PENDING',
        }),
        agent2.post('/api/bookings').send({
          businessId: testBusinessId, serviceId: 1, fullName: 'Racer B', phone: '5990002222', ...slot, status: 'PENDING',
        }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one should succeed (201) and the other should be rejected (409)
      expect(statuses).toEqual([201, 409]);

      const winner = res1.status === 201 ? res1 : res2;
      await db.delete(bookings).where(eq(bookings.id, winner.body.id));
    } finally {
      await db.delete(floorPlanTables).where(eq(floorPlanTables.id, table.id));
    }
  });
});

describe('POST /api/bookings — staff appointment capacity protection', () => {
  let testStaffId: number;

  beforeAll(async () => {
    const [staffRow] = await db.insert(businessStaff).values({
      businessId: testBusinessId,
      name: `Staff ${testTag}`,
      isActive: true,
    }).returning();
    testStaffId = staffRow.id;
  });

  afterAll(async () => {
    await db.delete(businessStaff).where(eq(businessStaff.id, testStaffId));
  });

  it('allows a booking when the staff member has no existing appointments', async () => {
    const agent = await loginAgent();
    const slot = futureSlot(144);

    const res = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'First Client',
        phone: '5990001111',
        ...slot,
        status: 'PENDING',
      });

    expect(res.status).toBe(201);
    await db.delete(bookings).where(eq(bookings.id, res.body.id));
  });

  it('returns 409 when the staff member is already booked in that slot', async () => {
    const agent = await loginAgent();
    const slot = futureSlot(168);

    const first = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'First Client',
        phone: '5990001111',
        ...slot,
        status: 'PENDING',
      });
    expect(first.status).toBe(201);

    const second = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'Second Client',
        phone: '5990002222',
        ...slot,
        status: 'PENDING',
      });
    expect(second.status).toBe(409);
    expect(second.body.message).toMatch(/slot just filled up/i);

    await db.delete(bookings).where(eq(bookings.id, first.body.id));
  });

  it('does not count cancelled staff appointments toward the block', async () => {
    const agent = await loginAgent();
    const slot = futureSlot(192);

    const cancelled = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'Canceller',
        phone: '5990001111',
        ...slot,
        status: 'PENDING',
      });
    expect(cancelled.status).toBe(201);

    await storage.updateBookingStatus(cancelled.body.id, 'CANCELLED');

    const fresh = await agent
      .post('/api/bookings')
      .send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'New Client',
        phone: '5990003333',
        ...slot,
        status: 'PENDING',
      });
    expect(fresh.status).toBe(201);

    await db.delete(bookings).where(inArray(bookings.id, [cancelled.body.id, fresh.body.id]));
  });

  it('returns 409 for concurrent requests racing to book the same staff member', async () => {
    const slot = futureSlot(216);

    const agent1 = await loginAgent();
    const agent2 = await loginAgent();

    const [res1, res2] = await Promise.all([
      agent1.post('/api/bookings').send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'Staff Racer A',
        phone: '5990001111',
        ...slot,
        status: 'PENDING',
      }),
      agent2.post('/api/bookings').send({
        businessId: testBusinessId,
        serviceId: 1,
        staffId: testStaffId,
        fullName: 'Staff Racer B',
        phone: '5990002222',
        ...slot,
        status: 'PENDING',
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    // Exactly one should succeed (201) and the other should be rejected (409)
    expect(statuses).toEqual([201, 409]);

    const winner = res1.status === 201 ? res1 : res2;
    await db.delete(bookings).where(eq(bookings.id, winner.body.id));
  });
});
