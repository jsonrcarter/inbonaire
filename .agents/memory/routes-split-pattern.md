---
name: routes.ts split pattern
description: How routes/routes.ts was split into feature sub-modules, what pitfalls arose, and where things now live.
---

## Pattern

Each sub-file exports `registerXxxRoutes(app: Express): void` and registers directly on `app`.
All sub-files live in `artifacts/api-server/src/routes/` alongside `routes.ts`.
`routes.ts` imports and calls every `registerXxx` at the end of its own `registerRoutes()`.

## WebSocket server lifecycle

`createServer(app)` and `new WebSocketServer(...)` MUST be created inside `registerRoutes()` **before** any `wss.on('connection')` or `connectedClients` code, and before sub-module registrations. The `setGlobalWss(wss)` call shares the instance; sub-modules retrieve it via `getGlobalWss()` from `./realtime`.

**Why:** Extracting the budget section accidentally swept the httpServer/wss creation out, breaking the Teams WebSocket handlers that appear ~3000 lines earlier in the file.

## Key shared exports (routes/shared.ts)

`verificationCodes`, `onlineUserIds`, `isBusinessOpen`, `isBusinessActive`, `logRouteError`, `getAdPricing`, `acquirePaymentLock`, `releasePaymentLock`, `requireSubscriptionTier`, `getAverageResponseTime`.

`logSecurityEvent` is in `../logger`, NOT in `./shared`.

## DB table aliases used in routes.ts imports

`products as productsTable`, `tipAllocations as tipAllocationsTable`, `poolItems as poolItemsTable` — always use these aliases in sub-modules that reference those tables.

## Remaining direct routes in routes.ts (~10)

Auth middleware setup, GDPR export, forced-password-change gate, tax rates endpoint, and a few startup/middleware registrations stay in routes.ts; everything else is in sub-modules.

## Sub-module count (as of this session)

45 `.ts` files in `routes/`; routes.ts is ~1,415 lines (down from 36,786).

## How to apply

When adding new routes: create a `routes/feature-name.ts`, export `registerFeatureNameRoutes(app)`, wire it into the register block at the bottom of routes.ts. Never add routes directly to routes.ts body.
