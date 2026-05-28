ALTER TABLE "business_staff" ADD COLUMN IF NOT EXISTS "bio" text;
ALTER TABLE "user_notifications" ADD COLUMN IF NOT EXISTS "resolved_at" timestamp;
