-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "frequency" TEXT,
ADD COLUMN     "tracking_started_at" TIMESTAMPTZ(6);

-- ============================================================================
-- Everything below this line is hand-written (Prisma does not generate it).
-- See docs/schema.md for the reasoning behind each section.
-- ============================================================================

-- --- Check constraints ----------------------------------------------------

ALTER TABLE "exercises"
  ADD CONSTRAINT "exercise_frequency_check" CHECK (
    "frequency" IS NULL OR "frequency" IN (
      'daily', 'every_other_day', 'three_per_week', 'two_per_week', 'weekly', 'as_needed'
    )
  );

-- --- Tracking start date: set once, on the first practice log -------------
-- "Do not reset the tracking start date if logs are deleted; persist it once
-- established" - so this only ever sets the column when it's still NULL, and
-- nothing ever clears it (no DELETE trigger). It uses the earliest `created_at`
-- seen for an exercise, not the earliest `performed_at`, so a later
-- backdated log can't retroactively move a start date that's already set.

CREATE FUNCTION set_tracking_started_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "exercises" SET "tracking_started_at" = NEW.performed_at
    WHERE id = NEW.exercise_id AND "tracking_started_at" IS NULL;
  RETURN NEW;
END $$;

CREATE TRIGGER practice_log_tracking_start
  AFTER INSERT ON "practice_logs"
  FOR EACH ROW EXECUTE FUNCTION set_tracking_started_at();
