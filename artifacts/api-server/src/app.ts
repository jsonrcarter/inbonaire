import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import fileUpload from "express-fileupload";
import { sanitizeMiddleware } from "./sanitize";
import { logger } from "./logger";
import { authLimiter, apiLimiter, paymentLimiter, uploadLimiter } from "./rate-limit";
import { safeErrorMessage, safeErrorStack } from "./utils/errors";
import { record, getVitalsSummary, getRecentErrors } from "./lib/performance-store";
import { authMiddleware, rbacMiddleware } from "./rbac";
import { probeFirebaseStorage, isFirebaseStorageAvailable } from "./firebase";
import { isSentryConfigured } from "./instrument";
import { isVapidConfigured } from "./push-notifications";

const app: Express = express();

const isProduction = process.env.NODE_ENV === "production";

app.use(
  helmet({
    contentSecurityPolicy: isProduction
      ? {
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
        }
      : false,
    crossOriginEmbedderPolicy: false,
  }),
);

// ── CORS — locked to known domains ────────────────────────────────────────────
// Static allowed origins: production domains + any extras from ALLOWED_ORIGINS
// (comma-separated env var, e.g. "https://staging.inbonaire.com").
// REPLIT_DOMAINS (comma-separated list of assigned *.replit.app domains for the
// deployed app) is automatically included so the published preview keeps working.
const _corsStaticOrigins = new Set<string>([
  'https://inbonaire.com',
  'https://www.inbonaire.com',
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
    : []),
  ...(process.env.REPLIT_DOMAINS
    ? process.env.REPLIT_DOMAINS.split(',').map(s => `https://${s.trim()}`).filter(s => s.length > 8)
    : []),
]);

// Replit preview/dev domains — matched by pattern so any workspace subdomain works.
// Covers *.replit.dev (workspace previews) and *.repl.co (legacy previews).
const _corsReplitRe = /^https?:\/\/[a-zA-Z0-9][a-zA-Z0-9.-]*\.(replit\.dev|repl\.co)(:\d+)?$/;

// Localhost — allowed in development only (never in production).
const _corsLocalhostRe = /^http:\/\/localhost(:\d+)?$/;

logger.info('[CORS] Allowed static origins', {
  origins: [..._corsStaticOrigins],
  replitPattern: _corsReplitRe.source,
  localhostAllowed: !isProduction,
});

app.use(
  cors({
    origin(origin, callback) {
      // No Origin header → same-origin or non-browser (curl, server-to-server): allow.
      if (!origin) return callback(null, true);

      if (
        _corsStaticOrigins.has(origin) ||
        _corsReplitRe.test(origin) ||
        (!isProduction && _corsLocalhostRe.test(origin))
      ) {
        return callback(null, true);
      }

      logger.warn('[CORS] Rejected cross-origin request', { origin });
      callback(new Error(`Origin '${origin}' is not allowed by CORS policy`));
    },
    credentials: true,
  }),
);

// ── Auth endpoints (low ceiling: 10 req / 15 min per IP) ──────────────────────
app.use("/api/login",                 authLimiter);
app.use("/api/register",              authLimiter);
app.use("/api/forgot-password",       authLimiter);
app.use("/api/reset-password",        authLimiter);
app.use("/api/auth/social-verify",    authLimiter);
app.use("/api/business-auth/verify",  authLimiter);
app.use("/api/verify-email/resend",   authLimiter); // OTP resend
app.use("/api/users/me/accept-terms", authLimiter); // prevents terms-spam

// ── Payment & webhook endpoints (tight: 20 req / min per IP) ──────────────────
app.use("/api/wallet/top-up",         paymentLimiter);
app.use("/api/wallet/withdraw",       paymentLimiter);
app.use("/api/wallet/transfer",       paymentLimiter);
app.use("/api/wallet/charge",         paymentLimiter);
app.use("/api/wallet/auto-topup",     paymentLimiter);
app.use("/api/payments",              paymentLimiter);
app.use("/api/webhooks",              paymentLimiter); // Sentoo + CXPay webhooks
app.post("/api/orders",                              paymentLimiter);
app.post("/api/orders/:id/request-refund",           paymentLimiter);
app.post("/api/orders/:orderId/payment-intent",      paymentLimiter);
app.post("/api/orders/:orderId/confirm-payment",     paymentLimiter);
app.post("/api/orders/:orderId/confirm-bank-payment",paymentLimiter);
app.post("/api/qr-payments/pay",                     paymentLimiter);

// ── File & image upload endpoints (20 req / min, keyed by user ID when authed) ─
app.use("/api/upload", uploadLimiter);
app.use("/api/objects", uploadLimiter);

// ── General API (200 req / min per IP, skips health + firestore) ───────────────
app.use("/api", apiLimiter);

