import { describe, expect, it } from 'vitest';
import { localDate } from './date';

describe('localDate', () => {
  it('formats the local calendar day as YYYY-MM-DD', () => {
    expect(localDate(new Date(2026, 10, 27, 14, 30))).toBe('2026-11-27');
  });

  it('zero-pads single-digit months and days', () => {
    expect(localDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('uses the local day, not the UTC day, late at night', () => {
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});
