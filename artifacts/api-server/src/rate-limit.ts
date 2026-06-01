import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { pool } from './db';
import { logger } from './logger';

// ─── Configuration (env-var overrides) ────────────────────────────────────────
// All window values are in milliseconds; max values are request counts.

const AUTH_WINDOW_MS    = parseInt(process.env['RATE_LIMIT_AUTH_WINDOW_MS']    || String(15 * 60 * 1000), 10); // 15 min
const AUTH_MAX          = parseInt(process.env['RATE_LIMIT_AUTH_MAX']          || '10',  10);

const API_WINDOW_MS     = parseInt(process.env['RATE_LIMIT_API_WINDOW_MS']     || String(60 * 1000), 10);      // 1 min
const API_MAX           = parseInt(process.env['RATE_LIMIT_API_MAX']           || '200', 10);

const PAYMENT_WINDOW_MS = parseInt(process.env['RATE_LIMIT_PAYMENT_WINDOW_MS'] || String(60 * 1000), 10);     // 1 min
const PAYMENT_MAX       = parseInt(process.env['RATE_LIMIT_PAYMENT_MAX']       || '20',  10);

const UPLOAD_WINDOW_MS  = parseInt(process.env['RATE_LIMIT_UPLOAD_WINDOW_MS']  || String(60 * 1000), 10);
const UPLOAD_MAX        = parseInt(process.env['RATE_LIMIT_UPLOAD_MAX']        || '20',  10);

// ─── Postgres-backed sliding-window store ─────────────────────────────────────
// rate_limit_buckets table is defined in lib/db/src/schema/schema.ts.
// On first use we also run CREATE TABLE IF NOT EXISTS so the limiter works
// even if db:push hasn't been run yet (e.g. fresh clone).

let tableEnsured = false;

