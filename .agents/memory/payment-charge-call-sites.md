---
name: Card charge call sites vs /api/orders
description: Where CXPay cards actually get charged — and why /api/orders is NOT a charge site.
---

# Card charges go through createCharge/chargeVault, not /api/orders

`POST /api/orders` (routes/orders.ts) does NOT charge cards. Its non-wallet
branch (the `else`) creates the order with `paymentStatus: 'PENDING'` and ignores
any `cardToken`/billing fields in the body. Only the wallet branch debits funds
inline.

The real CXPay charge call sites (those calling `createCharge` / `chargeVault`)
are: user-commerce top-up + `/api/payments/process`, subscription-service
(`createSubscription`), tours, rentals, ads-deals. These are the sites that must
forward `ChargeOptions` (billingAddress / payerAuth / binCountry).

Checkout (checkout-wizard.tsx) creates the order via `/api/orders` (PENDING) and
then, for new-card payments only, charges through `/api/payments/process` (which
calls `createCharge` with the security options). `/api/payments/process` flips the
order's `paymentStatus` to PAID when given a real, in-range `order_id`.

**Why:** when wiring 3DS/AVS/CVV through "all charge call sites," it's tempting to
target the checkout order route — but checkout card orders are created PENDING and
the charge (if any) happens elsewhere. Passing security fields to `/api/orders` is
harmless (backend ignores unknown fields by design) but has no effect.

**How to apply:** to thread anything into the card-charge path, edit the
`createCharge`/`chargeVault` callers above, not orders.ts.
