-- POS shifts table and staff PIN column (Task #251: Complete POS for all three business types)
-- Applied via drizzle push; this file documents the schema additions for reproducibility.

DO $$ BEGIN
  CREATE TYPE "public"."pos_shift_status" AS ENUM ('OPEN', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "pos_shifts" (
  "id" serial PRIMARY KEY NOT NULL,
  "business_id" integer NOT NULL REFERENCES "businesses"("id") ON DELETE CASCADE,
  "opened_by_user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "closed_by_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "opened_at" timestamp DEFAULT now() NOT NULL,
  "closed_at" timestamp,
  "status" "pos_shift_status" DEFAULT 'OPEN' NOT NULL,
  "notes" text,
  "created_at" timestamp DEFAULT now()
);

ALTER TABLE "business_employees"
  ADD COLUMN IF NOT EXISTS "staff_pin" text;
