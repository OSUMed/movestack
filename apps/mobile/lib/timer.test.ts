import { describe, expect, it } from 'vitest';
import {
  addTime,
  elapsedMs,
  formatMs,
  idleTimer,
  pause,
  remainingMs,
  settle,
  start,
} from './timer';

describe('focus timer', () => {
  it('counts from wall-clock time and banks it on pause', () => {
    let t = start(idleTimer(), 1000);
    expect(elapsedMs(t, 4000)).toBe(3000);
    t = pause(t, 4000);
    expect(t.status).toBe('paused');
    // Paused time doesn't count.
    expect(elapsedMs(t, 99_000)).toBe(3000);
    t = start(t, 100_000);
    expect(elapsedMs(t, 102_000)).toBe(5000);
  });

  it('a backgrounded countdown is exact when the app comes back', () => {
    const t = start(idleTimer(), 0);
    // No ticks in between: an hour later it still knows.
    expect(remainingMs(t, 60_000, 5 * 60_000)).toBe(4 * 60_000);
  });

  it('settles a finished countdown exactly at its duration', () => {
    const t = start(idleTimer(), 0);
    expect(settle(t, 1000, 'countdown', 2000)).toBe(t);
    const done = settle(t, 5000, 'countdown', 2000);
    expect(done.status).toBe('completed');
    expect(elapsedMs(done, 9999)).toBe(2000);
    // Stopwatches never settle.
    expect(settle(t, 5000, 'stopwatch', 2000)).toBe(t);
  });

  it('adds time to a finished countdown and keeps it paused, ready to resume', () => {
    const done = {
      status: 'completed' as const,
      baseMs: 120_000,
      startedAt: null,
    };
    const more = addTime(done, 0, 120_000);
    expect(more.status).toBe('paused');
    expect(remainingMs(more, 0, 120_000)).toBe(120_000);
  });

  it('formats minutes and seconds', () => {
    expect(formatMs(0)).toBe('00:00');
    expect(formatMs(247_900)).toBe('04:07');
    expect(formatMs(-5)).toBe('00:00');
  });
});
