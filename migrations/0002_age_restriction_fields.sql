ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_age_restricted" boolean DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "minimum_age" integer DEFAULT 18;
ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "is_age_restricted" boolean DEFAULT false;
ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "minimum_age" integer DEFAULT 18;
