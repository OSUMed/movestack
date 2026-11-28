import { haptics } from '@/lib/haptics';
import { useAuthStore } from '@/stores/authStore';
import {
  EMPTY_SPOTLIGHT,
  spotlight,
  useSpotlightStore,
} from '@/stores/spotlightStore';

/** The signed-in account's Spotlight: the collections and exercises
 * Analytics narrows to when its Spotlight tab is on. */
export function useSpotlight() {
  const user = useAuthStore((s) => s.session?.user.id) ?? '';
  const selection = useSpotlightStore((s) => s.byUser[user] ?? EMPTY_SPOTLIGHT);
  const write = (next: typeof selection) =>
    useSpotlightStore.getState().setSelection(user, next);

  return {
    selection,
    isEmpty:
      selection.exercises.length === 0 && selection.collections.length === 0,
    hasExercise: (id: string) => selection.exercises.includes(id),
    hasCollection: (id: string) => selection.collections.includes(id),
    toggleExercise: (id: string) => {
      haptics.tick();
      write(spotlight.toggleExercise(selection, id));
    },
    toggleCollection: (id: string) => {
      haptics.tick();
      write(spotlight.toggleCollection(selection, id));
    },
    /** Every exercise this selection resolves to, given the exercises on
     * screen and how to find each one's collections. */
    resolveExercises: (
      exerciseIds: readonly string[],
      collectionsOf: (exerciseId: string) => readonly string[],
    ) => spotlight.resolve(selection, exerciseIds, collectionsOf),
  };
}
