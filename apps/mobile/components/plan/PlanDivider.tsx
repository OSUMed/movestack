import { useEffect, type ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  nearestSplit,
  SPLITS,
  SPLIT_ORDER,
  type SplitName,
} from '@/lib/planWorkspace';
import { usePlanWorkspaceStore } from '@/stores/planWorkspaceStore';
import { layout, motion, radius, type QuietPalette } from '@/theme/quietJoy';
import { usePlanDrag } from './PlanDrag';

const DIVIDER_HEIGHT = layout.hitTarget;
const splitLabels: Record<SplitName, string> = {
  browse: 'More browse space',
  balanced: 'Balanced',
  schedule: 'More schedule space',
  board: 'Board only',
};
const spring = {
  ...motion.springFallback,
  overshootClamping: true,
};

export function PlanSplit({
  upper,
  lower,
}: {
  upper: ReactNode;
  lower: ReactNode;
}) {
  const styles = useQuietStyles(makeStyles);
  const { dragging } = usePlanDrag();
  const saved = usePlanWorkspaceStore((s) => s.split);
  const reducedMotion = useReducedMotion();
  const size = useSharedValue(0);
  const fraction = useSharedValue<number>(SPLITS[saved]);
  const start = useSharedValue(0);
  const startY = useSharedValue(0);
  const active = useSharedValue(false);
  const velocity = useSharedValue(0);
  const snap = useSharedValue(saved);

  useEffect(() => {
    snap.set(saved);
    fraction.set(
      reducedMotion ? SPLITS[saved] : withSpring(SPLITS[saved], spring),
    );
  }, [saved, reducedMotion, fraction, snap]);

  function commit(next: SplitName) {
    const state = usePlanWorkspaceStore.getState();
    if (state.split === next) return;
    if (next === 'board') Keyboard.dismiss();
    state.setSplit(next);
    haptics.softSnap();
  }

  const pan = usePanGesture({
    enabled: !dragging,
    activeOffsetY: [-3, 3],
    maxPointers: 1,
    onBegin: (e) => {
      'worklet';
      startY.set(e.absoluteY);
    },
    onActivate: () => {
      'worklet';
      active.set(true);
      velocity.set(0);
      start.set(fraction.get());
    },
    onUpdate: (e) => {
      'worklet';
      const height = size.get();
      if (!height) return;
      velocity.set(e.velocityY);
      fraction.set(
        Math.max(
          0,
          Math.min(0.7, start.get() + (e.absoluteY - startY.get()) / height),
        ),
      );
    },
    onFinalize: (e) => {
      'worklet';
      if (!active.get()) return;
      active.set(false);
      const next = e.canceled
        ? snap.get()
        : nearestSplit(
            fraction.get(),
            velocity.get() / Math.max(1, size.get()),
          );
      fraction.set(
        reducedMotion ? SPLITS[next] : withSpring(SPLITS[next], spring),
      );
      if (next !== snap.get()) {
        snap.set(next);
        scheduleOnRN(commit, next);
      }
    },
  });

  const upperStyle = useAnimatedStyle(() => {
    const height = size.get();
    return {
      flex: height ? 0 : 1,
      height: height ? fraction.get() * height : undefined,
    };
  });

  return (
    <View
      style={styles.workspace}
      onLayout={(e) =>
        size.set(Math.max(0, e.nativeEvent.layout.height - DIVIDER_HEIGHT))
      }
    >
      <Animated.View
        style={[styles.pane, upperStyle]}
        accessibilityElementsHidden={saved === 'board'}
        importantForAccessibility={
          saved === 'board' ? 'no-hide-descendants' : 'auto'
        }
      >
        {upper}
      </Animated.View>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Plan workspace split"
          accessibilityValue={{ text: splitLabels[saved] }}
          accessibilityActions={[
            { name: 'increment', label: 'More browse space' },
            { name: 'decrement', label: 'More schedule space' },
          ]}
          onAccessibilityAction={(e) => {
            const delta = e.nativeEvent.actionName === 'increment' ? -1 : 1;
            const next = SPLIT_ORDER[SPLIT_ORDER.indexOf(saved) + delta];
            if (next && !dragging) commit(next);
          }}
          style={styles.divider}
        >
          <View style={styles.handle} />
        </View>
      </GestureDetector>
      <View style={[styles.pane, styles.lower]}>{lower}</View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    workspace: { flex: 1, minHeight: 0 },
    pane: { minHeight: 0, overflow: 'hidden' },
    lower: { flex: 1 },
    divider: {
      height: DIVIDER_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    handle: {
      width: 38,
      height: 5,
      borderRadius: radius.pill,
      backgroundColor: q.secondary,
      opacity: 0.5,
    },
  });
