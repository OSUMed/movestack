import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';

/**
 * The visual "awakeness" of the day, driven by one shared value (0 dormant,
 * 1 fully on). The slider writes it live during the drag, so the screen
 * responds to the gesture as it happens and reverses if it's abandoned.
 */

/** Soft theme-colored light that rises as the day wakes up: two radial
 * gradients (the theme's accent and its warm achievement color) that fade
 * to nothing, so there's no visible edge. Place it as the first child of a
 * screen with `overflow: 'hidden'`. */
export function DayGlow({ awaken }: { awaken: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: awaken.value }));
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="cool" cx="30%" cy="0%" rx="75%" ry="60%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={0.32} />
            <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="warm" cx="90%" cy="5%" rx="55%" ry="45%">
            <Stop
              offset="0"
              stopColor={colors.achievement}
              stopOpacity={0.22}
            />
            <Stop offset="1" stopColor={colors.achievement} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#cool)" />
        <Rect width="100%" height="100%" fill="url(#warm)" />
      </Svg>
    </Animated.View>
  );
}

/** Rows breathe with the day: dimmer and slightly smaller while dormant,
 * full and crisp once it starts, and they cascade in after activation. */
export function AwakeRow({
  awaken,
  index,
  animateIn,
  startDelay = 0,
  children,
}: {
  awaken: SharedValue<number>;
  index: number;
  animateIn: boolean;
  /** Delay before the cascade starts, so it lands on the celebration peak. */
  startDelay?: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(awaken.value, [0, 1], [0.6, 1]),
    transform: [{ scale: interpolate(awaken.value, [0, 1], [0.985, 1]) }],
  }));
  return (
    <Animated.View
      entering={
        animateIn
          ? FadeInDown.delay(startDelay + index * 70)
              .springify()
              .damping(14)
          : undefined
      }
      style={style}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 520 },
});
