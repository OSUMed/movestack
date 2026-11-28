import { useEffect, useState } from 'react';
import { nowMs } from '@/lib/clock';
import { elapsedMs, remainingMs } from '@/lib/timer';
import { defaultTimer, useFocusSessionStore } from '@/stores/focusSessionStore';

/** The active exercise's timer, as numbers to show. Re-renders about four
 * times a second while running, and lets the store finish a countdown that
 * ran out (also on returning from the background or a locked phone, since
 * all of it is measured from the clock). */
export function useSessionTimer(id: string | null) {
  const entry = useFocusSessionStore((s) => (id ? s.timers[id] : undefined));
  const timer = entry ?? defaultTimer();
  const [now, setNow] = useState(nowMs);
  const status = timer.state.status;

  useEffect(() => {
    if (status !== 'running' || !id) return;
    const tick = () => {
      const at = nowMs();
      setNow(at);
      useFocusSessionStore.getState().settle(id, at);
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [status, id]);

  return {
    ...timer,
    status,
    // Only a running timer depends on the clock.
    elapsedMs: elapsedMs(timer.state, now),
    remainingMs: remainingMs(timer.state, now, timer.durationMs),
  };
}
