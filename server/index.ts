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

let isShuttingDown = false;

function gracefulShutdown(reason: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.error(`[SHUTDOWN] Initiating graceful shutdown: ${reason}`);
  const forceExit = setTimeout(() => {
    console.error('[SHUTDOWN] Forced exit after timeout');
    process.exit(1);
  }, 5000);
  forceExit.unref();
  if (typeof (globalThis as any).__httpServer?.close === 'function') {
    (globalThis as any).__httpServer.close(() => {
      console.error('[SHUTDOWN] HTTP server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
}

process.on('uncaughtException', (error) => {
  console.error('[FATAL] Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  console.error('[FATAL] Unhandled Promise Rejection:', reason);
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
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 200,
  message: { error: 'Too many requests, please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/api/firestore'), // Skip internal sync
});

app.use('/api/login', authLimiter);
app.use('/api/register', authLimiter);
app.use('/api/forgot-password', authLimiter);
app.use('/api/reset-password', authLimiter);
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
  await registerRoutes(app);

  // Start background billing jobs (auto top-up via CXPay vault)
  startBillingJobs();

  // Firestore routes
  app.use('/api/firestore', firestoreRoutes);

  // File upload routes
  app.use('/api', uploadRoutes);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    if (status >= 500) {
      console.error('[Express] Server error:', err.stack || err);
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
      console.error(`Port ${PORT} is already in use. Please kill existing processes or use a different port.`);
      process.exit(1);
    } else {
      console.error('Server error:', error);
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