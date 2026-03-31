ALTER TABLE "community_challenges" ADD COLUMN IF NOT EXISTS "prize_type" text;
ALTER TABLE "community_challenges" ADD COLUMN IF NOT EXISTS "prize_amount" numeric;

CREATE TABLE IF NOT EXISTS "challenge_prize_claims" (
  "id" serial PRIMARY KEY NOT NULL,
  "challenge_id" integer NOT NULL,
  "user_id" integer NOT NULL,
  "prize_type" text NOT NULL,
  "status" text NOT NULL DEFAULT 'AWARDED',
  "prize_amount" numeric,
  "promo_code" text,
  "wallet_transaction_id" integer,
  "claim_qr_code" text,
  "claimed_at" timestamp,
  "created_at" timestamp DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "challenge_prize_claims_challenge_user_idx" ON "challenge_prize_claims" ("challenge_id", "user_id");
