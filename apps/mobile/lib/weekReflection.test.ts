import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildWeek,
  weekdayIndex,
  weeklyGoal,
  weekStartOf,
  type WeekExercise,
} from './weekReflection';

const ex = (
  target: number,
  weekCount: number,
  today: number,
  weekDays?: string[],
): WeekExercise => ({
  targetPerWeek: target,
  weekCount,
  todayLogs: Array.from({ length: today }, () => ({})),
  weekDays,
});

describe('week dates', () => {
  it('starts the week on Monday, like the API', () => {
    // Fri 27 Nov 2026
    expect(weekStartOf('2026-11-27')).toBe('2026-11-23');
    expect(weekStartOf('2026-11-23')).toBe('2026-11-23');
    // Sunday belongs to the week that began the Monday before.
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23');
    expect(weekdayIndex('2026-11-29')).toBe(6);
  });

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
  });
});

describe('buildWeek', () => {
  it('marks earlier practice, today, quiet days and days ahead', () => {
    const week = buildWeek('2026-11-26', [
      ex(3, 3, 1, ['2026-11-23', '2026-11-25', '2026-11-26']),
    ]);
    expect(week.map((d) => d.state)).toEqual([
      'done', // Mon
      'quiet', // Tue
      'done', // Wed
      'today', // Thu
      'ahead',
      'ahead',
      'ahead',
    ]);
    expect(week.map((d) => d.letter).join('')).toBe('MTWTFSS');
    expect(week.filter((d) => d.isToday)).toHaveLength(1);
  });

  it('keeps a no-practice today neutral, and still works without weekDays', () => {
    expect(buildWeek('2026-11-26', [ex(3, 0, 0)])[3].state).toBe('quiet');
    // An older API: today's logs alone light today.
    expect(buildWeek('2026-11-26', [ex(3, 1, 1)])[3].state).toBe('today');
  });
});

describe('weeklyGoal', () => {
  it('shows how today moved the planned practices, capped per exercise', () => {
    // A: 2 of 3 before, 3 of 3 after.  B: 0 of 2, 1 after.  C: over target.
    const goal = weeklyGoal([ex(3, 3, 1), ex(2, 1, 1), ex(2, 5, 1)]);
    expect(goal).toEqual({ total: 7, before: 2 + 0 + 2, after: 3 + 1 + 2 });
  });

  it('ignores exercises with no weekly target, and returns null if none', () => {
    expect(weeklyGoal([ex(0, 4, 1)])).toBeNull();
    expect(weeklyGoal([ex(0, 4, 1), ex(2, 1, 1)])?.total).toBe(2);
  });
});
