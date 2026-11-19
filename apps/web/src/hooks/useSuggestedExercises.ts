import { useMemo } from 'react';
import { useExercises } from './useExercises';
import { localDate, usePractice } from './usePractice';
import type { Exercise } from '@/lib/types';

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

  const suggestions = useMemo<SuggestedExercise[]>(() => {
    return (exercises.data ?? [])
      .filter((e) => !excludeExerciseIds.includes(e.id))
      .map((e) => {
        const s = practice.stats.data?.find((stat) => stat.exerciseId === e.id);
        if (!s) return null;
        const reasons: string[] = [];
        if (s.dueToday) reasons.push('Due today');
        if (s.status14 === 'needs_attention') {
          reasons.push(`${s.days14}/${s.expected14} in the last 14 days`);
        }
        if (s.status28 === 'needs_attention') {
          reasons.push(`${s.days28}/${s.expected28} in the last 28 days`);
        }
        return reasons.length > 0 ? { exercise: e, reasons } : null;
      })
      .filter((x): x is SuggestedExercise => x !== null)
      .sort((a, b) => b.exercise.priority - a.exercise.priority)
      .slice(0, limit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercises.data, practice.stats.data, limit]);

  return {
    suggestions,
    isLoading: exercises.isLoading || practice.stats.isLoading,
    isError: exercises.isError || practice.stats.isError,
  };
}