async function ensureTable(): Promise<void> {
  if (tableEnsured) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rate_limit_buckets (
        key        TEXT        PRIMARY KEY,
        timestamps JSONB       NOT NULL DEFAULT '[]'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_rl_buckets_updated_at
        ON rate_limit_buckets (updated_at)
    `);
    tableEnsured = true;
  } catch (err: any) {
    logger.warn('[RateLimit] Could not ensure table (will retry):', { message: err?.message });
  }
}

// Start ensuring the table immediately but don't block module load.
ensureTable();

// ─── In-memory fallback ───────────────────────────────────────────────────────
// Used when Postgres is temporarily unavailable so rate limiting degrades
// gracefully rather than taking down the whole request pipeline.

interface MemBucket { timestamps: number[] }
const memFallback = new Map<string, MemBucket>();

function memCheck(key: string, windowMs: number, max: number, nowMs: number): {
  allowed: boolean;
  count: number;
  oldestTs: number | null;
} {
  let bucket = memFallback.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    memFallback.set(key, bucket);
  }
  const cutoff = nowMs - windowMs;
  bucket.timestamps = bucket.timestamps.filter(ts => ts > cutoff);
  const allowed = bucket.timestamps.length < max;
  if (allowed) bucket.timestamps.push(nowMs);
  const oldestTs = bucket.timestamps.length > 0 ? bucket.timestamps[0] : null;
  return { allowed, count: bucket.timestamps.length, oldestTs };
}

// Prune the in-memory fallback every 5 minutes.
const LONGEST_WINDOW_MS = Math.max(AUTH_WINDOW_MS, API_WINDOW_MS, PAYMENT_WINDOW_MS, UPLOAD_WINDOW_MS);
setInterval(() => {
  const cutoff = Date.now() - LONGEST_WINDOW_MS;
  for (const [key, bucket] of memFallback.entries()) {
    bucket.timestamps = bucket.timestamps.filter(ts => ts > cutoff);
    if (bucket.timestamps.length === 0) memFallback.delete(key);
  }
}, 5 * 60_000).unref();

// ─── Postgres check ───────────────────────────────────────────────────────────
// Uses a serialised transaction with SELECT … FOR UPDATE so only one request
// can read-modify-write a given key at a time, even across server instances.
//
// Protocol per request:
//   1. BEGIN
//   2. INSERT … ON CONFLICT DO NOTHING  ← create row if new key
//   3. SELECT … FOR UPDATE              ← lock row, read + filter timestamps
//   4. Compute allowed = existing.length < max in JS
//   5. UPDATE timestamps (append nowMs only when allowed)
//   6. COMMIT
//
// Properties:
//   • No lost-update / concurrent bypass: the row lock serialises all
//     concurrent requests for the same key.
//   • Rejected requests are never stored: bucket never inflates.
//   • allowed is unambiguous (checked against pre_count, not post_count).
//   • oldestTs is always set for allowed requests (uses nowMs for new
//     buckets) so RateLimit-Reset header is always present.
//   • Falls back to in-memory if the DB is unavailable.

interface PgCheckResult {
  allowed: boolean;
  count: number;
  /** Oldest active timestamp in the window; null only when denied and
   *  no timestamps survived the filter (shouldn't happen in practice). */
  oldestTs: number | null;
}

async function pgCheck(
  key: string,
  windowMs: number,
  max: number,
  nowMs: number,
): Promise<PgCheckResult> {
  if (!tableEnsured) await ensureTable();

  const cutoffMs = nowMs - windowMs;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Ensure the row exists — no-op if the key is already there.
    await client.query(
      `INSERT INTO rate_limit_buckets (key, timestamps, updated_at)
       VALUES ($1, '[]'::jsonb, NOW())
       ON CONFLICT (key) DO NOTHING`,
      [key],
    );

    // 2. Lock the row and read current timestamps (pre-filtered).
    //    jsonb_array_elements_text returns text; we keep as strings and
    //    convert to numbers in JS to avoid int8 → string pg coercion issues.
    const { rows } = await client.query<{ filtered: string[] | null }>(
      `SELECT ARRAY(
         SELECT val
         FROM jsonb_array_elements_text(timestamps) AS val
         WHERE val::bigint > $2
         ORDER BY val::bigint
       ) AS filtered
       FROM rate_limit_buckets
       WHERE key = $1
       FOR UPDATE`,
      [key, cutoffMs],
    );

    const existing: number[] = (rows[0]?.filtered ?? []).map(Number);
    const preCount            = existing.length;
    const allowed             = preCount < max;
    const newTimestamps       = allowed ? [...existing, nowMs] : existing;

    // 3. Write back (only appends when allowed).
    await client.query(
      `UPDATE rate_limit_buckets
       SET timestamps = $2::jsonb, updated_at = NOW()
       WHERE key = $1`,
      [key, JSON.stringify(newTimestamps)],
    );

    await client.query('COMMIT');

    // oldestTs is used for RateLimit-Reset and Retry-After headers.
    // For a brand-new allowed request (empty bucket), use nowMs so the
    // reset header always points at the end of the current window.
    const oldestTs = existing.length > 0 ? existing[0] : (allowed ? nowMs : null);

    return { allowed, count: allowed ? preCount + 1 : preCount, oldestTs };
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* ignore rollback errors */ }
    throw err;
  } finally {
    client.release();
  }
}

// ─── Core factory ─────────────────────────────────────────────────────────────

export function slidingWindowLimiter(opts: {
  windowMs: number;
  max: number;
  keyFn?: (req: Request) => string;
  message: string;
  skip?: (req: Request) => boolean;
}): RequestHandler {
  const { windowMs, max, message, skip } = opts;
  const keyFn = opts.keyFn ?? ((req: Request) => req.ip ?? 'unknown');

  return async (req: Request, res: Response, next: NextFunction) => {
    if (skip && skip(req)) return next();

    const key   = keyFn(req);
    const nowMs = Date.now();

    let result: PgCheckResult;

    try {
      result = await pgCheck(key, windowMs, max, nowMs);
    } catch (err: any) {
      // DB unavailable — degrade to in-memory fallback and log a warning.
      logger.warn('[RateLimit] Postgres unavailable, using in-memory fallback', {
        key,
        message: err?.message,
      });
      result = memCheck(key, windowMs, max, nowMs);
    }

    const { allowed, count, oldestTs } = result;

    // Set standard rate-limit response headers regardless of allow/deny.
    const remaining = Math.max(0, max - count);
    res.set('RateLimit-Limit',     String(max));
    res.set('RateLimit-Remaining', String(remaining));

    if (!allowed) {
      const retryAfterMs   = oldestTs != null ? windowMs - (nowMs - oldestTs) : windowMs;
      const retryAfterSecs = Math.max(1, Math.ceil(retryAfterMs / 1000));
      const resetEpoch     = Math.ceil((nowMs + retryAfterMs) / 1000);

      res.set('Retry-After',     String(retryAfterSecs));
      res.set('RateLimit-Reset', String(resetEpoch));

      return res.status(429).json({
        error: 'TOO_MANY_REQUESTS',
        message,
        retryAfter: retryAfterSecs,
      });
    }

    if (oldestTs != null) {
      const resetEpoch = Math.ceil((oldestTs + windowMs) / 1000);
      res.set('RateLimit-Reset', String(resetEpoch));
    }

    next();
  };
}

// ─── Cleanup job ──────────────────────────────────────────────────────────────
// Delete rows that haven't been touched in longer than the longest window.
// Runs every 5 minutes; does not block server startup.

const CLEANUP_INTERVAL_MS  = 5 * 60_000;
const CLEANUP_RETENTION_MS = LONGEST_WINDOW_MS + 60_000; // a little extra buffer

setInterval(async () => {
  try {
    const cutoff = new Date(Date.now() - CLEANUP_RETENTION_MS).toISOString();
    const result = await pool.query(
      `DELETE FROM rate_limit_buckets WHERE updated_at < $1`,
      [cutoff],
    );
    if ((result.rowCount ?? 0) > 0) {
      logger.info(`[RateLimit] Pruned ${result.rowCount} stale bucket(s)`);
    }
  } catch (err: any) {
    logger.warn('[RateLimit] Cleanup query failed:', { message: err?.message });
  }
}, CLEANUP_INTERVAL_MS).unref();

// ─── Named limiters ───────────────────────────────────────────────────────────

// In non-production environments, skip rate limiting for requests originating
// from localhost so that automated e2e tests and local development tooling are
// never blocked by the auth limiter.
const isLocalhostDev = (req: Request): boolean =>
  process.env['NODE_ENV'] !== 'production' &&
  (req.ip === '::1' || req.ip === '127.0.0.1' || req.ip === '::ffff:127.0.0.1');

/** Auth endpoints: login, register, password reset, OTP resend */
export const authLimiter = slidingWindowLimiter({
  windowMs: AUTH_WINDOW_MS,
  max:      AUTH_MAX,
  keyFn:    (req) => `auth:${req.ip ?? 'unknown'}`,
  message:  `Too many attempts. Please try again in ${Math.ceil(AUTH_WINDOW_MS / 60_000)} minutes.`,
  skip:     isLocalhostDev,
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
      url === '/api/healthz'         ||
      url === '/api/health'          ||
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
