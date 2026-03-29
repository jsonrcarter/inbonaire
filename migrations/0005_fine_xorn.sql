ALTER TABLE "users" ADD COLUMN "profile_qr_token" text;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_profile_qr_token_unique" UNIQUE("profile_qr_token");