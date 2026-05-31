---
name: Scheduler DB resilience (Neon serverless)
description: Why background schedulers retry transient DB errors, and the safety rules for doing so.
---

# Scheduler DB resilience

The api-server talks to Postgres via `@neondatabase/serverless` over WebSocket.
Idle WS connections get silently dropped by proxies and reused from the pool,
surfacing as **transient** connection errors ("Connection terminated due to
connection timeout", ECONNRESET, SQLSTATE 08006, etc.) — these are NOT
schema/query bugs and self-heal on the next attempt.

**Decision:** background schedulers retry only transient connection errors with
bounded backoff and re-throw genuine errors immediately; transient failures that
survive retries are logged quietly (debug), real errors keep full error-level
visibility.

**Why:** treating self-healing blips as errors buries genuine failures and floods
logs every cycle; failing the whole cycle skips real work.

**How to apply (safety rules):**
- Retry each **write individually**, never a multi-write block — a retry must
  never re-execute an already-committed sibling write (idempotency hazard).
- Reads are safe to retry freely.
- In dedupe/once-only schedulers, mark an item "done" **only after** dispatch
  succeeds; marking before the DB work means a transient failure permanently
  skips it. Genuine not-found rows (empty result, not a thrown error) *should*
  be marked to avoid re-querying every cycle.
- Keep transient-error classification specific to connection-level signatures;
  avoid bare substrings like "timeout"/"websocket" that match real query errors.
