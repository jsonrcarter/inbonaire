import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { z } from "zod/v4";
import { storage } from "./storage";
import { db } from "./db";
import { User as SelectUser, InsertBusinessCategory, platformConfig, users } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyFirebaseToken } from "./firebase";
import { logger, logSecurityEvent } from "./logger";
import { sendPasswordResetEmail } from "./gmail";

const registerSchema = z.object({
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, underscores, dots, and hyphens'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().max(100).optional(),
  phoneNumber: z.string().max(20).optional(),
  accountId: z.string().regex(/^\d{1,6}$/, 'Account ID must be 1–6 digits').optional(),
});

const businessRegistrationSchema = z.object({
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  businessType: z.enum(['RESTAURANT', 'SHOP', 'SERVICE'], { error: 'Business type must be Restaurant, Shop, or Service' }),
  businessCategory: z.string().min(1, 'Please select a business category'),
  businessDescription: z.string().min(10, 'Please provide a description of at least 10 characters'),
  businessAddress: z.string().min(5, 'Business address must be at least 5 characters'),
  businessPhone: z.string().min(6, 'A valid business phone number is required'),
});

const loginSchema = z.object({
  username: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

function generateResetToken(): string {
  return randomBytes(32).toString('hex');
}

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    throw new Error(
      "SESSION_SECRET environment variable is required. " +
      "Set it to a cryptographically random string of at least 64 characters."
    );
  }
  if (sessionSecret.length < 64) {
    throw new Error(
      `SESSION_SECRET is too short (${sessionSecret.length} chars). ` +
      "It must be at least 64 characters. Generate one with: " +
      "node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
    );
  }
  const sessionSettings: session.SessionOptions = {
    secret: sessionSecret,
    resave: true, // Changed to true to save session on each request
    saveUninitialized: false,
    rolling: true, // Reset maxAge on every response
    store: storage.sessionStore,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: 'lax',
      path: '/',
    },
    name: 'inbonaire.sid' // Custom session name
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Map founder display aliases to their canonical user IDs.
  // J-son (id=-1) can sign in as "01" or "-1".
  // Lexie (id=-2) can sign in as "02" or "-2".
  const FOUNDER_ALIAS_MAP: Record<string, number> = {
    "01": -1,
    "-1": -1,
    "02": -2,
    "-2": -2,
  };

  // Fallback emails for when the canonical id doesn't match production reality.
  const FOUNDER_EMAILS: Record<number, string> = {
    [-1]: "j-soncarter@hotmail.com",
    [-2]: "Alexandra_canhigh@hotmail.com",
  };

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        // Resolve founder display aliases before any other lookup
        let user = null;
        const founderAliasId = FOUNDER_ALIAS_MAP[username];
        if (founderAliasId !== undefined) {
          user = await storage.getUser(founderAliasId);
          if (!user) {
            // Fallback: the real account may have a different id but same email
            const email = FOUNDER_EMAILS[founderAliasId];
            if (email) {
              user = await storage.getUserByEmail(email);
            }
          }
        }

        // Try username
        if (!user) {
          user = await storage.getUserByUsername(username);
        }

        // If not found, try email
        if (!user) {
          user = await storage.getUserByEmail(username);
        }

        // If not found, try user ID (positive integers only — negative IDs are
        // founder accounts and are already handled by the alias map above)
        if (!user && /^\d+$/.test(username)) {
          user = await storage.getUser(parseInt(username, 10));
        }

        if (!user) {
          logger.warn('Login failed: user not found', { usernameAttempted: username });
          return done(null, false, { message: 'Invalid credentials' });
        }

        // Google-only accounts: even if they have a random hashed password,
        // they should never use password login — direct them to Google sign-in.
        if (user.authProvider === 'GOOGLE') {
          logger.warn('Login failed: Google account attempted password login', { userId: user.id, username: user.username });
          return done(null, false, { message: 'Invalid credentials', code: 'SOCIAL_ACCOUNT_NO_PASSWORD' } as any);
        }

        if (!user.password) {
          logger.warn('Login failed: account has no password', { userId: user.id, username: user.username, authProvider: user.authProvider });
          return done(null, false, { message: 'Invalid credentials', code: 'NO_PASSWORD_SET' } as any);
        }

        const passwordMatch = await comparePasswords(password, user.password);
        if (!passwordMatch) {
          logger.warn('Login failed: wrong password', { userId: user.id, username: user.username });
          return done(null, false, { message: 'Invalid credentials' });
        }

        return done(null, user);
      } catch (error) {
        logger.error('Login error in LocalStrategy', { error });
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, String(user.id)));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const numericId = parseInt(id, 10);
      if (isNaN(numericId)) {
        return done(null, false);
      }
      const user = await storage.getUser(numericId);
      if (!user) {
        return done(null, false);
      }
      done(null, user);
    } catch (error) {
      logger.error('Session deserialization error:', error);
      done(null, false);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      // Validate required fields
      const parseResult = registerSchema.safeParse(req.body);
      if (!parseResult.success) {
        const firstError = parseResult.error.issues[0];
        return res.status(400).json({ message: firstError.message });
      }

      // Check username existence
      const existingUsername = await storage.getUserByUsername(req.body.username);
      if (existingUsername) {
        return res.status(400).json({ message: "Username already exists" });
      }

      // Check email existence
      const existingEmail = await storage.getUserByEmail(req.body.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }

      // Check accountId availability and reserved status when provided
      if (req.body.accountId) {
        const existingAccountId = await storage.getUserByAccountId(req.body.accountId);
        if (existingAccountId) {
          return res.status(400).json({ message: "Account ID already taken. Please choose another." });
        }
        const isSuperadmin = (req.user as any)?.role === 'SUPERADMIN';
        const numericId = parseInt(req.body.accountId, 10);
        const isReserved = (!isSuperadmin) && (
          (numericId >= -2 && numericId <= 101) || numericId === 666 || numericId === 777 || numericId === 1134
        );
        if (isReserved) {
          return res.status(400).json({ message: "This account ID is reserved and can only be assigned by a platform admin." });
        }
      }

      // Validate business-specific fields when registering as a business
      if (req.body.accountType === 'BUSINESS') {
        const bizResult = businessRegistrationSchema.safeParse(req.body);
        if (!bizResult.success) {
          const fieldErrors: Record<string, string> = {};
          for (const err of bizResult.error.issues) {
            const field = String(err.path[0]);
            if (!fieldErrors[field]) fieldErrors[field] = err.message;
          }
          return res.status(400).json({
            message: bizResult.error.issues[0].message,
            fieldErrors,
          });
        }
      }

      const validUserFields = {
        username: req.body.username,
        email: req.body.email,
        password: await hashPassword(req.body.password),
        fullName: req.body.fullName || null,
        phoneNumber: req.body.phoneNumber || null,
        accountId: req.body.accountId || null,
        dateOfBirth: req.body.dateOfBirth || null,
        profilePicture: req.body.profilePicture || null,
        profilePictureType: req.body.profilePictureType || null,
        authProvider: req.body.authProvider || 'LOCAL',
        authProviderId: req.body.authProviderId || null,
        role: (req.body.accountType === 'BUSINESS' && req.body.businessName) ? 'BUSINESS' : 'CUSTOMER',
        emailVerified: req.body.emailVerified || false,
        preferredLanguage: req.body.preferredLanguage || 'en',
        ...(req.body.termsAccepted && { termsAcceptedAt: new Date() }),
        ...(req.body.privacyAccepted && { privacyAcceptedAt: new Date() }),
      };

      let user = await storage.createUser(validUserFields);

      logSecurityEvent('user.registered', {
        event: 'USER_REGISTERED',
        userId: user.id,
        email: user.email,
        role: user.role,
        authProvider: user.authProvider,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      let emailSendFailed = false;
      let devVerifyUrl: string | undefined;
      try {
        const token = await storage.regenerateVerificationToken(user.id);
        if (token && user.email) {
          const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
          const host = req.headers['x-forwarded-host'] || req.headers.host || 'inbonaire.com';
          const verifyUrl = `${protocol}://${host}/api/verify-email/${token}`;
          if (process.env.NODE_ENV !== 'production') devVerifyUrl = verifyUrl;
          const { sendVerificationEmail } = await import("./gmail");
          const sent = await sendVerificationEmail(user.email, verifyUrl, user.fullName || user.username);
          if (sent) {
            logger.info(`Verification email sent for user: ${user.id}`);
            logSecurityEvent('email.verification_sent', {
              event: 'EMAIL_VERIFICATION_SENT',
              userId: user.id,
              email: user.email,
              ip: req.ip,
            });
          } else {
            emailSendFailed = true;
            logger.warn(`Verification email delivery failed for user: ${user.id}`);
            if (process.env.NODE_ENV !== 'production') {
              logger.info(`[DEV ONLY] Verify link for ${user.email}: ${verifyUrl}`);
            }
            logSecurityEvent('email.verification_send_failed', {
              event: 'EMAIL_VERIFICATION_SEND_FAILED',
              userId: user.id,
              email: user.email,
              ip: req.ip,
            });
          }
        }
      } catch (emailError) {
        emailSendFailed = true;
        logger.warn(`Failed to send verification email for user ${user.id}:`, emailError);
      }

      if (req.body.accountType === 'BUSINESS' && req.body.businessName) {
        try {
          const trialEndsAt = new Date();
          trialEndsAt.setDate(trialEndsAt.getDate() + 30);

          // Validate category BEFORE creating any records
          const catValue = req.body.businessCategory || 'OTHER';
          const VALID_BUSINESS_CATEGORIES = new Set([
            'LOCAL_CUISINE','DINING','FAST_FOOD','INTERNATIONAL','VEGAN','FOOD_TRUCK','HOME_KITCHEN','BAKERY',
            'CLOTHING','SOUVENIRS','GROCERIES','ART','JEWELRY','PRODUCTS','SERVICES','OTHER',
            'SPA_WELLNESS','MASSAGE','YOGA','BEAUTY','FITNESS','DIVE_SHOPS','TOUR_GUIDES',
            'RENTAL','EQUIPMENT_RENTAL','EVENT_SPACE','COMMERCIAL_GEAR','CAR_RENTAL',
            'REPAIR','MECHANICS','CONTRACTORS','ELECTRICIANS','PLUMBING','ELECTRONICS',
            'OTHER_SERVICES','TAILORING','CHILDCARE','PETCARE','PHOTOGRAPHY','HOME_DECOR','CLEANING','DIGITAL'
          ]);
          // Unknown categories fall back to 'OTHER' so newly added frontend options
          // never cause a silent registration failure while the backend list catches up.
          if (!VALID_BUSINESS_CATEGORIES.has(catValue)) {
            logger.warn(`[register] Unknown business category "${catValue}" submitted by user ${user.id} — falling back to OTHER`);
          }

          const business = await storage.createBusiness({
            ownerId: user.id,
            name: req.body.businessName,
            description: req.body.businessDescription || '',
            businessType: req.body.businessType || 'RESTAURANT',
            mainCategory: req.body.businessCategory || 'OTHER',
            address: req.body.businessAddress || '',
            phone: req.body.businessPhone || '',
            website: req.body.businessWebsite || null,
            isPremium: false,
            isInFreeTrial: true,
            trialEndsAt,
            subscriptionStatus: 'active',
            subscriptionStartDate: new Date(),
            subscriptionType: 'BUSINESS_ACCOUNT',
            hasMenuManagement: req.body.hasMenuManagement || false,
            hasTableReservation: req.body.hasTableReservation || false,
            hasInventoryManagement: req.body.hasInventoryManagement || false,
            hasBookingCalendar: req.body.hasBookingCalendar || false,
            hasStaffAssignment: req.body.hasStaffAssignment || false,
          });

          // Sync business_categories so the business appears in consumer category filters
          try {
            const safeCategory = VALID_BUSINESS_CATEGORIES.has(catValue) ? catValue : 'OTHER';
            await storage.createBusinessCategory({ businessId: business.id, category: safeCategory as InsertBusinessCategory['category'] });
          } catch (catErr) {
            logger.warn(`Failed to create business_categories for business ${business.id}:`, catErr);
          }

          // Seed Bonaire ABB tax defaults for new businesses
          try {
            const [rateRow, labelRow, enabledRow, inclusiveRow] = await Promise.all([
              db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_rate')).limit(1),
              db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_label')).limit(1),
              db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_enabled')).limit(1),
              db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_default_inclusive')).limit(1),
            ]);
            await storage.updateBusiness(business.id, {
              taxRate: rateRow[0] ? rateRow[0].value : '0.06',
              taxLabel: labelRow[0]?.value || 'ABB',
              taxRateEnabled: enabledRow[0] ? enabledRow[0].value === 'true' : true,
              taxInclusive: inclusiveRow[0] ? inclusiveRow[0].value === 'true' : false,
            });
          } catch (taxErr) {
            logger.warn(`Failed to seed tax defaults for business ${business.id}:`, taxErr);
          }

          // Grant 30 free advertisement credits on signup (idempotent — skip if already granted)
          try {
            const existingTransactions = await storage.getBusinessCreditTransactions(business.id);
            const hasSignupBonus = existingTransactions.some(t => t.origin === 'SIGNUP_BONUS');
            if (!hasSignupBonus) {
              await storage.addBusinessCredit(business.id, 30, 'Welcome gift — 30 free advertisement credits', 'SIGNUP_BONUS');
            }
          } catch (creditError) {
            logger.error(`Failed to grant signup advertisement credits for business ${business.id}:`, creditError);
          }

          // Create business account linking user to business
          await storage.createBusinessAccount({
            userId: user.id,
            businessId: business.id,
            subscriptionTier: req.body.selectedPlan || 'basic',
          });
        } catch (businessError) {
          logger.error('Failed to create business during registration:', businessError);
          // Delete the just-created user record so the user doesn't end up with a BUSINESS role but no business record
          try {
            await storage.deleteUser(user.id);
            logger.info(`Deleted user ${user.id} after business creation failure`);
          } catch (deleteError) {
            logger.error(`Failed to delete user ${user.id} after business creation failure:`, deleteError);
          }
          throw businessError;
        }
      }

      // Auto-login the user immediately so they land on their dashboard.
      // The email verification banner is shown in-app when emailVerified is false.
      await new Promise<void>((resolve, reject) => {
        return req.login(user, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Strip sensitive fields before returning — mirrors the login endpoint pattern.
      const { password: _pw, authProviderId: _apid, passwordResetRequired: _pwr, lockedUntil: _lu, failedLoginAttempts: _fla, ...safeUser } = user as any;
      return res.status(201).json({
        ...safeUser,
        requiresVerification: !user.emailVerified,
        emailSendFailed: !user.emailVerified && emailSendFailed,
        ...(emailSendFailed && devVerifyUrl ? { devVerifyUrl } : {}),
      });
    } catch (error) {
      return next(error);
    }
  });

  // ── DEV-ONLY: force-verify an email address ──────────────────────────────
  // This endpoint is only available in non-production environments. It allows
  // end-to-end test suites to skip email verification for test accounts.
  if (process.env.NODE_ENV !== 'production') {
    app.post("/api/_dev/verify-email", async (req, res) => {
      const { email } = req.body;
      if (!email || typeof email !== 'string') {
        return res.status(400).json({ message: 'email is required' });
      }
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      await db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));
      return res.json({ ok: true });
    });
  }

  app.post("/api/login", (req, res, next) => {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.issues[0].message });
    }
    return passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) {
        logSecurityEvent('auth.login_failed', {
          event: 'LOGIN_FAILED',
          usernameAttempted: req.body.username,
          reason: info?.message || 'Authentication failed',
          code: (info as any)?.code,
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        // Propagate error code so the frontend can show actionable guidance
        // (e.g. "Use Continue with Google" for social-only accounts).
        const code = (info as any)?.code;
        return res.status(401).json({
          message: info?.message || "Authentication failed",
          ...(code && { code }),
        });
      }

      // Block login for accounts that haven't verified their email.
      // Founder accounts (negative IDs) bypass this check.
      // Accounts created before the verification gate was introduced
      // (2026-05-15) are grandfathered in so existing users are never
      // locked out on first deploy. Run scripts/src/backfill-email-verified.ts
      // to permanently mark those pre-existing accounts as verified.
      // NOTE: this date is intentionally duplicated in
      // scripts/src/backfill-email-verified.ts (CUTOFF_DATE). If you ever
      // need to change it, update both files together.
      const VERIFICATION_GATE_CUTOFF = new Date("2026-05-15T00:00:00.000Z");
      const isLegacyAccount =
        user.createdAt instanceof Date
          ? user.createdAt < VERIFICATION_GATE_CUTOFF
          : new Date(user.createdAt as string) < VERIFICATION_GATE_CUTOFF;
      if (!user.emailVerified && user.id > 0 && !isLegacyAccount) {
        logSecurityEvent('auth.login_blocked_unverified', {
          event: 'LOGIN_BLOCKED_UNVERIFIED',
          userId: user.id,
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        return res.status(403).json({
          message: "Please verify your email address before logging in. Check your inbox for a verification link.",
          code: "EMAIL_NOT_VERIFIED",
          email: user.email,
        });
      }

      // Admin-forced password reset: require the user to set a new password
      if (user.passwordResetRequired) {
        // Log them in so the frontend can inspect the flag, but restrict
        // to the password-change page. We include the flag in the response
        // so the client knows to redirect to the change-password screen.
      }

      return req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);

        // Check if user wants to stay logged in
        const keepLoggedIn = req.body.keepLoggedIn === true;

        if (keepLoggedIn && req.session) {
          // Extend session to 30 days for persistent login
          req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
        }

        logSecurityEvent('auth.login_success', {
          event: 'LOGIN_SUCCESS',
          userId: user.id,
          role: user.role,
          keepLoggedIn,
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });

        // Remove password from the response
        const userResponse = { ...user, password: undefined };
        return res.status(200).json(userResponse);
      });
    })(req, res, next);
  });

  // POST /api/user/forced-change-password — change password when admin reset is pending
  app.post("/api/user/forced-change-password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const userId = req.user!.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.passwordResetRequired) {
        return res.status(403).json({ message: "Password change is not required." });
      }

      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedPassword, passwordResetRequired: false } as any);

      logSecurityEvent('password.changed', {
        event: 'PASSWORD_CHANGED',
        userId,
        method: 'forced_admin_reset',
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      return res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      logger.error('Error in forced password change', { error: String(error), userId: req.user?.id });
      return res.status(500).json({ message: "Error changing password" });
    }
  });

  // Rate limit map: email → timestamp of last resend (in-memory, resets on restart).
  const resendRateLimit = new Map<string, number>();
  const RESEND_COOLDOWN_MS = 60_000; // 60 seconds per email

  // Public resend-verification endpoint — used when a user can't log in yet because
  // their email is unverified. Accepts { email } in the body. Always responds with
  // success to avoid leaking whether an account with that email exists.
  app.post("/api/resend-verification", async (req, res) => {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }
    const normalizedEmail = email.toLowerCase().trim();

    // Enforce per-email cooldown. Record the attempt immediately — before any DB
    // lookup — so the response timing/behaviour is the same whether or not an
    // account with that email exists (prevents enumeration via cooldown differences).
    const lastSent = resendRateLimit.get(normalizedEmail);
    if (lastSent && Date.now() - lastSent < RESEND_COOLDOWN_MS) {
      const retryAfterSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
      return res.status(429).json({
        error: 'Please wait before requesting another verification email.',
        retryAfter: retryAfterSec,
      });
    }
    // Mark this email as having been attempted (even if no account exists).
    resendRateLimit.set(normalizedEmail, Date.now());

    try {
      const user = await storage.getUserByEmail(normalizedEmail);
      if (!user || user.emailVerified) {
        return res.json({ success: true });
      }
      const token = await storage.regenerateVerificationToken(user.id);
      if (!token) return res.json({ success: true });
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.headers.host || 'inbonaire.com';
      const verifyUrl = `${protocol}://${host}/api/verify-email/${token}`;
      const { sendVerificationEmail } = await import("./gmail");
      const resendSent = await sendVerificationEmail(user.email!, verifyUrl, user.fullName || user.username);
      if (!resendSent && process.env.NODE_ENV !== 'production') {
        logger.info(`[DEV ONLY] Verify link for ${user.email}: ${verifyUrl}`);
      }
      logSecurityEvent('email.verification_resent_public', {
        event: 'EMAIL_VERIFICATION_RESENT_PUBLIC',
        userId: user.id,
        ip: req.ip,
      });
      return res.json({
        success: true,
        ...(!resendSent && process.env.NODE_ENV !== 'production' ? { devVerifyUrl: verifyUrl } : {}),
      });
    } catch (error) {
      logger.error('Error in public resend-verification:', error);
      return res.json({ success: true });
    }
  });

  app.post("/api/logout", (req, res, next) => {
    return req.logout((err) => {
      if (err) return next(err);
      return res.sendStatus(200);
    });
  });

  app.post("/api/verify-password", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }

    try {
      const user = await storage.getUser(req.user.id);
      if (!user || !user.password) {
        return res.status(400).json({ message: "User not found or no password set" });
      }

      const isValid = await comparePasswords(password, user.password);
      if (isValid) {
        return res.json({ success: true });
      } else {
        return res.status(401).json({ message: "Incorrect password" });
      }
    } catch (error) {
      logger.error("Password verification error:", error);
      return res.status(500).json({ message: "Password verification failed" });
    }
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    // Remove password from the response
    const userResponse = { ...req.user, password: undefined };
    return res.json(userResponse);
  });

  // Get business account information for the current user
  app.get("/api/user/business", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      // Get business account for the current user
      let businessAccount = await storage.getBusinessAccountByUserId(req.user.id);

      if (!businessAccount) {
        // Fallback: look up by owner relationship in the businesses table
        const ownedBusiness = await storage.getBusinessByOwnerId(req.user.id);
        if (ownedBusiness) {
          // Try to find an existing account for this business (may be linked to wrong userId)
          const existingAccount = await storage.getBusinessAccountByBusinessId(ownedBusiness.id);
          if (existingAccount) {
            businessAccount = existingAccount;
          } else {
            // Auto-create the missing link so the user is properly connected going forward
            businessAccount = await storage.createBusinessAccount({
              userId: req.user.id,
              businessId: ownedBusiness.id,
              role: 'OWNER',
            } as any);
          }
        }
      }

      if (!businessAccount) {
        return res.status(404).json({ message: "No business account found for this user" });
      }

      // Get business details
      const business = await storage.getBusiness(businessAccount.businessId);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      const categories = await storage.getBusinessCategories(business.id);
      const currentCategoryValue = categories.length > 0 ? categories[0].category : null;

      return res.json({
        businessAccount,
        business,
        currentCategoryValue
      });
    } catch (error) {
      logger.error("Error fetching business account", { error, method: req.method, path: req.originalUrl, userId: (req as any).user?.id });
      return res.status(500).json({ message: "Error fetching business account" });
    }
  });

  // POST /api/auth/complete-profile — finalise a new Google user's profile.
  // Restricted to: authenticated Google users whose profileComplete is still false.
  app.post("/api/auth/complete-profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });

    try {
      const currentUser = await storage.getUser(req.user!.id);
      if (!currentUser) return res.status(401).json({ message: "User not found" });

      // Only Google users who haven't finished their profile can call this endpoint.
      if (currentUser.authProvider !== 'GOOGLE') {
        return res.status(403).json({ message: "This endpoint is only for Google sign-in accounts." });
      }
      if ((currentUser as any).profileComplete !== false) {
        return res.status(409).json({ message: "Profile is already complete." });
      }

      const { displayName, accountId, tosAccepted } = req.body;
      const userId = req.user!.id;

      if (!tosAccepted) {
        return res.status(400).json({ message: "You must accept the Terms of Service to continue." });
      }
      if (!accountId || !/^\d{1,6}$/.test(String(accountId))) {
        return res.status(400).json({ message: "Account ID must be 1–6 digits." });
      }

      // Reserved-range enforcement (mirrors registration route)
      const isSuperadmin = (req.user as any)?.role === 'SUPERADMIN';
      const numericId = parseInt(String(accountId), 10);
      const isReserved = !isSuperadmin && (
        (numericId >= -2 && numericId <= 101) || numericId === 666 || numericId === 777 || numericId === 1134
      );
      if (isReserved) {
        return res.status(400).json({ message: "This account ID is reserved and can only be assigned by a platform admin." });
      }

      // Uniqueness check
      const existing = await storage.getUserByAccountId(String(accountId));
      if (existing && existing.id !== userId) {
        return res.status(409).json({ message: "That account ID is already taken. Please choose another." });
      }

      const updatedUser = await storage.updateUser(userId, {
        displayName: displayName || req.user!.fullName || req.user!.username,
        accountId: String(accountId),
        profileComplete: true,
        termsAcceptedAt: new Date(),
        privacyAcceptedAt: new Date(),
      } as any);

      logSecurityEvent('profile.completed', {
        event: 'PROFILE_COMPLETED',
        userId,
        accountId,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      const { password: _pw, authProviderId: _apid, ...safeUser } = updatedUser as any;
      return res.json({ user: safeUser });
    } catch (error) {
      logger.error("complete-profile error", { error: String(error) });
      return res.status(500).json({ message: "Failed to complete profile setup." });
    }
  });

  // Consumer social login verification (Google only)
  app.post("/api/auth/social-verify", async (req, res) => {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Enforce Google-only: reject tokens from any other sign-in provider
      const signInProvider = decodedToken.firebase?.sign_in_provider;
      if (signInProvider && signInProvider !== 'google.com') {
        return res.status(403).json({ message: "Only Google sign-in is supported." });
      }

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);
      let isNewUser = false;

      if (!user) {
        // Also check by email for existing users
        const existingUser = await storage.getUserByEmail(decodedToken.email || '');

        if (existingUser) {
          // Block Google login for privileged roles — social login is for consumers only
          const BLOCKED_ROLES = new Set(['BUSINESS', 'SUPPORT', 'ADMIN', 'SUPERADMIN', 'MANAGER', 'DRIVER']);
          if (BLOCKED_ROLES.has(existingUser.role as string)) {
            logger.warn('Google login blocked for privileged role', { userId: existingUser.id, role: existingUser.role });
            return res.status(403).json({ message: "This account type cannot use Google sign-in. Please use your email and password." });
          }

          // check if the existing user has authProvider === 'local'
          if (existingUser.authProvider === 'LOCAL' || !existingUser.authProvider) {
            return res.status(409).json({ message: "An account with this email already exists. Please login with your password instead." });
          }

          // Update existing user with Firebase auth details
          user = await storage.updateUser(existingUser.id, {
            authProvider: 'GOOGLE',
            authProviderId: decodedToken.uid,
            profilePicture: decodedToken.picture || existingUser.profilePicture,
            fullName: decodedToken.name || existingUser.fullName,
            emailVerified: true
          });
        } else {
          // Brand-new Google user — mark profileComplete: false so frontend
          // shows the "Finish Your Profile" screen to collect accountId + ToS acceptance.
          isNewUser = true;
          user = await storage.createUser({
            email: decodedToken.email || `noreply+${decodedToken.uid}@inbonaire.local`,
            username: decodedToken.name?.replace(/\s+/g, '').toLowerCase() || `user-${decodedToken.uid}`,
            fullName: decodedToken.name || null,
            profilePicture: decodedToken.picture || null,
            authProvider: 'GOOGLE',
            authProviderId: decodedToken.uid,
            role: 'CUSTOMER',
            emailVerified: true,
            profileComplete: false,
            password: await hashPassword(randomBytes(24).toString('hex')),
          } as any);

          logger.info(`New CUSTOMER user created via GOOGLE: ${user.id} (${user.email})`);
        }
      } else {
        // Returning Google user — block privileged roles
        const BLOCKED_ROLES = new Set(['BUSINESS', 'SUPPORT', 'ADMIN', 'SUPERADMIN', 'MANAGER', 'DRIVER']);
        if (BLOCKED_ROLES.has(user.role as string)) {
          logger.warn('Google login blocked for privileged role (returning user)', { userId: user.id, role: user.role });
          return res.status(403).json({ message: "This account type cannot use Google sign-in. Please use your email and password." });
        }

        if (!user.emailVerified) {
          // Returning social login user whose emailVerified flag was never set — backfill it now
          user = await storage.updateUser(user.id, { emailVerified: true });
        }
      }

      // Social-login users do not use passwords — clear any leftover admin reset flag
      if (user.passwordResetRequired) {
        user = await storage.updateUser(user.id, { passwordResetRequired: false });
      }

      // Create session using passport login
      return req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Session creation failed" });
        }

        // Include profileComplete so the frontend knows whether to show the
        // "Finish Your Profile" onboarding screen.
        const profileComplete = (user as any).profileComplete !== false;
        return res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role,
            profilePicture: user.profilePicture,
            profileComplete,
          },
          profileComplete,
          isNewUser,
        });
      });
    } catch (error) {
      logger.error("Social authentication error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Delete user account
  app.delete("/api/user/delete", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    try {
      const userId = req.user.id;

      // Delete user from database (this cascades to related records)
      await storage.deleteUser(userId);

      logger.info(`User account deleted: ${userId}`);
      logSecurityEvent('account.deleted', {
        event: 'ACCOUNT_DELETED',
        userId,
        endpoint: '/api/user/delete',
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      // Log out the user and destroy session before sending response
      return req.logout((logoutErr) => {
        if (logoutErr) {
          logger.error("Logout error during account deletion:", logoutErr);
        }
        
        if (req.session) {
          return req.session.destroy((sessionErr) => {
            if (sessionErr) {
              logger.error("Session destroy error:", sessionErr);
            }
            res.clearCookie('inbonaire.sid');
            return res.json({ message: "Account deleted successfully" });
          });
        } else {
          res.clearCookie('inbonaire.sid');
          return res.json({ message: "Account deleted successfully" });
        }
      });
    } catch (error) {
      logger.error("Account deletion error:", error);
      return res.status(500).json({ message: "Failed to delete account" });
    }
  });

  // Business account routes
  app.post("/api/business-auth/verify", async (req, res) => {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Block social login for business accounts (Google social login is for consumers only)
      const signInProvider = decodedToken.firebase?.sign_in_provider;
      if (signInProvider && signInProvider !== 'password') {
        return res.status(403).json({ 
          message: "Business accounts must be created and logged in to manually. Please use your email and password." 
        });
      }

      // Find user by Firebase UID or email
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        const existingUser = await storage.getUserByEmail(decodedToken.email || '');
        if (existingUser) {
          user = existingUser;
        }
      }

      if (!user) {
        return res.status(404).json({ message: "No business account found. Please register with email and password." });
      }

      if (user.role !== 'BUSINESS') {
        return res.status(403).json({ message: "This account does not have business access." });
      }

      // Create session using passport login
      return req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Session creation failed" });
        }

        return res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role
          }
        });
      });
    } catch (error) {
      logger.error("Business authentication error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Forgot Password - Request reset link
  app.post("/api/forgot-password", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const user = await storage.getUserByEmail(email);
      
      // Always return success to prevent email enumeration attacks
      if (!user) {
        logger.info(`Password reset requested for non-existent email: ${email}`);
        logSecurityEvent('password_reset.requested', {
          event: 'PASSWORD_RESET_REQUESTED',
          emailAttempted: email,
          userFound: false,
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        return res.json({ message: "If an account exists with that email, a reset link has been sent." });
      }

      // Check if user uses social login (no password to reset)
      if (user.authProvider !== 'LOCAL') {
        logger.info(`Password reset requested for social login user: ${email}`);
        logSecurityEvent('password_reset.requested', {
          event: 'PASSWORD_RESET_REQUESTED',
          userId: user.id,
          email,
          userFound: true,
          rejected: 'SOCIAL_LOGIN',
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        return res.json({ message: "If an account exists with that email, a reset link has been sent." });
      }

      // Check if user already has an unexpired reset token
      if (user.resetPasswordToken && user.resetPasswordExpiry && new Date(user.resetPasswordExpiry) > new Date()) {
        const host = req.get('host') || process.env.APP_URL || 'inbonaire.com';
        const protocol = req.protocol || 'https';
        const resetUrl = `${protocol}://${host}/reset-password?token=${user.resetPasswordToken}`;
        
        try {
          await sendPasswordResetEmail(email, resetUrl, user.fullName || user.username);
          return res.json({ message: "If an account exists with that email, a reset link has been sent." });
        } catch (err) {
          logger.error("Error resending reset email:", err);
          // Fall through to generate new token if resending failed
        }
      }

      // Generate reset token and set expiry (1 hour)
      const resetToken = generateResetToken();
      const resetExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      await storage.setResetPasswordToken(user.id, resetToken, resetExpiry);

      // Build reset URL - use the host from request for proper URL generation
      const host = req.get('host') || process.env.APP_URL || 'inbonaire.com';
      const protocol = req.protocol || 'https';
      const resetUrl = `${protocol}://${host}/reset-password?token=${resetToken}`;
      
      logSecurityEvent('password_reset.requested', {
        event: 'PASSWORD_RESET_REQUESTED',
        userId: user.id,
        email,
        userFound: true,
        tokenIssued: true,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      // Send password reset email via Gmail
      let resetEmailFailed = false;
      try {
        const emailSent = await sendPasswordResetEmail(email, resetUrl, user.fullName || user.username);
        if (emailSent) {
          logger.info(`Password reset email sent successfully to ${email}`);
        } else {
          resetEmailFailed = true;
          logger.warn(`Failed to send password reset email to ${email}`);
          if (process.env.NODE_ENV !== 'production') {
            logger.info(`[DEV ONLY] Reset link for ${email}: ${resetUrl}`);
          }
        }
      } catch (emailError: any) {
        resetEmailFailed = true;
        const errMsg = String(emailError?.message || emailError);
        const isGmailUnconfigured =
          errMsg.includes('No connection') ||
          errMsg.includes('not connected') ||
          errMsg.includes('Gmail not connected') ||
          errMsg.includes('access_token') ||
          errMsg.includes('X_REPLIT_TOKEN');
        if (isGmailUnconfigured) {
          logger.warn(`[forgot-password] Gmail connector not configured — reset email could not be sent to ${email}. Set up the Gmail integration in Replit to enable password reset emails.`);
        } else {
          logger.error(`Error sending password reset email to ${email}:`, emailError);
        }
        if (process.env.NODE_ENV !== 'production') {
          logger.info(`[DEV ONLY] Reset link for ${email}: ${resetUrl}`);
        }
      }

      return res.json({
        message: "If an account exists with that email, a reset link has been sent.",
        ...(resetEmailFailed && process.env.NODE_ENV !== 'production' ? { devResetUrl: resetUrl } : {}),
      });
    } catch (error) {
      logger.error("Forgot password error:", error);
      return res.status(500).json({ message: "Failed to process reset request" });
    }
  });

  // Reset Password - Validate token and set new password
  app.post("/api/reset-password", async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        return res.status(400).json({ message: "Token and password are required" });
      }

      if (password.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
      }

      const user = await storage.getUserByResetToken(token);

      if (!user) {
        logSecurityEvent('password_reset.invalid_token', {
          event: 'PASSWORD_RESET_INVALID_TOKEN',
          ip: req.ip,
          userAgent: req.get('user-agent') || undefined,
        });
        return res.status(400).json({ message: "Invalid or expired reset link" });
      }

      // Check if token has expired
      if (!user.resetPasswordExpiry || new Date() > new Date(user.resetPasswordExpiry)) {
        await storage.clearResetPasswordToken(user.id);
        logSecurityEvent('password_reset.expired_token', {
          event: 'PASSWORD_RESET_EXPIRED_TOKEN',
          userId: user.id,
          ip: req.ip,
        });
        return res.status(400).json({ message: "Reset link has expired. Please request a new one." });
      }

      // Hash new password and update user
      const hashedPassword = await hashPassword(password);
      await storage.updateUser(user.id, { password: hashedPassword, passwordResetRequired: false });
      await storage.clearResetPasswordToken(user.id);

      logger.info(`Password reset successful for user: ${user.email}`);
      logSecurityEvent('password_reset.completed', {
        event: 'PASSWORD_RESET_COMPLETED',
        userId: user.id,
        email: user.email,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });
      return res.json({ message: "Password has been reset successfully. You can now log in." });
    } catch (error) {
      logger.error("Reset password error:", error);
      return res.status(500).json({ message: "Failed to reset password" });
    }
  });

  app.get("/api/check-username/:username", async (req: Request, res: Response) => {
    try {
      const { username } = req.params as Record<string, string>;
      if (!username || username.length < 3) {
        return res.json({ available: false });
      }
      const existing = await storage.getUserByUsername(username);
      return res.json({ available: !existing });
    } catch (error) {
      logger.error("Check username error:", error);
      return res.status(500).json({ available: false });
    }
  });

  app.get("/api/check-email/:email", async (req: Request, res: Response) => {
    try {
      const { email } = req.params as Record<string, string>;
      if (!email || !email.includes("@")) {
        return res.json({ available: false });
      }
      const existing = await storage.getUserByEmail(email);
      return res.json({ available: !existing });
    } catch (error) {
      logger.error("Check email error:", error);
      return res.status(500).json({ available: false });
    }
  });

  // Validate reset token (for UI to show form or error)
  app.get("/api/validate-reset-token", async (req: Request, res: Response) => {
    try {
      const { token } = req.query;

      if (!token || typeof token !== 'string') {
        return res.status(400).json({ valid: false, message: "Token is required" });
      }

      const user = await storage.getUserByResetToken(token);

      if (!user) {
        return res.json({ valid: false, message: "Invalid reset link" });
      }

      if (!user.resetPasswordExpiry || new Date() > new Date(user.resetPasswordExpiry)) {
        return res.json({ valid: false, message: "Reset link has expired" });
      }

      return res.json({ valid: true, email: user.email });
    } catch (error) {
      logger.error("Validate reset token error:", error);
      return res.status(500).json({ valid: false, message: "Failed to validate token" });
    }
  });
}