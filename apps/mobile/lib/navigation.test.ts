import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-symbols', () => ({}));

const {
  DEFAULT_SHORTCUTS,
  DESTINATIONS,
  menuNeeded,
  tabOrder,
  validShortcuts,
} = await import('./navigation');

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

  it('needs the menu button whenever a default shortcut is off the bar', () => {
    expect(menuNeeded(DEFAULT_SHORTCUTS)).toBe(false);
    // Reordered defaults still reach everything.
    expect(menuNeeded([...DEFAULT_SHORTCUTS].reverse())).toBe(false);
    expect(menuNeeded(['today'])).toBe(true);
    expect(menuNeeded([])).toBe(true);
    // Swapping Plan for Settings leaves Plan reachable only from the menu.
    expect(
      menuNeeded(['today', 'exercises', 'focus', 'settings', 'analytics']),
    ).toBe(true);
  });
});
