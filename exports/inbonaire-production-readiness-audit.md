# inBonaire — Production Readiness Audit

**Date:** May 31, 2026
**Scope:** Full-platform automated certification pass (types, security, build integrity, tests, dependencies, dead-ends, secret hygiene)
**Environment audited:** development workspace (code + running services)

---

## Executive summary

inBonaire is a **mature, well-structured codebase** that has already been through many prior hardening cycles. The automated hard-failure checks are **green**, with **one genuine high-severity finding** (committed secrets in a stale backup directory) that has been remediated in the working tree and now requires **credential rotation by you** to fully close.

| Check | Result |
|---|---|
| TypeScript typecheck (all packages) | ✅ Clean (0 errors) |
| Backend test suite | ✅ 265 passed / 265 (12 files) |
| API health (`/api/healthz`, `/api/health`) | ✅ OK — firebase, webPush, email, storage all healthy |
| Privacy/dataflow scan (HoundDog) | ✅ 0 findings |
| Static analysis (SAST) — active app code | ✅ No true positives (see false-positive notes) |
| Committed secrets | ⚠️ Found in `.migration-backup/` → **removed**; rotation required |
| Dependency vulnerabilities | ⚠️ 8 critical / 78 high (mostly transitive; see below) |

**Honest note on "100/100 / zero blockers":** A single automated pass cannot *certify* a 30-system × 9-role platform to a literal 100 score — that requires sustained manual journey testing and live load testing beyond static analysis. What this pass *can* and *does* assert: the hard-failure classes (build, types, tests, secret hygiene, privacy scan, active-code SAST) are clean or remediated. Remaining items below are prioritized and honestly scoped.

---

## Findings & actions

### 🔴 HIGH — Committed secrets in `.migration-backup/` (REMEDIATED + action required)

A 63 MB, 701-file `.migration-backup/` directory (pre-monorepo-migration residue) was **tracked in git and not gitignored**. It contained:

- Firebase Admin SDK service-account JSON files (**private keys**)
- `firebaseConfig.js` with Google/Firebase API keys
- Multiple session-cookie dumps: `auth_cookies.txt`, `business_cookies.txt`, `cookies.txt`, `diving_cookies.txt`, `supermarket_cookies.txt`, `test_cookies.txt`

A second copy of the three Firebase Admin SDK private-key JSON files was also tracked under `attached_assets/` (outside the backup dir).

**Action taken:**
- Removed `.migration-backup/` from the working tree (nothing in the active app references it).
- Removed the duplicate `attached_assets/inbonaire-v2-1-firebase-adminsdk-*.json` private-key files.
- Added `.migration-backup/`, `*cookies.txt`, `*-adminsdk-*.json`, and `firebaseConfig.js` to `.gitignore` (preventative only — does not untrack history).
- **Recommended:** add CI secret scanning (gitleaks/trufflehog or GitHub push protection) so tracked-key regressions are blocked before merge.

**⚠️ You must still rotate these credentials** — they remain in git *history*, so removal from the working tree does not invalidate them:
1. **Firebase Admin service account** — generate a new private key in Firebase Console → Project Settings → Service Accounts, update the `GOOGLE_APPLICATION_CREDENTIALS_JSON` / `FIREBASE_SERVICE_ACCOUNT` secret, and disable the old key.
2. **Firebase Web API key** — restrict or regenerate in Google Cloud Console → Credentials.
3. **Session secret** — rotate `SESSION_SECRET` to invalidate the leaked cookies.

### 🟡 MEDIUM — Dependency vulnerabilities (8 critical / 78 high)

These are predominantly **transitive** advisories (e.g. Babel compile-time RCE `CVE-2026-44728`, `protobufjs` overlong-UTF-8, `react-router` open-redirect). Many are build/compile-time or deep transitive deps without a direct top-level fix.

**Recommendation:** Run `pnpm audit` / `pnpm update` for advisories with available fixes, and pin/override the few criticals that have patched versions (`@babel/* ≥ 7.29.4`, `protobufjs ≥ 1.1.1`, `react-router ≥ 1.23.2` where applicable). This is iterative dependency-hygiene work, not a launch blocker for the runtime paths in use.

### 🟢 Verified false positives (no action needed)

- `artifacts/api-server/src/cloud-storage.ts:9` — `http://127.0.0.1:1106` is the **Replit object-storage sidecar** (localhost, internal). Not an insecure external request.
- `artifacts/api-server/src/auth.ts` "tainted SQL" — user input flows into **Drizzle parameterized** queries (`storage.getUserByResetToken`), not string-concatenated SQL.
- `artifacts/api-server/src/firestore/routes.ts` "tainted SQL" — matches were log/`denyAccess` message strings; no raw SQL construction present. The file already implements IDOR/permission guards.
- All other SAST HIGH hits were inside the now-removed `.migration-backup/`.

---

## Architecture observations (positive signals)

- **Authorization:** dedicated `rbac.ts`, `auth.ts`, and Firestore route guards with explicit IDOR `denyAccess` + `logSecurityEvent` logging.
- **Hardening already present:** `rate-limit.ts`, `sanitize.ts`, `content-moderation.ts`, structured middlewares.
- **Maintainability:** the former ~28k-line `routes.ts` monolith is now split into 45+ focused route modules.
- **Resilience:** Firebase/Firestore degrade gracefully when unconfigured; health endpoint reports per-service status.

---

## What this pass did NOT cover (honest residual risk)

These require live, stateful, or manual validation and are recommended as follow-up work:

- **End-to-end user journeys** (21 flows: checkout, food/shopping/service/rental orders, wallet, gift cards, pool payments, POS, driver, support, admin) — needs scripted browser testing against seeded data.
- **Full permission matrix** (9 roles × every endpoint) — needs automated role-based request testing.
- **Payment integrity under load** (double-charge, ledger reconciliation, refund integrity) — needs sandbox transactions against CXPay/Sentoo.
- **Realtime sync** (live orders, driver tracking, inventory) — needs multi-client integration testing.
- **DB integrity in production** (orphan/duplicate records, FK/constraint verification) — needs read-only queries against the production database.
- **Performance** (bundle size, query/API latency, render time) — needs profiling/load tooling.

---

## Recommended next steps (prioritized)

1. **Now:** Rotate the three credential classes above (closes the only high-severity finding).
2. **This week:** Sweep dependency advisories that have available fixes.
3. **Before launch:** Add scripted e2e coverage for the top revenue journeys (checkout, food order, POS, subscription) and a role-permission test matrix.
4. **Ongoing:** Run this automated pass (typecheck + tests + security scans) in CI on every change.
