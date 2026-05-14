CREATE TYPE "public"."ad_campaign_status" AS ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."advertisement_category" AS ENUM('FOOD', 'SHOPPING', 'SERVICES', 'EVENTS');--> statement-breakpoint
CREATE TYPE "public"."album_status" AS ENUM('DRAFT', 'LIVE', 'ARCHIVED', 'DELETED', 'UPCOMING');--> statement-breakpoint
CREATE TYPE "public"."album_visibility" AS ENUM('PUBLIC', 'PRIVATE', 'FRIENDS_ONLY', 'HIDDEN');--> statement-breakpoint
CREATE TYPE "public"."auth_provider" AS ENUM('LOCAL', 'GOOGLE', 'FACEBOOK');--> statement-breakpoint
CREATE TYPE "public"."availability_status" AS ENUM('AVAILABLE', 'BOOKED', 'UNAVAILABLE', 'BLOCKED');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'CHECKED_IN', 'IN_PROGRESS');--> statement-breakpoint
CREATE TYPE "public"."business_category" AS ENUM('LOCAL_CUISINE', 'DINING', 'FAST_FOOD', 'INTERNATIONAL', 'FOOD_TRUCK', 'HOME_KITCHEN', 'BAKERY', 'CLOTHING', 'SOUVENIRS', 'GROCERIES', 'ART', 'JEWELRY', 'PRODUCTS', 'SERVICES', 'OTHER', 'SPA_WELLNESS', 'MASSAGE', 'YOGA', 'BEAUTY', 'FITNESS', 'DIVE_SHOPS', 'TOUR_GUIDES', 'RENTAL', 'EQUIPMENT_RENTAL', 'EVENT_SPACE', 'COMMERCIAL_GEAR', 'CAR_RENTAL', 'REPAIR', 'MECHANICS', 'CONTRACTORS', 'ELECTRICIANS', 'PLUMBING', 'ELECTRONICS', 'OTHER_SERVICES', 'TAILORING', 'CHILDCARE', 'PETCARE', 'PHOTOGRAPHY', 'HOME_DECOR', 'CLEANING', 'DIGITAL');--> statement-breakpoint
CREATE TYPE "public"."business_type" AS ENUM('RESTAURANT', 'SHOP', 'SERVICE');--> statement-breakpoint
CREATE TYPE "public"."challenge_status" AS ENUM('DRAFT', 'ACTIVE', 'COMPLETED', 'UPCOMING', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."challenge_type" AS ENUM('PHOTO_CONTEST', 'CHECK_IN', 'PURCHASE_GOAL', 'TRIVIA', 'SCAVENGER_HUNT', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."credit_origin" AS ENUM('SIGNUP_BONUS', 'PROMOTION', 'REFUND', 'MANUAL');--> statement-breakpoint
CREATE TYPE "public"."credit_transaction_type" AS ENUM('CREDIT', 'DEBIT');--> statement-breakpoint
CREATE TYPE "public"."credit_type" AS ENUM('AD_ONLY', 'GENERAL');--> statement-breakpoint
CREATE TYPE "public"."delivery_status" AS ENUM('PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."dietary_tag" AS ENUM('VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE', 'NUT_FREE', 'HALAL', 'KOSHER', 'SPICY', 'ORGANIC', 'LOCAL', 'PESCATARIAN', 'HEALTHY');--> statement-breakpoint
CREATE TYPE "public"."dine_in_waitlist_status" AS ENUM('WAITING', 'NOTIFIED', 'SEATED', 'CANCELLED', 'NO_SHOW');--> statement-breakpoint
CREATE TYPE "public"."dispute_status" AS ENUM('OPEN', 'IN_PROGRESS', 'AWAITING_RESPONSE', 'ESCALATED', 'RESOLVED', 'CLOSED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."dispute_type" AS ENUM('ORDER_ISSUE', 'PAYMENT_DISPUTE', 'REFUND_REQUEST', 'SERVICE_COMPLAINT', 'BUSINESS_MISCONDUCT', 'USER_COMPLAINT', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."employee_status" AS ENUM('ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED');--> statement-breakpoint
CREATE TYPE "public"."flag_reason" AS ENUM('INAPPROPRIATE', 'SPAM', 'COPYRIGHT', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."flag_status" AS ENUM('PENDING', 'REVIEWED', 'ESCALATED');--> statement-breakpoint
CREATE TYPE "public"."floor_plan_table_shape" AS ENUM('square', 'circle', 'rectangle');--> statement-breakpoint
CREATE TYPE "public"."floor_plan_table_status" AS ENUM('available', 'occupied', 'reserved', 'needs_cleaning');--> statement-breakpoint
CREATE TYPE "public"."friendship_status" AS ENUM('PENDING', 'ACCEPTED', 'BLOCKED', 'DECLINED');--> statement-breakpoint
CREATE TYPE "public"."gift_card_status" AS ENUM('ACTIVE', 'PARTIALLY_REDEEMED', 'FULLY_REDEEMED', 'EXPIRED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."gift_order_status" AS ENUM('INITIATED', 'PENDING_RECIPIENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."happy_hour_status" AS ENUM('active', 'paused', 'expired');--> statement-breakpoint
CREATE TYPE "public"."held_order_status" AS ENUM('PARKED', 'RESUMED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."inventory_category" AS ENUM('COFFEE', 'BEVERAGES', 'FOOD', 'MERCHANDISE', 'CLEANING', 'SUPPLIES', 'EQUIPMENT', 'OTHER', 'OFFICE', 'INGREDIENTS', 'PACKAGING');--> statement-breakpoint
CREATE TYPE "public"."loyalty_program_type" AS ENUM('POINTS', 'PUNCH_CARD', 'BOTH');--> statement-breakpoint
CREATE TYPE "public"."loyalty_tier" AS ENUM('BRONZE', 'SILVER', 'GOLD');--> statement-breakpoint
CREATE TYPE "public"."media_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."media_type" AS ENUM('JPEG', 'PNG', 'GIF', 'WEBP', 'PDF');--> statement-breakpoint
CREATE TYPE "public"."menu_item_type" AS ENUM('MEAL', 'DRINK', 'DESSERT', 'APPETIZER', 'SIDE');--> statement-breakpoint
CREATE TYPE "public"."message_type" AS ENUM('TEXT', 'IMAGE', 'FILE', 'SYSTEM', 'LOCATION', 'VOICE');--> statement-breakpoint
CREATE TYPE "public"."modifier_selection_type" AS ENUM('SINGLE', 'MULTIPLE');--> statement-breakpoint
CREATE TYPE "public"."new_order_status" AS ENUM('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."new_payment_status" AS ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIAL');--> statement-breakpoint
CREATE TYPE "public"."payment_pool_status" AS ENUM('OPEN', 'CLOSED', 'PAID', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'PAID');--> statement-breakpoint
CREATE TYPE "public"."permission_type" AS ENUM('READ', 'WRITE', 'DELETE', 'MANAGE');--> statement-breakpoint
CREATE TYPE "public"."photo_hidden_reason" AS ENUM('FLAGGED', 'MANUAL', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."po_status" AS ENUM('DRAFT', 'SUBMITTED', 'PARTIAL', 'RECEIVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."pool_invite_status" AS ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."pool_share_status" AS ENUM('OPEN', 'COLLECTING', 'PAID', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."pos_payment_method" AS ENUM('CASH', 'CARD', 'WALLET', 'SPLIT');--> statement-breakpoint
CREATE TYPE "public"."pos_return_status" AS ENUM('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."pos_role" AS ENUM('CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER');--> statement-breakpoint
CREATE TYPE "public"."pos_shift_status" AS ENUM('OPEN', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."pos_transaction_status" AS ENUM('PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."price_range" AS ENUM('LOW', 'MEDIUM', 'HIGH');--> statement-breakpoint
CREATE TYPE "public"."product_size" AS ENUM('SMALL', 'MEDIUM', 'LARGE');--> statement-breakpoint
CREATE TYPE "public"."profile_visibility" AS ENUM('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE');--> statement-breakpoint
CREATE TYPE "public"."promo_code_type" AS ENUM('PERCENTAGE', 'FIXED_AMOUNT');--> statement-breakpoint
CREATE TYPE "public"."qr_payment_status" AS ENUM('PENDING', 'PAID', 'EXPIRED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."qr_token_status" AS ENUM('ACTIVE', 'USED', 'EXPIRED', 'REVOKED');--> statement-breakpoint
CREATE TYPE "public"."qr_token_type" AS ENUM('EVENT_TICKET', 'POOL_SHARE', 'CHALLENGE_STEP', 'ORDER', 'PRODUCT_SERVICE', 'GIFT_ORDER', 'DELIVERY_PICKUP', 'DELIVERY_DROPOFF', 'EMPLOYEE_CLOCK');--> statement-breakpoint
CREATE TYPE "public"."quantity_mode" AS ENUM('MANUAL', 'NEUTRAL', 'INFINITE');--> statement-breakpoint
CREATE TYPE "public"."redemption_status" AS ENUM('PENDING', 'APPLIED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."resource_type" AS ENUM('USER', 'BUSINESS', 'ORDER', 'PAYMENT', 'ANALYTICS', 'CONTENT', 'ADMIN', 'SYSTEM', 'MEDIA');--> statement-breakpoint
CREATE TYPE "public"."return_reason_code" AS ENUM('DEFECTIVE', 'WRONG_ITEM', 'CHANGED_MIND', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."return_resolution_type" AS ENUM('WALLET', 'STORE_CREDIT', 'EXCHANGE');--> statement-breakpoint
CREATE TYPE "public"."review_media_type" AS ENUM('PHOTO', 'VIDEO');--> statement-breakpoint
CREATE TYPE "public"."review_report_reason" AS ENUM('spam', 'fake', 'inappropriate', 'harassment', 'other');--> statement-breakpoint
CREATE TYPE "public"."review_report_status" AS ENUM('pending', 'dismissed', 'actioned');--> statement-breakpoint
CREATE TYPE "public"."reward_type" AS ENUM('DISCOUNT_PERCENT', 'DISCOUNT_FIXED', 'FREE_ITEM');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('PICKUP', 'DELIVERY', 'DINE_IN', 'GIFT', 'SERVICE');--> statement-breakpoint
CREATE TYPE "public"."special_offer_payment_status" AS ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."subscription_type" AS ENUM('NONE', 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS', 'HAPPY_HOUR_CLUB');--> statement-breakpoint
CREATE TYPE "public"."ticket_status" AS ENUM('ACTIVE', 'GIFTED', 'USED', 'CANCELLED', 'REFUND_REQUESTED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."ticket_type" AS ENUM('EARLY_BIRD', 'GENERAL', 'VIP');--> statement-breakpoint
CREATE TYPE "public"."time_off_status" AS ENUM('PENDING', 'APPROVED', 'DENIED');--> statement-breakpoint
CREATE TYPE "public"."time_record_type" AS ENUM('CLOCK_IN', 'CLOCK_OUT');--> statement-breakpoint
CREATE TYPE "public"."tip_allocation_method" AS ENUM('INDIVIDUAL', 'POOL_EQUAL', 'POOL_HOURS', 'POOL_MANUAL');--> statement-breakpoint
CREATE TYPE "public"."tour_listing_type" AS ENUM('TOURS', 'ISLAND_TOURS', 'DIVE_SITES', 'LOCAL_MONUMENTS', 'BEACHES', 'PARKS', 'TOURISTIC_ATTRACTIONS', 'OTHER_EXPERIENCES');--> statement-breakpoint
CREATE TYPE "public"."trading_item_status" AS ENUM('PENDING', 'ACTIVE', 'SOLD', 'RESERVED', 'EXPIRED', 'REMOVED');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'SUPPORT');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('PENDING', 'VERIFIED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."wallet_hold_status" AS ENUM('ACTIVE', 'RELEASED', 'APPLIED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."wallet_transaction_type" AS ENUM('CREDIT', 'DEBIT', 'HOLD', 'RELEASE', 'GIFT_SENT', 'GIFT_RECEIVED');--> statement-breakpoint
CREATE TABLE "account_deletion_requests" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "reason" text,
        "status" text DEFAULT 'PENDING',
        "requested_at" timestamp DEFAULT now(),
        "scheduled_for_deletion" timestamp,
        "completed_at" timestamp,
        CONSTRAINT "account_deletion_requests_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "ad_campaigns" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "status" "ad_campaign_status" DEFAULT 'DRAFT',
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "budget" numeric(10, 2),
        "impressions" integer DEFAULT 0,
        "clicks" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "addresses" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "nickname" text,
        "address_line1" text NOT NULL,
        "address_line2" text,
        "city" text NOT NULL,
        "postal_code" text,
        "state" text,
        "country" text DEFAULT 'Caribbean Netherlands' NOT NULL,
        "is_default" boolean DEFAULT false,
        "latitude" text,
        "longitude" text,
        "instructions" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "admin_activity_log" (
        "id" serial PRIMARY KEY NOT NULL,
        "admin_id" integer NOT NULL,
        "action" text NOT NULL,
        "target_type" text,
        "target_id" integer,
        "details" json,
        "ip_address" text,
        "user_agent" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "admin_biometrics" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "fingerprint_hash" text,
        "face_id_hash" text,
        "last_verified" timestamp,
        "is_enabled" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "admin_biometrics_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "advertisements" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "image_url" text NOT NULL,
        "link" text,
        "category" "advertisement_category" NOT NULL,
        "payment_status" "special_offer_payment_status" DEFAULT 'PENDING',
        "stripe_payment_intent_id" text,
        "paid_at" timestamp,
        "cost_per_day" numeric(10, 2) DEFAULT '3.00',
        "total_cost" numeric(10, 2),
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "duration_days" integer DEFAULT 1,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "booking_reminders_sent" (
        "id" serial PRIMARY KEY NOT NULL,
        "booking_id" integer NOT NULL,
        "reminder_type" text NOT NULL,
        "sent_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "bookings" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "service_id" integer NOT NULL,
        "staff_id" integer,
        "customer_id" integer,
        "full_name" text NOT NULL,
        "phone" text NOT NULL,
        "email" text,
        "start_time" timestamp NOT NULL,
        "end_time" timestamp NOT NULL,
        "status" "booking_status" DEFAULT 'PENDING',
        "payment_status" "payment_status" DEFAULT 'PENDING',
        "total_amount" numeric(10, 2),
        "notes" text,
        "is_virtual" boolean DEFAULT false,
        "virtual_meeting_link" text,
        "reminder_sent" boolean DEFAULT false,
        "payment_method" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_accounts" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "business_type" text,
        "bank_name" text,
        "account_number" text,
        "routing_number" text,
        "accepts_orders" boolean DEFAULT true,
        "delivery_available" boolean DEFAULT false,
        "delivery_radius" numeric(5, 2),
        "min_order_amount" numeric(10, 2),
        "subscription_tier" text DEFAULT 'basic',
        "subscription_expires_at" timestamp,
        "payment_method" text,
        "paypal_email" text,
        "last_session_activity" timestamp,
        "two_factor_enabled" boolean DEFAULT false,
        "marketing_budget" numeric(10, 2),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "business_accounts_user_id_unique" UNIQUE("user_id"),
        CONSTRAINT "business_accounts_business_id_unique" UNIQUE("business_id")
);
--> statement-breakpoint
CREATE TABLE "business_analytics" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "date" timestamp NOT NULL,
        "total_orders" integer DEFAULT 0,
        "total_revenue" numeric(10, 2) DEFAULT '0',
        "total_fees" numeric(10, 2) DEFAULT '0',
        "customer_count" integer DEFAULT 0,
        "avg_order_value" numeric(10, 2),
        "top_selling_items" json,
        "category_performance" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_availability" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "staff_id" integer,
        "date" timestamp NOT NULL,
        "start_time" text NOT NULL,
        "end_time" text NOT NULL,
        "status" "availability_status" DEFAULT 'AVAILABLE',
        "is_recurring" boolean DEFAULT false,
        "recurring_pattern" text,
        "notes" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_booking_settings" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "enable_bookings" boolean DEFAULT false,
        "allow_online_payment" boolean DEFAULT false,
        "require_payment_upfront" boolean DEFAULT false,
        "advance_booking_days" integer DEFAULT 30,
        "cancellation_policy" text,
        "auto_confirm" boolean DEFAULT false,
        "business_timezone" text DEFAULT 'America/Kralendijk',
        "buffer_time" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "business_booking_settings_business_id_unique" UNIQUE("business_id")
);
--> statement-breakpoint
CREATE TABLE "business_categories" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "category" "business_category" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_credit_transactions" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_credit_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "amount" numeric(10, 2) NOT NULL,
        "transaction_type" "credit_transaction_type" NOT NULL,
        "origin" "credit_origin" NOT NULL,
        "description" text,
        "reference_id" integer,
        "reference_type" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_credits" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "balance" numeric(10, 2) DEFAULT '0' NOT NULL,
        "credit_type" "credit_type" DEFAULT 'AD_ONLY' NOT NULL,
        "expires_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_employees" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "position" text NOT NULL,
        "pos_role" "pos_role" DEFAULT 'CASHIER',
        "status" "employee_status" DEFAULT 'ACTIVE',
        "hire_date" timestamp DEFAULT now(),
        "hourly_rate" numeric(10, 2),
        "notes" text,
        "staff_pin" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_hours" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "day_of_week" integer NOT NULL,
        "open_time" text NOT NULL,
        "close_time" text NOT NULL,
        "is_closed" boolean DEFAULT false
);
--> statement-breakpoint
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
CREATE TABLE "business_media" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "file_name" text NOT NULL,
        "original_path" text NOT NULL,
        "processed_path" text NOT NULL,
        "thumbnail_path" text,
        "media_type" "media_type" NOT NULL,
        "width" integer NOT NULL,
        "height" integer NOT NULL,
        "size_in_bytes" integer NOT NULL,
        "is_animated" boolean DEFAULT false,
        "status" "media_status" DEFAULT 'PENDING',
        "display_order" integer DEFAULT 999,
        "title" text,
        "description" text,
        "scan_status" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_services" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "duration" integer NOT NULL,
        "price" numeric(10, 2),
        "is_active" boolean DEFAULT true,
        "requires_payment" boolean DEFAULT false,
        "is_virtual" boolean DEFAULT false,
        "max_capacity" integer DEFAULT 1,
        "image_url" text,
        "request_count" integer DEFAULT 0,
        "is_popular" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_staff" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "email" text,
        "phone" text,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_staff_settings" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "staff_edit_password" text,
        "regular_hours_per_week" integer DEFAULT 40,
        "overtime_multiplier" numeric(3, 2) DEFAULT '1.50',
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "business_staff_settings_business_id_unique" UNIQUE("business_id")
);
--> statement-breakpoint
CREATE TABLE "business_vacation_mode" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "is_active" boolean DEFAULT false NOT NULL,
        "start_date" timestamp,
        "end_date" timestamp,
        "message" text,
        "auto_reply" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "business_vacation_mode_business_id_unique" UNIQUE("business_id")
);
--> statement-breakpoint
CREATE TABLE "businesses" (
        "id" serial PRIMARY KEY NOT NULL,
        "owner_id" integer,
        "name" text NOT NULL,
        "description" text,
        "address" text,
        "phone" text,
        "website" text,
        "email" text,
        "image_url" text,
        "logo_url" text,
        "latitude" text,
        "longitude" text,
        "price_range" "price_range",
        "business_type" "business_type" NOT NULL,
        "is_premium" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "main_category" text,
        "sub_category" text,
        "verification_status" "verification_status" DEFAULT 'PENDING',
        "verified_at" timestamp,
        "safety_certified" boolean DEFAULT false,
        "safety_expires_at" timestamp,
        "response_time" text,
        "has_menu_management" boolean DEFAULT false,
        "has_table_reservation" boolean DEFAULT false,
        "has_inventory_management" boolean DEFAULT false,
        "has_booking_calendar" boolean DEFAULT false,
        "has_staff_assignment" boolean DEFAULT false,
        "accepts_orders" boolean DEFAULT true,
        "online_orders_enabled" boolean DEFAULT true,
        "pickup_enabled" boolean DEFAULT true,
        "delivery_available" boolean DEFAULT false,
        "mobile_service_available" boolean DEFAULT false,
        "gifts_enabled" boolean DEFAULT true,
        "bookings_enabled" boolean DEFAULT false,
        "tabs_enabled" boolean DEFAULT false,
        "takeout_available" boolean DEFAULT false,
        "social_media" json,
        "manager_name" text,
        "manager_bio" text,
        "manager_photo_url" text,
        "manager_override_pin" text,
        "chef_name" text,
        "chef_bio" text,
        "chef_photo_url" text,
        "cuisine_categories" text[],
        "key_features" text[],
        "gallery_images" text[],
        "operating_hours" json,
        "layout_style" text,
        "display_mode" text DEFAULT 'grid',
        "tax_rate" numeric(5, 4) DEFAULT '0.0600',
        "video_enabled" boolean DEFAULT false,
        "video_url" text,
        "subscription_type" "subscription_type" DEFAULT 'NONE',
        "subscription_status" text DEFAULT 'inactive',
        "subscription_plan" text,
        "subscription_start_date" timestamp,
        "next_billing_date" timestamp,
        "is_in_free_trial" boolean DEFAULT false,
        "trial_ends_at" timestamp,
        "happy_hour_club_active" boolean DEFAULT false,
        "subscription_grace_period_end" timestamp,
        "stripe_customer_id" text,
        "stripe_subscription_id" text,
        "stripe_subscription_status" text,
        "stripe_subscription_plan" text,
        "stripe_subscription_period_end" timestamp,
        "payout_connected" boolean DEFAULT false,
        "account_number" text,
        "average_rating" numeric(3, 2) DEFAULT '0',
        "delivery_radius" integer DEFAULT 5,
        "delivery_fee" numeric(10, 2) DEFAULT '3.50',
        "estimated_pickup_time" integer DEFAULT 15,
        "estimated_delivery_time" integer DEFAULT 30,
        "minimum_order_amount" numeric(10, 2) DEFAULT '0',
        "max_orders_per_hour" integer DEFAULT 20,
        "auto_accept_orders" boolean DEFAULT false,
        "show_on_map" boolean DEFAULT true,
        "rental_access_paid" boolean DEFAULT false,
        "rental_access_paid_at" timestamp,
        "is_active" boolean DEFAULT true,
        "quick_messages" json
);
--> statement-breakpoint
CREATE TABLE "challenge_comments" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "parent_comment_id" integer,
        "content" text NOT NULL,
        "image_url" text,
        "like_count" integer DEFAULT 0,
        "is_business_response" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "challenge_leaderboards" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "score" integer NOT NULL,
        "rank" integer NOT NULL,
        "achievement_data" json,
        "last_updated" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "challenge_likes" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer,
        "comment_id" integer,
        "user_id" integer NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "challenge_participations" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "status" text DEFAULT 'ACTIVE',
        "progress_data" json,
        "submission_data" json,
        "completed_at" timestamp,
        "score" integer DEFAULT 0,
        "rank" integer,
        "notes" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "challenge_prize_claims" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "prize_type" text NOT NULL,
        "status" text DEFAULT 'AWARDED' NOT NULL,
        "prize_amount" numeric(10, 2),
        "promo_code" text,
        "wallet_transaction_id" integer,
        "claim_qr_code" text,
        "claimed_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "challenge_steps" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "step_number" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "qr_code" text NOT NULL,
        "qr_code_data" text NOT NULL,
        "location" text,
        "created_at" timestamp DEFAULT now(),
        CONSTRAINT "challenge_steps_qr_code_unique" UNIQUE("qr_code")
);
--> statement-breakpoint
CREATE TABLE "community_challenges" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text NOT NULL,
        "type" "challenge_type" NOT NULL,
        "status" "challenge_status" DEFAULT 'DRAFT',
        "image_url" text,
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "max_participants" integer,
        "current_participants" integer DEFAULT 0,
        "prize_description" text,
        "prize_value" numeric(10, 2),
        "rules" text,
        "requirements" json,
        "steps" json,
        "view_count" integer DEFAULT 0,
        "share_count" integer DEFAULT 0,
        "is_sponsored" boolean DEFAULT false,
        "sponsorship_amount" numeric(10, 2),
        "prize_type" text,
        "prize_amount" numeric(10, 2),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "conversations" (
        "id" serial PRIMARY KEY NOT NULL,
        "user1_id" integer NOT NULL,
        "user2_id" integer NOT NULL,
        "last_message_id" integer,
        "last_message_at" timestamp DEFAULT now(),
        "is_pinned" boolean DEFAULT false,
        "is_archived" boolean DEFAULT false,
        "is_hidden" boolean DEFAULT false,
        "user1_unread_count" integer DEFAULT 0,
        "user2_unread_count" integer DEFAULT 0,
        "encryption" json,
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
CREATE TABLE "deals" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "image_url" text,
        "discount" text,
        "valid_until" timestamp,
        "created_at" timestamp DEFAULT now(),
        "is_giftable" boolean DEFAULT false,
        "dietary_tags" text[],
        "duration_days" integer DEFAULT 1,
        "original_price" numeric(10, 2),
        "deal_price" numeric(10, 2),
        "is_active" boolean DEFAULT true,
        "paid_with_ad_credit" boolean DEFAULT false,
        "color_theme" text DEFAULT 'pink',
        "payment_status" "special_offer_payment_status" DEFAULT 'PENDING',
        "stripe_payment_intent_id" text,
        "paid_at" timestamp,
        "total_cost" numeric(10, 2),
        "items" json,
        "max_quantity" integer DEFAULT 50,
        "sold_count" integer DEFAULT 0,
        "is_flash_sale" boolean DEFAULT false,
        "flash_sale_end_time" timestamp
);
--> statement-breakpoint
CREATE TABLE "dine_in_waitlist" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer,
        "customer_name" text NOT NULL,
        "customer_phone" text,
        "customer_email" text,
        "party_size" integer DEFAULT 2 NOT NULL,
        "preferred_date" timestamp NOT NULL,
        "preferred_time_slot" text,
        "notes" text,
        "status" "dine_in_waitlist_status" DEFAULT 'WAITING',
        "position" integer,
        "notified_at" timestamp,
        "seated_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "dispute_messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "dispute_id" integer NOT NULL,
        "sender_id" integer NOT NULL,
        "sender_type" text NOT NULL,
        "message" text NOT NULL,
        "is_internal" boolean DEFAULT false,
        "attachment_url" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "disputes" (
        "id" serial PRIMARY KEY NOT NULL,
        "ticket_number" text NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer,
        "order_id" integer,
        "type" "dispute_type" NOT NULL,
        "status" "dispute_status" DEFAULT 'OPEN' NOT NULL,
        "priority" text DEFAULT 'MEDIUM',
        "subject" text NOT NULL,
        "description" text NOT NULL,
        "assigned_to" integer,
        "resolution" text,
        "refund_amount" numeric(10, 2),
        "refund_processed" boolean DEFAULT false,
        "internal_notes" text,
        "escalation_level" integer DEFAULT 0,
        "escalated_at" timestamp,
        "escalated_to_user_id" integer,
        "escalation_history" json,
        "resolved_at" timestamp,
        "closed_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "disputes_ticket_number_unique" UNIQUE("ticket_number")
);
--> statement-breakpoint
CREATE TABLE "employee_clock_sessions" (
        "id" serial PRIMARY KEY NOT NULL,
        "employee_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "clock_in_time" timestamp DEFAULT now() NOT NULL,
        "clock_out_time" timestamp,
        "clock_in_qr_token_id" integer,
        "clock_out_qr_token_id" integer,
        "is_active" boolean DEFAULT true,
        "is_on_break" boolean DEFAULT false,
        "break_start_time" timestamp,
        "total_break_minutes" integer DEFAULT 0,
        "total_minutes" integer,
        "notes" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "employee_schedules" (
        "id" serial PRIMARY KEY NOT NULL,
        "employee_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "day_of_week" integer NOT NULL,
        "start_time" text NOT NULL,
        "end_time" text NOT NULL,
        "is_off" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "employee_time_records" (
        "id" serial PRIMARY KEY NOT NULL,
        "employee_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "record_type" time_record_type NOT NULL,
        "timestamp" timestamp DEFAULT now() NOT NULL,
        "qr_token_id" integer,
        "notes" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_albums" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "cover_photo_url" text,
        "photo_count" integer DEFAULT 0 NOT NULL,
        "status" "album_status" DEFAULT 'UPCOMING' NOT NULL,
        "visibility" "album_visibility" DEFAULT 'PUBLIC' NOT NULL,
        "opened_at" timestamp,
        "closed_at" timestamp,
        "expires_at" timestamp NOT NULL,
        "auto_delete_at" timestamp NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_attendees" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "status" varchar(20) DEFAULT 'GOING' NOT NULL,
        "registered_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_photos" (
        "id" serial PRIMARY KEY NOT NULL,
        "album_id" integer NOT NULL,
        "event_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "ticket_id" integer,
        "storage_key" text NOT NULL,
        "thumbnail_key" text,
        "caption" text,
        "is_hidden" boolean DEFAULT false NOT NULL,
        "hidden_reason" "photo_hidden_reason",
        "flagged_count" integer DEFAULT 0 NOT NULL,
        "like_count" integer DEFAULT 0 NOT NULL,
        "view_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_ratings" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "rating" integer NOT NULL,
        "comment" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_ticket_types" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "ticket_type" "ticket_type" NOT NULL,
        "price" numeric(10, 2) NOT NULL,
        "total_available" integer NOT NULL,
        "sold_count" integer DEFAULT 0,
        "max_per_user" integer DEFAULT 10,
        "description" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_waitlist" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "position" integer NOT NULL,
        "status" text DEFAULT 'WAITING',
        "notified_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "events" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "image_url" text,
        "location" text,
        "start_date" timestamp NOT NULL,
        "end_date" timestamp,
        "category" text,
        "organizer" text,
        "ticket_link" text,
        "price" numeric(10, 2) DEFAULT '0',
        "tickets_available" boolean DEFAULT true,
        "business_id" integer,
        "created_by" integer,
        "status" text DEFAULT 'active',
        "refunds_enabled" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "favorites" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "financial_summaries" (
        "id" serial PRIMARY KEY NOT NULL,
        "month" integer NOT NULL,
        "year" integer NOT NULL,
        "total_revenue" numeric(12, 2) DEFAULT '0',
        "total_fees" numeric(12, 2) DEFAULT '0',
        "total_merchant_payouts" numeric(12, 2) DEFAULT '0',
        "pending_payouts" numeric(12, 2) DEFAULT '0',
        "order_count" integer DEFAULT 0,
        "average_order_value" numeric(10, 2),
        "subscription_revenue" numeric(12, 2) DEFAULT '0',
        "promotion_revenue" numeric(12, 2) DEFAULT '0',
        "per_order_fees" numeric(12, 2) DEFAULT '0',
        "refundAmount" numeric(12, 2) DEFAULT '0',
        "taxes_collected" numeric(12, 2) DEFAULT '0',
        "processing_fees" numeric(12, 2) DEFAULT '0',
        "avg_merchant_payout" numeric(10, 2),
        "payout_count" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "floor_plan_tables" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "table_number" text NOT NULL,
        "capacity" integer DEFAULT 2 NOT NULL,
        "status" "floor_plan_table_status" DEFAULT 'available',
        "x" integer DEFAULT 0 NOT NULL,
        "y" integer DEFAULT 0 NOT NULL,
        "width" integer DEFAULT 80 NOT NULL,
        "height" integer DEFAULT 80 NOT NULL,
        "shape" "floor_plan_table_shape" DEFAULT 'square',
        "section" text,
        "rotation" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "friend_gifts" (
        "id" serial PRIMARY KEY NOT NULL,
        "sender_id" integer NOT NULL,
        "receiver_id" integer NOT NULL,
        "gift_type" text NOT NULL,
        "gift_value" numeric(10, 2),
        "gift_description" text,
        "gift_item_id" integer,
        "message" text,
        "subtotal" numeric(10, 2) NOT NULL,
        "transaction_fee" numeric(10, 2) DEFAULT '0.00' NOT NULL,
        "total_amount" numeric(10, 2) NOT NULL,
        "payment_status" text DEFAULT 'PENDING' NOT NULL,
        "paid_at" timestamp,
        "is_accepted" boolean DEFAULT false,
        "accepted_at" timestamp,
        "is_redeemed" boolean DEFAULT false,
        "redeemed_at" timestamp,
        "expires_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "friendships" (
        "id" serial PRIMARY KEY NOT NULL,
        "requester_id" integer NOT NULL,
        "addressee_id" integer NOT NULL,
        "status" "friendship_status" DEFAULT 'PENDING',
        "requested_at" timestamp DEFAULT now(),
        "accepted_at" timestamp,
        "blocked_at" timestamp,
        "last_interaction" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gift_card_redemptions" (
        "id" serial PRIMARY KEY NOT NULL,
        "gift_card_id" integer NOT NULL,
        "order_id" integer,
        "user_id" integer NOT NULL,
        "amount" numeric(10, 2) NOT NULL,
        "balance_before" numeric(10, 2) NOT NULL,
        "balance_after" numeric(10, 2) NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gift_cards" (
        "id" serial PRIMARY KEY NOT NULL,
        "code" text NOT NULL,
        "business_id" integer NOT NULL,
        "purchaser_user_id" integer NOT NULL,
        "recipient_user_id" integer,
        "recipient_email" text,
        "denomination" numeric(10, 2) NOT NULL,
        "balance" numeric(10, 2) NOT NULL,
        "status" "gift_card_status" DEFAULT 'ACTIVE' NOT NULL,
        "purchase_method" text DEFAULT 'wallet',
        "gift_message" text,
        "expires_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "gift_cards_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "gift_notifications" (
        "id" serial PRIMARY KEY NOT NULL,
        "gift_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "type" text NOT NULL,
        "message" text,
        "is_read" boolean DEFAULT false NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gift_orders" (
        "id" serial PRIMARY KEY NOT NULL,
        "gift_code" text NOT NULL,
        "order_id" integer,
        "business_id" integer NOT NULL,
        "sender_user_id" integer,
        "recipient_user_id" integer,
        "subtotal" numeric(10, 2) NOT NULL,
        "tip_amount" numeric(10, 2) DEFAULT '0.00',
        "transaction_fee" numeric(10, 2) DEFAULT '0.00',
        "total" numeric(10, 2) NOT NULL,
        "gift_message" text,
        "items" json NOT NULL,
        "status" "gift_order_status" DEFAULT 'INITIATED' NOT NULL,
        "hold_id" integer,
        "expires_at" timestamp,
        "responded_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "gift_orders_gift_code_unique" UNIQUE("gift_code")
);
--> statement-breakpoint
CREATE TABLE "happy_hour_listings" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "created_by" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "image_url" text,
        "start_time" text NOT NULL,
        "end_time" text NOT NULL,
        "days_of_week" text[] NOT NULL,
        "drink_specials" text,
        "food_specials" text,
        "discount_percentage" integer,
        "location" text,
        "status" "happy_hour_status" DEFAULT 'active' NOT NULL,
        "valid_from" timestamp,
        "valid_until" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "held_orders" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "staff_user_id" integer,
        "order_name" text,
        "customer_name" text,
        "customer_phone" text,
        "table_number" text,
        "order_type" text,
        "items" json NOT NULL,
        "subtotal" numeric(10, 2),
        "notes" text,
        "status" "held_order_status" DEFAULT 'PARKED',
        "resumed_at" timestamp,
        "cancelled_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "inventory_barcodes" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "inventory_item_id" integer NOT NULL,
        "barcode" text NOT NULL,
        "barcode_type" text DEFAULT 'EAN13',
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "inventory_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "category" "inventory_category" DEFAULT 'OTHER',
        "current_stock" integer DEFAULT 0,
        "min_stock_threshold" integer DEFAULT 5,
        "supplier" text,
        "supplier_id" integer,
        "sku" text,
        "barcode" text,
        "image_url" text,
        "sellable" boolean DEFAULT false,
        "age_restricted" boolean DEFAULT false,
        "minimum_age" integer DEFAULT 18,
        "last_restock_date" timestamp,
        "price" numeric(10, 2),
        "notes" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "inventory_suppliers" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "linked_business_id" integer,
        "linked_business_account_number" text,
        "contact_name" text,
        "email" text,
        "phone" text,
        "address" text,
        "notes" text,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "inventory_transactions" (
        "id" serial PRIMARY KEY NOT NULL,
        "item_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "quantity" integer NOT NULL,
        "transaction_type" text NOT NULL,
        "transaction_date" timestamp DEFAULT now(),
        "performed_by" integer,
        "notes" text,
        "reference" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "knowledge_base_articles" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" text NOT NULL,
        "content" text NOT NULL,
        "category" text NOT NULL,
        "tags" text[],
        "is_published" boolean DEFAULT true,
        "view_count" integer DEFAULT 0,
        "helpful_count" integer DEFAULT 0,
        "not_helpful_count" integer DEFAULT 0,
        "author_id" integer,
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
CREATE TABLE "media_analytics" (
        "id" serial PRIMARY KEY NOT NULL,
        "media_id" integer,
        "pdf_id" integer,
        "view_count" integer DEFAULT 0,
        "click_count" integer DEFAULT 0,
        "download_count" integer DEFAULT 0,
        "share_count" integer DEFAULT 0,
        "last_viewed" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "menu_categories" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "display_order" integer DEFAULT 999,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "menu_item_dietary_tags" (
        "id" serial PRIMARY KEY NOT NULL,
        "menu_item_id" integer NOT NULL,
        "tag" "dietary_tag" NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "menu_item_modifier_groups" (
        "id" serial PRIMARY KEY NOT NULL,
        "menu_item_id" integer NOT NULL,
        "modifier_group_id" integer NOT NULL,
        "sort_order" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "category_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "price" numeric(10, 2) NOT NULL,
        "price_kids" numeric(10, 2),
        "price_small" numeric(10, 2),
        "price_large" numeric(10, 2),
        "image_id" integer,
        "image_url" text,
        "is_available" boolean DEFAULT true,
        "is_popular" boolean DEFAULT false,
        "is_seasonal" boolean DEFAULT false,
        "is_special" boolean DEFAULT false,
        "size_kids_available" boolean DEFAULT false,
        "size_small_available" boolean DEFAULT true,
        "size_large_available" boolean DEFAULT true,
        "ingredients" text,
        "available_quantity" integer,
        "quantity_mode" "quantity_mode" DEFAULT 'NEUTRAL',
        "inventory_item_id" integer,
        "teams_sync_override" boolean DEFAULT false,
        "display_order" integer DEFAULT 999,
        "item_type" "menu_item_type" DEFAULT 'MEAL',
        "budget_eligible" boolean DEFAULT true,
        "prep_station" text,
        "prep_time_minutes" integer DEFAULT 10,
        "order_count" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "sender_id" integer NOT NULL,
        "recipient_id" integer NOT NULL,
        "order_id" integer,
        "content" text NOT NULL,
        "message_type" "message_type" DEFAULT 'TEXT',
        "file_url" text,
        "file_size" integer,
        "file_type" text,
        "is_read" boolean DEFAULT false,
        "is_deleted" boolean DEFAULT false,
        "is_starred" boolean DEFAULT false,
        "delivery_status" text DEFAULT 'SENT',
        "metadata" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "moderation_logs" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer,
        "endpoint" text NOT NULL,
        "method" text NOT NULL,
        "flagged_content" text NOT NULL,
        "violation_category" text NOT NULL,
        "action" text DEFAULT 'BLOCKED' NOT NULL,
        "status" text DEFAULT 'pending' NOT NULL,
        "resolved_action" text,
        "resolved_by" integer,
        "resolved_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "modifier_groups" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "selection_type" "modifier_selection_type" DEFAULT 'SINGLE',
        "is_required" boolean DEFAULT false,
        "min_selections" integer DEFAULT 0,
        "max_selections" integer DEFAULT 1,
        "sort_order" integer DEFAULT 0,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "modifiers" (
        "id" serial PRIMARY KEY NOT NULL,
        "group_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "price" numeric(10, 2) DEFAULT '0.00',
        "is_default" boolean DEFAULT false,
        "sort_order" integer DEFAULT 0,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "new_orders" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "order_number" text NOT NULL,
        "status" "new_order_status" DEFAULT 'PENDING',
        "service_type" "service_type" NOT NULL,
        "total_amount" numeric(10, 2) NOT NULL,
        "subtotal" numeric(10, 2) NOT NULL,
        "tax_amount" numeric(10, 2) DEFAULT '0',
        "delivery_fee" numeric(10, 2) DEFAULT '0',
        "transaction_fee" numeric(10, 2) DEFAULT '0',
        "tip_amount" numeric(10, 2) DEFAULT '0',
        "server_id" integer,
        "payment_status" "new_payment_status" DEFAULT 'PENDING',
        "payment_method_id" integer,
        "payment_method" text,
        "special_instructions" text,
        "estimated_time" integer,
        "scheduled_for" timestamp,
        "delivery_address" json,
        "is_group_order" boolean DEFAULT false,
        "group_order_token" text,
        "max_group_size" integer DEFAULT 10,
        "pool_id" integer,
        "table_id" integer,
        "location_id" integer,
        "is_rush" boolean DEFAULT false,
        "rating" integer,
        "rating_comment" text,
        "items" json DEFAULT '[]'::json NOT NULL,
        "idempotency_key" text,
        "refund_amount" numeric(10, 2),
        "manual_payout_required" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "new_orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "notification_preferences" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "deals" boolean DEFAULT true,
        "events" boolean DEFAULT true,
        "nearby_offers" boolean DEFAULT false,
        "messages" boolean DEFAULT true,
        "favorite_updates" boolean DEFAULT true,
        "order_status" boolean DEFAULT true,
        "push_enabled" boolean DEFAULT true,
        "email_enabled" boolean DEFAULT true,
        "calls_enabled" boolean DEFAULT true,
        "video_calls_enabled" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "notification_preferences_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "notification_subscriptions" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "endpoint" text NOT NULL,
        "expiration_time" timestamp,
        "p256dh" text NOT NULL,
        "auth" text NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "order_deliveries" (
        "id" serial PRIMARY KEY NOT NULL,
        "order_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "driver_id" integer,
        "driver_user_id" integer,
        "customer_id" integer NOT NULL,
        "delivery_status" "delivery_status" DEFAULT 'PENDING',
        "pickup_qr_token_id" integer,
        "dropoff_qr_token_id" integer,
        "driver_assigned_at" timestamp,
        "picked_up_at" timestamp,
        "delivered_at" timestamp,
        "estimated_delivery_time" integer,
        "delivery_notes" text,
        "delivery_address" json,
        "customer_phone" text,
        "driver_phone" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "order_deliveries_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "payment_analytics" (
        "id" serial PRIMARY KEY NOT NULL,
        "date" timestamp NOT NULL,
        "total_transactions" integer DEFAULT 0,
        "successful_transactions" integer DEFAULT 0,
        "failed_transactions" integer DEFAULT 0,
        "total_amount" numeric(12, 2) DEFAULT '0',
        "average_transaction_value" numeric(10, 2),
        "credit_card_count" integer DEFAULT 0,
        "debit_card_count" integer DEFAULT 0,
        "wallet_count" integer DEFAULT 0,
        "other_method_count" integer DEFAULT 0,
        "mobile_payment_count" integer DEFAULT 0,
        "desktop_payment_count" integer DEFAULT 0,
        "subscription_payments" numeric(12, 2) DEFAULT '0',
        "one_time_payments" numeric(12, 2) DEFAULT '0',
        "refund_count" integer DEFAULT 0,
        "refund_amount" numeric(12, 2) DEFAULT '0',
        "dispute_count" integer DEFAULT 0,
        "dispute_amount" numeric(12, 2) DEFAULT '0',
        "payment_method_breakdown" json,
        "country_breakdown" json,
        "conversion_rate" numeric(5, 2),
        "abandoned_cart_value" numeric(12, 2) DEFAULT '0',
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_methods" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "nickname" text,
        "card_type" text,
        "last4" text,
        "expiry_month" text,
        "expiry_year" text,
        "cardholder_name" text,
        "billing_address" json,
        "is_default" boolean DEFAULT false,
        "tokenized_data" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_pools" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "owner_user_id" integer NOT NULL,
        "status" "payment_pool_status" DEFAULT 'OPEN',
        "table_number" text,
        "name" text,
        "total_amount" numeric(10, 2) DEFAULT '0.00',
        "tip_amount" numeric(10, 2) DEFAULT '0.00',
        "payment_method" text,
        "transaction_id" text,
        "paid_at" timestamp,
        "closed_at" timestamp,
        "expires_at" timestamp,
        "metadata" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payments" (
        "id" serial PRIMARY KEY NOT NULL,
        "order_id" integer NOT NULL,
        "amount" numeric(10, 2) NOT NULL,
        "platform_fee" numeric(10, 2) DEFAULT '3.50' NOT NULL,
        "merchant_amount" numeric(10, 2) NOT NULL,
        "payment_method" text NOT NULL,
        "transaction_id" text,
        "status" "new_payment_status" DEFAULT 'PENDING',
        "payout_date" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "is_disputed" boolean DEFAULT false,
        "dispute_reason" text,
        "dispute_status" text,
        "dispute_resolved_at" timestamp,
        "tax_document_generated" boolean DEFAULT false,
        CONSTRAINT "payments_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "pdf_menus" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "file_name" text NOT NULL,
        "file_path" text NOT NULL,
        "thumbnail_path" text,
        "page_count" integer,
        "size_in_bytes" integer NOT NULL,
        "version" integer DEFAULT 1,
        "is_active" boolean DEFAULT true,
        "title" text,
        "scan_status" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "permissions" (
        "id" serial PRIMARY KEY NOT NULL,
        "role" "user_role" NOT NULL,
        "resource_type" "resource_type" NOT NULL,
        "permission_type" "permission_type" NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "photo_flags" (
        "id" serial PRIMARY KEY NOT NULL,
        "photo_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "reason" "flag_reason" NOT NULL,
        "reason_text" text,
        "status" "flag_status" DEFAULT 'PENDING' NOT NULL,
        "reviewed_at" timestamp,
        "reviewed_by" integer,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "photo_likes" (
        "id" serial PRIMARY KEY NOT NULL,
        "photo_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "platform_analytics" (
        "id" serial PRIMARY KEY NOT NULL,
        "date" timestamp NOT NULL,
        "total_businesses" integer DEFAULT 0,
        "active_businesses" integer DEFAULT 0,
        "total_customers" integer DEFAULT 0,
        "active_customers" integer DEFAULT 0,
        "new_signups" integer DEFAULT 0,
        "total_orders" integer DEFAULT 0,
        "total_revenue" numeric(12, 2) DEFAULT '0',
        "platform_fees" numeric(12, 2) DEFAULT '0',
        "total_sessions" integer DEFAULT 0,
        "avg_session_duration" integer DEFAULT 0,
        "top_merchants" json,
        "trending_products" json,
        "marketing_effectiveness" json,
        "device_stats" json,
        "region_performance" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "platform_config" (
        "id" serial PRIMARY KEY NOT NULL,
        "key" text NOT NULL,
        "value" text NOT NULL,
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "platform_config_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "pool_invites" (
        "id" serial PRIMARY KEY NOT NULL,
        "pool_id" integer NOT NULL,
        "inviter_id" integer NOT NULL,
        "invitee_id" integer NOT NULL,
        "status" "pool_invite_status" DEFAULT 'PENDING',
        "responded_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pool_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "pool_id" integer NOT NULL,
        "participant_id" integer NOT NULL,
        "added_by_user_id" integer NOT NULL,
        "menu_item_id" integer,
        "product_id" integer,
        "service_id" integer,
        "item_name" text NOT NULL,
        "item_price" numeric(10, 2) NOT NULL,
        "quantity" integer DEFAULT 1,
        "special_instructions" text,
        "size" text,
        "item_image_url" text,
        "linked_order_id" integer,
        "linked_order_item_id" integer,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pool_participants" (
        "id" serial PRIMARY KEY NOT NULL,
        "pool_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "amount_contributed" numeric(10, 2) DEFAULT '0',
        "is_paid" boolean DEFAULT false,
        "paid_at" timestamp,
        "joined_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pool_shares" (
        "id" serial PRIMARY KEY NOT NULL,
        "order_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "creator_id" integer NOT NULL,
        "pool_code" text NOT NULL,
        "qr_code" text NOT NULL,
        "status" "pool_share_status" DEFAULT 'OPEN',
        "total_amount" numeric(10, 2) DEFAULT '0',
        "collected_amount" numeric(10, 2) DEFAULT '0',
        "max_participants" integer DEFAULT 10,
        "expires_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "pool_shares_pool_code_unique" UNIQUE("pool_code"),
        CONSTRAINT "pool_shares_qr_code_unique" UNIQUE("qr_code")
);
--> statement-breakpoint
CREATE TABLE "pos_returns" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "original_order_id" integer NOT NULL,
        "return_number" text NOT NULL,
        "items" json DEFAULT '[]'::json NOT NULL,
        "reason" text,
        "reason_code" "return_reason_code" DEFAULT 'OTHER',
        "refund_amount" numeric(10, 2) NOT NULL,
        "refund_method" text DEFAULT 'wallet' NOT NULL,
        "resolution_type" "return_resolution_type" DEFAULT 'WALLET',
        "exchange_item_id" integer,
        "exchange_order_id" integer,
        "price_difference" numeric(10, 2) DEFAULT '0',
        "status" "pos_return_status" DEFAULT 'COMPLETED',
        "processed_by" integer NOT NULL,
        "restock_items" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        CONSTRAINT "pos_returns_return_number_unique" UNIQUE("return_number")
);
--> statement-breakpoint
CREATE TABLE "pos_shifts" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "opened_by_user_id" integer NOT NULL,
        "closed_by_user_id" integer,
        "opened_at" timestamp DEFAULT now() NOT NULL,
        "closed_at" timestamp,
        "status" "pos_shift_status" DEFAULT 'OPEN' NOT NULL,
        "notes" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pos_transactions" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "staff_id" integer,
        "transaction_number" text NOT NULL,
        "items" json NOT NULL,
        "subtotal" numeric(10, 2) NOT NULL,
        "tax_amount" numeric(10, 2) NOT NULL,
        "total" numeric(10, 2) NOT NULL,
        "payment_method" "pos_payment_method" NOT NULL,
        "amount_received" numeric(10, 2),
        "change_given" numeric(10, 2),
        "status" "pos_transaction_status" DEFAULT 'COMPLETED' NOT NULL,
        "notes" text,
        "receipt_printed" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        CONSTRAINT "pos_transactions_transaction_number_unique" UNIQUE("transaction_number")
);
--> statement-breakpoint
CREATE TABLE "poster_generation_settings" (
        "id" serial PRIMARY KEY NOT NULL,
        "free_monthly_limit" integer DEFAULT 15 NOT NULL,
        "price_per_generation" numeric(10, 2) DEFAULT '0.20' NOT NULL,
        "max_safety_limit" integer DEFAULT 200 NOT NULL,
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "poster_generation_usage" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "month_year" text NOT NULL,
        "generations_used" integer DEFAULT 0 NOT NULL,
        "paid_generations" integer DEFAULT 0 NOT NULL,
        "total_generation_cost" numeric(10, 2) DEFAULT '0.00' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_categories" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "display_order" integer DEFAULT 0,
        "is_age_restricted" boolean DEFAULT false,
        "minimum_age" integer DEFAULT 18,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "products" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "price" numeric(10, 2) NOT NULL,
        "image_url" text,
        "category" text,
        "sku" text,
        "stock_quantity" integer DEFAULT 0,
        "low_stock_threshold" integer DEFAULT 5,
        "in_stock" boolean DEFAULT true,
        "inventory_item_id" integer,
        "rating" numeric(3, 2) DEFAULT '0.00',
        "purchase_count" integer DEFAULT 0,
        "tags" json,
        "variants" json,
        "enable_size_options" boolean DEFAULT false,
        "available_sizes" json,
        "is_active" boolean DEFAULT true,
        "display_order" integer DEFAULT 999,
        "product_category_id" integer,
        "is_age_restricted" boolean DEFAULT false,
        "minimum_age" integer DEFAULT 18,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "promo_code_usage" (
        "id" serial PRIMARY KEY NOT NULL,
        "promo_code_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "order_id" integer,
        "discount_applied" numeric(10, 2) NOT NULL,
        "used_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promo_codes" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer,
        "code" text NOT NULL,
        "type" "promo_code_type" NOT NULL,
        "value" numeric(10, 2) NOT NULL,
        "min_order_amount" numeric(10, 2),
        "max_discount" numeric(10, 2),
        "usage_limit" integer,
        "usage_count" integer DEFAULT 0 NOT NULL,
        "per_user_limit" integer DEFAULT 1,
        "valid_from" timestamp DEFAULT now() NOT NULL,
        "valid_until" timestamp,
        "is_active" boolean DEFAULT true NOT NULL,
        "description" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "promo_codes_code_unique" UNIQUE("code")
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
CREATE TABLE "qr_payment_intents" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "order_id" integer,
        "amount" numeric(10, 2) NOT NULL,
        "tip_amount" numeric(10, 2) DEFAULT '0.00',
        "total" numeric(10, 2) NOT NULL,
        "qr_code" text NOT NULL,
        "status" "qr_payment_status" DEFAULT 'PENDING',
        "payer_id" integer,
        "payment_method" text,
        "transaction_id" text,
        "expires_at" timestamp NOT NULL,
        "paid_at" timestamp,
        "metadata" json,
        "scan_session_token" text,
        "scan_session_user_id" integer,
        "scan_session_expires_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "qr_payment_intents_qr_code_unique" UNIQUE("qr_code")
);
--> statement-breakpoint
CREATE TABLE "qr_tokens" (
        "id" serial PRIMARY KEY NOT NULL,
        "token" text NOT NULL,
        "qr_type" "qr_token_type" NOT NULL,
        "reference_id" integer NOT NULL,
        "user_id" integer,
        "business_id" integer,
        "status" "qr_token_status" DEFAULT 'ACTIVE',
        "single_use" boolean DEFAULT true,
        "expires_at" timestamp,
        "used_at" timestamp,
        "used_by_user_id" integer,
        "metadata" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "qr_tokens_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "rental_bookings" (
        "id" serial PRIMARY KEY NOT NULL,
        "rental_listing_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "customer_user_id" integer,
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "total_amount" numeric(10, 2) NOT NULL,
        "deposit_amount" numeric(10, 2),
        "deposit_status" text DEFAULT 'PENDING',
        "deposit_retained_reason" text,
        "status" text DEFAULT 'PENDING',
        "notes" text,
        "pickup_location" text,
        "return_location" text,
        "customer_name" text,
        "customer_phone" text,
        "customer_email" text,
        "customer_id_doc" text,
        "payment_method" text,
        "duration" integer,
        "duration_type" text,
        "late_fee_amount" numeric(10, 2),
        "late_fee_status" text,
        "returned_at" timestamp,
        "daily_rate" numeric(10, 2),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rental_listings" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "category" text NOT NULL,
        "daily_rate" numeric(10, 2) NOT NULL,
        "weekly_rate" numeric(10, 2),
        "monthly_rate" numeric(10, 2),
        "deposit_amount" numeric(10, 2),
        "is_available" boolean DEFAULT true,
        "photos" text[],
        "features" text[],
        "specifications" json,
        "location" text,
        "min_rental_days" integer DEFAULT 1,
        "max_rental_days" integer,
        "insurance_included" boolean DEFAULT false,
        "insurance_fee" numeric(10, 2),
        "requires_deposit" boolean DEFAULT true,
        "rules" text,
        "quantity" integer DEFAULT 1,
        "available_quantity" integer DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "review_media" (
        "id" serial PRIMARY KEY NOT NULL,
        "review_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "media_type" "review_media_type" NOT NULL,
        "media_url" text NOT NULL,
        "thumbnail_url" text,
        "duration_seconds" integer,
        "order_index" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "review_reports" (
        "id" serial PRIMARY KEY NOT NULL,
        "review_id" integer NOT NULL,
        "reporter_id" integer NOT NULL,
        "reason" "review_report_reason" NOT NULL,
        "description" text,
        "status" "review_report_status" DEFAULT 'pending' NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "review_responses" (
        "id" serial PRIMARY KEY NOT NULL,
        "review_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "responder_id" integer NOT NULL,
        "response_text" text NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "reviews" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "rating" integer NOT NULL,
        "comment" text,
        "has_photos" boolean DEFAULT false,
        "has_video" boolean DEFAULT false,
        "owner_response" text,
        "owner_response_at" timestamp,
        "updated_at" timestamp,
        "created_at" timestamp DEFAULT now()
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
CREATE TABLE "saved_carts" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "name" text NOT NULL,
        "items" json NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "saved_events" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "event_id" integer NOT NULL,
        "reminder_enabled" boolean DEFAULT false,
        "reminder_time" timestamp,
        "is_added_to_calendar" boolean DEFAULT false,
        "calendar_id" text,
        "notes" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "security_audit_logs" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer,
        "action" text NOT NULL,
        "ip_address" text,
        "user_agent" text,
        "details" json,
        "timestamp" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "session" (
        "sid" varchar PRIMARY KEY NOT NULL,
        "sess" json NOT NULL,
        "expire" timestamp (6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shopping_cart_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "menu_item_id" integer,
        "product_id" integer,
        "service_id" integer,
        "quantity" integer DEFAULT 1 NOT NULL,
        "selected_size" text,
        "special_instructions" text,
        "modifiers" json,
        "added_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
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
CREATE TABLE "support_canned_responses" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" text NOT NULL,
        "content" text NOT NULL,
        "category" text,
        "is_active" boolean DEFAULT true,
        "usage_count" integer DEFAULT 0,
        "created_by" integer,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "support_chat_messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "ticket_id" integer NOT NULL,
        "sender_id" integer NOT NULL,
        "sender_role" text NOT NULL,
        "message" text NOT NULL,
        "attachment_url" text,
        "is_read" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "user_name" text NOT NULL,
        "user_email" text NOT NULL,
        "subject" text,
        "category" text DEFAULT 'GENERAL',
        "message" text NOT NULL,
        "status" text DEFAULT 'OPEN' NOT NULL,
        "priority" text DEFAULT 'MEDIUM' NOT NULL,
        "assigned_to" integer,
        "last_agent_reply_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "system_health_metrics" (
        "id" serial PRIMARY KEY NOT NULL,
        "metric_type" text NOT NULL,
        "metric_name" text NOT NULL,
        "value" numeric(15, 4) NOT NULL,
        "unit" text,
        "tags" json,
        "recorded_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "team_chat_messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "sender_user_id" integer NOT NULL,
        "sender_name" text NOT NULL,
        "content" text NOT NULL,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tickets" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "ticket_type_id" integer NOT NULL,
        "ticket_type" "ticket_type" NOT NULL,
        "price" numeric(10, 2) NOT NULL,
        "status" "ticket_status" DEFAULT 'ACTIVE',
        "qr_code" text NOT NULL,
        "ticket_number" text NOT NULL,
        "payment_method" text,
        "payment_intent_id" text,
        "is_gift" boolean DEFAULT false,
        "sender_id" integer,
        "receiver_id" integer,
        "gift_message" text,
        "gift_sent_at" timestamp,
        "gift_accepted_at" timestamp,
        "purchased_at" timestamp DEFAULT now(),
        "used_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        CONSTRAINT "tickets_qr_code_unique" UNIQUE("qr_code"),
        CONSTRAINT "tickets_ticket_number_unique" UNIQUE("ticket_number")
);
--> statement-breakpoint
CREATE TABLE "time_off_requests" (
        "id" serial PRIMARY KEY NOT NULL,
        "employee_id" integer NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "reason" text,
        "status" time_off_status DEFAULT 'PENDING',
        "reviewed_by" integer,
        "reviewed_at" timestamp,
        "review_note" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tip_allocations" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "employee_id" integer NOT NULL,
        "order_id" integer,
        "amount" numeric(10, 2) NOT NULL,
        "method" "tip_allocation_method" NOT NULL,
        "period_start" timestamp NOT NULL,
        "period_end" timestamp NOT NULL,
        "notes" text,
        "allocated_by" integer,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tour_listing_reviews" (
        "id" serial PRIMARY KEY NOT NULL,
        "tour_listing_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "rating" integer NOT NULL,
        "comment" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tour_listings" (
        "id" serial PRIMARY KEY NOT NULL,
        "business_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text NOT NULL,
        "thumbnail" text,
        "photos" text[],
        "listing_type" "tour_listing_type" NOT NULL,
        "location" text,
        "location_lat" numeric(10, 7),
        "location_lng" numeric(10, 7),
        "linked_business_id" integer,
        "is_active" boolean DEFAULT true,
        "is_paused" boolean DEFAULT false,
        "cost_per_day" numeric(10, 2) DEFAULT '0.00',
        "total_cost" numeric(10, 2) DEFAULT '0.00',
        "last_billed_at" timestamp,
        "stripe_payment_intent_id" text,
        "monthly_fee" numeric(10, 2) DEFAULT '80.00',
        "video_url" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "trading_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "category" text,
        "condition" text,
        "price" numeric(10, 2),
        "is_free" boolean DEFAULT false,
        "is_negotiable" boolean DEFAULT true,
        "images" text[],
        "video_url" text,
        "status" "trading_item_status" DEFAULT 'PENDING',
        "interested_parties" integer DEFAULT 0,
        "view_count" integer DEFAULT 0,
        "buyer_id" integer,
        "buyer_confirmed" boolean DEFAULT false,
        "seller_confirmed" boolean DEFAULT false,
        "escrow_hold_id" integer,
        "expires_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_challenge_progress" (
        "id" serial PRIMARY KEY NOT NULL,
        "challenge_id" integer NOT NULL,
        "user_id" integer NOT NULL,
        "step_id" integer NOT NULL,
        "completed_at" timestamp DEFAULT now(),
        "scanned_qr_data" text
);
--> statement-breakpoint
CREATE TABLE "user_feedback" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "user_name" text NOT NULL,
        "user_email" text NOT NULL,
        "rating" integer NOT NULL,
        "feedback_text" text NOT NULL,
        "feedback_type" text DEFAULT 'general',
        "category" text DEFAULT 'other',
        "status" text DEFAULT 'NEW',
        "admin_notes" text,
        "page_url" text,
        "device_info" text,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_files" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "filename" text NOT NULL,
        "original_name" text NOT NULL,
        "mime_type" text NOT NULL,
        "size" integer NOT NULL,
        "path" text NOT NULL,
        "is_public" boolean DEFAULT false,
        "metadata" json,
        "uploaded_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_notifications" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "sender_name" text NOT NULL,
        "sender_photo" text,
        "type" text NOT NULL,
        "details" text NOT NULL,
        "icon" text DEFAULT 'bell',
        "deep_link" text,
        "is_read" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_sessions" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "token" text NOT NULL,
        "ip_address" text,
        "user_agent" text,
        "device_info" json,
        "expires_at" timestamp NOT NULL,
        "last_active" timestamp DEFAULT now(),
        "is_revoked" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        CONSTRAINT "user_sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
        "id" serial PRIMARY KEY NOT NULL,
        "username" text NOT NULL,
        "email" text NOT NULL,
        "password" text,
        "full_name" text,
        "profile_picture" text,
        "profile_picture_type" text,
        "auth_provider" "auth_provider" DEFAULT 'LOCAL',
        "auth_provider_id" text,
        "role" "user_role" DEFAULT 'CUSTOMER',
        "email_verified" boolean DEFAULT false,
        "verification_token" text,
        "verification_token_expiry" timestamp,
        "reset_password_token" text,
        "reset_password_expiry" timestamp,
        "last_login" timestamp,
        "last_active" timestamp,
        "failed_login_attempts" integer DEFAULT 0,
        "locked_until" timestamp,
        "preferred_language" text DEFAULT 'en',
        "phone_number" text,
        "date_of_birth" date,
        "display_name" text,
        "bio" text,
        "banner_image" text,
        "profile_visibility" "profile_visibility" DEFAULT 'PUBLIC',
        "share_favorites" boolean DEFAULT true,
        "share_wishlist" boolean DEFAULT true,
        "share_challenges" boolean DEFAULT true,
        "share_confirmed_events" boolean DEFAULT true,
        "allow_gifts_from_friends" boolean DEFAULT true,
        "share_birthday" boolean DEFAULT true,
        "wallet_balance" numeric(10, 2) DEFAULT '0.00' NOT NULL,
        "auto_topup_enabled" boolean DEFAULT false,
        "auto_topup_amount" numeric(10, 2) DEFAULT '50.00',
        "auto_topup_day" integer DEFAULT 1,
        "preferred_payment_method" text,
        "cxpay_vault_id" text,
        "stripe_customer_id" text,
        "stripe_subscription_id" text,
        "stripe_subscription_status" text,
        "stripe_subscription_plan" text,
        "stripe_subscription_period_end" timestamp,
        "profile_qr_token" text,
        "terms_accepted_at" timestamp,
        "privacy_accepted_at" timestamp,
        "agent_status" text DEFAULT 'online',
        "support_notification_prefs" json,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "users_username_unique" UNIQUE("username"),
        CONSTRAINT "users_email_unique" UNIQUE("email"),
        CONSTRAINT "users_profile_qr_token_unique" UNIQUE("profile_qr_token")
);
--> statement-breakpoint
CREATE TABLE "wallet_holds" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "gift_id" integer,
        "trading_item_id" integer,
        "amount" numeric(10, 2) NOT NULL,
        "reason" text NOT NULL,
        "status" "wallet_hold_status" DEFAULT 'ACTIVE' NOT NULL,
        "expires_at" timestamp,
        "released_at" timestamp,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "wallet_transactions" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "type" "wallet_transaction_type" NOT NULL,
        "amount" numeric(10, 2) NOT NULL,
        "balance_before" numeric(10, 2) NOT NULL,
        "balance_after" numeric(10, 2) NOT NULL,
        "description" text,
        "gift_id" integer,
        "hold_id" integer,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "wishlists" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL,
        "business_id" integer,
        "item_type" text NOT NULL,
        "item_id" integer NOT NULL,
        "item_name" text NOT NULL,
        "item_price" numeric(10, 2),
        "item_image_url" text,
        "notes" text,
        "is_public" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_base_articles" ADD CONSTRAINT "knowledge_base_articles_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_chat_messages" ADD CONSTRAINT "support_chat_messages_ticket_id_support_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."support_tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_chat_messages" ADD CONSTRAINT "support_chat_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_feedback" ADD CONSTRAINT "user_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_reminder_idx" ON "booking_reminders_sent" USING btree ("booking_id","reminder_type");--> statement-breakpoint
CREATE UNIQUE INDEX "business_media_count_idx" ON "business_media" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_challenge_ranking" ON "challenge_leaderboards" USING btree ("challenge_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_challenge_like" ON "challenge_likes" USING btree ("challenge_id","comment_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_challenge_participation" ON "challenge_participations" USING btree ("challenge_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_challenge_prize_claim" ON "challenge_prize_claims" USING btree ("challenge_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_challenge_step" ON "challenge_steps" USING btree ("challenge_id","step_number");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_loyalty_user_business_idx" ON "customer_loyalty" USING btree ("user_id","business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_event_live_album" ON "event_albums" USING btree ("event_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_event_rating" ON "event_ratings" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_friendship" ON "friendships" USING btree ("requester_id","addressee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_photo_like" ON "photo_likes" USING btree ("photo_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "poster_usage_user_month_idx" ON "poster_generation_usage" USING btree ("user_id","month_year");--> statement-breakpoint
CREATE UNIQUE INDEX "qr_token_unique_idx" ON "qr_tokens" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "qr_type_ref_idx" ON "qr_tokens" USING btree ("qr_type","reference_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_reports_review_reporter_unique" ON "review_reports" USING btree ("review_id","reporter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_user_step_progress" ON "user_challenge_progress" USING btree ("challenge_id","user_id","step_id");