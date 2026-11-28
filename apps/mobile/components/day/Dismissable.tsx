import { useState, type ReactNode } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const EXIT_MS = 480;

/**
 * Keeps its children on screen while `visible`, then fades and folds them
 * away (instead of vanishing in one frame), so whatever sits below glides up
 * into the freed space. Children are unmounted once the exit finishes, so
 * a slider shown again starts fresh.
 */
export function Dismissable({
  visible,
  gap = 0,
  children,
}: {
  visible: boolean;
  /** The parent's gap above this child, folded away along with it. */
  gap?: number;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const open = useSharedValue(1);
  const full = useSharedValue(-1);

  // Showing again: mount and open at once. Derived during render, so no
  // effect has to set state.
  if (visible && !mounted) setMounted(true);

  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      open.set(1);
    } else if (reduced) {
      setMounted(false);
    } else {
      open.set(
        withTiming(
          0,
          { duration: EXIT_MS, easing: Easing.out(Easing.cubic) },
          (done) => {
            'worklet';
            if (done) scheduleOnRN(setMounted, false);
          },
        ),
      );
    }
  }

  const style = useAnimatedStyle(() => {
    const o = open.get();
    if (o === 1 || full.get() < 0)
      return { opacity: 1, height: 'auto', marginTop: 0 };
    return {
      opacity: o,
      height: full.get() * o,
      marginTop: -gap * (1 - o),
      overflow: 'hidden',
    };
  });

  function onLayout(event: LayoutChangeEvent) {
    // Remember the natural height while fully open, to fold from.
    if (open.get() === 1) full.set(event.nativeEvent.layout.height);
  }

  if (!mounted) return null;
  return (
    <Animated.View style={style}>
      <Animated.View onLayout={onLayout}>{children}</Animated.View>
    </Animated.View>
  );
}
