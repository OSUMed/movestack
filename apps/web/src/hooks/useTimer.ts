import { useCallback, useEffect, useState } from 'react';

export type TimerMode = 'stopwatch' | 'countdown';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

/** A timer driven by wall-clock timestamps rather than a naive "subtract one
 * tick" counter, so it can't drift when a tab is backgrounded or
 * requestAnimationFrame gets throttled - only the on-screen update rate
 * degrades, never the accuracy of the underlying elapsed/remaining time.
 * Everything read during render is plain state (never a ref), so this plays
 * well with the stricter "no ref reads during render" lint rule. */
export function useTimer(mode: TimerMode, durationMs = 0) {
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [now, setNow] = useState(() => Date.now());
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [baseElapsedMs, setBaseElapsedMs] = useState(0);

  useEffect(() => {
    if (status !== 'running') return;
    let frame: number;
    function loop() {
      setNow(Date.now());
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [status]);

  const elapsedMs =
    baseElapsedMs +
    (status === 'running' && runStartedAt != null ? now - runStartedAt : 0);

  const remainingMs =
    mode === 'countdown' ? Math.max(0, durationMs - elapsedMs) : 0;

  // Countdown reaching zero while running flips to "completed" automatically.
  // Commits the running delta into baseElapsedMs first (same as pause does)
  // - otherwise elapsedMs would snap backward the instant status stops being
  // "running", since that's the only state that adds the live delta on top
  // of the accumulated baseline.
  useEffect(() => {
    if (mode === 'countdown' && status === 'running' && remainingMs <= 0) {
      setBaseElapsedMs(
        (b) => b + (runStartedAt != null ? now - runStartedAt : 0),
      );
      setRunStartedAt(null);
      setStatus('completed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, status, remainingMs]);

  const start = useCallback(() => {
    const t = Date.now();
    setRunStartedAt(t);
    setNow(t);
    setStatus('running');
  }, []);

  const pause = useCallback(() => {
    setBaseElapsedMs(
      (b) => b + (runStartedAt != null ? Date.now() - runStartedAt : 0),
    );
    setRunStartedAt(null);
    setStatus((s) => (s === 'running' ? 'paused' : s));
  }, [runStartedAt]);

  const resume = useCallback(() => {
    const t = Date.now();
    setRunStartedAt(t);
    setNow(t);
    setStatus('running');
  }, []);

  const reset = useCallback(() => {
    setBaseElapsedMs(0);
    setRunStartedAt(null);
    setNow(Date.now());
    setStatus('idle');
  }, []);

  /** Countdown only: extend the target duration (e.g. "Add Time") without
   * losing what's already elapsed. */
  const addMs = useCallback((ms: number) => {
    setBaseElapsedMs((b) => Math.max(0, b - ms));
    setStatus((s) => (s === 'completed' ? 'paused' : s));
  }, []);

  return {
    status,
    elapsedMs,
    remainingMs,
    start,
    pause,
    resume,
    reset,
    addMs,
  };
}
