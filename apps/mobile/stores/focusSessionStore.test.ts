import { describe, expect, it } from 'vitest';
import { elapsedMs } from '@/lib/timer';
import {
  DEFAULT_COUNTDOWN_MS,
  useFocusSessionStore,
} from './focusSessionStore';

const store = () => useFocusSessionStore.getState();

describe('focus session', () => {
  it('runs one timer at a time and keeps each exercise’s time when switching', () => {
    store().begin('a');
    store().start('a', 0);
    store().select('b', 30_000);
    expect(store().activeId).toBe('b');
    expect(store().timers.a.state.status).toBe('paused');
    expect(elapsedMs(store().timers.a.state, 999_999)).toBe(30_000);
    store().start('b', 40_000);
    store().start('a', 50_000);
    // Starting a pauses b.
    expect(store().timers.b.state.status).toBe('paused');
    expect(elapsedMs(store().timers.a.state, 60_000)).toBe(40_000);
  });

  it('finishes a countdown once, at zero, and never advances by itself', () => {
    store().begin('a');
    store().start('a', 0);
    const before = store().finishes;
    store().settle('a', DEFAULT_COUNTDOWN_MS - 1);
    expect(store().timers.a.state.status).toBe('running');
    store().settle('a', DEFAULT_COUNTDOWN_MS + 5);
    store().settle('a', DEFAULT_COUNTDOWN_MS + 500);
    expect(store().timers.a.state.status).toBe('completed');
    expect(store().finishes).toBe(before + 1);
    expect(store().activeId).toBe('a');
  });

  it('adds a minute to a finished countdown and waits, paused', () => {
    store().begin('a');
    store().start('a', 0);
    store().settle('a', DEFAULT_COUNTDOWN_MS + 10);
    store().adjust('a', 60_000, DEFAULT_COUNTDOWN_MS + 10);
    expect(store().timers.a.state.status).toBe('paused');
    expect(store().timers.a.durationMs).toBe(DEFAULT_COUNTDOWN_MS + 60_000);
  });

  it('never sets a countdown below one minute', () => {
    store().begin('a');
    store().adjust('a', -10 * 60_000, 0);
    expect(store().timers.a.durationMs).toBe(60_000);
  });

  it('pauses everything when reference material opens', () => {
    store().begin('a');
    store().start('a', 0);
    store().pauseAll(5000);
    expect(store().timers.a.state.status).toBe('paused');
  });
});
