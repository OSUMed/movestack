-- Flexible attributes on collections and workouts, mirroring exercises.metadata.
-- Used first by the optional MoveStack Foundations starter pack (a
-- `foundation` key holding its stable identifier, priority weight and weekly
-- target). Backward compatible: existing rows get an empty object.
ALTER TABLE "collections" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "workouts" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';

ALTER TABLE "collections"
  ADD CONSTRAINT "collections_metadata_is_object_check" CHECK (jsonb_typeof("metadata") = 'object');
ALTER TABLE "workouts"
  ADD CONSTRAINT "workouts_metadata_is_object_check" CHECK (jsonb_typeof("metadata") = 'object');
