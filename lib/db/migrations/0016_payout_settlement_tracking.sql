-- Merchant payout & settlement tracking
-- Adds per-business platform fee rate override and the payouts table

-- 1. Add platform_fee_rate override column to businesses (nullable — null means use global rate)
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "platform_fee_rate" decimal(5, 4);

-- 2. Create payout_status enum (safe: only adds if not already present)
DO $$ BEGIN
  CREATE TYPE "public"."payout_status" AS ENUM('PENDING', 'PAID', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. Create payouts table
CREATE TABLE IF NOT EXISTS "payouts" (
  "id" serial PRIMARY KEY,
  "business_id" integer NOT NULL,
  "period_start" timestamp NOT NULL,
  "period_end" timestamp NOT NULL,
  "gross_amount" decimal(12, 2) NOT NULL DEFAULT '0',
  "platform_fee_amount" decimal(12, 2) NOT NULL DEFAULT '0',
  "platform_fee_rate" decimal(5, 4) NOT NULL,
  "net_amount" decimal(12, 2) NOT NULL DEFAULT '0',
  "order_ids" json NOT NULL DEFAULT '[]',
  "order_count" integer NOT NULL DEFAULT 0,
  "status" "payout_status" NOT NULL DEFAULT 'PENDING',
  "paid_at" timestamp,
  "reference_note" text,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
