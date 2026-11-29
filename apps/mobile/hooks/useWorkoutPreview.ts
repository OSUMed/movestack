import { useRouter } from 'expo-router';

/** Opens the workout preview sheet (app/workout-preview.tsx) for any
 * workout id - the one entry point Today, Foundations and, later, Plan or a
 * workouts library can share. */
export function useWorkoutPreview() {
  const router = useRouter();
  return {
    open: (workoutId: string) =>
      router.push({ pathname: '/workout-preview', params: { id: workoutId } }),
  };
}
