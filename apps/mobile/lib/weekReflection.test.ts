import { describe, expect, it } from 'vitest';
import { weeklyGoal, type WeekExercise } from './weekReflection';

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
