// Read-only export. Never writes to the database.
//
//   EXPORT_DATABASE_URL=<supabase connection string> \
//   EXPORT_OWNER_ID=<your profile id> \
//   node data/export-exercise-practice.mjs
//
// Run from apps/api (so the `pg` dependency resolves), e.g.:
//   cd apps/api && EXPORT_DATABASE_URL=... EXPORT_OWNER_ID=... node ../../data/export-exercise-practice.mjs
import pg from 'pg';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DATABASE_URL = process.env.EXPORT_DATABASE_URL;
const OWNER_ID = process.env.EXPORT_OWNER_ID;
if (!DATABASE_URL || !OWNER_ID) {
  throw new Error('EXPORT_DATABASE_URL and EXPORT_OWNER_ID must be set');
}

const outPath = join(
  dirname(fileURLToPath(import.meta.url)),
  'exercise-practice-review.json',
);
const pool = new pg.Pool({ connectionString: DATABASE_URL });

try {
  const { rows } = await pool.query(
    `
    SELECT
      e.id,
      e.name,
      e.description,
      e.notes,
      e.priority,
      e.target_per_week AS "targetPerWeek",
      coalesce(
        (
          SELECT json_agg(c.name ORDER BY c.name)
          FROM collection_exercises ce
          JOIN collections c ON c.id = ce.collection_id
          WHERE ce.exercise_id = e.id
        ),
        '[]'
      ) AS collections
    FROM exercises e
    WHERE e.owner_id = $1
    ORDER BY e.name
    `,
    [OWNER_ID],
  );

  const totalInDatabase = (
    await pool.query(
      'SELECT count(*)::int AS count FROM exercises WHERE owner_id = $1',
      [OWNER_ID],
    )
  ).rows[0].count;

  const output = {
    _comment:
      'Read-only export for review. Edit priority/targetPerWeek per exercise, then hand ' +
      'the file back - update-exercise-practice.mjs applies changes by id. Do not ' +
      'add/remove/reorder exercises or change id/name here; that script only updates ' +
      'priority and targetPerWeek on existing rows. (frequency is a newer field not yet ' +
      'deployed to this database, so it is not included here.)',
    exportedAt: new Date().toISOString(),
    ownerId: OWNER_ID,
    totalExercises: rows.length,
    totalInDatabase,
    allExercisesIncluded: rows.length === totalInDatabase,
    exercises: rows,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n');
  console.log(`Wrote ${outPath}: ${rows.length}/${totalInDatabase} exercises.`);
} finally {
  await pool.end();
}
