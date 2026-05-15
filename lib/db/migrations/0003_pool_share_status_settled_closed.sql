-- Add SETTLED and CLOSED values to pool_share_status enum (Task #297)
-- Applied via drizzle push; this file is the incremental migration for production deployments.

DO $$ BEGIN
  ALTER TYPE "public"."pool_share_status" ADD VALUE IF NOT EXISTS 'SETTLED';
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "public"."pool_share_status" ADD VALUE IF NOT EXISTS 'CLOSED';
EXCEPTION WHEN others THEN NULL;
END $$;
