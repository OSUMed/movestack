import { describe, expect, it } from 'vitest';
import { eveningSummary } from './eveningSummary';
import type { WeekExercise } from './weekReflection';

const ex = (
  name: string,
  target: number,
  weekCount: number,
  today: number,
  weekDays?: string[],
): WeekExercise => ({
  name,
  targetPerWeek: target,
  weekCount,
  todayLogs: Array.from({ length: today }, () => ({})),
  weekDays,
});

describe('eveningSummary', () => {
  it('names an exercise whose weekly target was reached today', () => {
    // 2 of 3 before today, 3 of 3 after one log today.
    const s = eveningSummary([
      ex('Shoulder CARs', 3, 3, 1),
      ex('Cat-cow', 2, 0, 0),
    ]);
    expect(s.insight).toBe('Shoulder CARs reached its weekly goal.');
    expect(s.milestone).toBe(true);
  });

  it('counts several targets reached today', () => {
    const s = eveningSummary([
      ex('A', 3, 3, 1),
      ex('B', 2, 2, 1),
      ex('C', 5, 1, 1),
    ]);
    expect(s.insight).toBe('2 weekly goals reached today.');
  });

  it('calls out a fully completed week plan only on the day it completes', () => {
    expect(eveningSummary([ex('A', 3, 3, 1), ex('B', 2, 2, 1)]).insight).toBe(
      'Your weekly practice is complete.',
    );
    // Everything was already met yesterday: nothing new to celebrate.
    const again = eveningSummary([ex('A', 3, 4, 1), ex('B', 2, 2, 0)]);
    expect(again.milestone).toBe(false);
    expect(again.insight).not.toMatch(/goal is complete|reached/);
  });

  it('does not re-celebrate a target that was already met before today', () => {
    const s = eveningSummary([ex('A', 5, 6, 1)]);
    expect(s.milestone).toBe(false);
    expect(s.insight).toBe('You moved on 1 exercise today.');
  });

  it('states progress toward an open goal for the furthest-along exercise', () => {
    const s = eveningSummary([ex('Deadbugs', 4, 2, 1), ex('Cat-cow', 5, 1, 1)]);
    expect(s.insight).toBe('Deadbugs is halfway to its weekly goal.');
    expect(eveningSummary([ex('Deadbugs', 5, 2, 1)]).insight).toBe(
      'Deadbugs: 2 of 5 this week.',
    );
    expect(eveningSummary([ex('Deadbugs', 3, 2, 1)]).insight).toBe(
      'Deadbugs is one practice from its weekly goal.',
    );
  });

  it('says halfway only when it is exactly halfway', () => {
    expect(eveningSummary([ex('Cat-cow', 2, 1, 1)]).insight).toBe(
      'Cat-cow is halfway to its weekly goal.',
    );
    expect(eveningSummary([ex('Cat-cow', 3, 1, 1)]).insight).toBe(
      'Cat-cow: 1 of 3 this week.',
    );
  });

  it('uses consistency across days when no goal is in play', () => {
    const days = ['2026-11-23', '2026-11-25', '2026-11-27'];
    const s = eveningSummary([ex('Free move', 0, 3, 1, days)]);
    expect(s.insight).toBe("That's your third practice day this week.");
  });

  it('falls back to a warm acknowledgment', () => {
    const s = eveningSummary([ex('A', 0, 1, 1), ex('B', 0, 1, 1)]);
    expect(s.insight).toBe('You moved on 2 exercises today.');
  });

  it('keeps a rest day warm and neutral, with no insight to measure it by', () => {
    const s = eveningSummary([ex('A', 3, 1, 0)]);
    expect(s.headline).toBe('Rest well.');
    expect(s.detail).toBe('Tomorrow is a fresh start.');
    expect(s.insight).toBeNull();
    expect(s.milestone).toBe(false);
    expect(eveningSummary([]).insight).toBeNull();
  });

  it('never uses guilt or failure language', () => {
    const all = [
      eveningSummary([]),
      eveningSummary([ex('A', 3, 1, 0)]),
      eveningSummary([ex('A', 3, 2, 1)]),
    ]
      .map((s) => `${s.headline} ${s.detail} ${s.insight ?? ''}`)
      .join(' ');
    expect(all).not.toMatch(/miss|behind|streak|fail|only|unfinished|should/i);
  });
});
