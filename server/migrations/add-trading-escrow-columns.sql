-- Trading Marketplace Escrow columns
-- Already applied via psql, this file documents the schema changes for reproducibility

ALTER TABLE trading_items ADD COLUMN IF NOT EXISTS buyer_id INTEGER;
ALTER TABLE trading_items ADD COLUMN IF NOT EXISTS buyer_confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE trading_items ADD COLUMN IF NOT EXISTS seller_confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE trading_items ADD COLUMN IF NOT EXISTS escrow_hold_id INTEGER;

ALTER TABLE wallet_holds ADD COLUMN IF NOT EXISTS trading_item_id INTEGER;
