import { create } from 'zustand';
import * as t from '@/lib/timer';

export interface ExerciseTimer {
  state: t.TimerState;
  mode: t.TimerMode;
  durationMs: number;
}

export const DEFAULT_COUNTDOWN_MS = 2 * 60_000;
export const defaultTimer = (): ExerciseTimer => ({
  state: t.idleTimer(),
  mode: 'countdown',
  durationMs: DEFAULT_COUNTDOWN_MS,
});

/**
 * A focus session in progress. The queue itself is the Focus basket (so
 * reordering persists through the basket's own storage); this store holds
 * which exercise is active - by id, never by position - which ones are
 * done, and each exercise's own timer, so switching away pauses it and
 * coming back resumes exactly where it was. Only one timer runs at a time.
 */
interface FocusSessionState {
  active: boolean;
  activeId: string | null;
  completed: Record<string, boolean>;
  timers: Record<string, ExerciseTimer>;
  /** Increments once per countdown that runs out, to trigger feedback. */
  finishes: number;
  begin: (firstId: string | null) => void;
  end: () => void;
  /** Make another exercise active, pausing whatever was running. */
  select: (id: string, now: number) => void;
  markCompleted: (id: string) => void;
  start: (id: string, now: number) => void;
  pause: (id: string, now: number) => void;
  /** Pause any running timer (opening reference material). */
  pauseAll: (now: number) => void;
  reset: (id: string) => void;
  setMode: (id: string, mode: t.TimerMode) => void;
  /** Countdown +/-: a minute more or less, never below one minute. */
  adjust: (id: string, deltaMs: number, now: number) => void;
  /** Called while running: finish a countdown that has run out, once. */
  settle: (id: string, now: number) => void;
}

const timerOf = (s: FocusSessionState, id: string) =>
  s.timers[id] ?? defaultTimer();

function pauseRunning(timers: Record<string, ExerciseTimer>, now: number) {
  const next: Record<string, ExerciseTimer> = {};
  for (const [id, timer] of Object.entries(timers)) {
    next[id] =
      timer.state.status === 'running'
        ? { ...timer, state: t.pause(timer.state, now) }
        : timer;
  }
  return next;
}

export const useFocusSessionStore = create<FocusSessionState>((set) => ({
  active: false,
  activeId: null,
  completed: {},
  timers: {},
  finishes: 0,
  begin: (firstId) =>
    set({ active: true, activeId: firstId, completed: {}, timers: {} }),
  end: () => set({ active: false, activeId: null, completed: {}, timers: {} }),
  select: (id, now) =>
    set((s) =>
      s.activeId === id
        ? s
        : { activeId: id, timers: pauseRunning(s.timers, now) },
    ),
  markCompleted: (id) =>
    set((s) => ({ completed: { ...s.completed, [id]: true } })),
  start: (id, now) =>
    set((s) => {
      const timers = pauseRunning(s.timers, now);
      const timer = timerOf({ ...s, timers }, id);
      return {
        timers: {
          ...timers,
          [id]: { ...timer, state: t.start(timer.state, now) },
        },
      };
    }),
  pause: (id, now) =>
    set((s) => {
      const timer = timerOf(s, id);
      return {
        timers: {
          ...s.timers,
          [id]: { ...timer, state: t.pause(timer.state, now) },
        },
      };
    }),
  pauseAll: (now) => set((s) => ({ timers: pauseRunning(s.timers, now) })),
  reset: (id) =>
    set((s) => ({
      timers: {
        ...s.timers,
        [id]: { ...timerOf(s, id), state: t.idleTimer() },
      },
    })),
  setMode: (id, mode) =>
    set((s) => ({
      timers: {
        ...s.timers,
        [id]: { ...timerOf(s, id), mode, state: t.idleTimer() },
      },
    })),
  adjust: (id, deltaMs, now) =>
    set((s) => {
      const timer = timerOf(s, id);
      const elapsed = t.elapsedMs(timer.state, now);
      const durationMs = Math.max(
        60_000,
        Math.min(60 * 60_000, timer.durationMs + deltaMs),
      );
      // A finished countdown given more time waits, paused, to be resumed.
      const state: t.TimerState =
        timer.state.status === 'completed' && durationMs > elapsed
          ? { status: 'paused', baseMs: elapsed, startedAt: null }
          : timer.state;
      return { timers: { ...s.timers, [id]: { ...timer, durationMs, state } } };
    }),
  settle: (id, now) =>
    set((s) => {
      const timer = timerOf(s, id);
      const state = t.settle(timer.state, now, timer.mode, timer.durationMs);
      if (state === timer.state) return s;
      return {
        timers: { ...s.timers, [id]: { ...timer, state } },
        finishes: s.finishes + 1,
      };
    }),
}));
