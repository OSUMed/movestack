// Applies edited priority/targetPerWeek values from
// exercise-practice-review.json back to the database, by id.
//
// Dry-run by default: prints every change it WOULD make and exits without
// writing anything. Pass --apply to actually write.
//
//   EXPORT_DATABASE_URL=<supabase connection string> \
//   EXPORT_OWNER_ID=<your profile id> \
//   node data/update-exercise-practice.mjs [--apply]
//
// Run from apps/api (so `pg` resolves), e.g.:
//   cd apps/api && EXPORT_DATABASE_URL=... EXPORT_OWNER_ID=... node ../../data/update-exercise-practice.mjs --apply
//
// Only ever touches priority and target_per_week on rows that already exist
// and belong to EXPORT_OWNER_ID - never inserts, deletes, or touches any
// other column.
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DATABASE_URL = process.env.EXPORT_DATABASE_URL;
const OWNER_ID = process.env.EXPORT_OWNER_ID;
const APPLY = process.argv.includes('--apply');
if (!DATABASE_URL || !OWNER_ID) {
  throw new Error('EXPORT_DATABASE_URL and EXPORT_OWNER_ID must be set');
}

const inPath = join(
  dirname(fileURLToPath(import.meta.url)),
  'exercise-practice-review.json',
);
const { exercises } = JSON.parse(readFileSync(inPath, 'utf8'));

// Validate everything before touching the database.
const errors = [];
for (const ex of exercises) {
  if (!ex.id) errors.push(`Missing id for "${ex.name}"`);
  if (!Number.isInteger(ex.priority) || ex.priority < 1 || ex.priority > 5) {
    errors.push(
      `"${ex.name}": priority must be an integer 1-5, got ${JSON.stringify(ex.priority)}`,
    );
  }
  if (
    !Number.isInteger(ex.targetPerWeek) ||
    ex.targetPerWeek < 0 ||
    ex.targetPerWeek > 7
  ) {
    errors.push(
      `"${ex.name}": targetPerWeek must be an integer 0-7, got ${JSON.stringify(ex.targetPerWeek)}`,
    );
  }
}
if (errors.length > 0) {
  console.error(
    `${errors.length} problem(s) found - fixing nothing until these are corrected:\n`,
  );
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: DATABASE_URL });
try {
  const { rows: current } = await pool.query(
    'SELECT id, name, priority, target_per_week AS "targetPerWeek" FROM exercises WHERE owner_id = $1',
    [OWNER_ID],
  );
  const byId = new Map(current.map((r) => [r.id, r]));

  const changes = [];
  for (const ex of exercises) {
    const before = byId.get(ex.id);
    if (!before) {
      console.warn(
        `Skipping "${ex.name}" (${ex.id}): no matching exercise for this owner.`,
      );
      continue;
    }
    const changed =
      before.priority !== ex.priority ||
      before.targetPerWeek !== ex.targetPerWeek;
    if (changed) changes.push({ before, after: ex });
  }

  if (changes.length === 0) {
    console.log('No changes to apply.');
  } else {
    console.log(`${changes.length} exercise(s) changed:\n`);
    for (const { before, after } of changes) {
      console.log(
        `${after.name}: priority ${before.priority}->${after.priority}, ` +
          `targetPerWeek ${before.targetPerWeek}->${after.targetPerWeek}`,
      );
    }
  }

  if (!APPLY) {
    console.log(
      '\nDry run only - no changes written. Re-run with --apply to write these.',
    );
  } else if (changes.length > 0) {
    for (const { after } of changes) {
      await pool.query(
        'UPDATE exercises SET priority = $1, target_per_week = $2 WHERE id = $3 AND owner_id = $4',
        [after.priority, after.targetPerWeek, after.id, OWNER_ID],
      );
    }
    console.log(`\nApplied ${changes.length} change(s).`);
  }
} finally {
  await pool.end();
}
