-- Task #408: Add soldAt column and trading_item_user_views table for dedup view tracking
-- Applied via drizzle push; this file documents the schema changes for reproducibility.

ALTER TABLE "trading_items"
  ADD COLUMN IF NOT EXISTS "sold_at" timestamp;

ALTER TABLE "trading_items"
  ADD COLUMN IF NOT EXISTS "unique_viewer_count" integer DEFAULT 0;

CREATE TABLE IF NOT EXISTS "trading_item_user_views" (
  "id" serial PRIMARY KEY,
  "item_id" integer NOT NULL,
  "user_id" integer NOT NULL,
  "viewed_at" timestamp DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "trading_item_user_views_item_user_uniq"
  ON "trading_item_user_views" ("item_id", "user_id");
