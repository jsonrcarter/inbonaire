ALTER TABLE "businesses" ALTER COLUMN "tax_rate" DROP DEFAULT;
ALTER TABLE "businesses" ALTER COLUMN "tax_rate" DROP NOT NULL;
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "tax_rate_enabled" boolean DEFAULT false NOT NULL;
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "tax_label" text;
