---
name: API Server test patterns
description: Conventions, gotchas, and enum values for writing integration tests in artifacts/api-server/src/test/
---

## Required mock block
Every test file must hoist a `vi.mock(...)` block before imports for:
`push-notifications`, `gmail`, `firebase`, `cloud-storage`, `ad-campaign-service`,
`sync-manager`, `content-moderation`, `translation`, `object_storage`,
`subscription-service`, `inventory/product-controllers`, `logger`, `cxpayClient`, `sentooClient`.
See wallet.test.ts for the canonical block.

## Test user requirement
All test users must have `emailVerified: true` when created via `storage.createUser()`; without it `/api/login` returns 403.

## Enum values (as of schema at lib/db/src/schema/schema.ts)

| Enum | Valid values |
|---|---|
| `new_order_status` | PENDING, CONFIRMED, PREPARING, READY, PICKED_UP, DELIVERED, COMPLETED, CANCELLED, REJECTED |
| `delivery_status` | PENDING, ASSIGNED, PICKED_UP, IN_TRANSIT, DELIVERED, FAILED, CANCELLED |
| `dispute_type` | ORDER_ISSUE, PAYMENT_DISPUTE, REFUND_REQUEST, SERVICE_COMPLAINT, BUSINESS_MISCONDUCT, USER_COMPLAINT, OTHER |
| `wallet_transaction_type` | CREDIT, DEBIT, HOLD, RELEASE, GIFT_SENT, GIFT_RECEIVED (NO TRANSFER) |

## Route-level known bugs (as of writing)
- `POST /api/wallet/disputes` — calls `storage.createSupportTicket` without `userName`/`userEmail` → always 500.
- `PATCH /api/driver/orders/:orderId/status` ASSIGNED→PICKED_UP or IN_TRANSIT — calls `updateOrderStatus('OUT_FOR_DELIVERY')` which is not in `new_order_status` enum → always 500. Workaround: start delivery at IN_TRANSIT and test the DELIVERED transition (calls `updateOrderStatus('COMPLETED')` which is valid).
- `POST /api/admin/subscriptions/break` — notification delivery (createMessage/createUserNotification) throws inside the loop → results.successful = 0, but the core `updateBusiness` still commits since it runs before the throw. Test business state directly, not results.successful.

## Route-level bugs FIXED
- `POST /api/wallet/transfer` — was using invalid enum 'TRANSFER'; fixed to 'DEBIT' (sender) / 'CREDIT' (recipient).
- `POST /api/wallet/charge` — was missing `balanceBefore`/`balanceAfter` (NOT NULL); fixed by deriving from `atomicWalletDebit` return value.

## Pre-existing test file gotchas (now fixed)
- Any `storage.createUser()` call in a test `beforeAll` MUST include `emailVerified: true`; omitting it causes login 403 on every test.
- After `POST /api/register` in a test, call `storage.updateUser(newUserId, { emailVerified: true })` before logging in.
- auth.test.ts mockUser must have `emailVerified: true`; a test verifying unverified-user behavior should override with a local mock object and expect 403.
- `POST /api/bookings` checks `isBusinessActive()` (needs `subscriptionStatus: 'active'`) AND `getBusinessHours()` (needs rows for all 7 days) — seed both in beforeAll for booking tests.
- `isBusinessActive(biz)` final check: `return biz.subscriptionStatus === 'active'`. Simplest setup: `storage.updateBusiness(id, { subscriptionStatus: 'active' })`.
- CXPay webhook DECLINED status maps to `paymentStatus: 'FAILED'` (not 'PENDING') in the order row.

## GET /api/admin/disputes
Returns `{ disputes: [...], total: N }`, not a plain array.

## Promo-code validate response
Field is `discountAmount` (not `discount`). Value is a numeric string; use `parseFloat(...).toBeCloseTo(N, 1)` to avoid floating-point brittleness.

## createOrderDelivery in tests
Use `storage.createOrderDelivery({ ... } as InsertOrderDelivery)` (not raw `db.insert(orderDeliveries)`) so the record lands in the same test schema context that route handlers query.

**Why:** Raw `db.insert` can create records in a different schema isolation context causing route-level `db.select` to miss the row, producing phantom 403/500 errors.
