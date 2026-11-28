import { describe, expect, it } from 'vitest';
import {
  applyPending,
  gridGutter,
  mondayOf,
  shiftDate,
  weekDates,
  type HistoryLog,
} from './practiceHistory';

describe('calendar weeks', () => {
  it('uses Monday through Sunday across year and DST boundaries', () => {
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(weekDates('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(shiftDate('2026-03-08', 1)).toBe('2026-03-09');
    expect(shiftDate('2024-02-28', 1)).toBe('2024-02-29');
  });
  it('preserves seven 44dp targets on narrow iPhones with shared gutters', () => {
    for (const width of [375, 390, 402, 480]) {
      expect(
        (width - 2 * gridGutter(width, 28) - 24) / 7,
      ).toBeGreaterThanOrEqual(44);
    }
  });
});
describe('independent pending edits', () => {
  const existing: HistoryLog = {
    id: 'one',
    exerciseId: 'a',
    date: '2026-11-23',
    performedAt: '2026-11-23T12:00:00Z',
  };
  const add = { exerciseId: 'b', date: '2026-11-24', requestId: 'two' };
  it('rolls back only the failed overlay, preserving other saves and original records', () => {
    const saved = { ...existing, id: 'three', date: '2026-11-25' };
    const cache = [existing, saved];
    expect(applyPending(cache, [add])).toHaveLength(3);
    expect(applyPending(cache, [])).toEqual([existing, saved]);
    expect(cache).toEqual([existing, saved]);
  });
  it('removes exactly one record when a date has multiple completions', () => {
    const second = { ...existing, id: 'second' };
    expect(
      applyPending(
        [existing, second],
        [
          {
            exerciseId: 'a',
            date: existing.date,
            requestId: 'remove',
            removeId: 'one',
          },
        ],
      ),
    ).toEqual([second]);
  });
  it('does not duplicate a pending square after a refetch discovers a saved record', () => {
    expect(
      applyPending(
        [existing],
        [{ exerciseId: 'a', date: existing.date, requestId: 'pending' }],
      ),
    ).toEqual([existing]);
  });
});
