-- Partial refunds support
-- Adds refund_items JSONB column and sets default 0 on refund_amount in new_orders

ALTER TABLE "new_orders"
  ALTER COLUMN "refund_amount" SET DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "refund_items" json;
