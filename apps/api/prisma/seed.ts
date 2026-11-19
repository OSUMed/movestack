// Idempotent seed data. Safe to run repeatedly - every insert is keyed by a
// fixed id with `ON CONFLICT (id) DO NOTHING`, so reruns never duplicate or
// overwrite rows, local or remote.
//
// Uses `pg` directly rather than the generated Prisma Client: this script
// runs standalone via `node prisma/seed.ts` (no build step), and the
// generated client's internal `.js`-suffixed imports only resolve after
// `tsc`/`nest build` compiles them to real `.js` files.
//
// Target user:
//   - Local Docker Postgres: defaults to a fixed local dev user, created via
//     the auth stub (prisma/local-auth-stub.sql) if it doesn't exist yet.
//   - Any other database (including hosted Supabase): SEED_USER_ID is
//     required and must already exist (sign up for real first - this script
//     never inserts into auth.users outside of the local stub case above).
//
//   npm run db:seed                                    # local dev user
//   SEED_USER_ID=<uuid> npm run db:seed                 # a specific real user

import pg from 'pg';

const DATABASE_URL = process.env.DATABASE_URL ?? '';
const isLocal = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
const SEED_USER_ID = process.env.SEED_USER_ID;

if (!SEED_USER_ID && !isLocal) {
  throw new Error(
    'SEED_USER_ID is required when seeding a non-local database (e.g. Supabase). ' +
      "Sign up for a real account first, then re-run with SEED_USER_ID=<that user's id>.",
  );
}

// Only used when no SEED_USER_ID is given, which only happens locally.
const LOCAL_DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

const pool = new pg.Pool({ connectionString: DATABASE_URL });

interface ExerciseSeed {
  id: string;
  name: string;
  description: string;
  notes?: string;
  metadata: Record<string, unknown>;
}

