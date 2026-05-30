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

## Account ID Rules

- Account ID is the **public-facing identifier** shown on profiles, QR codes, and search results. It is a numeric string, 1–6 digits, separate from the internal database row ID.
- Users may pick their own ID or use the random generator (suggests a 5–6 digit number from 10000–999999, well clear of the reserved low range).
- **Reserved ranges** (only SUPERADMIN may assign these; regular registration is blocked):
  - -2 through 101 inclusive
  - Specific numbers: 666, 777, 1134
- Existing accounts with reserved IDs remain active and untouched.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Google Sign-In (Firebase OAuth) — Setup Checklist

For "Continue with Google" to work end-to-end, two things must be configured:

### 1. Required Replit Secrets

| Secret | Required | Notes |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Yes | Firebase project Web API key |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase Web app ID |
| `VITE_FIREBASE_AUTH_DOMAIN` | No | Defaults to `{projectId}.firebaseapp.com`. Set only if you use a custom auth domain. |
| `GOOGLE_APPLICATION_CREDENTIALS_JSON` | Yes (backend) | Service account JSON for Firebase Admin SDK (token verification) |

If any of the first three secrets are missing, `googleProvider` will be `null` and the Google button will be disabled automatically with a tooltip.

### 2. Firebase Console — Authorized Domains

In the [Firebase Console](https://console.firebase.google.com) → your project → **Authentication → Settings → Authorized domains**, add:
- `localhost` (dev, usually pre-added)
- Your Replit preview domain — find it in `$REPLIT_DEV_DOMAIN` (e.g. `6ed56e1b-...riker.replit.dev`)
- Your production domain (e.g. `inbonaire.replit.app` or custom domain)

Without this step, `signInWithPopup` will throw `auth/unauthorized-domain` even when all secrets are set correctly.

## Gotchas

- The API routes file (`routes/routes.ts`) is ~28k lines — avoid editing it wholesale
- **Active API route path**: `registerRoutes(app)` in `src/index.ts` is the live route integration. `src/routes/index.ts` is scaffold residue and is NOT imported; ignore it to avoid confusion.
- Express 5 changed wildcard route syntax: use regex instead of `:param*`
- Frontend `@shared/*` alias resolves to `src/shared/` (copies, not the api-server's shared/)
- `pnpm --filter @workspace/inbonaire run typecheck` — verify frontend types (not `build`)
- Firebase/Firestore features require `FIREBASE_SERVICE_ACCOUNT` env var

## Payment Gateway Secrets

All secrets are managed via Replit Secrets (environment variables). Never hardcode credentials in source.

### CXPay (Cybersource REST + NMI legacy)
| Variable | Required | Description |
|---|---|---|
| `CXPAY_MERCHANT_ID` | Yes | Merchant ID from CXPay / Cybersource Business Center |
| `CXPAY_REST_KEY_ID` | Yes (primary) | REST API Key ID — obtain from CXPay merchant portal |
| `CXPAY_REST_SHARED_SECRET` | Yes (primary) | REST API Shared Secret (Base64) — from CXPay merchant portal |
| `CXPAY_REST_KEY_ID_BACKUP` | No | Backup REST Key ID for automatic failover |
| `CXPAY_REST_SHARED_SECRET_BACKUP` | No | Backup REST Shared Secret for automatic failover |
| `CXPAY_API_KEY` | No | Legacy NMI security key (fallback if REST creds absent) |
| `CXPAY_TOKENIZATION_KEY` | No | Frontend card tokenization key (public-safe) |
| `CXPAY_BASE_URL` | No | Override Cybersource host (default: `api.cybersource.com`; set to sandbox host for testing) |
| `CXPAY_NMI_URL` | No | Override NMI endpoint (default: `https://cxpay.transactiongateway.com/api/transact.php`) |
| `CXPAY_WEBHOOK_SECRET` | Yes | HMAC-SHA256 secret for verifying inbound CXPay webhooks — set in CXPay merchant portal |

### Sentoo (Local Bank / BES Islands)
| Variable | Required | Description |
|---|---|---|
| `SENTOO_MERCHANT_KEY` | Yes | Bearer token from Sentoo merchant dashboard |
| `SENTOO_MERCHANT_ID` | Yes | Merchant ID from Sentoo dashboard |
| `SENTOO_CALLBACK_URL` | Yes | Your app's return URL after payment (e.g. `https://yourdomain.com/payment/bank-return`) |
| `SENTOO_WEBHOOK_SECRET` | Yes | HMAC-SHA256 secret for verifying inbound Sentoo webhooks — set in Sentoo dashboard |
| `SENTOO_API_SECRET` | No | HMAC signing key for outgoing Sentoo API requests (optional request signing) |
| `SENTOO_BASE_URL` | No | Override Sentoo API base URL (default: `https://api.sentoo.io`; set to sandbox URL for testing) |

> **Obtaining credentials:**
> - CXPay: Log in to the CXPay / Cybersource Business Center at https://businesscenter.cybersource.com
> - Sentoo: Log in to your Sentoo merchant portal and navigate to API Settings

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
