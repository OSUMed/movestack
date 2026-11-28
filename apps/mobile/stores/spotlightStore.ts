import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** What a Spotlight singles out: exercises picked directly, and whole
 * collections (whose exercises count too, see `spotlight.resolve`). */
export interface SpotlightSelection {
  exercises: string[];
  collections: string[];
}

export const EMPTY_SPOTLIGHT: SpotlightSelection = {
  exercises: [],
  collections: [],
};

interface SpotlightState {
  byUser: Record<string, SpotlightSelection>;
  setSelection: (user: string, selection: SpotlightSelection) => void;
}

/**
 * Spotlight: which collections and exercises you currently want Analytics
 * to narrow to. A personal visibility preference only - it never touches
 * scheduling, frequency, priority or Sleep/Wake, and it changes nothing
 * about how analytics are calculated. Saved on this device, separately for
 * each signed-in account, the same way the Focus basket is.
 */
export const useSpotlightStore = create<SpotlightState>()(
  persist(
    (set) => ({
      byUser: {},
      setSelection: (user, selection) =>
        set((s) => ({ byUser: { ...s.byUser, [user]: selection } })),
    }),
    {
      name: 'movestack:spotlight',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/** Pure selection edits and resolution, kept apart so they can be tested
 * without the store. */
export const spotlight = {
  toggleExercise: (s: SpotlightSelection, id: string): SpotlightSelection => ({
    ...s,
    exercises: s.exercises.includes(id)
      ? s.exercises.filter((x) => x !== id)
      : [...s.exercises, id],
  }),
  toggleCollection: (
    s: SpotlightSelection,
    id: string,
  ): SpotlightSelection => ({
    ...s,
    collections: s.collections.includes(id)
      ? s.collections.filter((x) => x !== id)
      : [...s.collections, id],
  }),
  /**
   * Every exercise a selection resolves to: the exercises picked directly,
   * plus every exercise belonging to a spotlighted collection - an exercise
   * reached both ways, or through two spotlighted collections, counts once.
   */
  resolve: (
    s: SpotlightSelection,
    exerciseIds: readonly string[],
    collectionsOf: (exerciseId: string) => readonly string[],
  ): Set<string> => {
    const ids = new Set(s.exercises);
    if (s.collections.length > 0) {
      for (const id of exerciseIds) {
        if (collectionsOf(id).some((c) => s.collections.includes(c))) {
          ids.add(id);
        }
      }
    }
    return ids;
  },
};
