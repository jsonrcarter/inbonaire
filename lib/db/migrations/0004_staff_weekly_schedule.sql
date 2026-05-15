-- Staff weekly schedule column (Task #331: Let businesses set staff schedules for accurate availability)
-- Applied via drizzle push; this file documents the schema addition for reproducibility.

ALTER TABLE "business_staff"
  ADD COLUMN IF NOT EXISTS "weekly_schedule" jsonb;
