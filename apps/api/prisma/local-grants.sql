-- ============================================================================
-- LOCAL DEVELOPMENT ONLY. Never run this against Supabase.
--
-- On hosted Supabase, the platform's default privilege rules grant table
-- access to anon/authenticated automatically when migrations create tables
-- (RLS policies then decide which ROWS are visible). That default-privilege
-- setup doesn't exist on plain local Postgres, so without this script the
-- `authenticated` role could pass every RLS policy and still see nothing,
-- blocked at the table-grant level instead.
--
-- Run once per fresh local database, AFTER applying migrations:
--   docker exec -i movestack-postgres psql -U movestack -d movestack \
--     < apps/api/prisma/local-grants.sql
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "profiles",
  "exercises",
  "exercise_media",
  "collections",
  "collection_exercises",
  "workouts",
  "workout_exercises",
  "practice_logs",
  "today_items",
  "practice_requests"
TO authenticated;
