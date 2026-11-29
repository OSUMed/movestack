import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import type { Workout } from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

/** Read-only native counterparts to apps/web/src/hooks/useWorkouts.ts
 * (same endpoints and query keys). Mobile only browses and schedules
 * workout templates; editing them stays on the web. */
export function useWorkouts() {
  const session = useAuthStore((s) => s.session);
  return useQuery<Workout[]>({
    queryKey: ['workouts', 'list', session?.user.id],
    queryFn: ({ signal }) => apiClient.get<Workout[]>('/workouts', { signal }),
    enabled: !!session,
  });
}

export function useWorkout(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Workout>({
    queryKey: ['workouts', 'detail', session?.user.id, id],
    queryFn: ({ signal }) =>
      apiClient.get<Workout>(`/workouts/${id}`, { signal }),
    enabled: !!session && !!id,
  });
}
