ALTER TABLE collections ADD COLUMN sleeping boolean NOT NULL DEFAULT false;
ALTER TABLE exercises ADD COLUMN collection_sleeping boolean NOT NULL DEFAULT false;

-- Availability is derived from current memberships, including changes made
-- by older clients. Independent archived_at values are never modified.
CREATE FUNCTION refresh_collection_sleep() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE exercises e SET collection_sleeping = (
    EXISTS (SELECT 1 FROM collection_exercises ce JOIN collections c ON c.id=ce.collection_id
      WHERE ce.exercise_id=e.id AND c.owner_id=e.owner_id AND c.sleeping)
    AND NOT EXISTS (SELECT 1 FROM collection_exercises ce JOIN collections c ON c.id=ce.collection_id
      WHERE ce.exercise_id=e.id AND c.owner_id=e.owner_id AND NOT c.sleeping)
  ) WHERE e.collection_sleeping IS DISTINCT FROM (
    EXISTS (SELECT 1 FROM collection_exercises ce JOIN collections c ON c.id=ce.collection_id
      WHERE ce.exercise_id=e.id AND c.owner_id=e.owner_id AND c.sleeping)
    AND NOT EXISTS (SELECT 1 FROM collection_exercises ce JOIN collections c ON c.id=ce.collection_id
      WHERE ce.exercise_id=e.id AND c.owner_id=e.owner_id AND NOT c.sleeping)
  );
  RETURN NULL;
END $$;
CREATE TRIGGER collection_sleep_refresh AFTER INSERT OR UPDATE OR DELETE ON collections
FOR EACH STATEMENT EXECUTE FUNCTION refresh_collection_sleep();
CREATE TRIGGER membership_sleep_refresh AFTER INSERT OR UPDATE OR DELETE ON collection_exercises
FOR EACH STATEMENT EXECUTE FUNCTION refresh_collection_sleep();
