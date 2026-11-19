-- Sleep/Wake archiving: null = active, non-null = sleeping (archived).
ALTER TABLE "exercises" ADD COLUMN "archived_at" TIMESTAMPTZ(6);
