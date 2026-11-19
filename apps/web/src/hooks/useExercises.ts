import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type {
  Exercise,
  ExerciseMedia,
  ExerciseMetadata,
  Visibility,
} from '@/lib/types';

export interface ExerciseInput {
  priority?: number;
  targetPerWeek?: number;
  frequency?: string | null;
  name: string;
  description?: string | null;
  notes?: string | null;
  visibility?: Visibility;
  metadata?: ExerciseMetadata;
}

export type ExerciseStatus = 'active' | 'sleeping' | 'all';

/** `status` defaults to 'active' server-side - sleeping exercises stay out
 * of the default library, Today suggestions, and new Focus Basket picks
 * without every caller having to remember to ask for that. Only Edit
 * Exercises (which needs to manage sleeping ones) passes a different value. */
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
    queryFn: () => apiClient.get<Exercise[]>(`/exercises${query}`),
    enabled: !!session,
  });
}

export function useExercise(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Exercise>({
    queryKey: ['exercises', 'detail', session?.user.id, id],
    queryFn: () => apiClient.get<Exercise>(`/exercises/${id}`),
    enabled: !!session && !!id,
  });
}

function useInvalidateExercises() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['exercises'] });
}

export function useCreateExercise() {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (input: ExerciseInput) =>
      apiClient.post<Exercise>('/exercises', input),
    onSuccess: invalidate,
  });
}

export function useUpdateExercise(id: string) {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (input: Partial<ExerciseInput>) =>
      apiClient.patch<Exercise>(`/exercises/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteExercise() {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/exercises/${id}`),
    onSuccess: invalidate,
  });
}

export function useAddExerciseMedia(exerciseId: string) {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (input: { provider: string; url: string; title?: string }) =>
      apiClient.post<ExerciseMedia>(`/exercises/${exerciseId}/media`, input),
    onSuccess: invalidate,
  });
}

export function useRemoveExerciseMedia(exerciseId: string) {
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (mediaId: string) =>
      apiClient.delete(`/exercises/${exerciseId}/media/${mediaId}`),
    onSuccess: invalidate,
  });
}
