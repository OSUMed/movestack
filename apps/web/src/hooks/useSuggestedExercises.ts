import { useMemo } from 'react';
import { useExercises } from './useExercises';
import { localDate, usePractice } from './usePractice';
import type { Exercise } from '@/lib/types';
import { statsLookup, suggestionsFor } from '@/lib/exerciseLibrary';

export interface SuggestedExercise {
  exercise: Exercise;
  reasons: string[];
}

/** Due, or behind the 14/28-day target - same selection Today's "Suggested
 * for Today" section always used, now shared so Plan's "Suggested
 * Exercises" category reuses it rather than building a second
 * recommendation system. */
export function useSuggestedExercises({
  excludeExerciseIds = [],
  limit = 8,
  date = localDate(),
}: {
  excludeExerciseIds?: string[];
  limit?: number;
  date?: string;
} = {}) {
  const exercises = useExercises();
  const practice = usePractice(date);

  const suggestions = useMemo<SuggestedExercise[]>(
    () =>
      suggestionsFor(exercises.data ?? [], statsLookup(practice.stats.data), {
        exclude: excludeExerciseIds,
        limit,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exercises.data, practice.stats.data, limit],
  );

  return {
    suggestions,
    isLoading: exercises.isLoading || practice.stats.isLoading,
    isError: exercises.isError || practice.stats.isError,
  };
}
