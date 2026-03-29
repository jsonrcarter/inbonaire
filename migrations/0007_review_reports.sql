DO $$ BEGIN
  CREATE TYPE "review_report_reason" AS ENUM('spam', 'fake', 'inappropriate', 'harassment', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "review_report_status" AS ENUM('pending', 'dismissed', 'actioned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "review_reports" (
  "id" serial PRIMARY KEY NOT NULL,
  "review_id" integer NOT NULL,
  "reporter_id" integer NOT NULL,
  "reason" "review_report_reason" NOT NULL,
  "description" text,
  "status" "review_report_status" NOT NULL DEFAULT 'pending',
  "created_at" timestamp DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "review_reports_review_reporter_unique" ON "review_reports" ("review_id", "reporter_id");
