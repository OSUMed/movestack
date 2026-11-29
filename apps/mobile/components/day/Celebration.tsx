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
import {
  DURATION,
  SHIMMER_AT_MS,
  clamp01,
  easeOutCubic,
  easeOutSoft,
  pieceX,
  pieceY,
  window01,
  type ConfettiPiece,
  type Origin,
  type Tally,
} from './celebrationMath';
import { energyPaletteFor, paletteFor } from './celebrationPalette';
import { Glyph, isGlyph } from './Glyph';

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
  return <Celebration key={event.id} event={event} onDone={clear} />;
}

function Celebration({
  event,
  onDone,
}: {
  event: CelebrationEvent;
  onDone: (id: number) => void;
}) {
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  const clock = useSharedValue(0);
  const { tone } = event;
  const total = DURATION[tone];

  useEffect(() => {
    (tone === 'morning' ? haptics.morningPeak : haptics.eveningPeak)();
    void AccessibilityInfo.announceForAccessibility(
      event.preview
        ? 'Celebration preview'
        : tone === 'morning'
          ? 'Day started'
          : 'Day ended',
    );
    if (reduced) {
      onDone(event.id);
      return;
    }
    clock.set(
      withTiming(total, { duration: total, easing: Easing.linear }, (done) => {
        'worklet';
        if (done) scheduleOnRN(onDone, event.id);
      }),
    );
  }, [clock, total, onDone, tone, reduced, event.id, event.preview]);

  // The ripple, night ring and inward sparkles are drawn where the slider
  // was. When the screen scrolls away from it they fade out together,
  // leaving only the falling celebration.
  const settled = useCelebrationStore((s) => s.settledId === event.id);
  const anchored = useSharedValue(1);
  useEffect(() => {
    if (settled) anchored.set(withTiming(0, { duration: 350 }));
  }, [settled, anchored]);
  const anchoredStyle = useAnimatedStyle(() => ({ opacity: anchored.get() }));

  if (reduced) return null;

  const palette = paletteFor(event.style, colors, dark);
  const energy = energyPaletteFor(event.style, colors, dark);

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {event.pieces
        .filter((p) => p.layer === 'celebration')
        .map((p) => (
          <Piece
            key={p.id}
            p={p}
            clock={clock}
            color={(p.layer === 'energy' ? energy : palette)[p.colorIndex]}
            accent={palette[(p.colorIndex + 2) % palette.length]}
          />
        ))}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, anchoredStyle]}
      >
        <Ripple
          clock={clock}
          origin={event.origin}
          color={tone === 'morning' ? colors.primary : colors.achievement}
          start={tone === 'morning' ? 0 : SHIMMER_AT_MS}
          length={tone === 'morning' ? 900 : 1000}
          endScale={tone === 'morning' ? 2.6 : 2}
          peak={tone === 'morning' ? 0.3 : 0.2}
        />
        {event.tally && (
          <TallyRing
            clock={clock}
            origin={event.origin}
            tally={event.tally}
            doneColor={colors.achievement}
            calmColor={colors.primary}
            quietColor={colors.mutedForeground}
          />
        )}
        {event.pieces
          .filter((p) => p.layer === 'energy')
          .map((p) => (
            <Piece
              key={p.id}
              p={p}
              clock={clock}
              color={(p.layer === 'energy' ? energy : palette)[p.colorIndex]}
              accent={palette[(p.colorIndex + 2) % palette.length]}
            />
          ))}
      </Animated.View>
    </View>
  );
}

/** Where each tick of the night ring lights up, so the cards can stamp in
 * the same rhythm. */
export const TALLY_START_MS = 450;
export const TALLY_STEP_MS = 140;
const TICK_RADIUS = 42;

/**
 * The night ring, drawn around the handle: one tick per exercise scheduled
 * today, lighting up in order. Done ticks glow gold; the rest stay soft and
 * quiet (never red, never a failure); a day with nothing scheduled gets a
 * calm, evenly lit ring. It holds for a while, then fades as the day settles.
 */
function TallyRing({
  clock,
  origin,
  tally,
  doneColor,
  calmColor,
  quietColor,
}: {
  clock: SharedValue<number>;
  origin: Origin;
  tally: Tally;
  doneColor: string;
  calmColor: string;
  quietColor: string;
}) {
  const count = tally.ticks.length;
  // The ring clears away once its last tick has had a moment to glow, well
  // before the screen moves on.
  const fadeAt = Math.max(
    2300,
    TALLY_START_MS + (count - 1) * TALLY_STEP_MS + 630,
  );
  return (
    <View
      pointerEvents="none"
      style={[styles.tallyOrigin, { left: origin.x, top: origin.y }]}
    >
      {tally.ticks.map((done, i) => (
        <Tick
          key={i}
          clock={clock}
          angle={(i * 360) / count}
          delay={TALLY_START_MS + i * TALLY_STEP_MS}
          fadeAt={fadeAt}
          color={tally.calm ? calmColor : done ? doneColor : quietColor}
          strength={tally.calm ? 0.7 : done ? 1 : 0.4}
        />
      ))}
    </View>
  );
}

