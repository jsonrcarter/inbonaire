-- Add ORDERING value to pool_share_status enum (Task #503)
-- Applied via drizzle push; this file is the incremental migration for production deployments.

DO $$ BEGIN
  ALTER TYPE "public"."pool_share_status" ADD VALUE IF NOT EXISTS 'ORDERING';
EXCEPTION WHEN others THEN NULL;
END $$;
