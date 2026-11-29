-- Priority 0 means "never suggest": the exercise stays fully available in
-- the library, collections, workouts and Plan, but is left out of
-- Suggested Exercises. The default stays 3 and 1-5 remain the normal range.
ALTER TABLE "exercises" DROP CONSTRAINT "exercise_practice_config";
ALTER TABLE "exercises"
  ADD CONSTRAINT "exercise_practice_config" CHECK ("priority" BETWEEN 0 AND 5 AND "target_per_week" BETWEEN 0 AND 7);
