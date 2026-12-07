import { describe, expect, it } from 'vitest';
import {
  dayCopy,
  dayLabel,
  eveningSummary,
  resetHourLabel,
  weekGoals,
  weeklyGoal,
  type WeekExercise,
} from './day';
import type { CollectionProgress } from './types';

const ex = (over: Partial<WeekExercise>): WeekExercise => ({
  targetPerWeek: 0,
  weekCount: 0,
  todayLogs: [],
  ...over,
});

const collection = (over: Partial<CollectionProgress>): CollectionProgress => ({
  id: 'c1',
  name: 'Hips',
  weeklyTarget: 3,
  priority: 3,
  sleeping: false,
  foundationKey: null,
  exerciseIds: [],
  weekDays: [],
  practicedToday: false,
  lastPracticed: null,
  ...over,
});

describe('weekGoals', () => {
  it('drops the goal of sleeping exercises and sleeping or untargeted collections', () => {
    const goals = weekGoals(
      [
        { exerciseId: 'a', targetPerWeek: 2, weekCount: 1, todayLogs: [] },
        {
          exerciseId: 'b',
          targetPerWeek: 3,
          weekCount: 0,
          todayLogs: [],
          sleeping: true,
        },
      ],
      [
        collection({
          id: 'awake',
          weekDays: ['2026-12-07'],
          practicedToday: true,
        }),
        collection({ id: 'asleep', sleeping: true }),
        collection({ id: 'none', weeklyTarget: 0 }),
      ],
      new Map([['a', 'Squat']]),
    );
    expect(goals.map((g) => [g.id, g.name, g.targetPerWeek])).toEqual([
      ['a', 'Squat', 2],
      ['b', undefined, 0],
      ['collection:awake', 'Hips', 3],
    ]);
    // A collection's week counts practice days, and today is one entry.
    expect(goals[2]).toMatchObject({ weekCount: 1, todayLogs: [true] });
  });
});

describe('weeklyGoal', () => {
  it('is null when nothing has a weekly target', () => {
    expect(weeklyGoal([ex({})])).toBeNull();
  });

  it('caps each target and splits before and after today', () => {
    expect(
      weeklyGoal([
        ex({ targetPerWeek: 2, weekCount: 3, todayLogs: [1] }),
        ex({ targetPerWeek: 3, weekCount: 1, todayLogs: [1] }),
      ]),
    ).toEqual({ total: 5, before: 2, after: 3 });
  });
});

describe('eveningSummary', () => {
  it('says only "Day complete." on a rest day', () => {
    expect(eveningSummary([ex({ targetPerWeek: 2 })])).toEqual({
      headline: 'Day complete.',
      insight: null,
      milestone: false,
    });
  });

  it('names a goal reached today as a milestone', () => {
    const summary = eveningSummary([
      ex({ name: 'Squat', targetPerWeek: 2, weekCount: 2, todayLogs: [1] }),
    ]);
    expect(summary.insight).toBe('Squat — weekly goal reached.');
    expect(summary.milestone).toBe(true);
  });

  it('reports the remaining sessions of an open goal', () => {
    expect(
      eveningSummary([
        ex({ name: 'Squat', targetPerWeek: 3, weekCount: 2, todayLogs: [1] }),
      ]).insight,
    ).toBe('Squat — one session remaining.');
  });
});

describe('dayCopy', () => {
  const summary = {
    headline: 'Day complete.',
    insight: 'Nice.',
    milestone: false,
  };

  it('greets before the day starts', () => {
    expect(
      dayCopy({
        status: 'not_started',
        count: 0,
        firstUpName: undefined,
        greeting: 'Good morning',
        summary,
      }),
    ).toEqual({
      title: 'Good morning.',
      subtitle: 'Start your day when you’re ready.',
    });
  });

  it('shows what is up next while active, then all done', () => {
    const base = { status: 'active' as const, greeting: 'x', summary };
    expect(dayCopy({ ...base, count: 2, firstUpName: 'Squat' }).subtitle).toBe(
      'Up next: Squat',
    );
    expect(
      dayCopy({ ...base, count: 2, firstUpName: undefined }).subtitle,
    ).toBe('All exercises completed.');
  });

  it('uses the evening summary once the day is complete', () => {
    expect(
      dayCopy({
        status: 'completed',
        count: 1,
        firstUpName: undefined,
        greeting: 'x',
        summary,
      }),
    ).toEqual({ title: 'Day complete.', subtitle: 'Nice.' });
  });
});

describe('labels', () => {
  it('formats the reset hour', () => {
    expect([0, 4, 12, 15].map(resetHourLabel)).toEqual([
      'Midnight',
      '4 AM',
      'Noon',
      '3 PM',
    ]);
  });

  it('formats the behavioral date without shifting the day', () => {
    expect(dayLabel('2026-12-07')).toMatch(/MONDAY.*DECEMBER.*7/);
  });
});
