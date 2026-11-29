// Shapes returned by the NestJS API. Kept minimal and matched by hand to the
// backend DTOs (apps/api/src/*/*.schemas.ts) - no generated client yet.

export type Visibility = 'private' | 'unlisted' | 'public';

export interface ExerciseMetadata {
  equipment?: string[];
  muscle_groups?: string[];
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  movement_pattern?: string;
  tags?: string[];
  default_prescription?: {
    sets?: number;
    reps?: number;
    duration_seconds?: number;
  };
  /** Educational resource link (e.g. from the Starter Library import) -
   * never an exact tutorial unless sourceCaveat is null. */
  sourceUrl?: string;
  sourceProvider?: string;
  sourceTitle?: string;
  sourceScope?: string;
  sourceCaveat?: string | null;
  [key: string]: unknown;
}

export interface ExerciseMedia {
  id: string;
  exerciseId: string;
  provider: string;
  url: string;
  title: string | null;
  createdAt: string;
}

export interface Exercise {
  priority: number;
  targetPerWeek: number;
  /** Null when not explicitly set - see PracticeStats.frequency for the display/calc fallback. */
  frequency: string | null;
  collectionExercises?: { collection: { id: string; name: string } }[];
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  notes: string | null;
  visibility: Visibility;
  metadata: ExerciseMetadata;
  createdAt: string;
  updatedAt: string;
  media?: ExerciseMedia[];
  /** Null = active. Non-null = sleeping (archived) - see docs/schema.md. */
  archivedAt: string | null;
}

/** What the Foundations pack writes into collection/workout metadata.
 * Mirrors apps/api/src/foundations/foundations.service.ts. */
export interface FoundationTag {
  pack: 'foundations';
  key: string;
  version: string;
  priority?: number;
  weeklyTarget?: number;
}

export interface Collection {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  /** Flexible attributes; `foundation` marks a Foundations starter-pack
   * collection. Optional so older fixtures and responses still type-check. */
  metadata?: { foundation?: FoundationTag } & Record<string, unknown>;
  exercises?: {
    exerciseId: string;
    collectionId: string;
    position: number;
    exercise: Exercise;
  }[];
}

export interface WorkoutExercise {
  id: string;
  workoutId: string;
  exerciseId: string;
  position: number;
  sets: number | null;
  reps: number | null;
  durationSeconds: number | null;
  restSeconds: number | null;
  exercise: Exercise;
}

export interface Workout {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  /** `foundation` marks a Foundations starter-pack workout. */
  metadata?: { foundation?: FoundationTag } & Record<string, unknown>;
  exercises?: WorkoutExercise[];
  /** Present on the list endpoint only - the detail endpoint returns the
   * full `exercises` array instead, whose length serves the same purpose. */
  _count?: { exercises: number };
}

export type PlanTargetType = 'exercise' | 'collection' | 'workout';

/** A scheduled intention for a future date - see docs/schema.md. Exactly
 * one of exercise/collection/workout is populated, matching `targetType`,
 * unless `missing` is true (the target was deleted since). */
export interface PlanItem {
  id: string;
  ownerId: string;
  /** YYYY-MM-DD, local calendar date. */
  date: string;
  targetType: PlanTargetType;
  targetId: string;
  position: number;
  createdAt: string;
  updatedAt: string;
  exercise?: Exercise;
  collection?: Collection;
  workout?: Workout;
  missing?: true;
}

/** The fields an exercise is created or updated with. */
export interface ExerciseInput {
  priority?: number;
  targetPerWeek?: number;
  frequency?: string | null;
  name: string;
  description?: string | null;
  notes?: string | null;
  visibility?: Visibility;
  metadata?: ExerciseMetadata;
}
