import { suggestionsFor, statsLookup } from './library';
import type { Exercise, PracticeStats } from './types';

/** Today and its picker share the existing due/behind recommendation rules. */
export function todaySuggestions(
  exercises: Exercise[],
  stats: PracticeStats[],
  assigned: string[],
) {
  return suggestionsFor(
    exercises.filter((e) => !e.archivedAt),
    statsLookup(stats),
    { exclude: assigned },
  );
}
