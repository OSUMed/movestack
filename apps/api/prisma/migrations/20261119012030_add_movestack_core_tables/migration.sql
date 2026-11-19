-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "display_name" TEXT NOT NULL,
    "avatar_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "notes" TEXT,
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_media" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exercise_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_exercises" (
    "collection_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "collection_exercises_pkey" PRIMARY KEY ("collection_id","exercise_id")
);

-- CreateTable
CREATE TABLE "workouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_exercises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workout_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "sets" INTEGER,
    "reps" INTEGER,
    "duration_seconds" INTEGER,
    "rest_seconds" INTEGER,

    CONSTRAINT "workout_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exercises_owner_id_idx" ON "exercises"("owner_id");

-- CreateIndex
CREATE INDEX "exercise_media_exercise_id_idx" ON "exercise_media"("exercise_id");

-- CreateIndex
CREATE INDEX "collections_owner_id_idx" ON "collections"("owner_id");

-- CreateIndex
CREATE INDEX "collection_exercises_exercise_id_idx" ON "collection_exercises"("exercise_id");

-- CreateIndex
CREATE INDEX "workouts_owner_id_idx" ON "workouts"("owner_id");

-- CreateIndex
CREATE INDEX "workout_exercises_workout_id_idx" ON "workout_exercises"("workout_id");

-- CreateIndex
CREATE INDEX "workout_exercises_exercise_id_idx" ON "workout_exercises"("exercise_id");

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_media" ADD CONSTRAINT "exercise_media_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collections" ADD CONSTRAINT "collections_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_exercises" ADD CONSTRAINT "collection_exercises_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_exercises" ADD CONSTRAINT "collection_exercises_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workout_id_fkey" FOREIGN KEY ("workout_id") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- Everything below this line is hand-written (Prisma does not generate it).
-- See docs/schema.md for the reasoning behind each section.
-- ============================================================================

-- --- profiles -> auth.users ---------------------------------------------
-- auth.users lives in Supabase's own `auth` schema. On hosted Supabase this
-- schema already exists. Locally, prisma/local-auth-stub.sql creates a
-- stand-in so this FK (and everything below that depends on auth.uid())
-- can be tested without the full Supabase stack.
ALTER TABLE "profiles"
  ADD CONSTRAINT "profiles_id_fkey"
  FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

-- --- Check constraints ----------------------------------------------------

ALTER TABLE "exercises"
  ADD CONSTRAINT "exercises_visibility_check" CHECK ("visibility" IN ('private', 'unlisted', 'public')),
  ADD CONSTRAINT "exercises_metadata_is_object_check" CHECK (jsonb_typeof("metadata") = 'object');

ALTER TABLE "collections"
  ADD CONSTRAINT "collections_visibility_check" CHECK ("visibility" IN ('private', 'unlisted', 'public'));

ALTER TABLE "collection_exercises"
  ADD CONSTRAINT "collection_exercises_position_check" CHECK ("position" >= 0);

ALTER TABLE "workout_exercises"
  ADD CONSTRAINT "workout_exercises_position_check" CHECK ("position" >= 0),
  ADD CONSTRAINT "workout_exercises_sets_check" CHECK ("sets" IS NULL OR "sets" > 0),
  ADD CONSTRAINT "workout_exercises_reps_check" CHECK ("reps" IS NULL OR "reps" > 0),
  ADD CONSTRAINT "workout_exercises_duration_seconds_check" CHECK ("duration_seconds" IS NULL OR "duration_seconds" > 0),
  ADD CONSTRAINT "workout_exercises_rest_seconds_check" CHECK ("rest_seconds" IS NULL OR "rest_seconds" >= 0);

-- --- updated_at triggers ---------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON "profiles"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_exercises_updated_at
  BEFORE UPDATE ON "exercises"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_collections_updated_at
  BEFORE UPDATE ON "collections"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_workouts_updated_at
  BEFORE UPDATE ON "workouts"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- --- Cross-user ownership enforcement (trigger, not RLS) --------------------
-- A CHECK constraint can't reference another table, and RLS doesn't apply to
-- NestJS's own database role (see docs/schema.md). A trigger runs for every
-- role, including that one, so it's the actual enforcement mechanism here.

CREATE OR REPLACE FUNCTION enforce_collection_exercise_ownership()
RETURNS TRIGGER AS $$
DECLARE
  collection_owner UUID;
  exercise_owner UUID;
