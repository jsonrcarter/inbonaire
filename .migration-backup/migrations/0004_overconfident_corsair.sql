CREATE TYPE "public"."return_reason_code" AS ENUM('DEFECTIVE', 'WRONG_ITEM', 'CHANGED_MIND', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."return_resolution_type" AS ENUM('WALLET', 'STORE_CREDIT', 'EXCHANGE');--> statement-breakpoint
CREATE TABLE "store_credits" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"used_amount" numeric(10, 2) DEFAULT '0' NOT NULL,
	"note" text,
	"source_return_id" integer,
	"expires_at" timestamp,
	"issued_by" integer NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "subscription_grace_period_end" timestamp;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "delivery_fee" numeric(10, 2) DEFAULT '3.50';--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "escalation_level" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "escalated_to_user_id" integer;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "escalation_history" json;--> statement-breakpoint
ALTER TABLE "pos_returns" ADD COLUMN "reason_code" "return_reason_code" DEFAULT 'OTHER';--> statement-breakpoint
ALTER TABLE "pos_returns" ADD COLUMN "resolution_type" "return_resolution_type" DEFAULT 'WALLET';--> statement-breakpoint
ALTER TABLE "pos_returns" ADD COLUMN "exchange_item_id" integer;--> statement-breakpoint
ALTER TABLE "pos_returns" ADD COLUMN "exchange_order_id" integer;--> statement-breakpoint
ALTER TABLE "pos_returns" ADD COLUMN "price_difference" numeric(10, 2) DEFAULT '0';