import type { Request, Response, NextFunction, RequestHandler } from 'express';

// ─── Configuration (env-var overrides) ────────────────────────────────────────
// All window values are in milliseconds; max values are request counts.

const AUTH_WINDOW_MS   = parseInt(process.env['RATE_LIMIT_AUTH_WINDOW_MS']    || String(15 * 60 * 1000), 10); // 15 min
const AUTH_MAX         = parseInt(process.env['RATE_LIMIT_AUTH_MAX']          || '10',  10);

const API_WINDOW_MS    = parseInt(process.env['RATE_LIMIT_API_WINDOW_MS']     || String(60 * 1000), 10);      // 1 min
const API_MAX          = parseInt(process.env['RATE_LIMIT_API_MAX']           || '200', 10);

const PAYMENT_WINDOW_MS = parseInt(process.env['RATE_LIMIT_PAYMENT_WINDOW_MS'] || String(60 * 1000), 10);     // 1 min
const PAYMENT_MAX      = parseInt(process.env['RATE_LIMIT_PAYMENT_MAX']       || '20',  10);

const UPLOAD_WINDOW_MS = parseInt(process.env['RATE_LIMIT_UPLOAD_WINDOW_MS']  || String(60 * 1000), 10);
const UPLOAD_MAX       = parseInt(process.env['RATE_LIMIT_UPLOAD_MAX']        || '20',  10);

// ─── In-memory sliding-window store ──────────────────────────────────────────

interface SlidingWindowBucket {
  timestamps: number[];
}

const rateLimitBuckets = new Map<string, SlidingWindowBucket>();

// Cleanup interval: prune stale buckets every minute.
// Use the longest configured window so short-lived buckets for longer windows
// are not evicted prematurely.
const LONGEST_WINDOW_MS = Math.max(AUTH_WINDOW_MS, API_WINDOW_MS, PAYMENT_WINDOW_MS, UPLOAD_WINDOW_MS);

setInterval(() => {
  const cutoff = Date.now() - LONGEST_WINDOW_MS;
  for (const [key, bucket] of rateLimitBuckets.entries()) {
    bucket.timestamps = bucket.timestamps.filter(ts => ts > cutoff);
    if (bucket.timestamps.length === 0) rateLimitBuckets.delete(key);
  }
}, 60_000).unref();

// ─── Core factory ─────────────────────────────────────────────────────────────

export function slidingWindowLimiter(opts: {
  windowMs: number;
  max: number;
  keyFn?: (req: Request) => string;
  message: string;
  skip?: (req: Request) => boolean;
}): RequestHandler {
  const { windowMs, max, message, skip } = opts;
  const keyFn = opts.keyFn || ((req: Request) => req.ip ?? 'unknown');

  return (req: Request, res: Response, next: NextFunction) => {
    if (skip && skip(req)) return next();

    const key = keyFn(req);
    const now = Date.now();

    let bucket = rateLimitBuckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      rateLimitBuckets.set(key, bucket);
    }

    // Evict timestamps outside the window
    bucket.timestamps = bucket.timestamps.filter(ts => now - ts < windowMs);

    if (bucket.timestamps.length >= max) {
      const oldestInWindow  = bucket.timestamps[0];
      const retryAfterMs    = windowMs - (now - oldestInWindow);
      const retryAfterSecs  = Math.ceil(retryAfterMs / 1000);

      res.set('Retry-After',        String(retryAfterSecs));
      res.set('RateLimit-Limit',    String(max));
      res.set('RateLimit-Remaining','0');
      res.set('RateLimit-Reset',    String(Math.ceil((now + retryAfterMs) / 1000)));

      return res.status(429).json({
        error: 'TOO_MANY_REQUESTS',
        message,
        retryAfter: retryAfterSecs,
      });
    }

    bucket.timestamps.push(now);
    const remaining = max - bucket.timestamps.length;
    res.set('RateLimit-Limit',    String(max));
    res.set('RateLimit-Remaining',String(remaining));
    res.set('RateLimit-Reset',    String(Math.ceil((now + windowMs) / 1000)));
    next();
  };
}

// ─── Named limiters ───────────────────────────────────────────────────────────

/** Auth endpoints: login, register, password reset, OTP resend */
export const authLimiter = slidingWindowLimiter({
  windowMs: AUTH_WINDOW_MS,
  max:      AUTH_MAX,
  keyFn:    (req) => `auth:${req.ip ?? 'unknown'}`,
  message:  `Too many attempts. Please try again in ${Math.ceil(AUTH_WINDOW_MS / 60_000)} minutes.`,
});

/** General API: all /api routes not covered by a tighter limiter */
export const apiLimiter = slidingWindowLimiter({
  windowMs: API_WINDOW_MS,
  max:      API_MAX,
  keyFn:    (req) => `api:${req.ip ?? 'unknown'}`,
  message:  'Too many requests. Please slow down.',
  skip: (req) => {
    const url = req.originalUrl || req.path;
    return (
      url === '/api/healthz' ||
      url === '/api/health'  ||
      url.startsWith('/api/firestore')
    );
  },
});

/** Payment and webhook endpoints */
export const paymentLimiter = slidingWindowLimiter({
  windowMs: PAYMENT_WINDOW_MS,
  max:      PAYMENT_MAX,
  keyFn:    (req) => `pay:${req.ip ?? 'unknown'}`,
  message:  'Too many payment requests. Please try again shortly.',
});

/** File/image upload endpoints */
export const uploadLimiter = slidingWindowLimiter({
  windowMs: UPLOAD_WINDOW_MS,
  max:      UPLOAD_MAX,
  keyFn: (req) => {
    const userId = (req as any).user?.id?.toString();
    if (userId) return `upload:user:${userId}`;
    return `upload:ip:${req.ip ?? 'unknown'}`;
  },
  message: 'Too many uploads. Please wait before uploading more files.',
});