BEGIN
  SELECT owner_id INTO collection_owner FROM "collections" WHERE id = NEW.collection_id;
  SELECT owner_id INTO exercise_owner FROM "exercises" WHERE id = NEW.exercise_id;

  IF collection_owner IS DISTINCT FROM exercise_owner THEN
    RAISE EXCEPTION 'exercise % is not owned by the same user as collection %', NEW.exercise_id, NEW.collection_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_collection_exercises_ownership
  BEFORE INSERT OR UPDATE ON "collection_exercises"
  FOR EACH ROW EXECUTE FUNCTION enforce_collection_exercise_ownership();

CREATE OR REPLACE FUNCTION enforce_workout_exercise_ownership()
RETURNS TRIGGER AS $$
DECLARE
  workout_owner UUID;
  exercise_owner UUID;
BEGIN
  SELECT owner_id INTO workout_owner FROM "workouts" WHERE id = NEW.workout_id;
  SELECT owner_id INTO exercise_owner FROM "exercises" WHERE id = NEW.exercise_id;

  IF workout_owner IS DISTINCT FROM exercise_owner THEN
    RAISE EXCEPTION 'exercise % is not owned by the same user as workout %', NEW.exercise_id, NEW.workout_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_workout_exercises_ownership
  BEFORE INSERT OR UPDATE ON "workout_exercises"
  FOR EACH ROW EXECUTE FUNCTION enforce_workout_exercise_ownership();

-- --- Auto-create a profile when a Supabase Auth user signs up --------------

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO "profiles" (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1), 'New user')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_handle_new_user
  AFTER INSERT ON "auth"."users"
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- --- Row Level Security ------------------------------------------------
-- Defense in depth for a future client that talks to Supabase directly
-- (bypassing NestJS). Every table is private to its owner; visibility
-- values ('unlisted'/'public') are not enforced here yet (see docs/schema.md).

ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exercises" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exercise_media" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "collections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "collection_exercises" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workouts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workout_exercises" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON "profiles"
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "profiles_update_own" ON "profiles"
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "exercises_select_own" ON "exercises"
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "exercises_insert_own" ON "exercises"
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "exercises_update_own" ON "exercises"
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "exercises_delete_own" ON "exercises"
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE POLICY "collections_select_own" ON "collections"
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "collections_insert_own" ON "collections"
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "collections_update_own" ON "collections"
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "collections_delete_own" ON "collections"
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE POLICY "workouts_select_own" ON "workouts"
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "workouts_insert_own" ON "workouts"
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "workouts_update_own" ON "workouts"
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "workouts_delete_own" ON "workouts"
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE POLICY "exercise_media_select_own" ON "exercise_media"
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM "exercises" e WHERE e.id = exercise_id AND e.owner_id = auth.uid())
  );
CREATE POLICY "exercise_media_insert_own" ON "exercise_media"
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM "exercises" e WHERE e.id = exercise_id AND e.owner_id = auth.uid())
  );
CREATE POLICY "exercise_media_update_own" ON "exercise_media"
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM "exercises" e WHERE e.id = exercise_id AND e.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM "exercises" e WHERE e.id = exercise_id AND e.owner_id = auth.uid()));
CREATE POLICY "exercise_media_delete_own" ON "exercise_media"
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM "exercises" e WHERE e.id = exercise_id AND e.owner_id = auth.uid())
  );

CREATE POLICY "collection_exercises_select_own" ON "collection_exercises"
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM "collections" c WHERE c.id = collection_id AND c.owner_id = auth.uid())
  );
CREATE POLICY "collection_exercises_insert_own" ON "collection_exercises"
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM "collections" c WHERE c.id = collection_id AND c.owner_id = auth.uid())
  );
CREATE POLICY "collection_exercises_update_own" ON "collection_exercises"
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM "collections" c WHERE c.id = collection_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM "collections" c WHERE c.id = collection_id AND c.owner_id = auth.uid()));
CREATE POLICY "collection_exercises_delete_own" ON "collection_exercises"
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM "collections" c WHERE c.id = collection_id AND c.owner_id = auth.uid())
  );

CREATE POLICY "workout_exercises_select_own" ON "workout_exercises"
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM "workouts" w WHERE w.id = workout_id AND w.owner_id = auth.uid())
  );
CREATE POLICY "workout_exercises_insert_own" ON "workout_exercises"
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM "workouts" w WHERE w.id = workout_id AND w.owner_id = auth.uid())
  );
CREATE POLICY "workout_exercises_update_own" ON "workout_exercises"
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM "workouts" w WHERE w.id = workout_id AND w.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM "workouts" w WHERE w.id = workout_id AND w.owner_id = auth.uid()));
CREATE POLICY "workout_exercises_delete_own" ON "workout_exercises"
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM "workouts" w WHERE w.id = workout_id AND w.owner_id = auth.uid())
  );