app.use(
  express.json({
    limit: "50mb",
    verify: (req: any, _res, buf) => {
      if (req.url === "/api/webhooks/sentoo" || req.url === "/api/webhooks/cxpay") {
        req.rawBody = buf.toString("utf8");
      }
    },
  }),
);
app.use(express.urlencoded({ extended: false }));
app.use(sanitizeMiddleware);
app.use(
  fileUpload({
    limits: { fileSize: 200 * 1024 * 1024 },
    createParentPath: true,
  }),
);

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const path = req.path;

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      logger.info(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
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

app.get("/api/healthz", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

type ServiceStatus = "ok" | "degraded" | "unavailable" | "unconfigured";
interface HealthProbeCache {
  ts: number;
  storage: ServiceStatus;
  email: ServiceStatus;
}
let _healthProbeCache: HealthProbeCache | null = null;
const HEALTH_PROBE_TTL_MS = 30_000;

async function probeEmailService(): Promise<ServiceStatus> {
  try {
    // getUncachableGmailClient fetches a live access token from the Replit connector.
    // Successfully obtaining the client proves the Gmail integration is connected and
    // credentials are valid — sufficient to confirm email can be sent.
    const { getUncachableGmailClient } = await import("./gmail");
    await getUncachableGmailClient();
    return "ok";
  } catch (err: unknown) {
    const msg = String((err as any)?.message ?? err);
    if (
      msg.includes("No connection") ||
      msg.includes("not connected") ||
      msg.includes("not found") ||
      msg.includes("Gmail not connected") ||
      msg.includes("access_token") ||
      msg.includes("credentials") ||
      msg.includes("X_REPLIT_TOKEN")
    ) {
      return "unconfigured";
    }
    logger.warn(`[health/email] probe error: ${msg}`);
    return "degraded";
  }
}

app.get("/api/health", async (_req, res) => {
  const now = Date.now();

  let storageStatus: ServiceStatus;
  let emailStatus: ServiceStatus;

  if (_healthProbeCache && now - _healthProbeCache.ts < HEALTH_PROBE_TTL_MS) {
    storageStatus = _healthProbeCache.storage;
    emailStatus = _healthProbeCache.email;
  } else {
    [storageStatus, emailStatus] = await Promise.all([
      probeFirebaseStorage(),
      probeEmailService(),
    ]);
    _healthProbeCache = { ts: now, storage: storageStatus, email: emailStatus };
  }

  const webPushStatus: ServiceStatus = isVapidConfigured() ? "ok" : "unconfigured";
  const sentryStatus: ServiceStatus = isSentryConfigured() ? "ok" : "unconfigured";
  const firebaseStatus: ServiceStatus = isFirebaseStorageAvailable() ? storageStatus : "unconfigured";

  const overallOk = storageStatus !== "degraded" && emailStatus !== "degraded";

  res.json({
    status: overallOk ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      sentry: sentryStatus,
      firebase: firebaseStatus,
      webPush: webPushStatus,
      email: emailStatus,
      storage: storageStatus,
    },
  });
});

// ── Performance monitoring routes ───────────────────────────────────────────────────────────────

app.post("/api/vitals", (req, res) => {
  const { pageUrl, name, value, id, rating } = req.body || {};
  if (!name || typeof value !== "number") {
    res.status(400).json({ message: "Missing required fields: name, value" });
    return;
  }
  record({
    type: "web-vitals",
    pageUrl: pageUrl || req.headers.referer || "unknown",
    name,
    value,
    id: id || "unknown",
    rating: rating || "unknown",
    timestamp: Date.now(),
    userAgent: req.headers["user-agent"] as string | undefined,
  });
  logger.info(`[Vitals] ${name}=${value} (${rating})`, { pageUrl, name, value, rating });
  res.status(204).send();
});

app.post("/api/client-errors", (req, res) => {
  const { pageUrl, message, stack, source, lineno, colno } = req.body || {};
  if (!message) {
    res.status(400).json({ message: "Missing required field: message" });
    return;
  }
  record({
    type: "client-error",
    pageUrl: pageUrl || req.headers.referer || "unknown",
    message,
    stack,
    source,
    lineno,
    colno,
    timestamp: Date.now(),
    userAgent: req.headers["user-agent"] as string | undefined,
  });
  logger.error(`[Client Error] ${message}`, { pageUrl, source, lineno, colno, stack });
  res.status(204).send();
});

app.get("/api/vitals/summary", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), (req, res) => {
  const summary = getVitalsSummary();
  const errors = getRecentErrors(20);
  res.json({
    generatedAt: new Date().toISOString(),
    vitals: summary,
    recentErrors: errors,
  });
});

export default app;
