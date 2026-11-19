-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "priority" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "target_per_week" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "practice_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "performed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "today_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "scheduled_for" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "today_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_requests" (
    "owner_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "exercise_ids" JSONB NOT NULL,
    "log_ids" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_requests_pkey" PRIMARY KEY ("owner_id","id")
);

-- CreateIndex
CREATE INDEX "practice_logs_owner_id_performed_at_idx" ON "practice_logs"("owner_id", "performed_at");

-- CreateIndex
CREATE INDEX "practice_logs_owner_id_exercise_id_performed_at_idx" ON "practice_logs"("owner_id", "exercise_id", "performed_at");

-- CreateIndex
CREATE INDEX "today_items_owner_id_scheduled_for_position_idx" ON "today_items"("owner_id", "scheduled_for", "position");

-- CreateIndex
CREATE INDEX "today_items_exercise_id_idx" ON "today_items"("exercise_id");

-- CreateIndex
CREATE UNIQUE INDEX "today_items_owner_id_scheduled_for_exercise_id_key" ON "today_items"("owner_id", "scheduled_for", "exercise_id");

-- AddForeignKey
ALTER TABLE "practice_logs" ADD CONSTRAINT "practice_logs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_logs" ADD CONSTRAINT "practice_logs_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "today_items" ADD CONSTRAINT "today_items_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "today_items" ADD CONSTRAINT "today_items_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_requests" ADD CONSTRAINT "practice_requests_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- Everything below this line is hand-written (Prisma does not generate it).
-- See docs/schema.md for the reasoning behind each section.
-- ============================================================================

-- --- Check constraints ----------------------------------------------------

ALTER TABLE "exercises"
  ADD CONSTRAINT "exercise_practice_config" CHECK ("priority" BETWEEN 1 AND 5 AND "target_per_week" BETWEEN 0 AND 7);

ALTER TABLE "today_items"
  ADD CONSTRAINT "today_position_positive" CHECK ("position" >= 0);

-- --- Cross-user ownership enforcement (trigger, not RLS) --------------------
-- Same reasoning as the ownership triggers on collection_exercises/
-- workout_exercises in the previous migration: a CHECK constraint can't
-- reference another table, and RLS doesn't apply to NestJS's own database
-- role, so a trigger is the actual enforcement mechanism here.

CREATE FUNCTION enforce_practice_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "exercises" WHERE id = NEW.exercise_id AND owner_id = NEW.owner_id) THEN
    RAISE EXCEPTION 'exercise % does not belong to owner %', NEW.exercise_id, NEW.owner_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER practice_log_owner
  BEFORE INSERT OR UPDATE ON "practice_logs"
  FOR EACH ROW EXECUTE FUNCTION enforce_practice_owner();

CREATE TRIGGER today_item_owner
  BEFORE INSERT OR UPDATE ON "today_items"
  FOR EACH ROW EXECUTE FUNCTION enforce_practice_owner();

-- --- Row Level Security ------------------------------------------------
-- Defense in depth for a future client that talks to Supabase directly
-- (bypassing NestJS) - see docs/schema.md.

ALTER TABLE "practice_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "today_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "practice_requests" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "practice_logs_own" ON "practice_logs"
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "today_items_own" ON "today_items"
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "practice_requests_own" ON "practice_requests"
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
