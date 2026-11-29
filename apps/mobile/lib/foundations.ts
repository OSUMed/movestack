import type { Collection, Workout } from './types';

/** Response shapes of apps/api/src/foundations (status, install, overview). */
export interface FoundationsStatus {
  installed: boolean;
  installedVersion: string | null;
  availableVersion: string;
  collectionCount: number;
  totalCollections: number;
}

export interface FoundationsInstallReport {
  dryRun: boolean;
  version: string;
  exercises: {
    key: string;
    name: string;
    action: 'installed' | 'reuse' | 'create';
    exerciseId?: string;
    matchedName?: string;
    flagged?: { id: string; name: string }[];
  }[];
  summary: {
    reuseExercises: number;
    createExercises: number;
    flaggedExercises: number;
    createCollections: number;
    createWorkouts: number;
    addMemberships: number;
  };
}

export interface FoundationCoverage {
  key: string;
  collectionId: string;
  name: string;
  priority: number;
  weeklyTarget: number;
  practiceDays: number;
  covered: boolean;
  lastPracticed: string | null;
  scheduled: boolean;
}

export interface FoundationRecommendation {
  workoutId: string;
  name: string;
  exerciseCount: number;
  exerciseIds: string[];
  collectionKeys: string[];
  reason: string;
}

export interface FoundationsOverview {
  installed: boolean;
  today: string;
  weekStart: string;
  covered: number;
  total: number;
  collections: FoundationCoverage[];
  recommendations: FoundationRecommendation[];
}

/** Keyed by pack exercise key: an existing exercise id to reuse, or
 * 'create' to keep the pack's own exercise separate. */
export type FoundationResolutions = Record<string, string>;

export const isFoundation = (entity: Collection | Workout) =>
  entity.metadata?.foundation?.pack === 'foundations';

/** The Library's "Foundations" pill reuses the single collection filter slot
 * with this value, so nothing else about filtering changes. */
export const FOUNDATIONS_FILTER = '__foundations__';

/** Ids of the user's Foundation collections. An exercise is a Foundation
 * exercise when it currently belongs to one - so it follows edits to the
 * collections, not the pack's original list. */
export function foundationCollectionIds(collections: Collection[] | undefined) {
  return new Set((collections ?? []).filter(isFoundation).map((c) => c.id));
}

export function inFoundations<
  E extends { collectionExercises?: { collection: { id: string } }[] },
>(exercises: readonly E[], ids: ReadonlySet<string>): E[] {
  return exercises.filter((e) =>
    e.collectionExercises?.some((ce) => ids.has(ce.collection.id)),
  );
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000,
  );

/** Uncovered this week, most in need first: higher priority, then longest
 * since practised (never = longest). Planned ones sink - they have a plan. */
export function neglectedFoundations(
  collections: FoundationCoverage[],
  today: string,
) {
  const idle = (c: FoundationCoverage) =>
    c.lastPracticed ? daysBetween(c.lastPracticed, today) : Infinity;
  return collections
    .filter((c) => !c.covered)
    .sort(
      (a, b) =>
        Number(a.scheduled) - Number(b.scheduled) ||
        b.priority - a.priority ||
        idle(b) - idle(a),
    );
}

/** One short line for a coverage row. */
export function coverageLine(c: FoundationCoverage, today: string) {
  if (c.covered)
    return c.practiceDays === 1
      ? 'Practiced this week'
      : `Practiced ${c.practiceDays} days this week`;
  if (c.scheduled) return 'Planned this week';
  if (!c.lastPracticed) return 'Not practiced yet';
  const days = daysBetween(c.lastPracticed, today);
  return days === 1
    ? 'Last practiced yesterday'
    : `Last practiced ${days} days ago`;
}

/** Recommendations Today can still act on: at least one exercise isn't on
 * Today already. */
export function workoutSuggestions(
  recommendations: FoundationRecommendation[],
  todayExerciseIds: string[],
) {
  const onToday = new Set(todayExerciseIds);
  return recommendations.filter((r) =>
    r.exerciseIds.some((id) => !onToday.has(id)),
  );
}

/** "Adds 14 collections and 16 workouts. Reuses 23 of your exercises and
 * adds 42." - what an install would do, in one or two sentences. */
export function installSummary(report: FoundationsInstallReport) {
  const s = report.summary;
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts: string[] = [];
  if (s.createCollections || s.createWorkouts)
    parts.push(
      `Adds ${[
        s.createCollections ? plural(s.createCollections, 'collection') : '',
        s.createWorkouts ? plural(s.createWorkouts, 'workout') : '',
      ]
        .filter(Boolean)
        .join(' and ')}.`,
    );
  if (s.reuseExercises || s.createExercises)
    parts.push(
      [
        s.reuseExercises ? `Reuses ${s.reuseExercises} of your exercises` : '',
        s.createExercises
          ? `${s.reuseExercises ? 'adds' : 'Adds'} ${plural(s.createExercises, 'new exercise')}`
          : '',
      ]
        .filter(Boolean)
        .join(' and ') + '.',
    );
  return parts.length ? parts.join(' ') : 'Everything is already installed.';
}
