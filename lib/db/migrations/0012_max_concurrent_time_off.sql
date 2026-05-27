-- Add max_concurrent_time_off column to business_staff_settings
ALTER TABLE "public"."business_staff_settings"
  ADD COLUMN IF NOT EXISTS "max_concurrent_time_off" integer;
