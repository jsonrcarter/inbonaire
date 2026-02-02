-- inBonaire Database Migrations
-- Run these on your original database before implementing the new code

-- ============================================
-- MENU ITEMS TABLE UPDATES
-- ============================================

-- Add image_url column for menu item images
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image_url text;

-- Add available_quantity for stock tracking
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS available_quantity integer;

-- Add quantity_mode for inventory management ('unlimited', 'limited', 'out_of_stock')
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS quantity_mode text DEFAULT 'unlimited';

-- ============================================
-- BUSINESS VERIFICATION
-- ============================================

-- Ensure all businesses are verified for marketplace visibility
UPDATE businesses SET verification_status = 'VERIFIED' WHERE verification_status = 'PENDING';

-- ============================================
-- ORDER STATUS ENUM UPDATE
-- ============================================

-- Note: If using PostgreSQL enum type, you may need to add REJECTED status
-- ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'REJECTED';

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Verify menu_items columns exist:
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'menu_items';

-- Verify business verification status:
-- SELECT id, name, verification_status FROM businesses;
