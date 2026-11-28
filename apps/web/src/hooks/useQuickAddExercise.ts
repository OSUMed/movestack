import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import {
  freshProgress,
  runQuickAdd,
  type QuickAddProgress,
} from '@/lib/quickAdd';
import type { ExerciseInput } from './useExercises';

/** Resume attachment failures against the saved exercise instead of creating a duplicate. */
export function useQuickAddExercise() {
  const client = useQueryClient();
  const progress = useRef<QuickAddProgress>(freshProgress());
  const [savedId, setSavedId] = useState<string | null>(null);
  const invalidate = () =>
    Promise.all(
      ['exercises', 'collections', 'practice', 'analytics'].map((key) =>
        client.invalidateQueries({ queryKey: [key] }),
      ),
    );
  const mutation = useMutation({
    mutationFn: (args: {
      input: ExerciseInput;
      collectionIds: string[];
      videoUrl: string;
    }) =>
      runQuickAdd(apiClient, progress.current, args, (exercise) =>
        setSavedId(exercise.id),
      ),
    onSuccess: async () => {
      progress.current = freshProgress();
      setSavedId(null);
      await invalidate();
    },
    onError: invalidate,
  });
  return { ...mutation, savedId };
}
