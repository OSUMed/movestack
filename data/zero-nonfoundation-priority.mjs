// One-off personal adjustment: set priority 0 ("never suggest") on every
// exercise of ONE owner that is not in a Foundation collection, so only
// Foundation exercises (and their existing priorities) are suggested.
// Priority 0 only affects Suggested Exercises; nothing is hidden or removed.
//
// Dry-run by default: prints what WOULD change and writes nothing. Pass
// --apply to write. Run after the API migration that allows priority 0 is
// deployed, and after Foundations is installed for this account.
//
//   cd apps/api && EXPORT_DATABASE_URL=<connection string> \
//     EXPORT_OWNER_ID=<your profile id> \
//     node ../../data/zero-nonfoundation-priority.mjs [--apply]
//
// Touches only exercises.priority for EXPORT_OWNER_ID, in one transaction.
import pg from 'pg';

const DATABASE_URL = process.env.EXPORT_DATABASE_URL;
const OWNER_ID = process.env.EXPORT_OWNER_ID;
const APPLY = process.argv.includes('--apply');
if (!DATABASE_URL || !OWNER_ID) {
  throw new Error('EXPORT_DATABASE_URL and EXPORT_OWNER_ID must be set');
}

const isFoundation = `c.metadata->'foundation'->>'pack' = 'foundations'`;
const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  const { rows: found } = await client.query(
    `SELECT count(*)::int AS n FROM collections c WHERE c.owner_id = $1 AND ${isFoundation}`,
    [OWNER_ID],
  );
  // Without Foundations installed every exercise would be "not in one".
  if (found[0].n === 0) {
    throw new Error(
      'No Foundation collections for this owner; install Foundations first.',
    );
  }
  const { rows } = await client.query(
    `SELECT e.id, e.name, e.priority FROM exercises e
      WHERE e.owner_id = $1 AND e.priority <> 0
        AND NOT EXISTS (
          SELECT 1 FROM collection_exercises ce
            JOIN collections c ON c.id = ce.collection_id
           WHERE ce.exercise_id = e.id AND c.owner_id = $1 AND ${isFoundation})
      ORDER BY e.name`,
    [OWNER_ID],
  );
  for (const r of rows) console.log(`${r.name}: priority ${r.priority} -> 0`);
  console.log(
    `${rows.length} exercise(s) outside Foundations${APPLY ? '' : ' (dry run)'}.`,
  );
  if (APPLY && rows.length > 0) {
    await client.query(
      `UPDATE exercises SET priority = 0 WHERE owner_id = $1 AND id = ANY($2::uuid[])`,
      [OWNER_ID, rows.map((r) => r.id)],
    );
  }
  await client.query(APPLY ? 'COMMIT' : 'ROLLBACK');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
