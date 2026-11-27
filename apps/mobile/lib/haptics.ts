import * as Haptics from 'expo-haptics';

// One haptic vocabulary for the whole app, so the same moment always feels
// the same. iOS skips these on its own when system haptics are turned off.
// Failures are ignored: haptics are a garnish, never a reason to break flow.
const safely = (run: () => Promise<void>) => () => {
  run().catch(() => {});
};

export const haptics = {
  /** Picking up a control. */
  engage: safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Passing a milestone mid-gesture. */
  tick: safely(() => Haptics.selectionAsync()),
  /** Morning: an energetic double-beat. */
  activate: safely(() =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  ),
  /** Evening: one soft, settling tap. */
  settle: safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
  /** Something didn't save. */
  error: safely(() =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  ),
};
