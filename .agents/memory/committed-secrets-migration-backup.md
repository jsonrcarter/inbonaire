---
name: Committed secrets & SAST false positives
description: Policy for credential exposure in this repo and which SAST findings are noise.
---

# Committed secrets & SAST false positives

**Rule:** treat any git-tracked credential-shaped file as a HIGH finding. Patterns seen here: `*-adminsdk-*.json` (Firebase Admin private keys), `firebaseConfig.js` (API keys), `*cookies.txt` (session dumps). They have appeared in multiple locations at once (`.migration-backup/` AND `attached_assets/`) — when you find one, grep the whole repo for siblings, don't stop at the first dir.

**Why:** removing tracked secrets from the working tree does NOT scrub git history; the credentials stay valid until rotated. True remediation is user-side rotation (Firebase service-account key, Firebase Web API key, `SESSION_SECRET`) plus CI secret scanning to prevent regressions.

**How to apply:** during a security pass, run `git ls-files | rg -i 'adminsdk|cookies\.txt|firebaseConfig|\.pem$|service-account'`. Gitignore additions are preventative only — also delete the tracked files and tell the user to rotate.

**SAST noise in this codebase (false positives, don't "fix"):** `http://127.0.0.1` in `cloud-storage.ts` is the Replit object-storage sidecar; "tainted SQL" in `auth.ts`/`firestore/routes.ts` is Drizzle-parameterized or log strings, not raw SQL. The bulk of semgrep HIGH hits historically came from the now-removed `.migration-backup/`.
