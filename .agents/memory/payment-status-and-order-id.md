---
name: Payments — status enum & order_id nullability
description: Why payment writes/reads must use 'PAID' (not 'COMPLETED') and why payments.order_id is nullable.
---

# Payment status enum

`new_payment_status` (Drizzle `newPaymentStatusEnum`, used by `payments.status` and
`new_orders.payment_status`) has values: **PENDING | PAID | FAILED | REFUNDED | PARTIAL**.
There is **no `COMPLETED`**.

**Rule:** completed payments use `'PAID'`. Never write or compare payment status against
`'COMPLETED'`.
**Why:** an enum migration (old `payment_status` → `new_payment_status`) dropped `COMPLETED`
in favor of `PAID`. Code still using `'COMPLETED'` either 500s on INSERT (invalid enum value)
or silently never matches on SELECT (e.g. `getBusinessRevenue` read $0 because it filtered
`payments.status = 'COMPLETED'`).
**Note:** `new_order_status` (order lifecycle) DOES include `COMPLETED` — that's a different
enum; `orders.status = 'COMPLETED'` is fine. Only the *payment* status enum lacks it.

# payments.order_id is nullable (no FK, UNIQUE)

`payments.order_id` is `integer UNIQUE` (no foreign key) and **nullable**.
**Why:** the restaurant POS pays via `POST /api/payments/process` sending
`orderId: String(Date.now())` — a client timestamp with no persisted order row
(`new_orders.id` is a low serial). That overflowed int4 / violated NOT NULL → every POS
payment 500'd. Standalone/ad-hoc payments are a valid concept here, so order_id was made
nullable; UNIQUE still enforces 1:1 for order-linked payments (Postgres allows many NULLs).
**How to apply:** when inserting a payment, only set `order_id` if it's a valid positive
int4 referencing a real order; otherwise null. Revenue attribution joins payments→new_orders
via order_id, so null-order_id payments won't be attributed to a business (acceptable for
ad-hoc POS sales; revisit if itemized POS reporting is needed).
