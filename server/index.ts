import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { createServer } from 'http';
import fileUpload from 'express-fileupload';
import firestoreRoutes from './firestore/routes';
import uploadRoutes from './routes/upload';
import { startBillingJobs } from './billing-jobs';
import helmet from 'helmet';
import { sanitizeMiddleware } from './sanitize';
import { logger } from './logger';
import { authLimiter, apiLimiter, paymentLimiter, uploadLimiter } from './rate-limit';
import { validateObjectStorageConfig } from './cloud-storage';
import { safeErrorMessage, safeErrorStack } from './utils/errors';
import { storage } from './storage';
import { businesses } from '@shared/schema';
import { db } from './db';
import { isNull, or, eq, and } from 'drizzle-orm';

let isShuttingDown = false;

function gracefulShutdown(reason: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.error(`[SHUTDOWN] Initiating graceful shutdown: ${reason}`);
  const forceExit = setTimeout(() => {
    logger.error('[SHUTDOWN] Forced exit after timeout');
    process.exit(1);
  }, 5000);
  forceExit.unref();
  if (typeof (globalThis as any).__httpServer?.close === 'function') {
    (globalThis as any).__httpServer.close(() => {
      logger.error('[SHUTDOWN] HTTP server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
}

process.on('uncaughtException', (error) => {
  try {
    const msg = safeErrorMessage(error);
    const stack = safeErrorStack(error);
    logger.error(`[FATAL] Uncaught Exception: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  try {
    const msg = safeErrorMessage(reason);
    const stack = safeErrorStack(reason);
    logger.error(`[FATAL] Unhandled Promise Rejection: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown('unhandledRejection');
});

const app = express();

const isProduction = process.env.NODE_ENV === 'production' ||
  !(process.argv[1]?.endsWith('.ts') || import.meta.url?.endsWith('.ts'));

app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://*.firebaseapp.com", "https://*.googleapis.com", "https://maps.googleapis.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://*.firebaseio.com", "https://*.googleapis.com", "https://firestore.googleapis.com", "https://api.cybersource.com", "https://cxpay.transactiongateway.com", "https://api.sentoo.io", "https://api.openai.com", "wss:", "ws:"],
      frameSrc: ["'self'", "https://*.firebaseapp.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "blob:", "https:"],
      workerSrc: ["'self'", "blob:"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
}));

app.use('/api/login', authLimiter);
app.use('/api/register', authLimiter);
app.use('/api/forgot-password', authLimiter);
app.use('/api/reset-password', authLimiter);
app.use('/api/auth/social-verify', authLimiter);
app.use('/api/business-auth/verify', authLimiter);
app.use('/api/wallet/top-up', paymentLimiter);
app.use('/api/wallet/withdraw', paymentLimiter);
app.use('/api/wallet/transfer', paymentLimiter);
app.use('/api/wallet/charge', paymentLimiter);
app.use('/api/wallet/auto-topup', paymentLimiter);
app.use('/api/payments', paymentLimiter);
app.use('/api/support/orders', paymentLimiter);
app.post('/api/orders', paymentLimiter);
app.post('/api/orders/:id/request-refund', paymentLimiter);
app.post('/api/orders/:orderId/payment-intent', paymentLimiter);
app.post('/api/orders/:orderId/confirm-payment', paymentLimiter);
app.use('/api', apiLimiter);

app.use(express.json({
  verify: (req: any, _res, buf) => {
    if (req.url === '/api/webhooks/sentoo') {
      req.rawBody = buf.toString('utf8');
    }
  }
}));
app.use(express.urlencoded({ extended: false }));
app.use(sanitizeMiddleware);
app.use(fileUpload({
  limits: { fileSize: 50 * 1024 * 1024 },
  createParentPath: true
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const { pool } = await import('./db');

  app.get('/api/health', async (_req, res) => {
    const start = Date.now();
    try {
      const result = await pool.query('SELECT 1');
      const dbLatency = Date.now() - start;
      res.json({
        status: 'healthy',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: { connected: true, latencyMs: dbLatency },
        memory: {
          heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          rssUsedMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
        },
      });
    } catch (error: any) {
      logger.error('Health check failed - database unreachable:', error.message);
      res.status(503).json({
        status: 'unhealthy',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: { connected: false, error: error.message },
      });
    }
  });

  await registerRoutes(app);

  app.use('/api/firestore', firestoreRoutes);

  app.use('/api/upload', uploadLimiter);
  app.use('/api', uploadRoutes);

  await validateObjectStorageConfig();

  startBillingJobs();

  // One-time grace trial for existing businesses without an active subscription
  try {
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 30);

    const updated = await db.update(businesses)
      .set({
        isInFreeTrial: true,
        trialEndsAt,
        subscriptionStatus: 'active',
        subscriptionStartDate: new Date(),
        subscriptionType: 'BUSINESS_ACCOUNT',
      })
      .where(
        and(
          or(
            isNull(businesses.subscriptionStatus),
            eq(businesses.subscriptionStatus, 'inactive'),
            eq(businesses.subscriptionStatus, 'canceled'),
            eq(businesses.subscriptionStatus, 'past_due')
          ),
          isNull(businesses.trialEndsAt)
        )
      );
    logger.info('Grace trial applied to existing businesses without an active subscription');
  } catch (graceError) {
    logger.error('Failed to apply grace trial to existing businesses:', graceError);
  }

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    let status = 500;
    let message = "Internal Server Error";
    try {
      status = err?.status || err?.statusCode || 500;
      message = safeErrorMessage(err) || "Internal Server Error";
    } catch { /* safe defaults already set */ }

    if (status >= 500) {
      try {
        logger.error(`[Express] Server error on ${req.method} ${req.path}`, {
          status,
          message,
          stack: safeErrorStack(err),
          userId: (req as any).user?.id || req.session?.userId || 'anonymous',
          route: `${req.method} ${req.originalUrl}`,
        });
      } catch { /* prevent crash from logging */ }
    }

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  const httpServer = createServer(app);
  (globalThis as any).__httpServer = httpServer;

  const isDevMode = (
    process.argv[1]?.endsWith('.ts') ||
    import.meta.url?.endsWith('.ts')
  );
  const env = process.env.NODE_ENV || (isDevMode ? "development" : "production");
  console.log("Environment:", env);

  if (!process.env.SENTOO_WEBHOOK_SECRET) {
    logger.warn('[STARTUP] SENTOO_WEBHOOK_SECRET is not set. Sentoo bank payment webhooks will not verify signatures. Set this secret in your environment to enable webhook signature verification.');
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'default-secret') {
    logger.warn('[STARTUP] SESSION_SECRET is not set or uses a default value. Set a strong random string in your environment for secure session management.');
  }
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    logger.warn('[STARTUP] VAPID_PUBLIC_KEY and/or VAPID_PRIVATE_KEY are not set. Push notifications will be disabled until these are configured.');
  }

  if (env === "development") {
    await setupVite(app, httpServer);
    console.log("Using Vite development server");
  } else {
    serveStatic(app);
    console.log("Using static file serving for production");
  }

  const PORT = process.env.PORT || 5000;

  httpServer.on('error', (error: any) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(`Port ${PORT} is already in use. Please kill existing processes or use a different port.`);
      process.exit(1);
    } else {
      logger.error('Server error:', error);
      process.exit(1);
    }
  });

  httpServer.listen({
    port: PORT,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${PORT}`);
  });
})();
