# inBonaire

inBonaire is a local marketplace and community platform for the island of Bonaire — connecting residents with food, shopping, services, and events.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at `/api`)
- `pnpm --filter @workspace/inbonaire run dev` — run the frontend (proxied at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Drizzle ORM (PostgreSQL)
- Auth: Passport.js (local + Google OAuth) + express-session
- Storage: Replit Object Storage (images), Firebase/Firestore (real-time sync)
- Frontend: React + Vite + TailwindCSS v3 + Wouter (routing)
- i18n: Custom hook with en, nl, es, pap, zh JSON locale files
- Push notifications: Web Push (VAPID)
- Email: Gmail connector (via Replit integrations)

## Where things live

- `artifacts/api-server/src/routes/routes.ts` — all REST API routes (~28k lines, legacy monolith)
- `artifacts/api-server/src/storage.ts` — all DB access layer
- `artifacts/api-server/src/schema.ts` — Drizzle ORM schema (source of truth for DB)
- `artifacts/api-server/src/shared/` — shared constants, pricing, firestore schema
- `artifacts/api-server/src/firestore/` — Firestore repositories and sync routes
- `artifacts/inbonaire/src/lib/i18n/` — translation JSON files (en, nl, es, pap, zh)
- `artifacts/inbonaire/src/shared/` — frontend copies of shared types (schema, pricing, constants)

## Architecture decisions

- No OpenAPI codegen (routes.ts is too large/legacy; frontend uses direct fetch calls)
- Express 5 wildcard routes use regex patterns (e.g. `/^\/objects\/(.+)$/`) instead of `:param*` due to path-to-regexp v8 breaking change
- Shared code is duplicated to `src/shared/` in both artifacts (no lib package) to avoid circular deps
- Firebase Admin SDK is optional — app degrades gracefully if `FIREBASE_SERVICE_ACCOUNT` is not set
- Winston logger used in server (not pino) — imported from `./logger`

## Product

- Local marketplace for Bonaire: food ordering, shopping, services discovery, events
- Business dashboard for merchants with analytics, orders, and inventory management
- Community features: challenges, leaderboard, social interactions
- Multi-language support (English, Dutch, Spanish, Papiamentu, Mandarin)
- Map view for discovering nearby businesses

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- The API routes file (`routes/routes.ts`) is ~28k lines — avoid editing it wholesale
- **Active API route path**: `registerRoutes(app)` in `src/index.ts` is the live route integration. `src/routes/index.ts` is scaffold residue and is NOT imported; ignore it to avoid confusion.
- Express 5 changed wildcard route syntax: use regex instead of `:param*`
- Frontend `@shared/*` alias resolves to `src/shared/` (copies, not the api-server's shared/)
- `pnpm --filter @workspace/inbonaire run typecheck` — verify frontend types (not `build`)
- Firebase/Firestore features require `FIREBASE_SERVICE_ACCOUNT` env var

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
