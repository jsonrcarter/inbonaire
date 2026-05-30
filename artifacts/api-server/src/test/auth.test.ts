import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';

const mockStorage = vi.hoisted(() => {
  class InMemoryStore {
    private sessions: Record<string, any> = {};
    private handlers: Record<string, Function[]> = {};

    get(sid: string, cb: Function) { cb(null, this.sessions[sid] ?? null); }
    set(sid: string, session: any, cb: Function) { this.sessions[sid] = session; cb(null); }
    destroy(sid: string, cb: Function) { delete this.sessions[sid]; cb(null); }
    touch(_sid: string, _session: any, cb: Function) { cb(null); }
    regenerate(req: any, cb: Function) {
      const sid = req.sessionID;
      delete this.sessions[sid];
      if ((this as any).generate) (this as any).generate(req);
      cb(null);
    }
    on(event: string, handler: Function) {
      if (!this.handlers[event]) this.handlers[event] = [];
      this.handlers[event].push(handler);
      return this;
    }
    emit(event: string, ...args: any[]) {
      (this.handlers[event] || []).forEach(h => h(...args));
      return true;
    }
    removeListener(_event: string, _handler: Function) { return this; }
    removeAllListeners(_event?: string) { return this; }
  }

  return {
    getUserByUsername: vi.fn(),
    getUserByEmail: vi.fn(),
    getUserByAuthProviderId: vi.fn(),
    createUser: vi.fn(),
    getUser: vi.fn(),
    updateUser: vi.fn(),
    createBusiness: vi.fn(),
    createBusinessCategory: vi.fn(),
    createBusinessAccount: vi.fn(),
    getBusinessAccountByUserId: vi.fn(),
    getBusinessCreditTransactions: vi.fn().mockResolvedValue([]),
    addBusinessCredit: vi.fn().mockResolvedValue(undefined),
    regenerateVerificationToken: vi.fn().mockResolvedValue('verification-token-123'),
    deleteUser: vi.fn(),
    setResetPasswordToken: vi.fn().mockResolvedValue(undefined),
    getUserByResetToken: vi.fn().mockResolvedValue(undefined),
    clearResetPasswordToken: vi.fn().mockResolvedValue(undefined),
    sessionStore: new InMemoryStore(),
  };
});

vi.mock('../db', () => ({
  db: {},
  pool: { on: vi.fn(), end: vi.fn() },
}));

vi.mock('../firebase', () => ({
  verifyFirebaseToken: vi.fn(),
  deleteFirebaseStorageFile: vi.fn(),
  uploadToFirebaseStorage: vi.fn(),
  initializeFirebase: vi.fn(),
}));

vi.mock('../gmail', () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(true),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(true),
  sendEmail: vi.fn().mockResolvedValue(true),
  sendEmailWithCsvAttachment: vi.fn().mockResolvedValue(true),
  sendOrderReceiptEmail: vi.fn().mockResolvedValue(true),
  sendNewOrderEmailToBusiness: vi.fn().mockResolvedValue(true),
  sendOrderStatusEmailToConsumer: vi.fn().mockResolvedValue(true),
  sendBusinessNewReviewEmail: vi.fn().mockResolvedValue(true),
  sendDisputeEmailToBusiness: vi.fn().mockResolvedValue(true),
}));

vi.mock('../logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logSystemHealth: vi.fn(),
  logSecurityEvent: vi.fn(),
}));

