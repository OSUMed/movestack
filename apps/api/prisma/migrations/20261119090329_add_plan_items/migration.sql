-- CreateTable
CREATE TABLE "plan_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plan_items_owner_id_date_position_idx" ON "plan_items"("owner_id", "date", "position");

-- CreateIndex
CREATE UNIQUE INDEX "plan_items_owner_id_date_target_type_target_id_key" ON "plan_items"("owner_id", "date", "target_type", "target_id");

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- Everything below this line is hand-written (Prisma does not generate it).
-- See docs/schema.md for the reasoning behind each section.
-- ============================================================================

-- --- Check constraints ----------------------------------------------------

ALTER TABLE "plan_items"
  ADD CONSTRAINT "plan_items_position_positive" CHECK ("position" >= 0);

ALTER TABLE "plan_items"
  ADD CONSTRAINT "plan_items_target_type_valid" CHECK ("target_type" IN ('exercise', 'collection', 'workout'));

-- --- updated_at trigger -----------------------------------------------------
-- Reuses set_updated_at(), already defined in the core migration.

CREATE TRIGGER trg_plan_items_updated_at
  BEFORE UPDATE ON "plan_items"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- --- Cross-user ownership enforcement (trigger, not RLS) --------------------
-- target_id is a polymorphic reference (exercise, collection, or workout) -
-- Postgres has no native "FK to one of several tables", so this is the same
-- trigger-based enforcement as collection_exercises/workout_exercises and
-- practice_logs/today_items, just branching on target_type since the parent
-- table isn't fixed.

CREATE OR REPLACE FUNCTION enforce_plan_item_owner()
RETURNS TRIGGER AS $$
DECLARE
  target_owner UUID;
BEGIN
  IF NEW.target_type = 'exercise' THEN
    SELECT owner_id INTO target_owner FROM "exercises" WHERE id = NEW.target_id;
  ELSIF NEW.target_type = 'collection' THEN
    SELECT owner_id INTO target_owner FROM "collections" WHERE id = NEW.target_id;
  ELSIF NEW.target_type = 'workout' THEN
    SELECT owner_id INTO target_owner FROM "workouts" WHERE id = NEW.target_id;
  END IF;

  IF target_owner IS DISTINCT FROM NEW.owner_id THEN
    RAISE EXCEPTION 'plan target % (%) does not belong to owner %', NEW.target_id, NEW.target_type, NEW.owner_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_plan_items_ownership
  BEFORE INSERT OR UPDATE ON "plan_items"
  FOR EACH ROW EXECUTE FUNCTION enforce_plan_item_owner();

-- --- Row Level Security ------------------------------------------------
-- Defense in depth for a future client that talks to Supabase directly
-- (bypassing NestJS) - see docs/schema.md.

ALTER TABLE "plan_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_items_own" ON "plan_items"
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
