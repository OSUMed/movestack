import { useRouter } from 'expo-router';

/** Opens the exercise preview sheet (app/exercise-preview.tsx) - the
 * exercise counterpart of useWorkoutPreview. */
export function useExercisePreview() {
  const router = useRouter();
  return {
    open: (exerciseId: string) =>
      router.push({
        pathname: '/exercise-preview',
        params: { id: exerciseId },
      }),
  };
}
