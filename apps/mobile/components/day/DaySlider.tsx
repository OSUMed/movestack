import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
  type HostInstance,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import type { ThemeTokens } from '@/theme/tokens';
import type { Origin, Tone } from './celebrationMath';

const HANDLE = 56;
const PAD = 4;
const CUES_WIDTH = 24;
const CUES_GAP = 6;
// Release past this fraction (or flick past the halfway-ish mark) to commit.
const COMMIT_AT = 0.72;
const FLICK_AT = 0.35;
const FLICK_VELOCITY = 900;
const SNAP = { damping: 18, stiffness: 260, mass: 0.9 };
const RETURN = { damping: 20, stiffness: 220 };
const QUICK = { duration: 160 };

const ICONS: Record<Tone, SymbolViewProps['name']> = {
  morning: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' },
  evening: { ios: 'moon.fill', android: 'bedtime', web: 'bedtime' },
};

interface DaySliderProps {
  tone: Tone;
  label: string;
  /** Shown with a check while saving and after success. */
  doneLabel: string;
  /** Plain button text for people who can't or prefer not to swipe. */
  fallbackLabel: string;
  /** 0-1 gesture progress, written live so the screen can respond to the
   * drag as it happens (and reverse if it's abandoned). */
  progress: SharedValue<number>;
  /** Persists the transition and plays the celebration from `origin`. If it
   * rejects, the slider springs back. */
  onComplete: (origin: Origin) => Promise<unknown>;
}

/**
 * The swipe-to-start / swipe-to-end control. The drag runs entirely on the
 * UI thread; JS is only reached for haptics and the save. Morning and
 * evening share every mechanic and differ only in color, icon, and the
 * completion haptic.
 */
