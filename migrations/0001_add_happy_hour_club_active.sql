-- Migration: Add happy_hour_club_active column to businesses table
-- This column tracks Happy Hour Club add-on status (restaurant-only)

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS happy_hour_club_active BOOLEAN DEFAULT FALSE;

-- Migrate legacy HAPPY_HOUR_CLUB subscription types to base plan + add-on flag
UPDATE businesses 
SET subscription_type = 'BUSINESS_ACCOUNT', 
    happy_hour_club_active = TRUE 
WHERE subscription_type = 'HAPPY_HOUR_CLUB';
