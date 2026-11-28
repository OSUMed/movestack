import { describe, expect, it } from 'vitest';
import { eveningSummary } from './eveningSummary';
import { fractionOf, tierFor } from './journeyGeometry';
import {
  JOURNEY_SCENARIOS,
  SAMPLE_TOTAL,
  doneAfter,
  scenarioById,
  scenarioWeek,
  weekForProgress,
} from './journeyScenarios';
import { weeklyGoal } from './weekReflection';

const NAMES = ['Shoulder CARs', 'Deadbugs', 'Hip 90/90 switches', 'Cat-cow'];

function run(id: string) {
  const sc = JOURNEY_SCENARIOS.find((s) => s.id === id)!;
  const counts = [0, 1, 2, 3].map((i) => (sc.done.includes(i) ? 1 : 0));
  const stats = scenarioWeek(sc, NAMES, counts);
  return { goal: weeklyGoal(stats), summary: eveningSummary(stats) };
}

describe('journey scenarios', () => {
  it.each([
    ['start', 0, 0, 10],
    ['early', 1, 2, 10],
    ['mid', 3, 4, 10],
    ['momentum', 6, 7, 10],
    ['final', 7, 8, 10],
    ['almost', 18, 19, 20],
    ['complete', 9, 10, 10],
    ['quiet', 3, 3, 10],
  ])('%s: %i before, %i after, of %i', (id, before, after, total) => {
    const { goal } = run(id);
    expect(goal).toEqual({ before, after, total });
  });

  it('covers every tier the design describes', () => {
    const tiers = ['early', 'mid', 'momentum', 'final', 'almost', 'complete']
      .map((id) => run(id).goal!)
      .map((g) => tierFor(fractionOf(g.after, g.total)));
    expect(tiers).toEqual([
      'steady',
      'steady',
      'building',
      'final',
      'almost',
      'arrived',
    ]);
  });

  it('a quiet day adds nothing, and a week with no targets has no plan', () => {
    const quiet = run('quiet').goal!;
    expect(quiet.after).toBe(quiet.before);
    expect(run('none').goal).toBeNull();
  });

  it('only the scenarios that earn it claim a milestone', () => {
    expect(run('final').summary.milestone).toBe(true);
    expect(run('complete').summary.insight).toBe(
      'Your weekly practice is complete.',
    );
    expect(run('quiet').summary.milestone).toBe(false);
    expect(run('start').summary.insight).toBeNull();
  });
});

describe('stepper weeks', () => {
  it('moves the journey to exactly N, from N-1, for every N up to the plan', () => {
    for (let n = 0; n <= SAMPLE_TOTAL; n++) {
      const sc = weekForProgress(n);
      const counts = [0, 1, 2, 3].map((i) => (sc.done.includes(i) ? 1 : 0));
      const goal = weeklyGoal(scenarioWeek(sc, NAMES, counts));
      expect(goal).toEqual({ before: Math.max(0, n - 1), after: n, total: 10 });
      expect(doneAfter(sc)).toBe(n);
    }
  });

  it('clamps out-of-range values and resolves ids', () => {
    expect(doneAfter(weekForProgress(99))).toBe(SAMPLE_TOTAL);
    expect(doneAfter(weekForProgress(-4))).toBe(0);
    expect(scenarioById('custom:7').id).toBe('custom:7');
    expect(doneAfter(scenarioById('custom:7'))).toBe(7);
    expect(scenarioById('final').id).toBe('final');
    expect(scenarioById('nope').id).toBe('mid');
  });
});
