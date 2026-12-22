import type { SymbolViewProps } from 'expo-symbols';

/** Every screen the app's navigation can reach, in menu order. `route` is
 * the tab route's file name under app/(tabs). Mirrors the web app's
 * NAV_ITEMS, adapted to the mobile screens (Focus is its own tab here). */
export const DESTINATIONS = [
  {
    id: 'today',
    route: 'index',
    path: '/',
    label: 'Today',
    icon: { ios: 'sun.max.fill', android: 'wb_sunny', web: 'wb_sunny' },
  },
  {
    id: 'exercises',
    route: 'exercises',
    path: '/exercises',
    label: 'Exercises',
    icon: {
      ios: 'figure.strengthtraining.traditional',
      android: 'fitness_center',
      web: 'fitness_center',
    },
  },
  {
    id: 'edit',
    route: 'edit-exercises',
    path: '/edit-exercises',
    label: 'Edit Exercises',
    tab: 'Edit',
    icon: { ios: 'pencil', android: 'edit', web: 'edit' },
  },
  {
    id: 'collections',
    route: 'collections',
    path: '/collections',
    label: 'Collections',
    icon: { ios: 'folder.fill', android: 'folder', web: 'folder' },
  },
  {
    id: 'focus',
    route: 'focus',
    path: '/focus',
    label: 'Focus',
    icon: {
      ios: 'scope',
      android: 'center_focus_strong',
      web: 'center_focus_strong',
    },
  },
  {
    id: 'plan',
    route: 'plan',
    path: '/plan',
    label: 'Plan',
    icon: { ios: 'calendar', android: 'event', web: 'event' },
  },
  {
    id: 'analytics',
    route: 'analytics',
    path: '/analytics',
    label: 'Analytics',
    icon: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  },
  {
    id: 'settings',
    route: 'settings-tab',
    path: '/settings-tab',
    label: 'Settings',
    icon: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  },
] as const satisfies readonly {
  id: string;
  route: string;
  path: string;
  label: string;
  /** A shorter tab bar label, where the full one would be cut off. */
  tab?: string;
  icon: SymbolViewProps['name'];
}[];

export type DestinationId = (typeof DESTINATIONS)[number]['id'];

export const MAX_SHORTCUTS = 5;
export const DEFAULT_SHORTCUTS: DestinationId[] = [
  'today',
  'exercises',
  'focus',
  'plan',
  'analytics',
];

/** Known ids only, no duplicates, at most five - in the order chosen. The
 * same rule as the web's validMobileNav. */
export function validShortcuts(value: unknown): DestinationId[] {
  if (!Array.isArray(value)) return [...DEFAULT_SHORTCUTS];
  return [...new Set(value)]
    .filter((id): id is DestinationId => DESTINATIONS.some((d) => d.id === id))
    .slice(0, MAX_SHORTCUTS);
}

/** Whether screens need the menu button to stay reachable. Edit Exercises
 * and Collections open from Exercises, and Settings from Today's header, so
 * the menu is needed exactly when one of the default shortcuts is off the
 * tab bar (including when the bar is turned off). */
export function menuNeeded(shortcuts: readonly DestinationId[]): boolean {
  return DEFAULT_SHORTCUTS.some((id) => !shortcuts.includes(id));
}

/** Tab order: the chosen shortcuts first, in their order, then the rest
 * (hidden from the bar but still reachable from the menu). */
export function tabOrder(shortcuts: readonly DestinationId[]) {
  return [
    ...shortcuts.map((id) => DESTINATIONS.find((d) => d.id === id)!),
    ...DESTINATIONS.filter((d) => !shortcuts.includes(d.id)),
  ];
}
