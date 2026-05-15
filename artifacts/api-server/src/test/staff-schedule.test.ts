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
import { hashPassword } from '../auth.js';
import { registerRoutes } from '../routes/routes.js';

// ─────────────────────────────────────────────────────────────────────────────
const testTag = `ss_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = 'StaffSched-Pass1!';

let testApp: express.Express;
let ownerUserId: number;
let otherUserId: number;
let ownerBusinessId: number;
let otherBusinessId: number;
let staffMemberId: number;

async function buildTestApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);
  return app;
}

async function loginAs(username: string): Promise<ReturnType<typeof supertest.agent>> {
  const agent = supertest.agent(testApp);
  await agent.post('/api/login').send({ username, password: TEST_PASSWORD }).expect(200);
  return agent;
}

beforeAll(async () => {
  testApp = await buildTestApp();
  const hashed = await hashPassword(TEST_PASSWORD);

  // Business owner
  const owner = await storage.createUser({
    username: `owner_${testTag}`,
    email: `owner_${testTag}@test.invalid`,
    role: 'BUSINESS',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  ownerUserId = owner.id;

  // Another user who owns a different business
  const other = await storage.createUser({
    username: `other_${testTag}`,
    email: `other_${testTag}@test.invalid`,
    role: 'BUSINESS',
    password: hashed,
    emailVerified: true,
  } as Parameters<typeof storage.createUser>[0]);
  otherUserId = other.id;

  // Owner's business (with operating hours so available-slots can generate slots)
  const ownerBiz = await storage.createBusiness({
    name: `OwnerBiz ${testTag}`,
    businessType: 'SERVICE',
    ownerId: ownerUserId,
    operatingHours: {
      monday: { open: '09:00', close: '17:00', isClosed: false },
    },
  } as Parameters<typeof storage.createBusiness>[0]);
  ownerBusinessId = ownerBiz.id;

  // Other user's business
  const otherBiz = await storage.createBusiness({
    name: `OtherBiz ${testTag}`,
    businessType: 'SERVICE',
    ownerId: otherUserId,
  } as Parameters<typeof storage.createBusiness>[0]);
  otherBusinessId = otherBiz.id;

  // Create a staff member on the owner's business using direct storage
  const staffMember = await storage.createBusinessStaff({
    businessId: ownerBusinessId,
    name: `Test Staff ${testTag}`,
    email: `staff_${testTag}@test.invalid`,
    isActive: true,
  });
  staffMemberId = staffMember.id;
});

afterAll(async () => {
  await storage.deleteBusinessStaff(staffMemberId).catch(() => {});
  await storage.deleteBusiness(ownerBusinessId).catch(() => {});
  await storage.deleteBusiness(otherBusinessId).catch(() => {});
  await storage.deleteUser(ownerUserId).catch(() => {});
  await storage.deleteUser(otherUserId).catch(() => {});
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Staff schedule — authorization guards', () => {

  it('POST /api/business/:id/staff — unauthenticated returns 401', async () => {
    const res = await supertest(testApp)
      .post(`/api/business/${ownerBusinessId}/staff`)
      .send({ name: 'New Staff' });
    expect(res.status).toBe(401);
  });

  it('POST /api/business/:id/staff — wrong business owner returns 403', async () => {
    const agent = await loginAs(`other_${testTag}`);
    const res = await agent
      .post(`/api/business/${ownerBusinessId}/staff`)
      .send({ name: 'Intruder Staff' });
    expect(res.status).toBe(403);
  });

  it('POST /api/business/:id/staff — correct owner can create staff (201)', async () => {
    const agent = await loginAs(`owner_${testTag}`);
    const res = await agent
      .post(`/api/business/${ownerBusinessId}/staff`)
      .send({ name: `Staff Created ${testTag}` });
    expect(res.status).toBe(201);
    expect(res.body.businessId).toBe(ownerBusinessId);
    // Clean up
    await storage.deleteBusinessStaff(res.body.id).catch(() => {});
  });

  it('PATCH /api/staff/:id — unauthenticated returns 401', async () => {
    const res = await supertest(testApp)
      .patch(`/api/staff/${staffMemberId}`)
      .send({ name: 'Renamed' });
    expect(res.status).toBe(401);
  });

  it('PATCH /api/staff/:id — other business owner returns 403', async () => {
    const agent = await loginAs(`other_${testTag}`);
    const res = await agent
      .patch(`/api/staff/${staffMemberId}`)
      .send({ weeklySchedule: [] });
    expect(res.status).toBe(403);
  });

  it('PATCH /api/staff/:id — correct owner can update schedule (200)', async () => {
    const agent = await loginAs(`owner_${testTag}`);
    const schedule = [
      { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', isOff: false },
      { dayOfWeek: 2, startTime: '09:00', endTime: '17:00', isOff: false },
      { dayOfWeek: 3, startTime: '09:00', endTime: '13:00', isOff: false },
      { dayOfWeek: 4, startTime: '09:00', endTime: '17:00', isOff: false },
      { dayOfWeek: 5, startTime: '09:00', endTime: '17:00', isOff: false },
      { dayOfWeek: 0, startTime: '09:00', endTime: '17:00', isOff: true },
      { dayOfWeek: 6, startTime: '09:00', endTime: '17:00', isOff: true },
    ];
    const res = await agent
      .patch(`/api/staff/${staffMemberId}`)
      .send({ weeklySchedule: schedule });
    expect(res.status).toBe(200);
    expect(res.body.weeklySchedule).toHaveLength(7);
  });

  it('DELETE /api/staff/:id — other business owner returns 403', async () => {
    const agent = await loginAs(`other_${testTag}`);
    const res = await agent.delete(`/api/staff/${staffMemberId}`);
    expect(res.status).toBe(403);
  });

  it('PATCH /api/staff/:id — malformed schedule (end before start) returns 400', async () => {
    const agent = await loginAs(`owner_${testTag}`);
    const res = await agent
      .patch(`/api/staff/${staffMemberId}`)
      .send({ weeklySchedule: [{ dayOfWeek: 1, startTime: '17:00', endTime: '09:00', isOff: false }] });
    expect(res.status).toBe(400);
  });

  it('PATCH /api/staff/:id — duplicate dayOfWeek in schedule returns 400', async () => {
    const agent = await loginAs(`owner_${testTag}`);
    const res = await agent
      .patch(`/api/staff/${staffMemberId}`)
      .send({
        weeklySchedule: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', isOff: false },
          { dayOfWeek: 1, startTime: '10:00', endTime: '18:00', isOff: false },
        ],
      });
    expect(res.status).toBe(400);
  });

  it('PATCH /api/staff/:id — invalid time format returns 400', async () => {
    const agent = await loginAs(`owner_${testTag}`);
    const res = await agent
      .patch(`/api/staff/${staffMemberId}`)
      .send({ weeklySchedule: [{ dayOfWeek: 2, startTime: '9:00', endTime: '25:00', isOff: false }] });
    expect(res.status).toBe(400);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
describe('Staff schedule — available-slots filtering', () => {

  // Use a Monday date to match the schedule set in the previous describe
  // Next Monday from a known reference date
  const MONDAY_DATE = (() => {
    const d = new Date('2026-05-18'); // known Monday
    return d.toISOString().split('T')[0];
  })();

  const WEDNESDAY_DATE = (() => {
    const d = new Date('2026-05-20'); // known Wednesday
    return d.toISOString().split('T')[0];
  })();

  const SUNDAY_DATE = (() => {
    const d = new Date('2026-05-17'); // known Sunday
    return d.toISOString().split('T')[0];
  })();

  it('GET available-slots with staffId — staff works Monday → returns slots', async () => {
    // Ensure schedule is set on the staff member
    const weeklySchedule: Array<{ dayOfWeek: number; startTime: string; endTime: string; isOff: boolean }> = [
      { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', isOff: false },
      { dayOfWeek: 0, startTime: '09:00', endTime: '17:00', isOff: true },
      { dayOfWeek: 6, startTime: '09:00', endTime: '17:00', isOff: true },
    ];
    await storage.updateBusinessStaff(staffMemberId, { weeklySchedule });

    const res = await supertest(testApp)
      .get(`/api/businesses/${ownerBusinessId}/available-slots`)
      .query({ date: MONDAY_DATE, staffId: String(staffMemberId) });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    const first = res.body[0];
    expect(first).toHaveProperty('time');
    expect(first).toHaveProperty('available');
    expect(first.staffId).toBe(staffMemberId);
  });

  it('GET available-slots with staffId — staff is off on Sunday → returns empty array', async () => {
    const res = await supertest(testApp)
      .get(`/api/businesses/${ownerBusinessId}/available-slots`)
      .query({ date: SUNDAY_DATE, staffId: String(staffMemberId) });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('GET available-slots with staffId — staff has no schedule entry for Wednesday → returns empty', async () => {
    // The schedule set above only has Mon/Sun/Sat entries; Wed is not included → no slots
    const res = await supertest(testApp)
      .get(`/api/businesses/${ownerBusinessId}/available-slots`)
      .query({ date: WEDNESDAY_DATE, staffId: String(staffMemberId) });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('GET available-slots with staffId — non-numeric staffId returns 400', async () => {
    const res = await supertest(testApp)
      .get(`/api/businesses/${ownerBusinessId}/available-slots`)
      .query({ date: MONDAY_DATE, staffId: 'not-a-number' });

    expect(res.status).toBe(400);
  });

  it('GET available-slots with staffId — staffId belonging to different business returns 404', async () => {
    const otherStaff = await storage.createBusinessStaff({
      businessId: otherBusinessId,
      name: `Other Staff ${testTag}`,
      isActive: true,
    });

    const res = await supertest(testApp)
      .get(`/api/businesses/${ownerBusinessId}/available-slots`)
      .query({ date: MONDAY_DATE, staffId: String(otherStaff.id) });

    expect(res.status).toBe(404);
    await storage.deleteBusinessStaff(otherStaff.id).catch(() => {});
  });

});
