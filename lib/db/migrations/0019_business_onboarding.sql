-- Business onboarding wizard progress tracking
-- 0 = fresh/not started, 1-4 = in progress, 5 = completed
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "onboarding_step" smallint DEFAULT 0;

-- Mark all pre-existing businesses as complete so the wizard never surfaces for them
UPDATE "businesses" SET "onboarding_step" = 5 WHERE "onboarding_step" = 0;
