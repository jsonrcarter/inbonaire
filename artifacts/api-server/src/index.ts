// ⚠️  Sentry must be initialised before any other imports so it can instrument them.
import { initSentry, applySentryErrorHandler } from "./instrument";
initSentry();

import app from "./app";
import { logger } from "./logger";
import { registerRoutes } from "./routes/routes";
import firestoreRoutes from "./firestore/routes";
import uploadRoutes from "./routes/upload";
import { startBillingJobs } from "./billing-jobs";
import { startVibesJobs } from "./vibes-jobs";
import { startBookingReminderJobs } from "./booking-reminder-jobs";
import { startSupportEscalationJobs } from "./support-escalation-jobs";
import { safeErrorMessage, safeErrorStack } from "./utils/errors";
import { seedFounderAccounts, migrateFounderIds } from "./seed-founders";
import { pool } from "./db";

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
