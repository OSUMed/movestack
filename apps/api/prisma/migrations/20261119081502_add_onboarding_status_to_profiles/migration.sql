-- Opt-in onboarding: null = not finished yet. Set either by skipping to an
-- empty library or by importing the starter library.
ALTER TABLE "profiles" ADD COLUMN "onboarding_completed_at" TIMESTAMPTZ(6);
-- Null = starter library not imported. Guards idempotent/concurrent
-- POST /onboarding/starter-library requests - see onboarding.service.ts.
ALTER TABLE "profiles" ADD COLUMN "starter_library_seeded_at" TIMESTAMPTZ(6);

-- Backfill: existing users count as already onboarded so the opt-in
-- Starter Library prompt only ever appears for users signing up after this
-- migration, never retroactively for existing accounts.
UPDATE "profiles" SET "onboarding_completed_at" = "created_at"
WHERE "onboarding_completed_at" IS NULL;
