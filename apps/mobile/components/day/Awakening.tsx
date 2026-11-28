import type { ReactNode } from 'react';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * The visual "awakeness" of the day, driven by one shared value (0 dormant,
 * 1 fully on). The slider writes it live during the drag, so the screen
 * responds to the gesture as it happens and reverses if it's abandoned.
 */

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
