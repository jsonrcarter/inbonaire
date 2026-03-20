CREATE TABLE "moderation_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"endpoint" text NOT NULL,
	"method" text NOT NULL,
	"flagged_content" text NOT NULL,
	"violation_category" text NOT NULL,
	"action" text DEFAULT 'BLOCKED' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
