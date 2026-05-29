-- Flexible tax configuration per business
-- Adds inclusive/exclusive mode, per-item tax category, and order-level tax snapshot

-- 1. tax_inclusive on businesses: true = tax already in displayed price; false = added on top
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "tax_inclusive" boolean DEFAULT false;

-- 2. tax_category on menu_items: TAXABLE (default) or EXEMPT
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "tax_category" text DEFAULT 'TAXABLE';

-- 3. tax_category on products: TAXABLE (default) or EXEMPT
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "tax_category" text DEFAULT 'TAXABLE';

-- 4. tax_snapshot on new_orders: JSON { name, rate } captured at time of sale
ALTER TABLE "new_orders" ADD COLUMN IF NOT EXISTS "tax_snapshot" json;
