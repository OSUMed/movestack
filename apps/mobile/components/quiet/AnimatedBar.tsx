import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useQuiet } from '@/hooks/useQuiet';

/** The design system's progress bar (8 high, radius 4, accentSoft track,
 * strongAccent fill) whose fill glides to a new value, e.g. when the period
 * changes. Restrained: a short ease, never a bounce. */
export function AnimatedBar({
  percent,
  height = 8,
}: {
  /** 0-100 */
  percent: number;
  height?: number;
}) {
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const value = useSharedValue(percent);

  useEffect(() => {
    const next = Math.max(0, Math.min(100, percent));
    value.set(
      reduced
        ? next
        : withTiming(next, { duration: 360, easing: Easing.out(Easing.cubic) }),
    );
  }, [percent, reduced, value]);

  const fill = useAnimatedStyle(() => ({ width: `${value.get()}%` }));
  return (
    <View
      style={[
        styles.track,
        { height, borderRadius: height / 2, backgroundColor: q.progressTrack },
      ]}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[{ height, backgroundColor: q.strongAccent }, fill]}
      />
    </View>
  );
}

const styles = StyleSheet.create({ track: { overflow: 'hidden' } });
