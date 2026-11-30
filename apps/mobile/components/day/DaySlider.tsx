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
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  advanceStartDayCharge,
  START_DAY_CHARGE_MARKS,
  type StartDayCharge,
} from '@/lib/startDayHaptics';
import { readableOn } from '@/theme/contrast';
import { useThemeStore } from '@/stores/themeStore';
import { layout, radius, type, type QuietPalette } from '@/theme/quietJoy';
import { clamp01, type Origin, type Tone } from './celebrationMath';
import {
  CHECK_DELAY_MS,
  CHECK_DRAW_MS,
  CHECK_LENGTH,
  CHECK_PATH,
  CHECK_SPRING,
  COMMIT_AT,
  DRIFT_DECAY_MS,
  DRIFT_HOLD_MS,
  FLICK_AT,
  FLICK_VELOCITY,
  GRAB_IN,
  GRAB_OUT,
  HANDLE,
  ICON_OUT_MS,
  IMPACT_DELAY_MS,
  IMPACT_SPRING,
  IMPACT_SQUASH_MS,
  PAD,
  PRESS_IN,
  PRESS_OUT,
  QUICK,
  RETURN,
  SNAP,
  STRETCH_SPRING,
  TENSION_SPRING,
  fillWidth,
  startDayGrab,
  stretchTarget,
  tensionTarget,
  thumbShape,
} from './sliderMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const CUES_WIDTH = 24;
const CUES_GAP = 6;

const ICONS: Record<Tone, SymbolViewProps['name']> = {
  morning: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' },
  evening: { ios: 'moon.fill', android: 'bedtime', web: 'bedtime' },
};

interface DaySliderProps {
  tone: Tone;
  label: string;
  /** Read aloud and shown once the slide has been committed. */
  doneLabel: string;
  /** Plain button text for people who can't or prefer not to swipe. */
  fallbackLabel: string;
  /** 0-1 gesture progress, written live so the screen can respond to the
   * drag as it happens (and reverse if it's abandoned). */
  progress: SharedValue<number>;
  /** Persists the transition and plays the celebration from the measured
   * handle position. If it rejects, the slider springs back. Wait for
   * `impact` before celebrating so the effect follows the thumb. */
  onComplete: (
    measureOrigin: () => Promise<Origin>,
    impact: Promise<void>,
  ) => Promise<unknown>;
}

/**
 * The swipe-to-start / swipe-to-end control, built to feel like a small
 * physical object. The drag runs entirely on the UI thread and the thumb
 * follows the finger exactly; everything else is spring-driven deformation
 * layered on top: it lifts for Start Day, stretches with the finger's
 * speed (keeping its volume), coils in the last stretch of travel, and
 * squashes and rebounds at the end. All the tunable numbers live in
 * sliderMotion.ts. Morning and evening share the gesture and animation
 * mechanics, with different color, icon, and haptic feedback.
 */
