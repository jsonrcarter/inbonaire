---
name: routes.ts remaining as-any patterns
description: Categories of as-any that remain in routes.ts after the type cleanup pass, and why each can't be removed without schema/storage changes.
---

## Remaining as-any categories (routes.ts, ~102 total after cleanup from 363)

1. **`} as any)` (29x)** — Drizzle insert `.values({...} as any)` where the object includes columns not in the insertSchema (omit-based schemas, JSON columns without $type, etc.).

2. **`req.files as any` (10x)** — express-fileupload middleware adds `req.files` as `FileArray`, but the type is declared via `@types/express-fileupload` not `Express.Multer`. Cast needed until the types are reconciled.

3. **`service as any` (6x)** — business-listing filter endpoint uses a variable named `service` that is actually a `Business` object. Fields like `priceRangeMin`, `categories`, `avgRating`, `reviewCount`, `isOpen` were added to `businessServices` table, not `businesses`. Cast needed unless the services page is refactored to use the businessServices table.

4. **`schedules as any` (4x)** — `countLeaveHoursInYear` function expects a specific schedule shape but receives a Drizzle query result that TypeScript types more broadly.

5. **`recordType as any` (3x)** — `createEmployeeTimeRecord` InsertTimeRecord type is derived via `createInsertSchema` and doesn't widen to include BREAK_START/BREAK_END enum values added to `timeRecordTypeEnum`. Likely a Drizzle version quirk with enum inference.

6. **`(userChallengeProgress as any).createdAt` (2x)** — Table reference cast; see drizzle-lib-cache.md for why this sometimes persists even after lib rebuild.

7. **`(storage as any).method` (1x)** — getAverageRating is not in the IStorage interface.

**Why:** All other removable casts were eliminated. These represent genuine type gaps (missing schema fields, middleware type mismatches, or insertSchema derivation limits).