const EXERCISES: ExerciseSeed[] = [
  {
    id: '11000000-0000-0000-0000-000000000001',
    name: 'Bulgarian Split Squat',
    description:
      'Rear-foot-elevated single-leg squat targeting the front leg’s quad and glute.',
    notes:
      'Keep the torso upright; most of the weight stays on the front heel.',
    metadata: {
      equipment: ['dumbbell', 'bodyweight'],
      muscle_groups: ['quads', 'glutes'],
      difficulty: 'intermediate',
      movement_pattern: 'single_leg',
      tags: ['strength', 'unilateral'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000002',
    name: 'Goblet Squat',
    description: 'Squat holding a kettlebell or dumbbell at chest height.',
    notes:
      'Elbows brush the inside of the knees at the bottom; keep the chest tall.',
    metadata: {
      equipment: ['kettlebell', 'dumbbell'],
      muscle_groups: ['quads', 'glutes', 'core'],
      difficulty: 'beginner',
      movement_pattern: 'squat',
      tags: ['strength', 'beginner_friendly'],
      default_prescription: { sets: 3, reps: 12 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000003',
    name: 'Romanian Deadlift',
    description:
      'Hip-hinge movement loading the hamstrings and glutes through a stretch.',
    notes:
      'Push the hips back, keep a soft knee bend, bar stays close to the legs.',
    metadata: {
      equipment: ['barbell'],
      muscle_groups: ['hamstrings', 'glutes'],
      difficulty: 'intermediate',
      movement_pattern: 'hip_hinge',
      tags: ['strength', 'posterior_chain'],
      default_prescription: { sets: 3, reps: 8 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000004',
    name: 'Conventional Deadlift',
    description: 'Full hip-hinge pull from the floor.',
    notes:
      'Set the back flat before lifting; drive through the floor rather than pulling with the back.',
    metadata: {
      equipment: ['barbell'],
      muscle_groups: ['hamstrings', 'glutes', 'back'],
      difficulty: 'advanced',
      movement_pattern: 'hip_hinge',
      tags: ['strength', 'compound'],
      default_prescription: { sets: 4, reps: 5 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000005',
    name: 'Back Squat',
    description: 'Barbell squat with the bar on the upper back.',
    notes: 'Brace the core before descending; knees track over the toes.',
    metadata: {
      equipment: ['barbell', 'squat_rack'],
      muscle_groups: ['quads', 'glutes', 'core'],
      difficulty: 'advanced',
      movement_pattern: 'squat',
      tags: ['strength', 'compound'],
      default_prescription: { sets: 4, reps: 6 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000006',
    name: 'Split Squat',
    description:
      'Stationary lunge-style squat with both feet on the ground, front-loaded on one leg.',
    notes:
      'A good entry point before progressing to the Bulgarian Split Squat.',
    metadata: {
      equipment: ['bodyweight', 'dumbbell'],
      muscle_groups: ['quads', 'glutes'],
      difficulty: 'beginner',
      movement_pattern: 'single_leg',
      tags: ['strength', 'unilateral'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000007',
    name: 'Glute Bridge',
    description: 'Hip extension drill performed lying on the back.',
    notes:
      'Squeeze the glutes hard at the top; avoid over-arching the lower back.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['glutes', 'hamstrings'],
      difficulty: 'beginner',
      movement_pattern: 'hip_hinge',
      tags: ['activation', 'glutes'],
      default_prescription: { sets: 3, reps: 15 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000008',
    name: 'Hip Flexor Stretch',
    description:
      'Kneeling stretch targeting the front of the hip (the "couch stretch" variation).',
    notes:
      'Keep the pelvis tucked under to feel it in the hip flexor, not the low back.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['hip_flexors', 'quads'],
      difficulty: 'beginner',
      movement_pattern: 'stretch',
      tags: ['mobility'],
      default_prescription: { duration_seconds: 60 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000009',
    name: 'Ankle Rocks',
    description: 'Knee-to-wall ankle mobility drill.',
    notes: 'Keep the heel flat on the ground throughout the rock.',
    metadata: {
      equipment: ['none', 'wall'],
      muscle_groups: ['ankles', 'calves'],
      difficulty: 'beginner',
      movement_pattern: 'mobility',
      tags: ['mobility', 'ankles'],
      default_prescription: { duration_seconds: 45 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000010',
    name: '90/90 Hip Switches',
    description:
      'Seated hip rotation drill switching between two 90-degree leg positions.',
    notes: 'Keep both sit bones on the ground as the legs rotate.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['hips'],
      difficulty: 'intermediate',
      movement_pattern: 'rotation',
      tags: ['mobility', 'hips'],
      default_prescription: { duration_seconds: 60 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000011',
    name: 'Copenhagen Plank',
    description:
      'Side plank variation with the top leg supported on a bench, loading the inner thigh of the bottom leg.',
    notes:
      'Start with the bent-knee regression before the full straight-leg version.',
    metadata: {
      equipment: ['bench'],
      muscle_groups: ['adductors', 'core'],
      difficulty: 'advanced',
      movement_pattern: 'side_plank',
      tags: ['strength', 'adductors'],
      default_prescription: { duration_seconds: 20 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000012',
    name: 'Dead Bug',
    description:
      'Supine core drill moving opposite arm and leg while keeping the low back flat.',
    notes:
      'Exhale as the arm and leg extend; don’t let the low back arch off the floor.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['core'],
      difficulty: 'beginner',
      movement_pattern: 'anti_extension',
      tags: ['core', 'stability'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000013',
    name: 'Bird Dog',
    description: 'Quadruped core drill extending opposite arm and leg.',
    notes: 'Move slowly; keep the hips square to the floor.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['core', 'glutes'],
      difficulty: 'beginner',
      movement_pattern: 'anti_rotation',
      tags: ['core', 'stability'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000014',
    name: 'Pallof Press',
    description:
      'Anti-rotation core press using a cable or band held at the chest.',
    notes: 'Resist the band’s pull to the side; move slowly out and back.',
    metadata: {
      equipment: ['cable', 'band'],
      muscle_groups: ['core'],
      difficulty: 'intermediate',
      movement_pattern: 'anti_rotation',
      tags: ['core', 'stability'],
      default_prescription: { sets: 3, reps: 12 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000015',
    name: "Farmer's Carry",
    description: 'Loaded carry holding a weight in each hand while walking.',
    notes: 'Keep the shoulders back and down; take controlled steps.',
    metadata: {
      equipment: ['dumbbell', 'kettlebell'],
      muscle_groups: ['grip', 'core', 'traps'],
      difficulty: 'beginner',
      movement_pattern: 'carry',
      tags: ['conditioning', 'grip'],
      default_prescription: { duration_seconds: 30 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000016',
    name: 'Single-Leg RDL',
    description:
      'Romanian deadlift performed on one leg for balance and posterior-chain work.',
    notes:
      'Keep the hips square; reach the free leg back as the torso hinges forward.',
    metadata: {
      equipment: ['dumbbell', 'none'],
      muscle_groups: ['hamstrings', 'glutes'],
      difficulty: 'intermediate',
      movement_pattern: 'hip_hinge',
      tags: ['balance', 'unilateral'],
      default_prescription: { sets: 3, reps: 8 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000017',
    name: 'Step-Ups',
    description:
      'Stepping onto an elevated box or bench, driving through the lead leg.',
    notes: 'Avoid pushing off the bottom foot; let the top leg do the work.',
    metadata: {
      equipment: ['box', 'bench'],
      muscle_groups: ['quads', 'glutes'],
      difficulty: 'beginner',
      movement_pattern: 'single_leg',
      tags: ['strength', 'unilateral'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000018',
    name: 'Calf Raises',
    description: 'Standing raise onto the toes to load the calves.',
    notes: 'Pause briefly at the top; lower under control.',
    metadata: {
      equipment: ['none', 'step'],
      muscle_groups: ['calves'],
      difficulty: 'beginner',
      movement_pattern: 'isolation',
      tags: ['strength', 'calves'],
      default_prescription: { sets: 3, reps: 15 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000019',
    name: 'Thoracic Rotations',
    description:
      'Quadruped or side-lying rotation drill for upper-back mobility.',
    notes:
      'Keep the hips stacked and still; let the rotation come from the mid-back.',
    metadata: {
      equipment: ['none'],
      muscle_groups: ['thoracic_spine'],
      difficulty: 'beginner',
      movement_pattern: 'rotation',
      tags: ['mobility', 'upper_back'],
      default_prescription: { duration_seconds: 45 },
    },
  },
  {
    id: '11000000-0000-0000-0000-000000000020',
    name: 'Lateral Lunges',
    description: 'Side-stepping lunge loading the hips in the frontal plane.',
    notes: 'Sit back into the bent hip; keep the straight leg’s foot flat.',
    metadata: {
      equipment: ['none', 'dumbbell'],
      muscle_groups: ['adductors', 'glutes', 'quads'],
      difficulty: 'intermediate',
      movement_pattern: 'lateral_lunge',
      tags: ['strength', 'mobility'],
      default_prescription: { sets: 3, reps: 10 },
    },
  },
];

const EX = Object.fromEntries(EXERCISES.map((e) => [e.name, e.id]));

// Only videos actually verified to exist and match the exercise (checked via
// YouTube's oEmbed endpoint before being added here - see chat for the check).
const MEDIA: {
  exerciseName: string;
  provider: string;
  url: string;
  title: string;
}[] = [
  {
    exerciseName: 'Bulgarian Split Squat',
    provider: 'youtube',
    url: 'https://www.youtube.com/watch?v=2C-uNgKwPLE',
    title: 'How To: Bulgarian Split Squat',
  },
  {
    exerciseName: 'Goblet Squat',
    provider: 'youtube',
    url: 'https://www.youtube.com/watch?v=XzQ_qk0axb4',
    title: 'Kettlebell Goblet Squat Technique',
  },
  {
    exerciseName: 'Dead Bug',
    provider: 'youtube',
    url: 'https://www.youtube.com/watch?v=31e50wWItXQ',
    title: 'Master This Move: Dead Bug',
  },
];

interface CollectionSeed {
  id: string;
  name: string;
  description: string;
  exerciseNames: string[];
}

const COLLECTIONS: CollectionSeed[] = [
  {
    id: '31000000-0000-0000-0000-000000000001',
    name: 'Lower Body Strength',
    description: 'Squat and hinge patterns for building leg and hip strength.',
    exerciseNames: [
      'Bulgarian Split Squat',
      'Goblet Squat',
      'Romanian Deadlift',
      'Conventional Deadlift',
      'Back Squat',
      'Split Squat',
      'Step-Ups',
      'Calf Raises',
      'Single-Leg RDL',
      'Lateral Lunges',
    ],
  },
  {
    id: '31000000-0000-0000-0000-000000000002',
    name: 'Hip Mobility',
    description: 'Daily hip and ankle mobility work.',
    exerciseNames: [
      'Hip Flexor Stretch',
      'Ankle Rocks',
      '90/90 Hip Switches',
      'Thoracic Rotations',
    ],
  },
  {
    id: '31000000-0000-0000-0000-000000000003',
    name: 'Core & Stability',
    description:
      'Anti-extension, anti-rotation, and carry work for a resilient core.',
    exerciseNames: [
      'Dead Bug',
      'Bird Dog',
      'Pallof Press',
      'Copenhagen Plank',
      "Farmer's Carry",
    ],
  },
  {
    id: '31000000-0000-0000-0000-000000000004',
    name: 'Favorites',
    description: 'Go-to exercises across categories.',
    exerciseNames: [
      'Bulgarian Split Squat',
      'Romanian Deadlift',
      'Dead Bug',
      'Hip Flexor Stretch',
      "Farmer's Carry",
      'Goblet Squat',
    ],
  },
];

interface WorkoutExerciseSeed {
  exerciseName: string;
  sets?: number;
  reps?: number;
  durationSeconds?: number;
  restSeconds?: number;
}

interface WorkoutSeed {
  id: string;
  name: string;
  description: string;
  exercises: WorkoutExerciseSeed[];
}

const WORKOUTS: WorkoutSeed[] = [
  {
    id: '41000000-0000-0000-0000-000000000001',
    name: 'Lower Body Strength',
    description: 'A heavier squat-and-hinge session.',
    exercises: [
      { exerciseName: 'Back Squat', sets: 4, reps: 6, restSeconds: 120 },
      { exerciseName: 'Romanian Deadlift', sets: 3, reps: 8, restSeconds: 90 },
      {
        exerciseName: 'Bulgarian Split Squat',
        sets: 3,
        reps: 10,
        restSeconds: 75,
      },
      { exerciseName: 'Calf Raises', sets: 3, reps: 15, restSeconds: 45 },
    ],
  },
  {
    id: '41000000-0000-0000-0000-000000000002',
    name: 'Mobility & Recovery',
    description: 'A short hip- and ankle-focused mobility flow.',
    exercises: [
      { exerciseName: 'Hip Flexor Stretch', durationSeconds: 60 },
      { exerciseName: 'Ankle Rocks', durationSeconds: 45 },
      { exerciseName: '90/90 Hip Switches', durationSeconds: 60 },
      { exerciseName: 'Thoracic Rotations', durationSeconds: 45 },
    ],
  },
  {
    id: '41000000-0000-0000-0000-000000000003',
    name: 'Full Body Functional',
    description: 'A mixed strength-and-conditioning session.',
    exercises: [
      { exerciseName: 'Goblet Squat', sets: 3, reps: 12, restSeconds: 60 },
      {
        exerciseName: "Farmer's Carry",
        sets: 4,
        durationSeconds: 30,
        restSeconds: 60,
      },
      { exerciseName: 'Pallof Press', sets: 3, reps: 12, restSeconds: 45 },
      { exerciseName: 'Step-Ups', sets: 3, reps: 10, restSeconds: 60 },
    ],
  },
];

async function resolveTargetUserId(client: pg.PoolClient): Promise<string> {
  if (SEED_USER_ID) {
    const { rows } = await client.query(
      'SELECT id FROM profiles WHERE id = $1',
      [SEED_USER_ID],
    );
    if (rows.length === 0) {
      throw new Error(
        `No profile found for SEED_USER_ID=${SEED_USER_ID}. Sign up with that account first ` +
          '(the profile is created automatically on signup) - this script never creates users.',
      );
    }
    return SEED_USER_ID;
  }

  // Local-only fallback: create (or reuse) a fixed dev user via the auth stub.
  await client.query(
    `INSERT INTO auth.users (id, email, raw_user_meta_data)
     VALUES ($1, 'dev@movestack.local', '{"display_name":"Dev User"}'::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    [LOCAL_DEV_USER_ID],
  );
  await client.query(
    `INSERT INTO profiles (id, display_name) VALUES ($1, 'Dev User') ON CONFLICT (id) DO NOTHING`,
    [LOCAL_DEV_USER_ID],
  );
  return LOCAL_DEV_USER_ID;
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ownerId = await resolveTargetUserId(client);

    for (const ex of EXERCISES) {
      await client.query(
        `INSERT INTO exercises (id, owner_id, name, description, notes, metadata)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [
          ex.id,
          ownerId,
          ex.name,
          ex.description,
          ex.notes ?? null,
          JSON.stringify(ex.metadata),
        ],
      );
    }

    for (const m of MEDIA) {
      const exerciseId = EX[m.exerciseName];
      await client.query(
        `INSERT INTO exercise_media (exercise_id, provider, url, title)
         SELECT $1, $2, $3, $4
         WHERE NOT EXISTS (
           SELECT 1 FROM exercise_media WHERE exercise_id = $1 AND url = $3
         )`,
        [exerciseId, m.provider, m.url, m.title],
      );
    }

    for (const col of COLLECTIONS) {
      await client.query(
        `INSERT INTO collections (id, owner_id, name, description)
         VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
        [col.id, ownerId, col.name, col.description],
      );
      for (const [position, exerciseName] of col.exerciseNames.entries()) {
        await client.query(
          `INSERT INTO collection_exercises (collection_id, exercise_id, position)
           VALUES ($1, $2, $3) ON CONFLICT (collection_id, exercise_id) DO NOTHING`,
          [col.id, EX[exerciseName], position],
        );
      }
    }

    for (const workout of WORKOUTS) {
      await client.query(
        `INSERT INTO workouts (id, owner_id, name, description)
         VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
        [workout.id, ownerId, workout.name, workout.description],
      );
      for (const [index, we] of workout.exercises.entries()) {
        // workout.id's last 2 hex digits are its own index (01/02/03), kept
        // unique here too so ids never collide across different workouts.
        const workoutExerciseId = `51000000-0000-0000-0000-${workout.id.slice(-2).padStart(6, '0')}${String(index + 1).padStart(6, '0')}`;
        await client.query(
          `INSERT INTO workout_exercises
             (id, workout_id, exercise_id, position, sets, reps, duration_seconds, rest_seconds)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            workoutExerciseId,
            workout.id,
            EX[we.exerciseName],
            index,
            we.sets ?? null,
            we.reps ?? null,
            we.durationSeconds ?? null,
            we.restSeconds ?? null,
          ],
        );
      }
    }

    await client.query('COMMIT');
    console.log(
      `Seed complete for user ${ownerId}: ${EXERCISES.length} exercises, ` +
        `${MEDIA.length} media links, ${COLLECTIONS.length} collections, ${WORKOUTS.length} workouts.`,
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
