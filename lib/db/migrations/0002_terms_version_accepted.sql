-- terms_version_accepted column (Task #257: Legal compliance pages with version tracking)
-- Applied via drizzle push; this file documents the schema addition for reproducibility.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terms_version_accepted" text;
