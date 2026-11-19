-- Settings-page toggle: whether onboarding keeps reappearing on sign-in
-- regardless of completion. Defaults true so it stays visible until a user
-- explicitly turns it off.
ALTER TABLE "profiles" ADD COLUMN "onboarding_visible" BOOLEAN NOT NULL DEFAULT true;
