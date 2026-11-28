/**
 * The focus timer's arithmetic, kept pure so it can be tested. Like the web
 * timer (apps/web/src/hooks/useTimer.ts) it counts from wall-clock
 * timestamps, never by subtracting ticks, so backgrounding the app can't
 * make it drift; only how often the screen updates changes.
 */
export type TimerMode = 'stopwatch' | 'countdown';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface TimerState {
  status: TimerStatus;
  /** Time banked from earlier runs. */
  baseMs: number;
  /** When the current run started, while running. */
  startedAt: number | null;
}

export const idleTimer = (): TimerState => ({
  status: 'idle',
  baseMs: 0,
  startedAt: null,
});

export function elapsedMs(t: TimerState, now: number) {
  return (
    t.baseMs +
    (t.status === 'running' && t.startedAt != null ? now - t.startedAt : 0)
  );
}

export function remainingMs(t: TimerState, now: number, durationMs: number) {
  return Math.max(0, durationMs - elapsedMs(t, now));
}

export const start = (t: TimerState, now: number): TimerState => ({
  ...t,
  status: 'running',
  startedAt: now,
});

export const pause = (t: TimerState, now: number): TimerState =>
  t.status === 'running'
    ? { status: 'paused', baseMs: elapsedMs(t, now), startedAt: null }
    : t;

/** A countdown that has run out: bank the time and stop. */
export function settle(
  t: TimerState,
  now: number,
  mode: TimerMode,
  durationMs: number,
): TimerState {
  if (mode !== 'countdown' || t.status !== 'running') return t;
  if (remainingMs(t, now, durationMs) > 0) return t;
  return { status: 'completed', baseMs: durationMs, startedAt: null };
}

/** Countdown only: give back some time, keeping what has elapsed. */
export function addTime(t: TimerState, now: number, ms: number): TimerState {
  const banked = Math.max(0, elapsedMs(t, now) - ms);
  return t.status === 'running'
    ? { status: 'running', baseMs: banked, startedAt: now }
    : {
        status: t.status === 'completed' ? 'paused' : t.status,
        baseMs: banked,
        startedAt: null,
      };
}

/** "04:07" */
export function formatMs(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
