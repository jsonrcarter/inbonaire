-- Add DRIVER role and drivers table (Task #259: Driver/Courier Management Portal)
-- Applied via drizzle push; this file is the incremental migration for production deployments.

DO $$ BEGIN
  ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'DRIVER';
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "drivers" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "assigned_business_id" integer,
  "is_active" boolean NOT NULL DEFAULT true,
  "notes" text,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  CONSTRAINT "drivers_user_id_unique" UNIQUE("user_id")
);
