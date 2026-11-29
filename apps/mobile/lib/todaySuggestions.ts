import { suggestionsFor, statsLookup, type GoalCollection } from './library';
import type { Exercise, PracticeStats } from './types';

/** Today, its picker and Plan share one suggestion rule (see suggestionsFor):
 * outstanding exercise and collection weekly goals, then priority and
 * recency. Sleeping exercises are never suggested. */
export function todaySuggestions(
  exercises: Exercise[],
  stats: PracticeStats[],
  assigned: string[],
  collections: readonly GoalCollection[] = [],
  today?: string,
) {
  return suggestionsFor(
    exercises.filter((e) => !e.archivedAt),
    statsLookup(stats),
    { exclude: assigned, collections, today },
  );
}