export function DaySlider({
  tone,
  label,
  doneLabel,
  fallbackLabel,
  progress,
  onComplete,
}: DaySliderProps) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'idle' | 'saving' | 'done'>('idle');
  const [screenReader, setScreenReader] = useState(false);
  const trackRef = useRef<HostInstance>(null);

  const x = useSharedValue(0);
  const maxX = useSharedValue(0);
  const pressed = useSharedValue(0);
  const lastTick = useSharedValue(0);
  const velocity = useSharedValue(0);
  const shimmer = useSharedValue(0);

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader);
    const sub = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setScreenReader,
    );
    return () => sub.remove();
  }, []);

  useEffect(() => {
    shimmer.set(
      reducedMotion
        ? 0.5
        : withRepeat(withTiming(1, { duration: 1600 }), -1, false),
    );
  }, [reducedMotion, shimmer]);

  const fill = tone === 'morning' ? colors.primary : colors.focus.bgFrom;

  function settleBack() {
    x.set(reducedMotion ? withTiming(0, QUICK) : withSpring(0, RETURN));
    progress.set(reducedMotion ? withTiming(0, QUICK) : withSpring(0, RETURN));
    lastTick.set(0);
  }

  // Where the handle lands, in window coordinates: the celebration bursts
  // from here.
  function measureOrigin(): Promise<Origin> {
    return new Promise((resolve) => {
      const node = trackRef.current;
      if (!node) {
        const { width, height } = Dimensions.get('window');
        resolve({ x: width / 2, y: height / 2 });
        return;
      }
      node.measureInWindow((x, y, w, h) =>
        resolve({ x: x + w - PAD - HANDLE / 2, y: y + h / 2 }),
      );
    });
  }

  async function commit() {
    // The slider locking in is its own beat; the celebration's peak haptic
    // fires later, with the visuals, once the save has succeeded.
    (tone === 'morning' ? haptics.snap : haptics.softSnap)();
    setPhase('saving');
    try {
      await onComplete(await measureOrigin());
      setPhase('done');
    } catch {
      haptics.error();
      setPhase('idle');
      settleBack();
    }
  }

  function commitWithoutGesture() {
    if (phase !== 'idle') return;
    const max = maxX.get();
    x.set(reducedMotion ? withTiming(max, QUICK) : withSpring(max, SNAP));
    progress.set(reducedMotion ? withTiming(1, QUICK) : withSpring(1, SNAP));
    void commit();
  }

  const pan = usePanGesture({
    enabled: phase === 'idle',
    activeOffsetX: [-8, 8],
    failOffsetY: [-16, 16],
    onBegin: () => {
      'worklet';
      pressed.set(withSpring(1, SNAP));
      scheduleOnRN(haptics.engage);
    },
    onUpdate: (event) => {
      'worklet';
      const max = maxX.get();
      if (max <= 0) return;
      // Elastic resistance past either end instead of a hard stop.
      let next = event.translationX;
      if (next < 0) next *= 0.25;
      else if (next > max) next = max + (next - max) * 0.2;
      x.set(next);
      velocity.set(event.velocityX);
      const p = Math.min(1, Math.max(0, next / max));
      progress.set(p);
      const step = p >= 0.66 ? 2 : p >= 0.33 ? 1 : 0;
      if (step > lastTick.get()) scheduleOnRN(haptics.tick);
      lastTick.set(step);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withSpring(0, SNAP));
      const max = maxX.get();
      const p = max > 0 ? x.get() / max : 0;
      const flicked = p > FLICK_AT && velocity.get() > FLICK_VELOCITY;
      velocity.set(0);
      if (p > COMMIT_AT || flicked) {
        x.set(withSpring(max, SNAP));
        progress.set(withSpring(1, SNAP));
        scheduleOnRN(commit);
      } else {
        x.set(withSpring(0, RETURN));
        progress.set(withSpring(0, RETURN));
        lastTick.set(0);
      }
    },
  });

  function onLayout(event: LayoutChangeEvent) {
    maxX.set(event.nativeEvent.layout.width - HANDLE - PAD * 2);
  }

  const fillStyle = useAnimatedStyle(() => ({
    width: Math.max(0, x.value) + HANDLE + PAD * 2,
    opacity: interpolate(progress.value, [0, 1], [0.35, 1]),
  }));
  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { scale: 1 + pressed.value * 0.06 }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));

  const busy = phase !== 'idle';

  return (
    <View style={styles.wrapper}>
      <GestureDetector gesture={pan}>
        <View
          ref={trackRef}
          style={styles.track}
          onLayout={onLayout}
          accessible
          accessibilityRole="button"
          accessibilityLabel={busy ? doneLabel : label}
          accessibilityHint="Double-tap to confirm without swiping."
          accessibilityState={{ busy: phase === 'saving' }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'activate') commitWithoutGesture();
          }}
        >
          <Animated.View
            style={[styles.fill, { backgroundColor: fill }, fillStyle]}
          />
          {busy ? (
            <Text
              style={[
                styles.label,
                styles.doneLabel,
                tone === 'evening' && { color: colors.chromeForeground },
              ]}
            >
              {doneLabel}
            </Text>
          ) : (
            <Animated.View style={[styles.labelRow, labelStyle]}>
              {/* Same width as the chevrons, so the words sit dead center. */}
              <View style={{ width: CUES_WIDTH + CUES_GAP }} />
              <Text style={styles.label}>{label}</Text>
              <Cues shimmer={shimmer} color={colors.mutedForeground} />
            </Animated.View>
          )}
          <Animated.View style={[styles.handle, handleStyle]}>
            <SymbolView
              name={
                busy
                  ? { ios: 'checkmark', android: 'check', web: 'check' }
                  : ICONS[tone]
              }
              size={22}
              weight="semibold"
              tintColor={tone === 'morning' ? colors.foreground : fill}
            />
          </Animated.View>
        </View>
      </GestureDetector>
      {(screenReader || reducedMotion) && !busy && (
        <Pressable
          onPress={commitWithoutGesture}
          accessibilityRole="button"
          style={styles.fallback}
        >
          <Text style={styles.fallbackText}>{fallbackLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Three chevrons that brighten left to right, inviting the swipe. */
function Cues({
  shimmer,
  color,
}: {
  shimmer: SharedValue<number>;
  color: string;
}) {
  return (
    <View
      style={{ flexDirection: 'row', width: CUES_WIDTH, marginLeft: CUES_GAP }}
    >
      {[0, 1, 2].map((i) => (
        <Cue key={i} index={i} shimmer={shimmer} color={color} />
      ))}
    </View>
  );
}

function Cue({
  index,
  shimmer,
  color,
}: {
  index: number;
  shimmer: SharedValue<number>;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const at = index * 0.18;
    return {
      opacity: interpolate(
        shimmer.value,
        [at, at + 0.25, at + 0.5],
        [0.25, 0.9, 0.25],
        Extrapolation.CLAMP,
      ),
    };
  });
  return (
    <Animated.Text style={[{ color, fontSize: 15, fontWeight: '700' }, style]}>
      ›
    </Animated.Text>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    wrapper: { gap: 10 },
    track: {
      height: HANDLE + PAD * 2,
      borderRadius: (HANDLE + PAD * 2) / 2,
      backgroundColor: c.muted,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    fill: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: (HANDLE + PAD * 2) / 2,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      // Equal room on both sides keeps the text centered in the track
      // while never running under the handle.
      paddingHorizontal: HANDLE + PAD * 2,
    },
    label: {
      fontSize: 16,
      fontWeight: '600',
      color: c.mutedForeground,
      textAlign: 'center',
    },
    doneLabel: {
      color: c.primaryForeground,
      paddingHorizontal: HANDLE + PAD * 2,
    },
    handle: {
      position: 'absolute',
      left: PAD,
      top: PAD,
      width: HANDLE,
      height: HANDLE,
      borderRadius: HANDLE / 2,
      backgroundColor: c.card,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.14,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },
    fallback: {
      alignSelf: 'center',
      paddingVertical: 8,
      paddingHorizontal: 16,
    },
    fallbackText: { fontSize: 15, fontWeight: '600', color: c.foreground },
  });
