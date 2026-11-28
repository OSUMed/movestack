import { describe, expect, it } from 'vitest';
import { eveningSummary } from './eveningSummary';

const week = (targetPerWeek: number, weekCount: number, today: number) => ({
  targetPerWeek,
  weekCount,
  todayLogs: Array.from({ length: today }, () => ({})),
});

describe('eveningSummary', () => {
  it('celebrates a weekly target reached today', () => {
    // 4 of 5 before today, 5 of 5 after one completion today.
    const result = eveningSummary([week(5, 5, 1)]);
    expect(result.headline).toBe("Look how far you've come");
    expect(result.detail).toBe('1 weekly target reached today.');
  });

  it('counts several targets reached today, pluralized', () => {
    const result = eveningSummary([
      week(3, 3, 1),
      week(2, 2, 1),
      week(5, 1, 1),
    ]);
    expect(result.detail).toBe('2 weekly targets reached today.');
  });

  it('does not re-celebrate a target that was already met before today', () => {
    // 5 of 5 already by yesterday; today's extra log adds nothing new.
    const result = eveningSummary([week(5, 6, 1)]);
    expect(result.headline).toBe('Every little movement counts');
  });

  it('reports incremental progress without inventing a milestone', () => {
    const result = eveningSummary([week(5, 2, 1), week(3, 1, 1)]);
    expect(result.headline).toBe('Every little movement counts');
    expect(result.detail).toBe('You moved on 2 exercises today.');
  });

  it('mentions targets met earlier in the week, once, without claiming them today', () => {
    const result = eveningSummary([week(5, 2, 1), week(2, 2, 0)]);
    expect(result.detail).toBe(
      'You moved on 1 exercise today. 1 weekly target met this week.',
    );
  });

  it('is kind on a day with no activity', () => {
    const result = eveningSummary([week(5, 1, 0), week(3, 0, 0)]);
    expect(result.headline).toBe('Tomorrow is a fresh start');
    expect(result.detail).toBe('Rest is part of the process.');
  });

  it('ignores exercises with no weekly target', () => {
    expect(eveningSummary([week(0, 4, 1)]).headline).toBe(
      'Every little movement counts',
    );
  });

  it('handles an empty library', () => {
    expect(eveningSummary([]).headline).toBe('Tomorrow is a fresh start');
  });
});
