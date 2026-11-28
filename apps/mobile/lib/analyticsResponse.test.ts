import { expect, it } from 'vitest';
import { parseAnalyticsResponse } from './analyticsResponse';
it('rejects incomplete analytics payloads before rendering', () => {
  for (const value of [
    [],
    null,
    {},
    { days: 7, exercises: [] },
    { days: 7, collections: [] },
  ]) {
    expect(() => parseAnalyticsResponse(value)).toThrow(
      'Invalid analytics response',
    );
  }
});
it('accepts an empty but valid analytics window', () => {
  const value = { days: 7, exercises: [], collections: [] };
  expect(parseAnalyticsResponse(value)).toBe(value);
});
