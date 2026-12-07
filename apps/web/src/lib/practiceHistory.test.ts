import { describe, expect, it } from 'vitest';
import {
  applyPending,
  mondayOf,
  shiftDate,
  weekDates,
} from './practiceHistory';

describe('practice history dates', () => {
  it('shifts date-only strings across month boundaries', () => {
    expect(shiftDate('2026-11-30', 1)).toBe('2026-12-01');
    expect(shiftDate('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('finds the Monday of the week, Sunday included', () => {
    expect(mondayOf('2026-12-07')).toBe('2026-12-07');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(weekDates('2026-12-07')).toHaveLength(7);
  });
});

describe('applyPending', () => {
  const log = {
    id: 'l1',
    exerciseId: 'e1',
    date: '2026-12-07',
    performedAt: '2026-12-07T12:00:00Z',
  };

  it('overlays an add and a removal without touching the source logs', () => {
    const logs = [log];
    const result = applyPending(logs, [
      { exerciseId: 'e2', date: '2026-12-08', requestId: 'r1' },
      { exerciseId: 'e1', date: '2026-12-07', requestId: 'r2', removeId: 'l1' },
    ]);
    expect(result.map((l) => [l.exerciseId, l.date])).toEqual([
      ['e2', '2026-12-08'],
    ]);
    expect(logs).toEqual([log]);
  });

  it('does not duplicate a square that already has a log', () => {
    expect(
      applyPending(
        [log],
        [{ exerciseId: 'e1', date: '2026-12-07', requestId: 'r' }],
      ),
    ).toHaveLength(1);
  });
});
