// ⚠️  Sentry must be initialised before any other imports so it can instrument them.
import { initSentry, applySentryErrorHandler } from "./instrument";
initSentry();

import app from "./app";
import { logger } from "./logger";
import { registerRoutes } from "./routes/routes";
import firestoreRoutes from "./firestore/routes";
import uploadRoutes from "./routes/upload";
import sitemapRoutes from "./routes/sitemap";
import { startBillingJobs } from "./billing-jobs";
import { startVibesJobs } from "./vibes-jobs";
import { startBookingReminderJobs } from "./booking-reminder-jobs";
import { startSupportEscalationJobs } from "./support-escalation-jobs";
import { safeErrorMessage, safeErrorStack } from "./utils/errors";
import { seedFounderAccounts, migrateFounderIds } from "./seed-founders";
import { pool } from "./db";
import { isSentryConfigured } from "./instrument";
import { initializeFirebase, isFirebaseStorageAvailable } from "./firebase";
import { isVapidConfigured } from "./push-notifications";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

let isShuttingDown = false;

function gracefulShutdown(reason: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.error(`[SHUTDOWN] Initiating graceful shutdown: ${reason}`);
  const forceExit = setTimeout(() => {
    logger.error("[SHUTDOWN] Forced exit after timeout");
    process.exit(1);
  }, 5000);
  forceExit.unref();
  if (typeof (globalThis as any).__httpServer?.close === "function") {
    (globalThis as any).__httpServer.close(() => {
      logger.error("[SHUTDOWN] HTTP server closed");
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
}

process.on("uncaughtException", (error) => {
  try {
    const msg = safeErrorMessage(error);
    const stack = safeErrorStack(error);
    logger.error(`[FATAL] Uncaught Exception: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown("uncaughtException");
});

process.on("unhandledRejection", (reason) => {
  try {
    const msg = safeErrorMessage(reason);
    const stack = safeErrorStack(reason);
    logger.error(`[FATAL] Unhandled Promise Rejection: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown("unhandledRejection");
});

(async () => {
  try {
    await migrateFounderIds();
  } catch (err: any) {
    logger.error(`[migrate-founders] FATAL: Startup data migration failed — server cannot start safely: ${err?.message ?? err}`);
    process.exit(1);
  }

  try {
    await seedFounderAccounts();
  } catch (err: any) {
    logger.error(`[seed-founders] Startup seed failed — continuing without founder accounts: ${err?.message ?? err}`);
  }

  // Initialize Firebase Admin SDK (must happen before route registration
  // because routes such as /api/auth/social-verify depend on it).
  initializeFirebase();

  try {
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_events_end_date ON events (end_date)`);
    logger.info("[startup] Ensured index idx_events_end_date on events.end_date");
  } catch (err: any) {
    logger.error(`[startup] Failed to create events.end_date index — continuing: ${err?.message ?? err}`);
  }

  const httpServer = await registerRoutes(app);
  (globalThis as any).__httpServer = httpServer;

  app.use("/api/firestore", firestoreRoutes);
  app.use("/api", uploadRoutes);
  app.use("/api", sitemapRoutes);

  // Sentry error handler must be registered after all routes and before any
  // custom error handler so it can capture unhandled errors from route handlers.
  applySentryErrorHandler(app);

  // Final catch-all error handler — catches errors from registerRoutes et al.
  app.use((err: any, req: any, res: any, _next: any) => {
    let status = 500;
    let message = "Internal Server Error";
    try {
      status = err?.status || err?.statusCode || 500;
      message = safeErrorMessage(err) || "Internal Server Error";
    } catch { /* safe defaults */ }

    if (status >= 500) {
      try {
        logger.error(`[Express] Server error on ${req.method} ${req.path}`, {
          status,
          message,
          stack: safeErrorStack(err),
        });
      } catch { /* prevent crash */ }
    }

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  startBillingJobs();
  startVibesJobs();
  startBookingReminderJobs();
  startSupportEscalationJobs();

  // ── Production-only guardrails ─────────────────────────────────────────────
  if (process.env["NODE_ENV"] === "production") {
    if (process.env["FOUNDER_TEMP_PASSWORD"]) {
      logger.warn(
        "[startup] SECURITY WARNING: FOUNDER_TEMP_PASSWORD is still set in production. " +
        "Once founders have signed in and changed their passwords, remove this environment " +
        "variable from your Replit Secrets to eliminate the credential from the environment."
      );
    }
    if (!process.env["CXPAY_WEBHOOK_SECRET"]) {
      logger.warn(
        "[startup] SECURITY WARNING: CXPAY_WEBHOOK_SECRET is not set. " +
        "Inbound CXPay webhook requests cannot be verified and will be rejected. " +
        "Set CXPAY_WEBHOOK_SECRET in your Replit Secrets."
      );
    }
    if (!process.env["SENTRY_DSN"]) {
      logger.warn(
        "[startup] SENTRY_DSN is not set in production — errors will not be reported to Sentry."
      );
    }
  }

  const hasCxpay = !!(process.env["CXPAY_MERCHANT_ID"] && process.env["CXPAY_REST_KEY_ID"] && process.env["CXPAY_REST_SHARED_SECRET"]) || !!process.env["CXPAY_API_KEY"];

  const serviceChecklist = {
    sentry:   isSentryConfigured()         ? "active"       : "unconfigured",
    firebase: isFirebaseStorageAvailable()  ? "active"       : "unconfigured",
    webPush:  isVapidConfigured()           ? "active"       : "unconfigured",
    cxpay:    hasCxpay                      ? "active"       : "unconfigured",
  } as const;

  logger.info("[startup] Service checklist", serviceChecklist);

  if (serviceChecklist.sentry === "unconfigured") {
    logger.warn("[startup] Sentry not configured — errors will not be reported to Sentry. Set SENTRY_DSN to enable.");
  }
  if (serviceChecklist.firebase === "unconfigured") {
    logger.warn("[startup] Firebase not configured — image storage and push delivery are unavailable. Set VITE_FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS_JSON to enable.");
  }
  if (serviceChecklist.webPush === "unconfigured") {
    logger.warn("[startup] Web Push (VAPID) not configured — push notifications are unavailable. Set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY or they will be auto-generated from the database.");
  }
  if (serviceChecklist.cxpay === "unconfigured") {
    logger.warn("[startup] CXPay not configured — card payments are unavailable. Set CXPAY_MERCHANT_ID + CXPAY_REST_KEY_ID + CXPAY_REST_SHARED_SECRET to enable.");
  }
  httpServer.on("error", (error: any) => {
    if (error.code === "EADDRINUSE") {
      logger.error(`Port ${port} is already in use.`);
      process.exit(1);
    } else {
      logger.error("Server error:", error);
      process.exit(1);
    }
  });

  httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
    logger.info("Server listening", { port });
  });
})();
