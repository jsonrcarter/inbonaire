CREATE TYPE "public"."loyalty_program_type" AS ENUM('POINTS', 'PUNCH_CARD', 'BOTH');--> statement-breakpoint
CREATE TYPE "public"."loyalty_tier" AS ENUM('BRONZE', 'SILVER', 'GOLD');--> statement-breakpoint
CREATE TYPE "public"."po_status" AS ENUM('DRAFT', 'SUBMITTED', 'PARTIAL', 'RECEIVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."pos_return_status" AS ENUM('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."pos_role" AS ENUM('CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER');--> statement-breakpoint
CREATE TYPE "public"."redemption_status" AS ENUM('PENDING', 'APPLIED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."reward_type" AS ENUM('DISCOUNT_PERCENT', 'DISCOUNT_FIXED', 'FREE_ITEM');--> statement-breakpoint
CREATE TABLE "business_locations" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"phone" text,
	"latitude" text,
	"longitude" text,
	"operating_hours" json,
	"is_active" boolean DEFAULT true,
	"is_primary" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "customer_loyalty" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"business_id" integer NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"total_points_earned" integer DEFAULT 0 NOT NULL,
	"tier" "loyalty_tier" DEFAULT 'BRONZE' NOT NULL,
	"punch_count" integer DEFAULT 0 NOT NULL,
	"total_punches" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "loyalty_programs" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"program_type" "loyalty_program_type" DEFAULT 'POINTS' NOT NULL,
	"points_per_dollar" integer DEFAULT 1 NOT NULL,
	"tiers" json,
	"punch_card_config" json,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pos_returns" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"original_order_id" integer NOT NULL,
	"return_number" text NOT NULL,
	"items" json DEFAULT '[]'::json NOT NULL,
	"reason" text,
	"refund_amount" numeric(10, 2) NOT NULL,
	"refund_method" text DEFAULT 'wallet' NOT NULL,
	"status" "pos_return_status" DEFAULT 'COMPLETED',
	"processed_by" integer NOT NULL,
	"restock_items" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "pos_returns_return_number_unique" UNIQUE("return_number")
);
--> statement-breakpoint
CREATE TABLE "purchase_order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"purchase_order_id" integer NOT NULL,
	"inventory_item_id" integer NOT NULL,
	"quantity" integer NOT NULL,
	"unit_cost" numeric(10, 2) NOT NULL,
	"received_quantity" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"supplier_id" integer,
	"po_number" text NOT NULL,
	"status" "po_status" DEFAULT 'DRAFT',
	"total_amount" numeric(10, 2) DEFAULT '0',
	"notes" text,
	"expected_delivery" timestamp,
	"received_at" timestamp,
	"created_by" integer NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "purchase_orders_po_number_unique" UNIQUE("po_number")
);
--> statement-breakpoint
CREATE TABLE "reward_redemptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"business_id" integer NOT NULL,
	"reward_type" "reward_type" NOT NULL,
	"reward_value" numeric(10, 2) NOT NULL,
	"reward_label" text NOT NULL,
	"points_cost" integer DEFAULT 0,
	"is_punch_reward" boolean DEFAULT false,
	"status" "redemption_status" DEFAULT 'PENDING' NOT NULL,
	"order_id" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "session" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" json NOT NULL,
	"expire" timestamp (6) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_employees" ADD COLUMN "pos_role" "pos_role" DEFAULT 'CASHIER';--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "manager_override_pin" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "supplier_id" integer;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "age_restricted" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "minimum_age" integer DEFAULT 18;--> statement-breakpoint
ALTER TABLE "moderation_logs" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "moderation_logs" ADD COLUMN "resolved_action" text;--> statement-breakpoint
ALTER TABLE "moderation_logs" ADD COLUMN "resolved_by" integer;--> statement-breakpoint
ALTER TABLE "moderation_logs" ADD COLUMN "resolved_at" timestamp;--> statement-breakpoint
ALTER TABLE "new_orders" ADD COLUMN "location_id" integer;--> statement-breakpoint
ALTER TABLE "new_orders" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "product_categories" ADD COLUMN "is_age_restricted" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "product_categories" ADD COLUMN "minimum_age" integer DEFAULT 18;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "is_age_restricted" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "minimum_age" integer DEFAULT 18;--> statement-breakpoint
CREATE UNIQUE INDEX "customer_loyalty_user_business_idx" ON "customer_loyalty" USING btree ("user_id","business_id");