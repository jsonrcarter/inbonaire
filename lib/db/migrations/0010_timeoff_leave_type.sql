-- Add leave_type enum and column to time_off_requests (Task #538 follow-up)
-- Distinguishes paid vs unpaid leave so balances can be tracked separately.

DO $$ BEGIN
  CREATE TYPE "public"."leave_type" AS ENUM ('PAID', 'UNPAID');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "public"."time_off_requests"
  ADD COLUMN IF NOT EXISTS "leave_type" "public"."leave_type" DEFAULT 'PAID';
