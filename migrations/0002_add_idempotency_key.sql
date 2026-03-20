ALTER TABLE new_orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_new_orders_idempotency ON new_orders(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
