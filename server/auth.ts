import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";
import { verifyFirebaseToken } from "./firebase";
import { logger } from "./logger";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

// Account number validation and generation utilities
// Blocked number ranges and specific values (0-100 reserved for admin assignment only)
const BLOCKED_NUMBER_RANGE_START = 0;
const BLOCKED_NUMBER_RANGE_END = 100;
const BLOCKED_SPECIFIC_NUMBERS = ['666', '3091993', '1132024'];

// Check if an account number is blocked (reserved for master admin use only)
export function isBlockedAccountNumber(accountNumber: string): boolean {
  const num = parseInt(accountNumber, 10);
  
  // Check if it's in the blocked range (10-100)
  if (!isNaN(num) && num >= BLOCKED_NUMBER_RANGE_START && num <= BLOCKED_NUMBER_RANGE_END) {
    return true;
  }
  
  // Check if it's one of the specific blocked numbers
  if (BLOCKED_SPECIFIC_NUMBERS.includes(accountNumber)) {
    return true;
  }
  
  return false;
}

// Validate account number format (positive integer as string)
export function isValidAccountNumberFormat(accountNumber: string): boolean {
  // Must be a positive integer (no leading zeros allowed except for single digit)
  const num = parseInt(accountNumber, 10);
  return !isNaN(num) && num > 0 && accountNumber === String(num);
}

