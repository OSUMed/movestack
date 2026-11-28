import { useEffect, useState } from 'react';
import * as t from '@/lib/timer';

/** The focus timer for one exercise. Re-renders about four times a second
 * while running (enough for a seconds display), not every frame. */
export function useTimer(mode: t.TimerMode, durationMs: number) {
  const [state, setState] = useState<t.TimerState>(t.idleTimer);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (state.status !== 'running') return;
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      setState((s) => t.settle(s, at, mode, durationMs));
    }, 250);
    return () => clearInterval(id);
  }, [state.status, mode, durationMs]);

  return {
    status: state.status,
    elapsedMs: t.elapsedMs(state, now),
    remainingMs: t.remainingMs(state, now, durationMs),
    start: () => {
      const at = Date.now();
      setNow(at);
      setState((s) => t.start(s, at));
    },
    pause: () => {
      const at = Date.now();
      setNow(at);
      setState((s) => t.pause(s, at));
    },
    reset: () => {
      setNow(Date.now());
      setState(t.idleTimer());
    },
    addMs: (ms: number) => {
      const at = Date.now();
      setNow(at);
      setState((s) => t.addTime(s, at, ms));
    },
    /** The elapsed time right now, for committing when leaving an exercise. */
    elapsedNow: () => t.elapsedMs(state, Date.now()),
  };
}
