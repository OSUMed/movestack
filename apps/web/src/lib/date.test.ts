import { addLocalDays } from './date';

describe('addLocalDays', () => {
  it('adds within a month', () => {
    expect(addLocalDays('2026-02-01', 4)).toBe('2026-02-05');
  });

  it('rolls over a month boundary', () => {
    expect(addLocalDays('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('rolls over a year boundary', () => {
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('subtracts days, including across a month boundary', () => {
    expect(addLocalDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('is correct across a US DST spring-forward boundary (2026-03-08)', () => {
    expect(addLocalDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addLocalDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addLocalDays('2026-03-09', -1)).toBe('2026-03-08');
  });

  it('is correct across a US DST fall-back boundary (2026-11-01)', () => {
    expect(addLocalDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addLocalDays('2026-11-01', 1)).toBe('2026-11-02');
  });

  it('computes a stable 5-day window', () => {
    const start = '2026-02-27';
    const window = Array.from({ length: 5 }, (_, i) => addLocalDays(start, i));
    expect(window).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
    ]);
  });
});
