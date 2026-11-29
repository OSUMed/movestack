import * as Haptics from 'expo-haptics';
import type { StartDayChargeIntensity } from './startDayHaptics';

// One haptic vocabulary for the whole app, so the same moment always feels
// the same. iOS skips these on its own when system haptics are turned off.
// Failures are ignored: haptics are a garnish, never a reason to break flow.
const safely = (run: () => Promise<void>) => () => {
  run().catch(() => {});
};

const medium = safely(() =>
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
);
const rigid = safely(() =>
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid),
);
const light = safely(() =>
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
);
const soft = safely(() =>
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft),
);
const chargeImpacts: Record<StartDayChargeIntensity, () => void> = {
  soft,
  light,
  medium,
  heavy: safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
};
const success = safely(() =>
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
);

const later = (ms: number, run: () => void) => setTimeout(run, ms);

export const haptics = {
  /** Picking up a control. */
  engage: light,
  /** Passing a milestone mid-gesture. */
  tick: safely(() => Haptics.selectionAsync()),
  /** Start Day builds from soft impacts to tighter, heavier beats. */
  startDayCharge: (intensity: StartDayChargeIntensity) =>
    chargeImpacts[intensity](),
  /** The morning slider locking into place: crisp. */
  snap: rigid,
  /** The evening slider settling into place: cushioned. */
  softSnap: soft,
  /** Morning peak, timed to the burst: a warm bump, then the gentle success
   * double-beat. Two beats, not a jolt. */
  morningPeak: () => {
    medium();
    later(140, success);
  },
  /** Night peak: a slow exhale. Three soft taps, each lighter. */
  eveningPeak: () => {
    soft();
    later(170, soft);
    later(440, light);
  },
  /** A countdown has run out: three firm, evenly spaced buzzes, clear enough
   * to notice mid-stretch without being an alarm. */
  timesUp: () => {
    success();
    later(450, medium);
    later(900, medium);
  },
  /** Something didn't save. */
  error: safely(() =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  ),
};
