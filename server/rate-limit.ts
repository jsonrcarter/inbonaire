import type { Request, Response, NextFunction, RequestHandler } from 'express';

interface SlidingWindowBucket {
  timestamps: number[];
}

const rateLimitBuckets = new Map<string, SlidingWindowBucket>();

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateLimitBuckets.entries()) {
    bucket.timestamps = bucket.timestamps.filter(ts => now - ts < 120_000);
    if (bucket.timestamps.length === 0) rateLimitBuckets.delete(key);
  }
}, 60_000);

export function slidingWindowLimiter(opts: {
  windowMs: number;
  max: number;
  keyFn?: (req: Request) => string;
  errorMessage: string;
  skip?: (req: Request) => boolean;
}): RequestHandler {
  const { windowMs, max, errorMessage, skip } = opts;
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

    bucket.timestamps = bucket.timestamps.filter(ts => now - ts < windowMs);

    if (bucket.timestamps.length >= max) {
      const oldestInWindow = bucket.timestamps[0];
      const retryAfterMs = windowMs - (now - oldestInWindow);
      const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      res.set('RateLimit-Limit', String(max));
      res.set('RateLimit-Remaining', '0');
      res.set('RateLimit-Reset', String(retryAfterSeconds));
      return res.status(429).json({ error: errorMessage });
    }

    bucket.timestamps.push(now);
    const remaining = max - bucket.timestamps.length;
    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(remaining));
    next();
  };
}

export const authLimiter = slidingWindowLimiter({
  windowMs: 60_000,
  max: 10,
  keyFn: (req) => `auth:${req.ip ?? 'unknown'}`,
  errorMessage: 'Too Many Requests. Please try again later.',
});

export const apiLimiter = slidingWindowLimiter({
  windowMs: 60_000,
  max: 100,
  keyFn: (req) => `api:${req.ip ?? 'unknown'}`,
  errorMessage: 'Too Many Requests. Please slow down.',
  skip: (req) => {
    const url = req.originalUrl || req.path;
    return url === '/api/health' || url.startsWith('/api/firestore') || url.startsWith('/api/upload');
  },
});

export const paymentLimiter = slidingWindowLimiter({
  windowMs: 60_000,
  max: 10,
  keyFn: (req) => `pay:${req.ip ?? 'unknown'}`,
  errorMessage: 'Too Many Requests. Please try again shortly.',
});

export const uploadLimiter = slidingWindowLimiter({
  windowMs: 60_000,
  max: 20,
  keyFn: (req) => {
    const userId = (req as any).user?.id?.toString();
    if (userId) return `upload:user:${userId}`;
    return `upload:ip:${req.ip ?? 'unknown'}`;
  },
  errorMessage: 'Too Many Requests. Too many file uploads.',
});
