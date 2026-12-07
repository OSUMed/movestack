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