vi.mock('../push-notifications', () => ({
  initializeVapid: vi.fn().mockResolvedValue(undefined),
  getVapidPublicKey: vi.fn().mockReturnValue('test-vapid-key'),
  sendNotificationToUser: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../storage', () => ({ storage: mockStorage }));

import { setupAuth, hashPassword } from '../auth.js';

const mockUser = {
  id: 100,
  username: 'testuser',
  email: 'test@example.com',
  password: '',
  role: 'CUSTOMER' as const,
  emailVerified: false,
  fullName: 'Test User',
  phoneNumber: null,
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
  walletBalance: '0.00',
  authProvider: 'LOCAL',
  authProviderId: null,
  profilePicture: null,
  profilePictureType: null,
  preferredLanguage: 'en',
  termsAcceptedAt: null,
  privacyAcceptedAt: null,
  termsVersionAccepted: null,
  resetPasswordToken: null as string | null,
  resetPasswordExpiry: null as Date | null,
};

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  setupAuth(app);
  app.use((err: any, _req: any, res: any, _next: any) => {
    res.status(err?.status || 500).json({ message: err?.message || 'Internal Server Error' });
  });
  return app;
}

describe('Auth Routes', () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.getUserByUsername.mockResolvedValue(null);
    mockStorage.getUserByEmail.mockResolvedValue(null);
    mockStorage.getBusinessCreditTransactions.mockResolvedValue([]);
    mockStorage.regenerateVerificationToken.mockResolvedValue('verification-token-123');
    app = createTestApp();
  });

  describe('POST /api/register (consumer)', () => {
    it('registers a new consumer user successfully', async () => {
      const hashedPw = await hashPassword('Password123!');
      mockStorage.createUser.mockResolvedValue({ ...mockUser, password: hashedPw });

      const res = await request(app)
        .post('/api/register')
        .send({
          username: 'newuser',
          email: 'newuser@example.com',
          password: 'Password123!',
          fullName: 'New User',
        });

      expect(res.status).toBe(201);
      expect(res.body.email).toBe('test@example.com');
      expect(res.body.password).toBeUndefined();
    });

    it('rejects registration with missing username', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({ email: 'test@example.com', password: 'Password123!' });

      expect(res.status).toBe(400);
    });

    it('rejects registration with a short password (under 8 chars)', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({ username: 'user1', email: 'u@x.com', password: 'short' });

      expect(res.status).toBe(400);
    });

    it('rejects registration with an invalid email', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({ username: 'user1', email: 'not-an-email', password: 'Password123!' });

      expect(res.status).toBe(400);
    });

    it('rejects registration when username already exists', async () => {
      mockStorage.getUserByUsername.mockResolvedValue({ ...mockUser, username: 'taken' });

      const res = await request(app)
        .post('/api/register')
        .send({ username: 'taken', email: 'fresh@example.com', password: 'Password123!' });

      expect(res.status).toBe(400);
      expect(res.text).toMatch(/username already exists/i);
    });

    it('rejects registration when email already exists', async () => {
      mockStorage.getUserByEmail.mockResolvedValue({ ...mockUser, email: 'taken@example.com' });

      const res = await request(app)
        .post('/api/register')
        .send({ username: 'freshuser', email: 'taken@example.com', password: 'Password123!' });

      expect(res.status).toBe(400);
      expect(res.text).toMatch(/email already exists/i);
    });

    it('rejects username with special characters not in allowed set', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({ username: 'bad user!', email: 'ok@x.com', password: 'Password123!' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/register (business)', () => {
    it('rejects business registration when business-specific fields are missing', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({
          username: 'bizowner',
          email: 'biz@example.com',
          password: 'Password123!',
          accountType: 'BUSINESS',
        });

      expect(res.status).toBe(400);
    });

    it('rejects business registration with invalid business type', async () => {
      const res = await request(app)
        .post('/api/register')
        .send({
          username: 'bizowner',
          email: 'biz@example.com',
          password: 'Password123!',
          accountType: 'BUSINESS',
          businessName: 'My Shop',
          businessType: 'INVALID_TYPE',
          businessCategory: 'OTHER',
          businessDescription: 'A description longer than ten characters',
          businessAddress: '123 Main Street Bonaire',
          businessPhone: '+5997001234',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/login', () => {
    it('logs in with correct credentials', async () => {
      const hashed = await hashPassword('Password123!');
      const userWithPw = { ...mockUser, password: hashed };
      mockStorage.getUserByUsername.mockResolvedValue(userWithPw);
      mockStorage.getUser.mockResolvedValue(userWithPw);

      const res = await request(app)
        .post('/api/login')
        .send({ username: 'testuser', password: 'Password123!' });

      expect(res.status).toBe(200);
      expect(res.body.username).toBe('testuser');
      expect(res.body.password).toBeUndefined();
    });

    it('rejects login with wrong password', async () => {
      const hashed = await hashPassword('CorrectPassword!');
      mockStorage.getUserByUsername.mockResolvedValue({ ...mockUser, password: hashed });

      const res = await request(app)
        .post('/api/login')
        .send({ username: 'testuser', password: 'WrongPassword!' });

      expect(res.status).toBe(401);
    });

    it('rejects login for non-existent user', async () => {
      mockStorage.getUserByUsername.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/login')
        .send({ username: 'nobody', password: 'Password123!' });

      expect(res.status).toBe(401);
    });

    it('rejects login with empty credentials', async () => {
      const res = await request(app)
        .post('/api/login')
        .send({ username: '', password: '' });

      expect(res.status).toBe(400);
    });

    it('allows login via email address (not just username)', async () => {
      const hashed = await hashPassword('Password123!');
      const userWithPw = { ...mockUser, password: hashed };
      mockStorage.getUserByUsername.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue(userWithPw);
      mockStorage.getUser.mockResolvedValue(userWithPw);

      const res = await request(app)
        .post('/api/login')
        .send({ username: 'test@example.com', password: 'Password123!' });

      expect(res.status).toBe(200);
    });

    it('allows login for an account whose email is not yet verified (emailVerified=false)', async () => {
      // The passport LocalStrategy does not gate login on email verification —
      // it only checks credentials.  Email verification is advisory only.
      const hashed = await hashPassword('Password123!');
      const unverifiedUser = { ...mockUser, emailVerified: false, password: hashed };
      mockStorage.getUserByUsername.mockResolvedValue(unverifiedUser);
      mockStorage.getUser.mockResolvedValue(unverifiedUser);

      const res = await request(app)
        .post('/api/login')
        .send({ username: 'testuser', password: 'Password123!' });

      expect(res.status).toBe(200);
      // The returned user carries the unverified flag so callers can prompt verification
      expect(res.body.emailVerified).toBe(false);
    });
  });

  describe('POST /api/logout', () => {
    it('returns 200 on logout even without active session', async () => {
      const res = await request(app).post('/api/logout');
      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/user', () => {
    it('returns 401 when not authenticated', async () => {
      const res = await request(app).get('/api/user');
      expect(res.status).toBe(401);
    });
  });

  describe('hashPassword and comparePasswords', () => {
    it('hashes a password and allows correct verification', async () => {
      const { comparePasswords } = await import('../auth.js');
      const hashed = await hashPassword('MySecurePassword!');
      expect(hashed).toContain('.');
      const match = await comparePasswords('MySecurePassword!', hashed);
      expect(match).toBe(true);
    });

    it('rejects an incorrect password after hashing', async () => {
      const { comparePasswords } = await import('../auth.js');
      const hashed = await hashPassword('CorrectPassword!');
      const match = await comparePasswords('WrongPassword!', hashed);
      expect(match).toBe(false);
    });
  });

  describe('POST /api/forgot-password', () => {
    it('returns 400 when email is missing', async () => {
      const res = await request(app).post('/api/forgot-password').send({});
      expect(res.status).toBe(400);
    });

    it('returns 200 for an unknown email (anti-enumeration guard)', async () => {
      mockStorage.getUserByEmail.mockResolvedValue(null);
      const res = await request(app)
        .post('/api/forgot-password')
        .send({ email: 'nobody@example.com' });
      expect(res.status).toBe(200);
      expect(mockStorage.setResetPasswordToken).not.toHaveBeenCalled();
    });

    it('issues a reset token for a known LOCAL account and stores it', async () => {
      mockStorage.getUserByEmail.mockResolvedValue({
        ...mockUser,
        authProvider: 'LOCAL',
        resetPasswordToken: null,
        resetPasswordExpiry: null,
      });

      const res = await request(app)
        .post('/api/forgot-password')
        .send({ email: 'test@example.com' });

      expect(res.status).toBe(200);
      expect(mockStorage.setResetPasswordToken).toHaveBeenCalledWith(
        mockUser.id,
        expect.any(String),
        expect.any(Date),
      );
    });

    it('returns 200 without issuing a new token for a social-login account', async () => {
      mockStorage.getUserByEmail.mockResolvedValue({ ...mockUser, authProvider: 'GOOGLE' });

      const res = await request(app)
        .post('/api/forgot-password')
        .send({ email: 'social@example.com' });

      expect(res.status).toBe(200);
      expect(mockStorage.setResetPasswordToken).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/reset-password', () => {
    it('returns 400 when token is missing', async () => {
      const res = await request(app)
        .post('/api/reset-password')
        .send({ password: 'NewPass123!' });
      expect(res.status).toBe(400);
    });

    it('returns 400 when password is missing', async () => {
      const res = await request(app)
        .post('/api/reset-password')
        .send({ token: 'some-token' });
      expect(res.status).toBe(400);
    });

    it('returns 400 when password is too short (< 6 chars)', async () => {
      const res = await request(app)
        .post('/api/reset-password')
        .send({ token: 'some-token', password: 'abc' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for an invalid or unknown token', async () => {
      mockStorage.getUserByResetToken.mockResolvedValue(undefined);
      const res = await request(app)
        .post('/api/reset-password')
        .send({ token: 'bogus-token', password: 'NewPass123!' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for an expired token and clears it from the DB', async () => {
      mockStorage.getUserByResetToken.mockResolvedValue({
        ...mockUser,
        resetPasswordExpiry: new Date(Date.now() - 1000),
      });

      const res = await request(app)
        .post('/api/reset-password')
        .send({ token: 'expired-token', password: 'NewPass123!' });

      expect(res.status).toBe(400);
      expect(mockStorage.clearResetPasswordToken).toHaveBeenCalledWith(mockUser.id);
    });

    it('resets the password and clears the token on success', async () => {
      mockStorage.getUserByResetToken.mockResolvedValue({
        ...mockUser,
        resetPasswordExpiry: new Date(Date.now() + 3_600_000),
      });
      mockStorage.updateUser.mockResolvedValue({ ...mockUser });

      const res = await request(app)
        .post('/api/reset-password')
        .send({ token: 'valid-reset-token', password: 'NewSecurePass!' });

      expect(res.status).toBe(200);
      expect(mockStorage.updateUser).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({ password: expect.any(String) }),
      );
      expect(mockStorage.clearResetPasswordToken).toHaveBeenCalledWith(mockUser.id);
    });
  });
});
