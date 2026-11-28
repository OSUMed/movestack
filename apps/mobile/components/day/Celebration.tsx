import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import {
  useCelebrationStore,
  type CelebrationEvent,
} from '@/stores/celebrationStore';
import type { ThemeTokens } from '@/theme/tokens';
import {
  DURATION,
  clamp01,
  easeOutCubic,
  easeOutSoft,
  pieceX,
  pieceY,
  window01,
  type ConfettiPiece,
  type Origin,
} from './celebrationMath';

/**
 * The small moment of delight when the day starts or ends. Mounted once in
 * the root layout so it draws above every screen, header and tab bar
 * included, and never blocks a touch.
 *
 * It is all motion and no chrome: no text, no card, no dimming. Confetti
 * pours in from the top across the full width while a few extra pieces pop
 * up from the slider handle, and a hairline ripple spreads from it. Every
 * piece follows its own physics (air drag toward a terminal speed, sway,
 * tumble, paper flutter), so nothing moves in unison. Morning is quick and
 * bright; night is the same shower slowed to a drift of soft petals and
 * sparkles. All of it runs off one clock, in step with the haptics.
 *
 * With Reduce Motion on, nothing is drawn: the haptic and a screen-reader
 * announcement still mark the moment.
 */
export function CelebrationHost() {
  const event = useCelebrationStore((s) => s.event);
  const clear = useCelebrationStore((s) => s.clear);
  if (!event) return null;
  return (
    <Celebration key={event.id} event={event} onDone={() => clear(event.id)} />
  );
}

function Celebration({
  event,
  onDone,
}: {
  event: CelebrationEvent;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const clock = useSharedValue(0);
  const { tone } = event;
  const total = DURATION[tone];

  useEffect(() => {
    (tone === 'morning' ? haptics.morningPeak : haptics.eveningPeak)();
    void AccessibilityInfo.announceForAccessibility(
      tone === 'morning' ? 'Day started' : 'Day ended',
    );
    if (reduced) {
      onDone();
      return;
    }
    clock.set(
      withTiming(total, { duration: total, easing: Easing.linear }, (done) => {
        'worklet';
        if (done) scheduleOnRN(onDone);
      }),
    );
  }, [clock, total, onDone, tone, reduced]);

  if (reduced) return null;

  const palette =
    tone === 'morning' ? morningPalette(colors) : eveningPalette(colors);

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Ripple
        clock={clock}
        origin={event.origin}
        color={tone === 'morning' ? colors.primary : colors.achievement}
        length={tone === 'morning' ? 900 : 1500}
        endScale={tone === 'morning' ? 2.6 : 2.2}
        peak={tone === 'morning' ? 0.3 : 0.22}
      />
      {event.pieces.map((p) => (
        <Piece key={p.id} p={p} clock={clock} color={palette[p.colorIndex]} />
      ))}
    </View>
  );
}

// Every color comes from the active theme, so each theme gets its own
// celebration from one implementation.
const morningPalette = (c: ThemeTokens) => [
  c.primary,
  c.achievement,
  c.warm,
  c.progressComplete.gradientEnd,
  c.progressComplete.sparkle ?? c.warm,
  c.chart[1],
];
const eveningPalette = (c: ThemeTokens) => [
  c.achievement,
  c.primary,
  c.progressComplete.sparkle ?? c.warm,
  c.chart[2],
  c.warm,
];

const RIPPLE = 220;

/** One hairline ring spreading from the handle, like a ripple in water. */
function Ripple({
  clock,
  origin,
  color,
  length,
  endScale,
  peak,
}: {
  clock: SharedValue<number>;
  origin: Origin;
  color: string;
  length: number;
  endScale: number;
  peak: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = window01(clock.get(), 0, length);
    return {
      opacity: p <= 0 ? 0 : peak * (1 - p) ** 1.5,
      transform: [{ scale: 0.08 + (endScale - 0.08) * easeOutCubic(p) }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: origin.x - RIPPLE / 2,
          top: origin.y - RIPPLE / 2,
          width: RIPPLE,
          height: RIPPLE,
          borderRadius: RIPPLE / 2,
          borderWidth: 1.5,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}

/** One piece of confetti, following its own physics. Rectangles, streamers
 * and petals flutter edge-on like paper, and streamers wave as they fall. */
function Piece({
  p,
  clock,
  color,
}: {
  p: ConfettiPiece;
  clock: SharedValue<number>;
  color: string;
}) {
  const flutters =
    p.shape === 'rect' || p.shape === 'streamer' || p.shape === 'petal';
  const waves = p.shape === 'streamer';

  const style = useAnimatedStyle(() => {
    const ms = clock.get() - p.delay;
    if (ms <= 0) return { opacity: 0 };
    const t = ms / 1000;
    const u = clamp01(ms / p.life);
    const fade = clamp01(ms / 140) * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
    const flip = flutters
      ? Math.max(0.2, Math.abs(Math.cos(p.flipPhase + p.flipHz * Math.PI * t)))
      : 1;
    const wave = waves
      ? 0.45 * Math.sin(p.swayPhase * 2 + p.swayHz * 5 * t)
      : 0;
    // A soft pop-in so pieces unfold instead of appearing.
    const pop = 0.6 + 0.4 * easeOutSoft(clamp01(ms / 220));
    return {
      opacity: fade,
      transform: [
        { translateX: pieceX(p, t) },
        { translateY: pieceY(p, t) },
        { rotate: `${p.spin * t}rad` },
        { scaleX: pop },
        { scaleY: pop * flip },
        { skewX: `${wave}rad` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: p.w,
          height: p.h,
          marginLeft: -p.w / 2,
          marginTop: -p.h / 2,
        },
        style,
      ]}
    >
      {p.shape === 'sparkle' ? (
        <>
          <View
            style={[
              styles.bar,
              {
                top: p.h / 2 - 0.75,
                left: 0,
                right: 0,
                height: 1.5,
                backgroundColor: color,
              },
            ]}
          />
          <View
            style={[
              styles.bar,
              {
                left: p.w / 2 - 0.75,
                top: 0,
                bottom: 0,
                width: 1.5,
                backgroundColor: color,
              },
            ]}
          />
        </>
      ) : (
        <View
          style={{
            flex: 1,
            backgroundColor: color,
            borderRadius:
              p.shape === 'dot' || p.shape === 'petal'
                ? Math.min(p.w, p.h) / 2
                : p.shape === 'diamond'
                  ? 2
                  : 1.5,
            transform: p.shape === 'diamond' ? [{ rotate: '45deg' }] : [],
          }}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', borderRadius: 1 },
});
