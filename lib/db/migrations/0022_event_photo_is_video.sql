ALTER TABLE "event_photos" ADD COLUMN IF NOT EXISTS "is_video" boolean NOT NULL DEFAULT false;