function Tick({
  clock,
  angle,
  delay,
  fadeAt,
  color,
  strength,
}: {
  clock: SharedValue<number>;
  angle: number;
  delay: number;
  fadeAt: number;
  color: string;
  strength: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const p = window01(t, delay, 380);
    const out = 1 - window01(t, fadeAt, 500);
    return {
      opacity: p * strength * out,
      transform: [
        { rotate: `${angle}deg` },
        { scale: 0.3 + 0.7 * easeOutSoft(p) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.tickWrap, style]}>
      <View style={[styles.tick, { backgroundColor: color }]} />
    </Animated.View>
  );
}

const RIPPLE = 220;

/** One hairline ring spreading from the handle, like a ripple in water. */
function Ripple({
  clock,
  origin,
  color,
  start,
  length,
  endScale,
  peak,
}: {
  clock: SharedValue<number>;
  origin: Origin;
  color: string;
  /** When the ripple begins, in ms on the celebration clock. */
  start: number;
  length: number;
  endScale: number;
  peak: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = window01(clock.get(), start, length);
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

/** One falling piece, following its own physics. Paper-like shapes (rectangles,
 * streamers, petals, leaves, blossoms) flutter edge-on, streamers wave as they
 * fall, and snowflakes turn slowly. */
function Piece({
  p,
  clock,
  color,
  accent,
}: {
  p: ConfettiPiece;
  clock: SharedValue<number>;
  color: string;
  accent: string;
}) {
  const flutters =
    p.shape === 'rect' ||
    p.shape === 'streamer' ||
    p.shape === 'petal' ||
    p.shape === 'rose-petal' ||
    p.shape === 'brush-leaf' ||
    p.shape === 'bamboo-leaf' ||
    p.shape === 'leaf' ||
    p.shape === 'maple' ||
    p.shape === 'blossom';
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
    // Twinkle: brightness breathes between (1 - twinkle) and 1.
    const shimmer =
      p.twinkle > 0
        ? 1 -
          p.twinkle +
          p.twinkle *
            (0.5 +
              0.5 * Math.sin(t * p.twinkleHz * 2 * Math.PI + p.twinklePhase))
        : 1;
    // Bubbles squish a little as they rise.
    const squish =
      p.shape === 'bubble' ? 1 + 0.06 * Math.sin(p.swayPhase + 3 * t) : 1;
    return {
      opacity: fade * p.alpha * shimmer,
      transform: [
        { translateX: pieceX(p, t) },
        { translateY: pieceY(p, t) },
        { rotate: `${p.spin * t}rad` },
        { scaleX: pop * squish },
        { scaleY: (pop * flip) / squish },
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
      {p.layer === 'energy' ? (
        <Energy p={p} color={color} />
      ) : isGlyph(p.shape) ? (
        <Glyph shape={p.shape} w={p.w} h={p.h} color={color} accent={accent} />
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

/** A gesture-energy particle: a tiny bright core inside a soft halo, or a
 * thin cross for glints. Small and delicate on purpose. */
function Energy({ p, color }: { p: ConfettiPiece; color: string }) {
  if (p.shape === 'glint') {
    return (
      <>
        <View
          style={[
            styles.bar,
            {
              top: p.h / 2 - 0.5,
              left: 0,
              right: 0,
              height: 1,
              backgroundColor: color,
            },
          ]}
        />
        <View
          style={[
            styles.bar,
            {
              left: p.w / 2 - 0.5,
              top: 0,
              bottom: 0,
              width: 1,
              backgroundColor: color,
            },
          ]}
        />
      </>
    );
  }
  const round = p.shape === 'mote';
  const halo = Math.max(p.w, p.h) * (1 + 1.6 * p.glow);
  return (
    <>
      {p.glow > 0.05 && (
        <View
          style={{
            position: 'absolute',
            width: halo,
            height: halo,
            left: (p.w - halo) / 2,
            top: (p.h - halo) / 2,
            borderRadius: halo / 2,
            backgroundColor: color,
            opacity: 0.22,
          }}
        />
      )}
      <View
        style={{
          flex: 1,
          backgroundColor: color,
          borderRadius: round ? Math.min(p.w, p.h) / 2 : 1,
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', borderRadius: 1 },
  tallyOrigin: { position: 'absolute', width: 0, height: 0 },
  // A zero-size wrapper turns about the handle's centre; its tick sits
  // above that point, so rotating the wrapper walks the tick round the ring.
  tickWrap: { position: 'absolute', width: 0, height: 0 },
  tick: {
    position: 'absolute',
    left: -1.75,
    top: -(TICK_RADIUS + 10),
    width: 3.5,
    height: 10,
    borderRadius: 2,
  },
});
