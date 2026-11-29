import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useExercises } from './useExercises';
import { localDate, usePractice } from './usePractice';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { CollectionProgress, Exercise } from '@/lib/types';
import { statsLookup, suggestionsFor } from '@/lib/exerciseLibrary';

export interface SuggestedExercise {
  exercise: Exercise;
  reasons: string[];
}

/** Outstanding exercise and collection weekly goals, then priority and
 * recency - the same shared rule as mobile (see suggestionsFor), used by
 * Today and Plan's "Suggested Exercises". */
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
  const session = useAuthStore((st) => st.session);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const progress = useQuery({
    queryKey: [
      'practice',
      'collection-progress',
      session?.user.id,
      date,
      timezone,
    ],
    queryFn: ({ signal }) =>
      apiClient.get<CollectionProgress[]>(
        `/practice/collection-progress?date=${date}&timezone=${encodeURIComponent(timezone)}`,
        { signal },
      ),
    enabled: !!session,
  });

  const suggestions = useMemo<SuggestedExercise[]>(
    () =>
      suggestionsFor(exercises.data ?? [], statsLookup(practice.stats.data), {
        exclude: excludeExerciseIds,
        limit,
        collections: progress.data ?? [],
        today: date,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exercises.data, practice.stats.data, progress.data, limit, date],
  );

  return {
    suggestions,
    isLoading: exercises.isLoading || practice.stats.isLoading,
    isError: exercises.isError || practice.stats.isError,
  };
}
