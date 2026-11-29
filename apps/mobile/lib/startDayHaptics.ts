export const START_DAY_HAPTIC_LEVELS = ['1', '2', '3', '4', '5'] as const;
export type StartDayHapticLevel = (typeof START_DAY_HAPTIC_LEVELS)[number];
export const DEFAULT_START_DAY_HAPTIC_LEVEL = '4' satisfies StartDayHapticLevel;

export type StartDayChargeIntensity = 'soft' | 'light' | 'medium' | 'heavy';

const EARLY_CHARGE_MARKS = [
  { progress: 0.33, intensity: 'soft' },
  { progress: 0.47, intensity: 'light' },
  { progress: 0.62, intensity: 'light' },
] as const;

export const START_DAY_CHARGE_MARKS = {
  '1': [
    ...EARLY_CHARGE_MARKS,
    { progress: 0.8, intensity: 'light' },
    { progress: 0.94, intensity: 'medium' },
  ],
  '2': [
    ...EARLY_CHARGE_MARKS,
    { progress: 0.75, intensity: 'medium' },
    { progress: 0.87, intensity: 'medium' },
    { progress: 0.97, intensity: 'medium' },
  ],
  '3': [
    ...EARLY_CHARGE_MARKS,
    { progress: 0.77, intensity: 'medium' },
    { progress: 0.86, intensity: 'medium' },
    { progress: 0.91, intensity: 'heavy' },
    { progress: 0.97, intensity: 'heavy' },
  ],
  '4': [
    ...EARLY_CHARGE_MARKS,
    { progress: 0.73, intensity: 'medium' },
    { progress: 0.81, intensity: 'medium' },
    { progress: 0.87, intensity: 'heavy' },
    { progress: 0.93, intensity: 'heavy' },
    { progress: 0.98, intensity: 'heavy' },
  ],
  '5': [
    ...EARLY_CHARGE_MARKS,
    { progress: 0.72, intensity: 'medium' },
    { progress: 0.78, intensity: 'heavy' },
    { progress: 0.84, intensity: 'heavy' },
    { progress: 0.9, intensity: 'heavy' },
    { progress: 0.945, intensity: 'heavy' },
    { progress: 0.985, intensity: 'heavy' },
  ],
} satisfies Record<
  StartDayHapticLevel,
  readonly { progress: number; intensity: StartDayChargeIntensity }[]
>;

const MIN_IMPACT_GAP_MS = 65;

export interface StartDayCharge {
  furthest: number;
  step: number;
  lastImpactAt: number;
}

/**
 * Each move into new ground can play only the latest crossed mark. If two
 * marks arrive too quickly, the stronger beat can still play on the next
 * forward move. Waiting or going backward never triggers a beat.
 */
export function advanceStartDayCharge(
  previous: StartDayCharge,
  progress: number,
  now: number,
  level: StartDayHapticLevel = DEFAULT_START_DAY_HAPTIC_LEVEL,
): StartDayCharge {
  'worklet';
  if (progress <= previous.furthest) return previous;

  let step = previous.step;
  if (now - previous.lastImpactAt >= MIN_IMPACT_GAP_MS) {
    const marks = START_DAY_CHARGE_MARKS[level];
    while (step < marks.length && progress >= marks[step].progress) {
      step += 1;
    }
  }

  return {
    furthest: progress,
    step,
    lastImpactAt: step === previous.step ? previous.lastImpactAt : now,
  };
}
