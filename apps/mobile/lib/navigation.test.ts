import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-symbols', () => ({}));

const { DEFAULT_SHORTCUTS, DESTINATIONS, tabOrder, validShortcuts } =
  await import('./navigation');

describe('bottom navigation shortcuts', () => {
  it('keeps known ids, in order, without duplicates, at most five', () => {
    expect(validShortcuts(['plan', 'today', 'plan', 'nope'])).toEqual([
      'plan',
      'today',
    ]);
    expect(
      validShortcuts([
        'today',
        'exercises',
        'edit',
        'collections',
        'focus',
        'plan',
      ]),
    ).toHaveLength(5);
  });

  it('allows none, and falls back to defaults for anything unreadable', () => {
    expect(validShortcuts([])).toEqual([]);
    expect(validShortcuts(undefined)).toEqual(DEFAULT_SHORTCUTS);
    expect(validShortcuts('today')).toEqual(DEFAULT_SHORTCUTS);
  });

  it('orders tabs by the chosen shortcuts, then every other screen', () => {
    const order = tabOrder(['analytics', 'today']).map((d) => d.id);
    expect(order.slice(0, 2)).toEqual(['analytics', 'today']);
    expect(order).toHaveLength(DESTINATIONS.length);
    expect(new Set(order).size).toBe(DESTINATIONS.length);
  });
});
