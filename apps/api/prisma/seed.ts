// Development-only seed data. Safe to run repeatedly (idempotent upserts).
//
// Creates one dev user via the local auth stub (see local-auth-stub.sql),
// then a representative library: exercises with metadata, external media
// links, a collection, and a workout template.
//
// Uses `pg` directly rather than the generated Prisma Client: this script
// runs standalone via `node prisma/seed.ts` (no build step), and the
// generated client's internal `.js`-suffixed imports only resolve after
// `tsc`/`nest build` compiles them to real `.js` files.
//
// Never run against Supabase: production has no `auth` schema stand-in, and
// real users are created through Supabase Auth, not raw SQL.

import pg from 'pg';

const DATABASE_URL = process.env.DATABASE_URL ?? '';
if (!/localhost|127\.0\.0\.1/.test(DATABASE_URL)) {
  throw new Error(
    'Refusing to seed a non-local database. This script only works against ' +
      'the local Docker Postgres (see prisma/local-auth-stub.sql).',
  );
}

// Fixed ids so re-running the seed is idempotent and obviously a dev fixture,
// never mistakable for a real Supabase Auth user id.
const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';
const EX_PISTOL = '10000000-0000-0000-0000-000000000001';
const EX_COUCH = '10000000-0000-0000-0000-000000000002';
const EX_KB_SWING = '10000000-0000-0000-0000-000000000003';
const COLLECTION_ID = '30000000-0000-0000-0000-000000000001';
const WORKOUT_ID = '40000000-0000-0000-0000-000000000001';

const pool = new pg.Pool({ connectionString: DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data)
       VALUES ($1, 'dev@movestack.local', '{"display_name":"Dev User"}'::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [DEV_USER_ID],
    );
    // handle_new_user() trigger creates the profiles row; this covers the
    // case where the dev user already existed from a previous seed run.
    await client.query(
      `INSERT INTO profiles (id, display_name) VALUES ($1, 'Dev User')
       ON CONFLICT (id) DO NOTHING`,
      [DEV_USER_ID],
    );

    await client.query(
      `INSERT INTO exercises (id, owner_id, name, description, notes, metadata)
       VALUES ($1, $2, 'Pistol Squat', 'Single-leg squat to full depth, no assistance.',
               'Keep the free leg straight; drive through the heel.', $3::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        EX_PISTOL,
        DEV_USER_ID,
        JSON.stringify({
          equipment: ['none'],
          muscle_groups: ['quads', 'glutes'],
          difficulty: 'advanced',
          movement_pattern: 'single_leg',
          tags: ['balance', 'strength'],
          default_prescription: { sets: 3, reps: 5 },
        }),
      ],
    );

    await client.query(
      `INSERT INTO exercises (id, owner_id, name, description, metadata)
       VALUES ($1, $2, 'Couch Stretch', 'Hip flexor and quad stretch using a wall or couch.', $3::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        EX_COUCH,
        DEV_USER_ID,
        JSON.stringify({
          equipment: ['wall'],
          muscle_groups: ['hip_flexors', 'quads'],
          difficulty: 'beginner',
          movement_pattern: 'stretch',
          tags: ['mobility'],
          default_prescription: { duration_seconds: 60 },
        }),
      ],
    );

    await client.query(
      `INSERT INTO exercises (id, owner_id, name, metadata)
       VALUES ($1, $2, 'Kettlebell Swing', $3::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        EX_KB_SWING,
        DEV_USER_ID,
        JSON.stringify({
          equipment: ['kettlebell'],
          muscle_groups: ['glutes', 'hamstrings', 'core'],
          difficulty: 'intermediate',
          movement_pattern: 'hip_hinge',
          tags: ['strength', 'conditioning'],
          default_prescription: { sets: 5, reps: 10 },
        }),
      ],
    );

    await client.query(
      `INSERT INTO exercise_media (exercise_id, provider, url, title)
       SELECT $1, 'youtube', 'https://www.youtube.com/watch?v=example-pistol-squat', 'Pistol Squat Progression'
       WHERE NOT EXISTS (SELECT 1 FROM exercise_media WHERE exercise_id = $1 AND provider = 'youtube')`,
      [EX_PISTOL],
    );
    await client.query(
      `INSERT INTO exercise_media (exercise_id, provider, url, title)
       SELECT $1, 'instagram', 'https://www.instagram.com/p/example-couch-stretch/', 'Couch Stretch Cue Breakdown'
       WHERE NOT EXISTS (SELECT 1 FROM exercise_media WHERE exercise_id = $1 AND provider = 'instagram')`,
      [EX_COUCH],
    );

    await client.query(
      `INSERT INTO collections (id, owner_id, name, description)
       VALUES ($1, $2, 'Morning Mobility', 'Quick hip and ankle flow before training.')
       ON CONFLICT (id) DO NOTHING`,
      [COLLECTION_ID, DEV_USER_ID],
    );
    await client.query(
      `INSERT INTO collection_exercises (collection_id, exercise_id, position)
       VALUES ($1, $2, 0) ON CONFLICT (collection_id, exercise_id) DO NOTHING`,
      [COLLECTION_ID, EX_COUCH],
    );

    await client.query(
      `INSERT INTO workouts (id, owner_id, name, description)
       VALUES ($1, $2, 'Full Body Strength + Mobility', 'Template combining a strength drill with a mobility finisher.')
       ON CONFLICT (id) DO NOTHING`,
      [WORKOUT_ID, DEV_USER_ID],
    );
    await client.query(
      `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, sets, reps, rest_seconds)
       VALUES ('50000000-0000-0000-0000-000000000001', $1, $2, 0, 5, 10, 60)
       ON CONFLICT (id) DO NOTHING`,
      [WORKOUT_ID, EX_KB_SWING],
    );
    await client.query(
      `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, duration_seconds)
       VALUES ('50000000-0000-0000-0000-000000000002', $1, $2, 1, 60)
       ON CONFLICT (id) DO NOTHING`,
      [WORKOUT_ID, EX_COUCH],
    );

    await client.query('COMMIT');
    console.log(
      'Seed complete: 1 dev user, 3 exercises, 1 collection, 1 workout.',
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void pool.end());
