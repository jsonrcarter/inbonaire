import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";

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

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "inbonaire-local-marketplace-secret-2024-secure-key",
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
      httpOnly: true, // Prevent XSS attacks
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days default (can be extended to 30 days for persistent login)
      sameSite: 'lax' // CSRF protection
      rolling: false, // Don't reset expiration on activity for persistent sessions
    },
    rolling: false, // Don't reset expiration on activity for persistent sessions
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

        if (!user || !(await comparePasswords(password, user.password))) {
          return done(null, false, { message: 'Invalid credentials' });
        }

        // Additional verification for Superadmin
        if (user.role === 'SUPERADMIN') {
          const hasAccess = await storage.verifyBiometric(user.id, user.password);
          if (!hasAccess) {
            return done(null, false, { message: 'Access denied' });
          }
        }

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
      done(null, user);
    } catch (error) {
      done(error);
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

      const user = await storage.createUser({
        ...req.body,
        password: await hashPassword(req.body.password),
      });

      // If registering as a business account, create initial business account record
      if (user.role === 'BUSINESS') {
        try {
          // Check if a business entity exists with the user's name as a placeholder
          // This allows the user to complete their business profile later
          let business = await storage.createBusiness({
            name: user.fullName || `${user.username}'s Business`,
            description: "Business profile to be completed",
            businessType: "SERVICE", // Default, can be changed later
            email: user.email,
          });

          // Create the business account linking the user to the business
          await storage.createBusinessAccount({
            userId: user.id,
            businessId: business.id,
            acceptsOrders: false, // Default until setup is complete
          });
        } catch (businessError) {
          console.error("Error creating business account:", businessError);
          // We still continue even if business account creation fails - user can set it up later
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
    passport.authenticate("local", (err, user, info) => {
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