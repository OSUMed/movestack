import { create } from 'zustand';

interface ExerciseProgress {
  /** Time spent on it this session, committed when moving away from it. */
  elapsedMs: number;
  completed: boolean;
  skipped: boolean;
}

/**
 * A focus session in progress: a snapshot of the basket's order, where you
 * are in it, and how each exercise went. The same model as the web's
 * focusStore session; kept in memory for the session itself.
 */
interface FocusSessionState {
  active: boolean;
  ids: string[];
  index: number;
  progress: Record<string, ExerciseProgress>;
  begin: (ids: string[]) => void;
  end: () => void;
  goTo: (index: number) => void;
  markCompleted: (id: string) => void;
  markSkipped: (id: string) => void;
  addElapsed: (id: string, ms: number) => void;
}

const empty = (): ExerciseProgress => ({
  elapsedMs: 0,
  completed: false,
  skipped: false,
});

export const useFocusSessionStore = create<FocusSessionState>((set) => ({
  active: false,
  ids: [],
  index: 0,
  progress: {},
  begin: (ids) =>
    set({
      active: true,
      ids: [...ids],
      index: 0,
      progress: Object.fromEntries(ids.map((id) => [id, empty()])),
    }),
  end: () => set({ active: false, ids: [], index: 0, progress: {} }),
  goTo: (index) =>
    set((s) => ({ index: Math.max(0, Math.min(index, s.ids.length - 1)) })),
  markCompleted: (id) =>
    set((s) => ({
      progress: {
        ...s.progress,
        [id]: {
          ...(s.progress[id] ?? empty()),
          completed: true,
          skipped: false,
        },
      },
    })),
  markSkipped: (id) =>
    set((s) => ({
      progress: {
        ...s.progress,
        [id]: { ...(s.progress[id] ?? empty()), skipped: true },
      },
    })),
  addElapsed: (id, ms) =>
    set((s) => ({
      progress: {
        ...s.progress,
        [id]: {
          ...(s.progress[id] ?? empty()),
          elapsedMs: (s.progress[id]?.elapsedMs ?? 0) + ms,
        },
      },
    })),
}));
