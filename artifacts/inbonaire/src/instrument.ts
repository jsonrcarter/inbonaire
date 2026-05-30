/**
 * Sentry instrumentation for the React frontend.
 * Import this module at the very top of main.tsx (before React or App imports).
 * Initialization is gated on SENTRY_DSN being set — the app runs normally without it.
 */
import * as Sentry from "@sentry/react";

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

// SENTRY_DSN is injected at build time via vite.config.ts `define`
declare const __SENTRY_DSN__: string;
const dsn = typeof __SENTRY_DSN__ !== "undefined" ? __SENTRY_DSN__ : "";

function hasAnalyticsConsent(): boolean {
  try {
    const raw = localStorage.getItem("inbonaire_cookie_consent_v2");
    if (!raw) return false;
    const consent = JSON.parse(raw) as { analytics?: boolean };
    return consent.analytics === true;
  } catch {
    return false;
  }
}

if (dsn && hasAnalyticsConsent()) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION,
    // Capture 10% of traces in production
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 0,
    // Capture replays only when errors occur
    replaysOnErrorSampleRate: 1.0,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    beforeSend(event) {
      // Scrub request body keys that may contain sensitive data
      if (event.request?.data && typeof event.request.data === "object") {
        event.request.data = scrubObject(event.request.data as Record<string, unknown>);
      }
      // Strip Authorization headers
      if (event.request?.headers) {
        const headers = { ...(event.request.headers as Record<string, string>) };
        delete headers["authorization"];
        delete headers["Authorization"];
        event.request.headers = headers;
      }
      return event;
    },
  });
}

export { Sentry };
