import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { createServer } from 'http';
import fileUpload from 'express-fileupload';
import firestoreRoutes from './firestore/routes';
import uploadRoutes from './routes/upload';
import { startBillingJobs } from './billing-jobs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { sanitizeMiddleware } from './sanitize';
import { logger } from './logger';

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
  logger.error('[FATAL] Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  logger.error('[FATAL] Unhandled Promise Rejection:', reason);
  gracefulShutdown('unhandledRejection');
});

const app = express();

const isProduction = process.env.NODE_ENV === 'production' ||
  !(process.argv[1]?.endsWith('.ts') || import.meta.url?.endsWith('.ts'));

app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://*.firebaseapp.com", "https://*.googleapis.com", "https://js.stripe.com", "https://maps.googleapis.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://*.firebaseio.com", "https://*.googleapis.com", "https://firestore.googleapis.com", "https://api.stripe.com", "https://api.cybersource.com", "https://cxpay.transactiongateway.com", "https://api.sentoo.io", "https://api.openai.com", "wss:", "ws:"],
      frameSrc: ["'self'", "https://js.stripe.com", "https://*.firebaseapp.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "blob:", "https:"],
      workerSrc: ["'self'", "blob:"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
}));

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: 'Too many attempts, please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests, please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/api/firestore'),
});

const paymentLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { error: 'Too many payment requests, please try again shortly.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/login', authLimiter);
app.use('/api/register', authLimiter);
app.use('/api/forgot-password', authLimiter);
app.use('/api/reset-password', authLimiter);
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
  limits: { fileSize: 50 * 1024 * 1024 }, // limit file size to 50MB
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

  startBillingJobs();

  // Firestore routes
  app.use('/api/firestore', firestoreRoutes);

  // File upload routes
  app.use('/api', uploadRoutes);

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    if (status >= 500) {
      logger.error(`[Express] Server error on ${req.method} ${req.path}`, {
        status,
        message: err.message,
        stack: err.stack,
        userId: (req as any).user?.id || req.session?.userId || 'anonymous',
        route: `${req.method} ${req.originalUrl}`,
      });
    }

    res.status(status).json({ message });
  });

  const httpServer = createServer(app);
  (globalThis as any).__httpServer = httpServer;

  // Detect environment: use NODE_ENV if explicitly set. Otherwise, check if
  // we're running a .ts source file (dev via tsx) or a compiled .js bundle.
  // Both process.argv[1] and import.meta.url are checked for robustness.
  const isDevMode = (
    process.argv[1]?.endsWith('.ts') ||
    import.meta.url?.endsWith('.ts')
  );
  const env = process.env.NODE_ENV || (isDevMode ? "development" : "production");
  console.log("Environment:", env);

  if (!process.env.SENTOO_WEBHOOK_SECRET) {
    logger.warn('[STARTUP] SENTOO_WEBHOOK_SECRET is not set. Sentoo bank payment webhooks will not verify signatures. Set this secret in your environment to enable webhook signature verification.');
  }
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    logger.warn('[STARTUP] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set as env vars. Push notifications will use fallback keys.');
  }

  if (env === "development") {
    await setupVite(app, httpServer);
    console.log("Using Vite development server");
  } else {
    serveStatic(app);
    console.log("Using static file serving for production");
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const PORT = process.env.PORT || 5000;

  // Proper error handling for the server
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