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
import { probeFirebaseStorage } from "./firebase";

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

app.use(cors({ origin: true, credentials: true }));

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

  const pushStatus: ServiceStatus =
    process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? "ok" : "unconfigured";

  const overallOk = storageStatus === "ok" && emailStatus !== "degraded";

  res.json({
    status: overallOk ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      storage: storageStatus,
      push: pushStatus,
      email: emailStatus,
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
