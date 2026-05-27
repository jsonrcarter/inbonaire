-- Add annual_leave_allowance_hours column to business_employees
ALTER TABLE "public"."business_employees"
  ADD COLUMN IF NOT EXISTS "annual_leave_allowance_hours" integer;
