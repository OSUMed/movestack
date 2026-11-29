import {
  addDays,
  adherenceTargets,
  cadence,
  expectedForWindow,
  goalFulfillmentPercent,
  isDueToday,
  paceFor,
  practiceStatus,
} from './scheduling.util.js';

describe('addDays', () => {
  it('shifts forward and backward across a month boundary', () => {
    expect(addDays('2026-01-10', -10)).toBe('2025-12-31');
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-01-10', 0)).toBe('2026-01-10');
  });
});

describe('cadence (derived from the weekly target)', () => {
  it('expects 2x the target per 14 days and 4x per 28', () => {
    expect(cadence(1)).toEqual({
      expected14: 2,
      expected28: 4,
      dueAfterDays: 7,
    });
    expect(cadence(3)).toEqual({
      expected14: 6,
      expected28: 12,
      dueAfterDays: 2,
    });
    expect(cadence(7)).toEqual({
      expected14: 14,
      expected28: 28,
      dueAfterDays: 1,
    });
  });

  it('target 0 is no goal and never auto-due', () => {
    expect(cadence(0)).toEqual({
      expected14: 0,
      expected28: 0,
      dueAfterDays: null,
    });
  });

  it('clamps out-of-range targets', () => {
    expect(cadence(9).expected14).toBe(14);
    expect(cadence(-2).dueAfterDays).toBeNull();
  });
});

describe('isDueToday', () => {
  it('target 7: due once not completed today', () => {
    expect(isDueToday(7, '2026-01-09', '2026-01-10')).toBe(true);
    expect(isDueToday(7, '2026-01-10', '2026-01-10')).toBe(false);
  });

  it('spaces practices across the week: 3x at 2 days, 2x at 3 days, 1x at 7 days', () => {
    expect(isDueToday(3, '2026-01-08', '2026-01-10')).toBe(true);
    expect(isDueToday(3, '2026-01-09', '2026-01-10')).toBe(false);
    expect(isDueToday(2, '2026-01-07', '2026-01-10')).toBe(true);
    expect(isDueToday(2, '2026-01-08', '2026-01-10')).toBe(false);
    expect(isDueToday(1, '2026-01-03', '2026-01-10')).toBe(true);
    expect(isDueToday(1, '2026-01-04', '2026-01-10')).toBe(false);
  });

  it('target 0: never automatically due, even if never completed', () => {
    expect(isDueToday(0, null, '2026-01-10')).toBe(false);
    expect(isDueToday(0, '2020-01-01', '2026-01-10')).toBe(false);
  });

  it('never practiced (with a target): due today', () => {
    expect(isDueToday(7, null, '2026-01-10')).toBe(true);
    expect(isDueToday(1, null, '2026-01-10')).toBe(true);
  });
});

describe('adherenceTargets (14/28-day targets with grace period)', () => {
  it('target 0: no target at all', () => {
    expect(adherenceTargets(0, '2026-01-01', '2026-01-10')).toEqual({
      expected14: null,
      expected28: null,
    });
  });

  it('never started: no target (handled as "not started", not "behind")', () => {
    expect(adherenceTargets(7, null, '2026-01-10')).toEqual({
      expected14: null,
      expected28: null,
    });
  });

  it('within the first 14 days: proportional to elapsed days', () => {
    const { expected14, expected28 } = adherenceTargets(
      7,
      '2026-01-06',
      '2026-01-10',
    );
    expect(expected14).toBe(5);
    expect(expected28).toBe(5);
  });

  it('days 15-28: full 14-day target, adjusted 28-day target', () => {
    const { expected14, expected28 } = adherenceTargets(
      7,
      '2025-12-22',
      '2026-01-10',
    );
    expect(expected14).toBe(14);
    expect(expected28).toBe(20);
  });

  it('after 28 days: full rolling targets from the weekly target', () => {
    expect(adherenceTargets(2, '2025-01-01', '2026-01-10')).toEqual({
      expected14: 4,
      expected28: 8,
    });
  });
});

describe('practiceStatus', () => {
  it('target 0 is always "no_target"', () => {
    expect(practiceStatus(0, '2026-01-01', 0, null)).toBe('no_target');
    expect(practiceStatus(0, null, 0, null)).toBe('no_target');
  });

  it('never started is "not_started", never "needs_attention"', () => {
    expect(practiceStatus(7, null, 0, null)).toBe('not_started');
  });

  it('meeting the target is "on_track", below is "needs_attention"', () => {
    expect(practiceStatus(7, '2026-01-01', 5, 5)).toBe('on_track');
    expect(practiceStatus(7, '2026-01-01', 6, 5)).toBe('on_track');
    expect(practiceStatus(7, '2026-01-01', 4, 5)).toBe('needs_attention');
  });
});

describe('expectedForWindow (analytics windows)', () => {
  it('scales the weekly target to 7/14/28 days', () => {
    expect(expectedForWindow(7, 7)).toBe(7);
    expect(expectedForWindow(7, 28)).toBe(28);
    expect(expectedForWindow(2, 7)).toBe(2);
    expect(expectedForWindow(2, 14)).toBe(4);
    expect(expectedForWindow(1, 28)).toBe(4);
  });

  it('target 0 has no expectation - no hidden default', () => {
    expect(expectedForWindow(0, 7)).toBe(0);
    expect(expectedForWindow(0, 28)).toBe(0);
  });
});

describe('goalFulfillmentPercent', () => {
  it('caps at 100% and scales linearly below the target', () => {
    expect(goalFulfillmentPercent(20, 14)).toBe(100);
    expect(goalFulfillmentPercent(7, 14)).toBe(50);
    expect(goalFulfillmentPercent(0, 14)).toBe(0);
  });

  it('is null (no goal) when nothing is expected', () => {
    expect(goalFulfillmentPercent(5, 0)).toBeNull();
  });
});

describe('paceFor', () => {
  it('good at or above the expectation, behind below it', () => {
    expect(paceFor(14, 14)).toBe('good');
    expect(paceFor(13, 14)).toBe('behind');
  });

  it('no_target without an expectation; takes no priority argument', () => {
    expect(paceFor(5, 0)).toBe('no_target');
  });
});
