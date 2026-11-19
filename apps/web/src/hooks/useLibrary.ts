import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';

// Minimal shapes - just what this basic read-only view renders.
export interface Exercise {
  id: string;
  name: string;
  description: string | null;
  visibility: string;
}
export interface Collection {
  id: string;
  name: string;
  description: string | null;
}
export interface Workout {
  id: string;
  name: string;
  description: string | null;
}

function useOwnList<T>(key: string, path: string) {
  const session = useAuthStore((s) => s.session);
  return useQuery<T[]>({
    queryKey: [key],
    queryFn: () => apiClient.get<T[]>(path),
    enabled: !!session,
  });
}

export const useExercises = () =>
  useOwnList<Exercise>('exercises', '/exercises');
export const useCollections = () =>
  useOwnList<Collection>('collections', '/collections');
export const useWorkouts = () => useOwnList<Workout>('workouts', '/workouts');
