-- V1 unified goals: exercises and collections share Weekly Target, Priority
-- and Active/Sleeping. Frequency is replaced by the weekly target, and Sleep
-- no longer cascades from collections to their exercises.

-- Collections get the same goal attributes as exercises.
ALTER TABLE "collections" ADD COLUMN "weekly_target" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "collections" ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "collections"
  ADD CONSTRAINT "collection_goal_config" CHECK ("weekly_target" BETWEEN 0 AND 7 AND "priority" BETWEEN 0 AND 5);

-- Foundation collections carried their target and priority in metadata;
-- move them into the columns and drop the duplicates.
UPDATE "collections"
SET "weekly_target" = LEAST(GREATEST(COALESCE(("metadata"->'foundation'->>'weeklyTarget')::int, 1), 0), 7),
    "priority" = LEAST(GREATEST(COALESCE(("metadata"->'foundation'->>'priority')::int, 3), 0), 5),
    "metadata" = jsonb_set("metadata", '{foundation}', ("metadata"->'foundation') - 'weeklyTarget' - 'priority')
WHERE "metadata"->'foundation'->>'pack' = 'foundations';

-- Sleep never cascades: a sleeping collection no longer sleeps its exercises.
DROP TRIGGER IF EXISTS "collection_sleep_refresh" ON "collections";
DROP TRIGGER IF EXISTS "membership_sleep_refresh" ON "collection_exercises";
DROP FUNCTION IF EXISTS refresh_collection_sleep();
ALTER TABLE "exercises" DROP COLUMN "collection_sleeping";

-- Frequency is replaced by the weekly target (cadence is derived from it).
ALTER TABLE "exercises" DROP COLUMN "frequency";
