ALTER TABLE "new_orders" ADD COLUMN IF NOT EXISTS "refund_amount" DECIMAL(10, 2);
ALTER TABLE "new_orders" ADD COLUMN IF NOT EXISTS "manual_payout_required" BOOLEAN DEFAULT false;
