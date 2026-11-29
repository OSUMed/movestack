import { describe, expect, it } from 'vitest';
import { describeCollection, describeExercise } from './analyticsPresentation';
import type { AnalyticsCollection, AnalyticsExercise } from './library';

const collection = (over: Partial<AnalyticsCollection> = {}) =>
  ({
    id: 'c1',
    name: 'Core',
    score: 80,
    previousScore: 74,
    deltaPp: 6,
    exerciseCount: 3,
    practices: 4,
    target: 5,
    ...over,
  }) as AnalyticsCollection;

const exercise = (over: Partial<AnalyticsExercise> = {}) =>
  ({
    exerciseId: 'e1',
    name: 'Bird Dog',
    priority: 3,
    frequency: 'weekly',
    sleeping: false,
    current: 2,
    expected: 3,
    previous: 2,
    delta: 0,
    pace: 'behind',
    goalFulfillment: null,
    previousGoalFulfillment: null,
    insufficientHistory: false,
    ...over,
  }) as AnalyticsExercise;

describe('describeCollection', () => {
  it('reports a scored collection with its comparison and count', () => {
    const d = describeCollection(collection(), 14);
    expect(d.scored).toBe(true);
    expect(d.value).toBe('80%');
    expect(d.count).toBe('3 exercises');
  });

  it('reports a collection without a goal by its activity, not a hidden default', () => {
    const d = describeCollection(
      collection({ score: null, weeklyTarget: 0, activeDays: 3 }),
      14,
    );
    expect(d.scored).toBe(false);
    expect(d.value).toBe('—');
    expect(d.lines).toEqual(['No weekly target', 'Active 3 days']);
  });

  it('reports a goal as days against the expectation', () => {
    const d = describeCollection(
      collection({ score: 50, weeklyTarget: 1, expected: 2, activeDays: 1 }),
      14,
    );
    expect(d.lines[0]).toBe('1 of 2 days');
  });

  it('says a sleeping collection is sleeping', () => {
    const d = describeCollection(
      collection({ score: null, sleeping: true, weeklyTarget: 1 }),
      14,
    );
    expect(d.lines[0]).toBe('Sleeping');
  });
});

describe('describeExercise', () => {
  it('reports practice days against expected, and the change', () => {
    const d = describeExercise(exercise({ delta: 1 }));
    expect(d.meta).toBe('2 of 3 practice days · Up 1 from before');
    expect(d.percent).toBeCloseTo((2 / 3) * 100);
  });

  it('falls back to a plain count with no target', () => {
    const d = describeExercise(
      exercise({ pace: 'no_target', expected: 0, current: 5 }),
    );
    expect(d.meta).toBe('5 practice days');
    expect(d.percent).toBe(0);
  });

  it('shows New instead of a delta with insufficient history', () => {
    const d = describeExercise(exercise({ insufficientHistory: true }));
    expect(d.meta).toContain('New');
  });
});
