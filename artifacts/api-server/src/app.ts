import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import fileUpload from "express-fileupload";
import { sanitizeMiddleware } from "./sanitize";
import { logger } from "./logger";
import { authLimiter, apiLimiter, paymentLimiter } from "./rate-limit";
import { safeErrorMessage, safeErrorStack } from "./utils/errors";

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

app.use("/api/login", authLimiter);
app.use("/api/register", authLimiter);
app.use("/api/forgot-password", authLimiter);
app.use("/api/reset-password", authLimiter);
app.use("/api/auth/social-verify", authLimiter);
app.use("/api/business-auth/verify", authLimiter);
app.use("/api/wallet/top-up", paymentLimiter);
app.use("/api/wallet/withdraw", paymentLimiter);
app.use("/api/wallet/transfer", paymentLimiter);
app.use("/api/wallet/charge", paymentLimiter);
app.use("/api/wallet/auto-topup", paymentLimiter);
app.use("/api/payments", paymentLimiter);
app.post("/api/orders", paymentLimiter);
app.post("/api/orders/:id/request-refund", paymentLimiter);
app.post("/api/orders/:orderId/payment-intent", paymentLimiter);
app.post("/api/orders/:orderId/confirm-payment", paymentLimiter);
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

export default app;
