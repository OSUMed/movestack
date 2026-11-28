import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiClient } from '@/lib/apiClient';
import {
  freshProgress,
  providerFor,
  runQuickAdd,
  type QuickAddProgress,
} from '@/lib/library';
import type { Exercise, ExerciseInput } from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

export type { ExerciseInput };
export type ExerciseStatus = 'active' | 'sleeping' | 'all';

/** Everything that shows exercise data, refreshed after any change to one. */
const AFFECTED = ['exercises', 'collections', 'practice', 'analytics'];

function useInvalidate() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      AFFECTED.map((key) => client.invalidateQueries({ queryKey: [key] })),
    );
}

/** Native counterpart to apps/web/src/hooks/useExercises.ts. `status`
 * defaults to 'active' server-side, so sleeping exercises stay out of the
 * library unless a caller asks for them. */
export function useExercises(search?: string, status?: ExerciseStatus) {
  const session = useAuthStore((s) => s.session);
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  const query = params.toString() ? `?${params.toString()}` : '';
  return useQuery<Exercise[]>({
    queryKey: [
      'exercises',
      'list',
      session?.user.id,
      search ?? '',
      status ?? '',
    ],
    queryFn: ({ signal }) =>
      apiClient.get<Exercise[]>(`/exercises${query}`, { signal }),
    enabled: !!session,
    // Searching keeps showing the previous results until the new ones land.
    placeholderData: (previous) => previous,
  });
}

export function useExercise(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Exercise>({
    queryKey: ['exercises', 'detail', session?.user.id, id],
    queryFn: ({ signal }) =>
      apiClient.get<Exercise>(`/exercises/${id}`, { signal }),
    enabled: !!session && !!id,
  });
}

export function useUpdateExercise(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Partial<ExerciseInput>) =>
      apiClient.patch<Exercise>(`/exercises/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteExercise() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/exercises/${id}`),
    onSuccess: invalidate,
  });
}

export function useAddExerciseMedia(exerciseId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (url: string) =>
      apiClient.post(`/exercises/${exerciseId}/media`, {
        provider: providerFor(url),
        url,
      }),
    onSuccess: invalidate,
  });
}

export function useBulkUpdateExercises() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: unknown) =>
      apiClient.patch('/exercises/bulk/update', body),
    onSuccess: invalidate,
  });
}

/** Sleep or wake one exercise (sleeping hides it from the library without
 * deleting anything), through the same atomic bulk endpoint the Edit
 * screen uses, with an Undo that reverses it. */
export function useSleepExercise() {
  const invalidate = useInvalidate();
  const setArchived = async (id: string, archived: boolean) => {
    await apiClient.patch('/exercises/bulk/update', {
      newCollections: [],
      updates: [{ id, archived }],
    });
    await invalidate();
  };
  return async (exercise: { id: string; name: string }, archived = true) => {
    try {
      await setArchived(exercise.id, archived);
      toast(
        archived ? `${exercise.name} is sleeping` : `${exercise.name} is awake`,
        () => setArchived(exercise.id, !archived),
      );
    } catch {
      toast(
        archived
          ? 'Could not sleep that exercise'
          : 'Could not wake that exercise',
      );
    }
  };
}

/** Quick Add, using the web's resumable save sequence: a retry after a
 * partial failure continues against the exercise already created. */
export function useQuickAddExercise() {
  const invalidate = useInvalidate();
  const progress = useRef<QuickAddProgress>(freshProgress());
  return useMutation({
    mutationFn: (args: {
      input: ExerciseInput;
      collectionIds: string[];
      videoUrl: string;
    }) =>
      runQuickAdd(
        {
          get: (path) => apiClient.get(path),
          post: (path, body) => apiClient.post(path, body),
        },
        progress.current,
        args,
      ),
    onSuccess: async () => {
      progress.current = freshProgress();
      await invalidate();
    },
    onError: invalidate,
  });
}
