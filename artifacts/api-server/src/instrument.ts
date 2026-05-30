/**
 * Sentry instrumentation for the API server.
 * Import this module at the very top of index.ts before other imports.
 * Initialization is gated on SENTRY_DSN being set — the app runs normally without it.
 */
import * as Sentry from "@sentry/node";
import type { Express, Request, Response, NextFunction } from "express";

const SENSITIVE_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "confirmpassword",
  "cardnumber",
  "pan",
  "cvv",
  "cvc",
  "pin",
  "ssn",
  "token",
  "secret",
  "otp",
]);

function scrubObject(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      result[key] = "[Filtered]";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      result[key] = scrubObject(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

let _sentryActive = false;

/** Returns true if Sentry was successfully initialized with a DSN. */
export function isSentryConfigured(): boolean {
  return _sentryActive;
}

export function initSentry(): void {
  const dsn = process.env["SENTRY_DSN"];
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: process.env["NODE_ENV"] ?? "development",
    release: process.env["npm_package_version"],
    // Capture 10% of traces in production to keep volume manageable
    tracesSampleRate: process.env["NODE_ENV"] === "production" ? 0.1 : 0,
    beforeSend(event: any) {
      // Scrub request body
      if (event.request?.data && typeof event.request.data === "object") {
        event.request.data = scrubObject(event.request.data as Record<string, unknown>);
      }
      // Scrub Authorization header
      if (event.request?.headers) {
        const headers = event.request.headers as Record<string, string>;
        if (headers["authorization"] || headers["Authorization"]) {
          const h = { ...headers };
          h["authorization"] = "[Filtered]";
          h["Authorization"] = "[Filtered]";
          event.request.headers = h;
        }
      }
      return event;
    },
  });
  _sentryActive = true;
}

/**
 * Call this after all app routes are registered (but before your custom catch-all error handler).
 *
 * Adds two error middlewares:
 *  1. A pre-capture middleware that sets Sentry user context from req.user
 *     (req.user is populated by Passport by the time error handlers run).
 *  2. Sentry's own Express error handler that captures the error.
 */
export function applySentryErrorHandler(app: Express): void {
  if (!process.env["SENTRY_DSN"]) return;

  // Set user context BEFORE Sentry captures the error.
  // Error middleware runs after all routes, so req.user is populated by Passport.
  app.use((err: any, req: Request, _res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (user) {
      Sentry.getCurrentScope().setUser({
        id:       String(user.id ?? ""),
        username: user.username ?? undefined,
        email:    user.email   ?? undefined,
        role:     user.role    ?? undefined,
      });
    }
    next(err);
  });

  Sentry.setupExpressErrorHandler(app);
}
