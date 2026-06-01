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
| `CXPAY_BASE_URL` | No | Override Cybersource host. **Leave unset in production** — the default is `api.cybersource.com`. Only set this during local integration testing to point at the Cybersource sandbox host (`apitest.cybersource.com`). Never commit a sandbox URL. |
| `CXPAY_NMI_URL` | No | Override NMI endpoint (default: `https://cxpay.transactiongateway.com/api/transact.php`) |
| `CXPAY_WEBHOOK_SECRET` | Yes | HMAC-SHA256 secret for verifying inbound CXPay webhooks — set in CXPay merchant portal |

> **Obtaining credentials:**
> - CXPay: Log in to the CXPay / Cybersource Business Center at https://businesscenter.cybersource.com

## Google Maps

| Variable | Required | Description |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | No | Google Maps JavaScript API key for the map view. If absent, the map view is hidden gracefully. Obtain from Google Cloud Console → APIs & Services → Credentials. Enable the **Maps JavaScript API** and **Places API** for the key. |

## Monitoring

| Variable | Required | Description |
|---|---|---|
| `SENTRY_DSN` | Recommended (prod) | Sentry Data Source Name for error reporting. Set in Replit Secrets. Obtain from your Sentry project → Settings → Client Keys. The server and frontend both gate on this variable — app runs normally without it, but errors won't be captured. |

## Email Deliverability (DKIM/SPF)

Outbound emails are sent via the Gmail connector. To prevent messages from landing in spam:

1. **SPF** — Add a TXT record to your sending domain's DNS:
   ```
   v=spf1 include:_spf.google.com ~all
   ```
2. **DKIM** — In Google Workspace Admin → Apps → Gmail → Authenticate email, generate a DKIM key and add the provided TXT record to your DNS.
3. **DMARC** (optional but recommended):
   ```
   v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com
   ```

Without SPF/DKIM, transactional emails (order confirmations, password resets) may be filtered as spam.

## E2E Tests

```bash
E2E_BASE_URL=http://localhost:80 \
PLAYWRIGHT_NIX_CHROMIUM="/nix/store/5afrhwm7zqn1vb7p5z1mc2rkh2grsfgz-ungoogled-chromium-138.0.7204.100/bin/chromium" \
pnpm --filter @workspace/inbonaire run test:e2e
```

Runs Playwright end-to-end tests for the top 3 revenue journeys (wallet top-up, food order, POS sale). Requires both the API server and frontend dev server to be running. Tests live in `artifacts/inbonaire/e2e/`.

- `PLAYWRIGHT_NIX_CHROMIUM` — path to the Nix-provided Chromium binary (Replit dev environment). Set to empty string to let Playwright use its own managed browser instead.
- `E2E_BUSINESS_EMAIL` / `E2E_BUSINESS_PASSWORD` — optional: set to a real business account to run the POS sale tests (otherwise those 2 tests are skipped).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `docs/pci-scope.md` for PCI DSS scope documentation (SAQ A via Flex Microform v2)
- See `docs/dependency-audit.md` for the dependency vulnerability audit log
