---
name: Drizzle lib type cache
description: When schema columns are added to lib/db, api-server TypeScript won't see them until lib declarations are rebuilt.
---

## Rule
After adding any column to `lib/db/src/schema/schema.ts`, run `pnpm run typecheck:libs` (root command) before typechecking api-server. Otherwise the stale `.d.ts` from the last composite build is used.

**Why:** `lib/db` is a composite TypeScript package that emits `.d.ts` files. The api-server depends on these declarations, not the source. Adding a column updates `schema.ts` but not the declaration file until a fresh `tsc --build` runs.

**How to apply:** Whenever a column is added and api-server typecheck says "Property X does not exist on type Y" for a column that IS in schema.ts — run `pnpm run typecheck:libs` first.
