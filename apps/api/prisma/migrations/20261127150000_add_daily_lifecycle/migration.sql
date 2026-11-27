-- AlterTable
ALTER TABLE "profiles" ADD COLUMN     "day_reset_hour" SMALLINT NOT NULL DEFAULT 0,
ADD COLUMN     "timezone" TEXT;

-- AlterTable
ALTER TABLE "practice_logs" ADD COLUMN     "behavioral_date" DATE;

-- CreateTable
CREATE TABLE "daily_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "behavioral_date" DATE NOT NULL,
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "extended_until" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_sessions_owner_id_behavioral_date_key" ON "daily_sessions"("owner_id", "behavioral_date");

-- AddForeignKey
ALTER TABLE "daily_sessions" ADD CONSTRAINT "daily_sessions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- Everything below this line is hand-written (Prisma does not generate it).
-- See docs/schema.md for the reasoning behind each section.
-- ============================================================================

-- --- Check constraints ----------------------------------------------------
-- Existing rows get day_reset_hour = 0 (midnight) and timezone = NULL, which
-- reproduces the old calendar-day behavior exactly. practice_logs keeps
-- behavioral_date NULL for every existing row: no backfill, because the
-- owner's historical timezone isn't known and guessing would move progress.

ALTER TABLE "profiles"
  ADD CONSTRAINT "profiles_day_reset_hour_range" CHECK ("day_reset_hour" BETWEEN 0 AND 23);

ALTER TABLE "daily_sessions"
  ADD CONSTRAINT "daily_sessions_ended_after_started"
  CHECK ("ended_at" IS NULL OR "started_at" IS NULL OR "ended_at" >= "started_at");

-- --- updated_at trigger -----------------------------------------------------
-- Reuses set_updated_at(), already defined in the core migration.

CREATE TRIGGER trg_daily_sessions_updated_at
  BEFORE UPDATE ON "daily_sessions"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- --- Row Level Security ------------------------------------------------
-- Defense in depth for a future client that talks to Supabase directly
-- (bypassing NestJS) - see docs/schema.md. profiles and practice_logs keep
-- their existing policies, which already cover the new columns.

ALTER TABLE "daily_sessions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "daily_sessions_own" ON "daily_sessions"
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
