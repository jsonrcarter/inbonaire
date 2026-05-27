-- Add annual leave columns to business_employees and extend time_off_status enum (Task #538)
-- Applied via drizzle push; this file is the incremental migration for production deployments.

DO $$ BEGIN
  ALTER TYPE "public"."time_off_status" ADD VALUE IF NOT EXISTS 'CANCELLED';
EXCEPTION WHEN others THEN NULL;
END $$;

ALTER TABLE "public"."business_employees"
  ADD COLUMN IF NOT EXISTS "annual_leave_allowance" integer,
  ADD COLUMN IF NOT EXISTS "leave_year_start" date;