import {
  adherenceTargets,
  frequencyFromTargetPerWeek,
  isDueToday,
  practiceStatus,
} from './scheduling.util.js';

describe('isDueToday', () => {
  it('daily: due once not completed today, not due if completed today', () => {
    expect(isDueToday('daily', '2026-01-09', '2026-01-10')).toBe(true);
    expect(isDueToday('daily', '2026-01-10', '2026-01-10')).toBe(false);
  });

  it('every other day: due only after 2+ calendar days, not after 1', () => {
    expect(isDueToday('every_other_day', '2026-01-10', '2026-01-10')).toBe(
      false,
    );
    expect(isDueToday('every_other_day', '2026-01-09', '2026-01-10')).toBe(
      false,
    );
    expect(isDueToday('every_other_day', '2026-01-08', '2026-01-10')).toBe(
      true,
    );
  });

  it('weekly intervals: 3x/week due at 2 days, 2x/week due at 3 days, 1x/week due at 7 days', () => {
    expect(isDueToday('three_per_week', '2026-01-08', '2026-01-10')).toBe(true);
    expect(isDueToday('three_per_week', '2026-01-09', '2026-01-10')).toBe(
      false,
    );
    expect(isDueToday('two_per_week', '2026-01-07', '2026-01-10')).toBe(true);
    expect(isDueToday('two_per_week', '2026-01-08', '2026-01-10')).toBe(false);
    expect(isDueToday('weekly', '2026-01-03', '2026-01-10')).toBe(true);
    expect(isDueToday('weekly', '2026-01-04', '2026-01-10')).toBe(false);
  });

  it('as needed: never automatically due, even if never completed', () => {
    expect(isDueToday('as_needed', null, '2026-01-10')).toBe(false);
    expect(isDueToday('as_needed', '2020-01-01', '2026-01-10')).toBe(false);
  });

  it('never practiced (with a recurring target): due today', () => {
    expect(isDueToday('daily', null, '2026-01-10')).toBe(true);
    expect(isDueToday('weekly', null, '2026-01-10')).toBe(true);
  });
});

describe('adherenceTargets (14/28-day targets with grace period)', () => {
  it('as needed: no target at all', () => {
    expect(adherenceTargets('as_needed', '2026-01-01', '2026-01-10')).toEqual({
      expected14: null,
      expected28: null,
    });
  });

  it('never started: no target (handled as "not started", not "behind")', () => {
    expect(adherenceTargets('daily', null, '2026-01-10')).toEqual({
      expected14: null,
      expected28: null,
    });
  });

  it('within the first 14 days: target is proportional to elapsed days, not the full 14/28', () => {
    // Daily, first completed 5 days ago inclusive of today -> ~5 expected, not 14.
    const { expected14, expected28 } = adherenceTargets(
      'daily',
      '2026-01-06',
      '2026-01-10',
    );
    expect(expected14).toBe(5);
    expect(expected28).toBe(Math.round((28 * 5) / 28)); // 5
  });

  it('days 15-28: full 14-day target, proportionally adjusted 28-day target', () => {
    // Daily, tracking started 20 days ago inclusive of today (elapsed = 20).
    const { expected14, expected28 } = adherenceTargets(
      'daily',
      '2025-12-22',
      '2026-01-10',
    );
    expect(expected14).toBe(14); // capped/full
    expect(expected28).toBe(20); // 28 * min(20,28)/28 = 20
  });

  it('after 28 days: normal full rolling targets', () => {
    const { expected14, expected28 } = adherenceTargets(
      'daily',
      '2025-01-01',
      '2026-01-10',
    );
    expect(expected14).toBe(14);
    expect(expected28).toBe(28);
  });

  it('every_other_day uses the 7-per-14 / 14-per-28 shape once fully tracked', () => {
    const { expected14, expected28 } = adherenceTargets(
      'every_other_day',
      '2025-01-01',
      '2026-01-10',
    );
    expect(expected14).toBe(7);
    expect(expected28).toBe(14);
  });
});

describe('practiceStatus', () => {
  it('as_needed is always "no_target", regardless of actual/expected', () => {
    expect(practiceStatus('as_needed', '2026-01-01', 0, null)).toBe(
      'no_target',
    );
    expect(practiceStatus('as_needed', null, 0, null)).toBe('no_target');
  });

  it('never started (no tracking date) is "not_started", never "needs_attention"', () => {
    expect(practiceStatus('daily', null, 0, null)).toBe('not_started');
  });

  it('meeting or exceeding the target is "on_track"', () => {
    expect(practiceStatus('daily', '2026-01-01', 5, 5)).toBe('on_track');
    expect(practiceStatus('daily', '2026-01-01', 6, 5)).toBe('on_track');
  });

  it('below the target is "needs_attention"', () => {
    expect(practiceStatus('daily', '2026-01-01', 4, 5)).toBe('needs_attention');
  });
});

describe('frequencyFromTargetPerWeek (fallback for exercises with no explicit frequency)', () => {
  it('maps the boundary cases', () => {
    expect(frequencyFromTargetPerWeek(0)).toBe('as_needed');
    expect(frequencyFromTargetPerWeek(1)).toBe('weekly');
    expect(frequencyFromTargetPerWeek(2)).toBe('two_per_week');
    expect(frequencyFromTargetPerWeek(3)).toBe('three_per_week');
    expect(frequencyFromTargetPerWeek(7)).toBe('daily');
  });

  it('maps 4-6 to their nearest bucket (every_other_day sits at ~3.5/week)', () => {
    expect(frequencyFromTargetPerWeek(4)).toBe('every_other_day');
    expect(frequencyFromTargetPerWeek(6)).toBe('daily');
  });
});
