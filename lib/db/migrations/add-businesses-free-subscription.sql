-- Add free subscription fields to businesses table
-- Applied via drizzle-kit push; this file serves as a deployment reference
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_free_subscription boolean DEFAULT false;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS free_subscription_until timestamp;
