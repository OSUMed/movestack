import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import type { Exercise } from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

export type ExerciseStatus = 'active' | 'sleeping' | 'all';

/** Native counterpart to apps/web/src/hooks/useExercises.ts (read-only for
 * now). `status` defaults to 'active' server-side, so sleeping exercises
 * stay out of the library unless a caller asks for them. */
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
