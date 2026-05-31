---
name: Scheduler DB resilience (Neon serverless)
description: Why background schedulers wrap DB calls in withDbRetry, and how to apply it safely.
---

# Scheduler DB resilience

The api-server connects to Postgres via `@neondatabase/serverless` over WebSocket
(`artifacts/api-server/src/db.ts`). Idle WebSocket connections can be silently
dropped by intermediate proxies and then reused from the pool, surfacing as
**transient** connection errors ("Connection terminated due to connection timeout",
ECONNRESET, 08006, etc.) — NOT schema/query bugs.

Background schedulers in `routes/cron-jobs.ts` run on short intervals and used to
log these as errors every cycle, creating noise and skipping a whole cycle on a
single blip.

**Rule:** Wrap scheduler DB calls in `withDbRetry(fn, { label })`
(`artifacts/api-server/src/utils/db-retry.ts`). It retries only transient
connection errors (exponential backoff + jitter, default 3 attempts) and re-throws
genuine errors immediately. In catch blocks, branch on `isTransientDbError(e)`:
log transient-survived-retries quietly (debug/warn with `code`+`message`), keep
full error-level logging for real errors.

**Why:** transient drops self-heal on the next interval; treating them as errors
buries genuine failures and inflates logs.

**How to apply:** wrap each write call *individually* (not a multi-write block) so
a transient retry never re-executes an already-committed sibling write
(e.g. don't retry releaseWalletHold + updateGiftOrderStatus as one unit). Reads
are safe to retry freely. Keep `isTransientDbError` patterns specific to
connection-level failures — avoid bare substrings like "timeout"/"websocket" that
could match genuine query errors.
