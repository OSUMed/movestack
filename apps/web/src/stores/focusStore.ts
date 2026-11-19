import { create } from 'zustand';

interface FocusExerciseState {
  /** Accumulated practice time for this exercise during the current
   * session, committed whenever the user navigates away from it. */
  elapsedMs: number;
  completed: boolean;
  skipped: boolean;
}

interface FocusState {
  /** Stable exercise IDs, order preserved - resolved against existing
   * exercise data rather than duplicating it here. Temporary, client-only:
   * no persistence beyond the tab. */
  basketIds: string[];
  sessionActive: boolean;
  /** Snapshot of the basket order taken when the session started, so
   * editing the basket mid-session (not currently exposed in the UI)
   * wouldn't reshuffle an active session. */
  sessionIds: string[];
  currentIndex: number;
  perExercise: Record<string, FocusExerciseState>;

  addToBasket: (id: string) => void;
  removeFromBasket: (id: string) => void;
  moveInBasket: (id: string, direction: -1 | 1) => void;
  clearBasket: () => void;

  startSession: () => void;
  endSession: () => void;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  markCompleted: (id: string) => void;
  markSkipped: (id: string) => void;
  addElapsed: (id: string, ms: number) => void;
}

function emptyExerciseState(): FocusExerciseState {
  return { elapsedMs: 0, completed: false, skipped: false };
}

export const useFocusStore = create<FocusState>((set, get) => ({
  basketIds: [],
  sessionActive: false,
  sessionIds: [],
  currentIndex: 0,
  perExercise: {},

  addToBasket: (id) =>
    set((s) =>
      s.basketIds.includes(id) ? s : { basketIds: [...s.basketIds, id] },
    ),

  removeFromBasket: (id) =>
    set((s) => ({ basketIds: s.basketIds.filter((x) => x !== id) })),

  moveInBasket: (id, direction) =>
    set((s) => {
      const idx = s.basketIds.indexOf(id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= s.basketIds.length) return s;
      const next = [...s.basketIds];
      const [moved] = next.splice(idx, 1);
      next.splice(nextIdx, 0, moved);
      return { basketIds: next };
    }),

  clearBasket: () => set({ basketIds: [] }),

  startSession: () =>
    set((s) => ({
      sessionActive: true,
      sessionIds: s.basketIds,
      currentIndex: 0,
      perExercise: Object.fromEntries(
        s.basketIds.map((id) => [id, emptyExerciseState()]),
      ),
    })),

  endSession: () =>
    set({ sessionActive: false, sessionIds: [], currentIndex: 0 }),

  goTo: (index) =>
    set((s) => ({
      currentIndex: Math.max(0, Math.min(index, s.sessionIds.length - 1)),
    })),

  next: () => get().goTo(get().currentIndex + 1),
  prev: () => get().goTo(get().currentIndex - 1),

  markCompleted: (id) =>
    set((s) => ({
      perExercise: {
        ...s.perExercise,
        [id]: {
          ...(s.perExercise[id] ?? emptyExerciseState()),
          completed: true,
          skipped: false,
        },
      },
    })),

  markSkipped: (id) =>
    set((s) => ({
      perExercise: {
        ...s.perExercise,
        [id]: {
          ...(s.perExercise[id] ?? emptyExerciseState()),
          skipped: true,
        },
      },
    })),

  addElapsed: (id, ms) =>
    set((s) => ({
      perExercise: {
        ...s.perExercise,
        [id]: {
          ...(s.perExercise[id] ?? emptyExerciseState()),
          elapsedMs: (s.perExercise[id]?.elapsedMs ?? 0) + ms,
        },
      },
    })),
}));
