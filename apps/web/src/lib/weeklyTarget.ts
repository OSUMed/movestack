/**
 * Weekly Target vocabulary, shared by the web and mobile apps. The weekly
 * target (0-7) is the one "how often" setting: it counts toward weekly
 * goals, and cadence (due, expected practices) is derived from it.
 */

export const WEEKLY_TARGET_MAX = 7;
export const PRIORITY_MAX = 5;

/** "2× a week", or "No weekly target" for 0. */
export function weeklyTargetLabel(target: number): string {
  return target > 0 ? `${target}× a week` : 'No weekly target';
}

/** The read-only form of an entity's goal settings, the same wherever it is
 * shown: "2× a week · Priority 3", "No weekly target · Priority 0". Editing
 * lives in Edit; this is just what the numbers currently are. */
export function goalLine(target: number, priority: number): string {
  return `${weeklyTargetLabel(target)} · Priority ${priority}`;
}

/** Short field descriptions shown beside the controls. */
export const ATTRIBUTE_HINTS = {
  weeklyTarget: 'Counts toward your weekly goals.',
  priority: 'Influences suggestions.',
  sleep: 'Temporarily pauses goals and suggestions.',
} as const;

/** Quick Add's weekly target choices; "custom" lets the user enter one. */
export const CADENCE_OPTIONS = [
  { value: 'none', label: 'No weekly target', target: 0 },
  { value: '1', label: '1× a week', target: 1 },
  { value: '2', label: '2× a week', target: 2 },
  { value: '3', label: '3× a week', target: 3 },
  { value: '4', label: '4× a week', target: 4 },
  { value: '7', label: 'Daily (7× a week)', target: 7 },
  { value: 'custom', label: 'Custom weekly target', target: null },
] as const;

export type Cadence = (typeof CADENCE_OPTIONS)[number]['value'];

/** The weekly target a Quick Add choice saves. */
export function cadenceToInput(
  cadence: Cadence,
  customTarget: number,
): { targetPerWeek: number } {
  if (cadence === 'custom') return { targetPerWeek: customTarget };
  const option = CADENCE_OPTIONS.find((o) => o.value === cadence)!;
  return { targetPerWeek: option.target ?? 0 };
}