export function DaySlider({
  tone,
  label,
  doneLabel,
  fallbackLabel,
  progress,
  onComplete,
}: DaySliderProps) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const chargeLevel = useThemeStore((s) => s.startDayHapticLevel);
  const morning = tone === 'morning';
  const reducedMotion = useReducedMotion();
  const motion = reducedMotion ? 0 : 1;
  const [phase, setPhase] = useState<'idle' | 'saving' | 'done'>('idle');
  const [screenReader, setScreenReader] = useState(false);
  const trackRef = useRef<HostInstance>(null);

  // Position: the finger, exactly.
  const x = useSharedValue(0);
  const maxX = useSharedValue(0);
  const lastTick = useSharedValue(0);
  const charge = useSharedValue<StartDayCharge>({
    furthest: 0,
    step: 0,
    lastImpactAt: 0,
  });
  const velocity = useSharedValue(0);
  // Deformation inputs: each springs independently of position.
  const press = useSharedValue(0);
  const drift = useSharedValue(0);
  const impact = useSharedValue(0);
  // Completion: the icon turns away while the check draws itself in.
  const iconOut = useSharedValue(0);
  const checkDraw = useSharedValue(0);
  const checkPop = useSharedValue(0);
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

  // The track is accentSoft and the thumb strongAccent; the region the thumb
  // has covered warms toward accent as the gesture advances.
  const fill = q.accent;
  const softFill = q.accentSoft;
  const iconTint = q.onAccent;
  const doneColor = readableOn(q.accent, q.text, q.onAccent);

  // How far along the track, 0-1, read straight from the thumb.
  const ratio = useDerivedValue(() => {
    const max = maxX.get();
    return max > 0 ? clamp01(x.get() / max) : 0;
  });
  // Sprung deformation: these lag the finger a touch, which is the point.
  const stretch = useDerivedValue(() =>
    withSpring(stretchTarget(drift.get()), STRETCH_SPRING),
  );
  const tension = useDerivedValue(() =>
    withSpring(tensionTarget(ratio.get()), TENSION_SPRING),
  );
  const shape = useDerivedValue(() =>
    thumbShape(
      {
        stretch: stretch.get(),
        tension: tension.get(),
        impact: impact.get(),
        press: morning ? 0 : press.get(),
      },
      motion,
    ),
  );

  function settleBack() {
    x.set(reducedMotion ? withTiming(0, QUICK) : withSpring(0, RETURN));
    progress.set(reducedMotion ? withTiming(0, QUICK) : withSpring(0, RETURN));
    lastTick.set(0);
  }

  // The arrow-to-check moment. The icon turns away as the check draws itself
  // in, then pops and settles.
  function playDone() {
    if (reducedMotion) {
      iconOut.set(1);
      checkDraw.set(1);
      checkPop.set(1);
      return;
    }
    iconOut.set(withTiming(1, { duration: ICON_OUT_MS }));
    checkDraw.set(
      withDelay(
        CHECK_DELAY_MS,
        withTiming(1, {
          duration: CHECK_DRAW_MS,
          easing: Easing.out(Easing.cubic),
        }),
      ),
    );
    checkPop.set(withDelay(CHECK_DELAY_MS, withSpring(1, CHECK_SPRING)));
  }

  function undoDone() {
    iconOut.set(withTiming(0, { duration: 160 }));
    checkDraw.set(withTiming(0, { duration: 160 }));
    checkPop.set(withTiming(0, { duration: 160 }));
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
    playDone();
    // Resolves once the thumb has hit the end of the track, so the
    // celebration follows the slider's release instead of racing it.
    const impactReady = new Promise<void>((resolve) =>
      setTimeout(resolve, motion ? IMPACT_DELAY_MS + IMPACT_SQUASH_MS : 0),
    );
    try {
      await onComplete(measureOrigin, impactReady);
      setPhase('done');
    } catch {
      haptics.error();
      setPhase('idle');
      undoDone();
      settleBack();
    }
  }

  function commitWithoutGesture() {
    if (phase !== 'idle') return;
    const max = maxX.get();
    x.set(reducedMotion ? withTiming(max, QUICK) : withSpring(max, SNAP));
    progress.set(reducedMotion ? withTiming(1, QUICK) : withSpring(1, SNAP));
    if (motion) {
      impact.set(
        withDelay(
          IMPACT_DELAY_MS,
          withSequence(
            withTiming(1, { duration: IMPACT_SQUASH_MS }),
            withSpring(0, IMPACT_SPRING),
          ),
        ),
      );
    }
    void commit();
  }

  const pan = usePanGesture({
    enabled: phase === 'idle',
    activeOffsetX: [-8, 8],
    failOffsetY: [-16, 16],
    onBegin: () => {
      'worklet';
      press.set(withSpring(1, morning ? GRAB_IN : PRESS_IN));
      if (morning) {
        charge.set({ furthest: 0, step: 0, lastImpactAt: Date.now() });
      }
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
      // The deformation reads the finger's speed, then lets it fall away
      // shortly after the finger stops, which springs the thumb back.
      drift.set(
        withSequence(
          withTiming(event.velocityX, { duration: 0 }),
          withDelay(DRIFT_HOLD_MS, withTiming(0, { duration: DRIFT_DECAY_MS })),
        ),
      );
      const p = clamp01(next / max);
      progress.set(p);
      if (morning) {
        const previous = charge.get();
        const advanced = advanceStartDayCharge(
          previous,
          p,
          Date.now(),
          chargeLevel,
        );
        if (advanced !== previous) charge.set(advanced);
        if (advanced.step > previous.step) {
          scheduleOnRN(
            haptics.startDayCharge,
            START_DAY_CHARGE_MARKS[chargeLevel][advanced.step - 1].intensity,
          );
        }
        return;
      }
      // A tick a third of the way, and another as the commit point is
      // passed: that second one says "armed".
      const step = p >= COMMIT_AT ? 2 : p >= 0.33 ? 1 : 0;
      if (step > lastTick.get()) scheduleOnRN(haptics.tick);
      lastTick.set(step);
    },
    onFinalize: (event) => {
      'worklet';
      if (!morning) press.set(withSpring(0, PRESS_OUT));
      drift.set(withTiming(0, { duration: DRIFT_DECAY_MS }));
      const max = maxX.get();
      const p = max > 0 ? x.get() / max : 0;
      const flicked = p > FLICK_AT && velocity.get() > FLICK_VELOCITY;
      velocity.set(0);
      if ((!morning || !event.canceled) && (p > COMMIT_AT || flicked)) {
        if (morning) {
          press.set(withDelay(IMPACT_DELAY_MS, withSpring(0, GRAB_OUT)));
        }
        x.set(withSpring(max, SNAP));
        progress.set(withSpring(1, SNAP));
        if (motion) {
          // Squash against the end of the track, then rebound and settle.
          impact.set(
            withDelay(
              IMPACT_DELAY_MS,
              withSequence(
                withTiming(1, { duration: IMPACT_SQUASH_MS }),
                withSpring(0, IMPACT_SPRING),
              ),
            ),
          );
        }
        scheduleOnRN(commit);
      } else {
        // Abandoned: spring home. No success, no state change.
        if (morning) press.set(withSpring(0, GRAB_OUT));
        x.set(withSpring(0, RETURN));
        progress.set(withSpring(0, RETURN));
        lastTick.set(0);
      }
    },
  });

  function onLayout(event: LayoutChangeEvent) {
    maxX.set(event.nativeEvent.layout.width - HANDLE - PAD * 2);
  }

  const handleStyle = useAnimatedStyle(() => {
    const { scaleX, scaleY, offset } = shape.get();
    const translateX = x.get() + offset;
    if (morning) {
      const { scale, translateY, shadowOpacity, elevation } = startDayGrab(
        press.get(),
        motion,
      );
      return {
        shadowOpacity,
        elevation,
        transform: [
          { translateX },
          { translateY },
          { scaleX: scaleX * scale },
          { scaleY: scaleY * scale },
        ],
      };
    }
    return {
      transform: [{ translateX }, { scaleX }, { scaleY }],
    };
  });
  // The fill ends exactly at the thumb's leading edge, deformation included,
  // so the two move as one object.
  const fillStyle = useAnimatedStyle(() => ({
    width: fillWidth(x.get(), shape.get()),
    backgroundColor: interpolateColor(ratio.get(), [0, 1], [softFill, fill]),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ratio.get(), [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));
  const iconStyle = useAnimatedStyle(() => {
    const out = clamp01(iconOut.get() * 3);
    return {
      opacity: 1 - out,
      transform: [
        { rotate: `${iconOut.get() * -70}deg` },
        { scale: 1 - 0.5 * out },
      ],
    };
  });
  const checkStyle = useAnimatedStyle(() => {
    const pop = checkPop.get();
    return {
      opacity: clamp01(checkDraw.get() * 4),
      transform: [
        { rotate: `${(1 - pop) * -14}deg` },
        { scale: 0.5 + 0.5 * pop },
      ],
    };
  });
  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LENGTH * (1 - checkDraw.get()),
  }));

  const busy = phase !== 'idle';

  return (
    <View style={styles.wrapper}>
      <GestureDetector gesture={pan}>
        <View
          ref={trackRef}
          style={[styles.track, !morning && styles.clipTrack]}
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
          <View pointerEvents="none" style={styles.trackContent}>
            <Animated.View style={[styles.fill, fillStyle]} />
            {busy ? (
              <Text
                style={[styles.label, styles.doneLabel, { color: doneColor }]}
              >
                {doneLabel}
              </Text>
            ) : (
              <Animated.View style={[styles.labelRow, labelStyle]}>
                {/* Same width as the chevrons, so the words sit dead center. */}
                <View style={{ width: CUES_WIDTH + CUES_GAP }} />
                <Text style={styles.label}>{label}</Text>
                <Cues shimmer={shimmer} color={q.strongAccent} />
              </Animated.View>
            )}
          </View>
          <Animated.View
            pointerEvents="none"
            style={[styles.handle, morning && styles.handleShadow, handleStyle]}
          >
            <Animated.View style={iconStyle}>
              <SymbolView
                name={ICONS[tone]}
                size={22}
                weight="semibold"
                tintColor={iconTint}
              />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[styles.checkWrap, checkStyle]}
            >
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <AnimatedPath
                  d={CHECK_PATH}
                  stroke={iconTint}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  strokeDasharray={[CHECK_LENGTH, CHECK_LENGTH]}
                  animatedProps={checkProps}
                />
              </Svg>
            </Animated.View>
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
    <Animated.Text style={[{ ...type('label'), color }, style]}>
      ›
    </Animated.Text>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrapper: { gap: 8 },
    track: {
      height: HANDLE + PAD * 2,
      borderRadius: radius.slider,
      backgroundColor: q.accentSoft,
    },
    clipTrack: { overflow: 'hidden' },
    trackContent: {
      ...StyleSheet.absoluteFill,
      borderRadius: radius.slider,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    fill: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: radius.slider,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      // Equal room on both sides keeps the text centered in the track
      // while never running under the handle.
      paddingHorizontal: HANDLE + PAD * 2,
    },
    label: { ...type('label'), color: q.text, textAlign: 'center' },
    doneLabel: { paddingHorizontal: HANDLE + PAD * 2 },
    handle: {
      position: 'absolute',
      left: PAD,
      top: PAD,
      width: HANDLE,
      height: HANDLE,
      borderRadius: HANDLE / 2,
      backgroundColor: q.strongAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    handleShadow: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowRadius: 5,
    },
    checkWrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fallback: {
      alignSelf: 'center',
      minHeight: layout.hitTarget,
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    fallbackText: { ...type('button'), color: q.strongAccent },
  });
