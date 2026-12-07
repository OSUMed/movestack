/**
 * Web copy of the mobile app's Foundations helpers (apps/mobile/lib/
 * foundations.ts): response shapes of apps/api/src/foundations plus the
 * one-line install summary and the tutorial video URLs.
 */
import type { Collection } from './types';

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

/** Keyed by pack exercise key: an existing exercise id to reuse, or
 * 'create' to keep the pack's own exercise separate. */
export type FoundationResolutions = Record<string, string>;

export const isFoundation = (collection: Pick<Collection, 'metadata'>) =>
  (collection.metadata as { foundation?: { pack?: string } } | null)?.foundation
    ?.pack === 'foundations';

/** "Adds 14 collections and 16 workouts. Reuses 23 of your exercises and
 * adds 42 new exercises." - what an install would do. */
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

/** The tutorial videos, hosted in the public `tutorials` bucket. */
export const TUTORIALS = {
  'quick-tour': {
    object: 'tutorials/movestack-quick-tour.mp4',
    title: 'Quick tour',
  },
  'getting-started': {
    object: 'tutorials/movekeep-getting-started.mp4',
    title: 'Getting started',
  },
} as const;
export type TutorialId = keyof typeof TUTORIALS;

export function tutorialUrl(supabaseUrl: string, id: TutorialId) {
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${TUTORIALS[id].object}`;
}

/** This week's Foundation coverage and workout recommendations
 * (GET /foundations/overview). */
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
  sleeping?: boolean;
  active?: boolean;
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

/** Recommendations Today can still act on: at least one exercise isn't on
 * Today already. */
export function workoutSuggestions(
  recommendations: readonly FoundationRecommendation[],
  todayExerciseIds: readonly string[],
) {
  const onToday = new Set(todayExerciseIds);
  return recommendations.filter((r) =>
    r.exerciseIds.some((id) => !onToday.has(id)),
  );
}

/** The Foundation collections a recommendation covers, in the pack's order. */
export function foundationRefs(
  keys: readonly string[],
  coverage: readonly FoundationCoverage[],
) {
  return coverage
    .filter((c) => keys.includes(c.key))
    .map((c) => ({ id: c.collectionId, name: c.name }));
}

/** The Library's "Foundations" pill reuses the single collection filter slot
 * with this value, so nothing else about filtering changes. */
export const FOUNDATIONS_FILTER = '__foundations__';

/** Exercises that currently belong to one of the given Foundation
 * collections, so the filter follows edits to those collections. */
export function inFoundations<
  E extends { collectionExercises?: { collection: { id: string } }[] },
>(exercises: readonly E[], ids: ReadonlySet<string>): E[] {
  return exercises.filter((e) =>
    e.collectionExercises?.some((ce) => ids.has(ce.collection.id)),
  );
}
