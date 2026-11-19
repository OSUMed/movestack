import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { Workout } from '@/lib/types';

export interface WorkoutInput {
  name: string;
  description?: string | null;
}

export interface WorkoutExerciseInput {
  exerciseId: string;
  position?: number;
  sets?: number | null;
  reps?: number | null;
  durationSeconds?: number | null;
  restSeconds?: number | null;
}

export function useWorkouts() {
  const session = useAuthStore((s) => s.session);
  return useQuery<Workout[]>({
    queryKey: ['workouts', 'list', session?.user.id],
    queryFn: () => apiClient.get<Workout[]>('/workouts'),
    enabled: !!session,
  });
}

export function useWorkout(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Workout>({
    queryKey: ['workouts', 'detail', session?.user.id, id],
    queryFn: () => apiClient.get<Workout>(`/workouts/${id}`),
    enabled: !!session && !!id,
  });
}

function useInvalidateWorkouts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['workouts'] });
}

export function useCreateWorkout() {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: (input: WorkoutInput) =>
      apiClient.post<Workout>('/workouts', input),
    onSuccess: invalidate,
  });
}

export function useUpdateWorkout(id: string) {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: (input: Partial<WorkoutInput>) =>
      apiClient.patch<Workout>(`/workouts/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteWorkout() {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/workouts/${id}`),
    onSuccess: invalidate,
  });
}

export function useAddWorkoutExercise(workoutId: string) {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: (input: WorkoutExerciseInput) =>
      apiClient.post(`/workouts/${workoutId}/exercises`, input),
    onSuccess: invalidate,
  });
}

export function useUpdateWorkoutExercise(workoutId: string) {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: ({
      workoutExerciseId,
      ...input
    }: Partial<WorkoutExerciseInput> & { workoutExerciseId: string }) =>
      apiClient.patch(
        `/workouts/${workoutId}/exercises/${workoutExerciseId}`,
        input,
      ),
    onSuccess: invalidate,
  });
}

export function useRemoveWorkoutExercise(workoutId: string) {
  const invalidate = useInvalidateWorkouts();
  return useMutation({
    mutationFn: (workoutExerciseId: string) =>
      apiClient.delete(`/workouts/${workoutId}/exercises/${workoutExerciseId}`),
    onSuccess: invalidate,
  });
}