// Generate a unique account number (finds next available number starting from 101)
export async function generateUniqueAccountNumber(): Promise<string> {
  // Get the max account ID from storage to avoid loading all IDs
  const maxAccountId = await storage.getMaxAccountId();
  
  // If no account IDs exist yet, start from 101 (after blocked range)
  if (maxAccountId === null) {
    return '101';
  }
  
  // Start from max + 1, but ensure we're at least at 101
  let candidate = Math.max(101, maxAccountId + 1);
  
  // Skip any blocked numbers
  while (isBlockedAccountNumber(String(candidate))) {
    candidate++;
  }
  
  return String(candidate);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "inbonaire-local-marketplace-secret-2024-secure-key",
    resave: true, // Changed to true to save session on each request
    saveUninitialized: false,
    rolling: true, // Reset maxAge on every response
    store: storage.sessionStore,
    cookie: {
      secure: false, // Disabled for development - enable in production
      httpOnly: true, // Prevent XSS attacks
      maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year for demo testing
      sameSite: 'lax', // CSRF protection
      path: '/', // Ensure cookie is available on all paths
    },
    name: 'inbonaire.sid' // Custom session name
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        // Try username first
        let user = await storage.getUserByUsername(username);

        // If not found, try email
        if (!user) {
          user = await storage.getUserByEmail(username);
        }

        // If not found, try account ID
        if (!user) {
          user = await storage.getUserByAccountId(username);
        }

        if (!user || !user.password || !(await comparePasswords(password, user.password))) {
          return done(null, false, { message: 'Invalid credentials' });
        }

        // Biometric verification for SUPERADMIN (disabled for initial access)
        // TODO: Re-enable after SUPERADMIN sets up biometric credentials
        // if (user.role === 'SUPERADMIN') {
        //   const hasAccess = await storage.verifyBiometric(user.id, user.password);
        //   if (!hasAccess) {
        //     return done(null, false, { message: 'Access denied' });
        //   }
        // }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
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
      // Check username existence
      const existingUsername = await storage.getUserByUsername(req.body.username);
      if (existingUsername) {
        return res.status(400).send("Username already exists");
      }

      // Check email existence
      const existingEmail = await storage.getUserByEmail(req.body.email);
      if (existingEmail) {
        return res.status(400).send("Email already exists");
      }

      // Handle account number (accountId)
      let accountId: string;
      
      if (req.body.accountId) {
        // Manual account number provided
        const providedAccountId = String(req.body.accountId).trim();
        
        // Validate format
        if (!isValidAccountNumberFormat(providedAccountId)) {
          return res.status(400).send("Invalid account number format. Must be a positive integer.");
        }
        
        // Check if blocked (only master admin can use blocked numbers)
        if (isBlockedAccountNumber(providedAccountId)) {
          return res.status(400).send("This account number is reserved and cannot be used for registration.");
        }
        
        // Check if already in use
        const existingAccount = await storage.getUserByAccountId(providedAccountId);
        if (existingAccount) {
          return res.status(400).send("This account number is already taken.");
        }
        
        accountId = providedAccountId;
      } else {
        // Auto-generate unique account number
        accountId = await generateUniqueAccountNumber();
      }

      // Extract only valid user fields (fields that exist in the users table)
      const validUserFields = {
        accountId,
        username: req.body.username,
        email: req.body.email,
        password: await hashPassword(req.body.password),
        fullName: req.body.fullName || null,
        profilePicture: req.body.profilePicture || null,
        profilePictureType: req.body.profilePictureType || null,
        authProvider: req.body.authProvider || 'LOCAL',
        authProviderId: req.body.authProviderId || null,
        role: req.body.role || 'CUSTOMER',
        emailVerified: req.body.emailVerified || false,
        preferredLanguage: req.body.preferredLanguage || 'en',
      };

      const user = await storage.createUser(validUserFields);

      // If this is a business registration, create the business record
      if (req.body.role === 'BUSINESS' && req.body.businessName) {
        try {
          const business = await storage.createBusiness({
            name: req.body.businessName,
            description: req.body.businessDescription || '',
            businessType: req.body.businessType || 'RESTAURANT',
            category: req.body.businessCategory || 'OTHER',
            address: req.body.businessAddress || '',
            phone: req.body.businessPhone || '',
            website: req.body.businessWebsite || null,
            ownerId: user.id,
            isPremium: false,
            isVerified: false,
          });

          // Create business account linking user to business
          await storage.createBusinessAccount({
            userId: user.id,
            businessId: business.id,
            subscriptionType: 'NONE',
            isActive: true,
          });
        } catch (businessError) {
          logger.error('Failed to create business during registration:', businessError);
          // Continue with user registration even if business creation fails
          // The user can complete business setup later
        }
      }

      // Remove password from the response
      const userResponse = { ...user, password: undefined };

      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(userResponse);
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).send(info?.message || "Authentication failed");

      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);

        // Check if user wants to stay logged in
        const keepLoggedIn = req.body.keepLoggedIn === true;

        if (keepLoggedIn && req.session) {
          // Extend session to 30 days for persistent login
          req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
        }

        // Remove password from the response
        const userResponse = { ...user, password: undefined };
        res.status(200).json(userResponse);
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    // Remove password from the response
    const userResponse = { ...req.user, password: undefined };
    res.json(userResponse);
  });

  // Get business account information for the current user
  app.get("/api/user/business", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      // Get business account for the current user
      const businessAccount = await storage.getBusinessAccountByUserId(req.user.id);

      if (!businessAccount) {
        return res.status(404).json({ message: "No business account found for this user" });
      }

      // Get business details
      const business = await storage.getBusiness(businessAccount.businessId);

      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Return combined business and business account data
      res.json({
        businessAccount,
        business
      });
    } catch (error) {
      console.error("Error fetching business account:", error);
      res.status(500).json({ message: "Error fetching business account" });
    }
  });

  // Consumer social login verification (Google/Facebook)
  app.post("/api/auth/social-verify", async (req, res) => {
    try {
      const { idToken, provider } = req.body;

      if (!idToken) {
        return res.status(400).json({ message: "ID token is required" });
      }

      const decodedToken = await verifyFirebaseToken(idToken);

      if (!decodedToken) {
        return res.status(401).json({ message: "Invalid ID token" });
      }

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        // Also check by email for existing users
        const existingUser = await storage.getUserByEmail(decodedToken.email || '');

        if (existingUser) {
          // Update existing user with Firebase auth details
          const authProvider = provider === 'facebook' ? 'FACEBOOK' : 'GOOGLE';
          user = await storage.updateUser(existingUser.id, {
            authProvider: authProvider,
            authProviderId: decodedToken.uid,
            profilePicture: decodedToken.picture || existingUser.profilePicture,
            fullName: decodedToken.name || existingUser.fullName
          });
        } else {
          // Create new user with CUSTOMER role
          const authProvider = provider === 'facebook' ? 'FACEBOOK' : 'GOOGLE';
          user = await storage.createUser({
            email: decodedToken.email || `user-${decodedToken.uid}@example.com`,
            username: decodedToken.name?.replace(/\s+/g, '').toLowerCase() || `user-${decodedToken.uid}`,
            fullName: decodedToken.name || null,
            profilePicture: decodedToken.picture || null,
            authProvider: authProvider,
            authProviderId: decodedToken.uid,
            role: "CUSTOMER",
            password: await hashPassword(Math.random().toString(36))
          });

          logger.info(`New consumer user created via ${authProvider}: ${user.id} (${user.email})`);
        }
      }

      // Create session using passport login
      req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Session creation failed" });
        }

        // Return user without sensitive data
        res.json({ 
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            username: user.username,
            role: user.role,
            profilePicture: user.profilePicture
          }
        });
      });
    } catch (error) {
      logger.error("Social authentication error:", error);
      res.status(500).json({ message: "Authentication failed" });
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

      // Log out the user and destroy session before sending response
      req.logout((logoutErr) => {
        if (logoutErr) {
          logger.error("Logout error during account deletion:", logoutErr);
        }
        
        if (req.session) {
          req.session.destroy((sessionErr) => {
            if (sessionErr) {
              logger.error("Session destroy error:", sessionErr);
            }
            res.clearCookie('inbonaire.sid');
            res.json({ message: "Account deleted successfully" });
          });
        } else {
          res.clearCookie('inbonaire.sid');
          res.json({ message: "Account deleted successfully" });
        }
      });
    } catch (error) {
      logger.error("Account deletion error:", error);
      res.status(500).json({ message: "Failed to delete account" });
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

      // Find or create user
      let user = await storage.getUserByAuthProviderId(decodedToken.uid);

      if (!user) {
        // Also check by email for existing users
        const existingUser = await storage.getUserByEmail(decodedToken.email || '');

        if (existingUser) {
          // Update existing user with Firebase auth details
          user = await storage.updateUser(existingUser.id, {
            authProvider: "GOOGLE",
            authProviderId: decodedToken.uid,
            role: "BUSINESS", // Ensure business role
            profilePicture: decodedToken.picture || existingUser.profilePicture,
            fullName: decodedToken.name || existingUser.fullName
          });
        } else {
          // Create new user with BUSINESS role
          user = await storage.createUser({
            email: decodedToken.email || `business-${decodedToken.uid}@example.com`,
            username: decodedToken.name?.replace(/\s+/g, '').toLowerCase() || `business-${decodedToken.uid}`,
            fullName: decodedToken.name || null,
            profilePicture: decodedToken.picture || null,
            authProvider: "GOOGLE",
            authProviderId: decodedToken.uid,
            role: "BUSINESS",
            password: await hashPassword(Math.random().toString(36)) // Random password for Firebase users
          });

          logger.info(`New business user created: ${user.id} (${user.email})`);
        }
      } else if (user.role !== 'BUSINESS') {
        // Update role to BUSINESS if not already
        user = await storage.updateUser(user.id, { role: "BUSINESS" });
      }

      // Create session using passport login
      req.login(user, (err) => {
        if (err) {
          logger.error("Session creation error:", err);
          return res.status(500).json({ message: "Session creation failed" });
        }

        res.json({ 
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
      res.status(500).json({ message: "Authentication failed" });
    }
  });
}