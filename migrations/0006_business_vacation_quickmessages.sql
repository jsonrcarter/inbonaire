ALTER TABLE "businesses" ADD COLUMN "key_features" text[];--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "is_active" boolean DEFAULT true;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "quick_messages" json;