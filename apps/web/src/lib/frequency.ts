/**
 * Exercise frequency vocabulary, shared by the web and mobile apps. Pure
 * data with no app dependencies, so apps/mobile imports it directly.
 */
export type Frequency =
  | 'daily'
  | 'every_other_day'
  | 'three_per_week'
  | 'two_per_week'
  | 'weekly'
  | 'as_needed';

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: 'Daily',
  every_other_day: 'Every other day',
  three_per_week: '3x/week',
  two_per_week: '2x/week',
  weekly: 'Once/week',
  as_needed: 'As needed',
};

/** Quick Add's "times per week" choices: each sets a frequency and the
 * matching weekly target; "custom" keeps the frequency automatic and lets
 * the user enter the target. */
export const CADENCE_OPTIONS = [
  { value: 'as_needed', label: 'As needed', target: 0 },
  { value: 'weekly', label: '1 time', target: 1 },
  { value: 'two_per_week', label: '2 times', target: 2 },
  { value: 'three_per_week', label: '3 times', target: 3 },
  { value: 'every_other_day', label: 'Every other day (3–4)', target: 4 },
  { value: 'daily', label: 'Daily (7)', target: 7 },
  { value: 'custom', label: 'Custom weekly target', target: null },
] as const;

export type Cadence = (typeof CADENCE_OPTIONS)[number]['value'];

/** The frequency and weekly target a cadence choice saves. */
export function cadenceToInput(
  cadence: Cadence,
  customTarget: number,
): { frequency: Frequency | null; targetPerWeek: number } {
  if (cadence === 'custom') {
    return { frequency: null, targetPerWeek: customTarget };
  }
  const option = CADENCE_OPTIONS.find((o) => o.value === cadence)!;
  return { frequency: cadence, targetPerWeek: option.target ?? 0 };
}
