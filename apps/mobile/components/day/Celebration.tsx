import { useEffect } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  RadialGradient,
  Stop,
} from 'react-native-svg';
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
  easeInOutSine,
  easeOutCubic,
  easeOutSoft,
  window01,
  type BurstParticle,
  type DriftParticle,
  type Origin,
} from './celebrationMath';

const REDUCED_MS = 1600;

/**
 * The quiet moment that follows a successful day start or end. Mounted once
 * in the root layout so it draws above every screen, header and tab bar
 * included, and never blocks touches.
 *
 * Nothing here has a box around it. The headline is set directly on the
 * screen, with the page behind it softly veiled in the theme's background
 * color so it stays readable without a card. Morning is a gentle waking:
 * light swelling in, airy confetti drifting wide, the words rising letter by
 * letter. Night is slower and dimmer still: a dusk dim, a breath of light,
 * and sparkles rising as the message settles. Everything runs off one clock,
 * so every layer and the haptics stay in step.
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
  const { width, height } = useWindowDimensions();
  const clock = useSharedValue(0);
  const total = reduced ? REDUCED_MS : DURATION[event.tone];
  const { tone, headline, detail } = event;

  useEffect(() => {
    clock.set(
      withTiming(total, { duration: total, easing: Easing.linear }, (done) => {
        'worklet';
        if (done) scheduleOnRN(onDone);
      }),
    );
    (tone === 'morning' ? haptics.morningPeak : haptics.eveningPeak)();
    void AccessibilityInfo.announceForAccessibility(
      detail ? `${headline}. ${detail}` : headline,
    );
  }, [clock, total, onDone, tone, headline, detail]);

  const reach = Math.min(1100, Math.hypot(width, height));
  const top = height * 0.27;
  const veilY = top + 46;

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {reduced ? (
        <>
          <Tint
            clock={clock}
            color={colors.primary}
            peak={0.08}
            rise={300}
            fallStart={900}
            fall={700}
          />
          <Veil
            clock={clock}
            y={veilY}
            width={width}
            color={colors.background}
            peak={0.6}
            start={0}
            rise={300}
            holdUntil={1100}
            fall={400}
          />
          <ReducedText
            clock={clock}
            headline={headline}
            detail={detail}
            colors={colors}
            top={top}
          />
        </>
      ) : event.tone === 'morning' ? (
        <>
          <Tint
            clock={clock}
            color={colors.primary}
            peak={0.045}
            rise={420}
            fallStart={420}
            fall={900}
          />
          <Bloom
            id="m1"
            clock={clock}
            origin={event.origin}
            size={reach * 1.4}
            color={colors.achievement}
            peak={0.2}
            grow={1100}
            rise={420}
            fallStart={500}
            fall={1300}
          />
          <Bloom
            id="m2"
            clock={clock}
            origin={event.origin}
            size={reach}
            color={colors.primary}
            peak={0.13}
            grow={900}
            rise={380}
            fallStart={450}
            fall={1200}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.primary}
            start={0}
            length={1400}
            endScale={(reach / 220) * 1.1}
            borderWidth={1.5}
            peak={0.28}
          />
          <Veil
            clock={clock}
            y={veilY}
            width={width}
            color={colors.background}
            peak={0.7}
            start={80}
            rise={520}
            holdUntil={1900}
            fall={600}
          />
          <View
            pointerEvents="none"
            style={[
              styles.origin,
              { left: event.origin.x, top: event.origin.y },
            ]}
          >
            {event.particles.map((p) => (
              <BurstPiece
                key={p.id}
                p={p}
                clock={clock}
                color={morningPalette(colors)[p.colorIndex]}
              />
            ))}
          </View>
          <MorningText
            clock={clock}
            headline={headline}
            colors={colors}
            top={top}
          />
        </>
      ) : (
        <>
          <Tint
            clock={clock}
            color={colors.focus.bgTo}
            peak={0.1}
            rise={1100}
            fallStart={2500}
            fall={1000}
          />
          <Bloom
            id="e1"
            clock={clock}
            origin={event.origin}
            size={reach * 1.2}
            color={colors.achievement}
            peak={0.26}
            grow={1700}
            rise={900}
            fallStart={1700}
            fall={1700}
          />
          <Bloom
            id="e2"
            clock={clock}
            origin={{ x: width / 2, y: height * 0.45 }}
            size={reach}
            color={colors.primary}
            peak={0.14}
            grow={2000}
            rise={1000}
            fallStart={1900}
            fall={1600}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.achievement}
            start={0}
            length={2000}
            endScale={reach / 300}
            borderWidth={1.5}
            peak={0.3}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.primary}
            start={450}
            length={2000}
            endScale={reach / 300}
            borderWidth={1.5}
            peak={0.22}
          />
          <Veil
            clock={clock}
            y={veilY}
            width={width}
            color={colors.background}
            peak={0.6}
            start={200}
            rise={900}
            holdUntil={2800}
            fall={700}
          />
          <View
            pointerEvents="none"
            style={[
              styles.origin,
              { left: event.origin.x, top: event.origin.y },
            ]}
          >
            {event.particles.map((p) => (
              <DriftPiece
                key={p.id}
                p={p}
                clock={clock}
                color={eveningPalette(colors)[p.colorIndex]}
              />
            ))}
          </View>
          <EveningText
            clock={clock}
            headline={headline}
            detail={detail}
            colors={colors}
            top={top}
          />
        </>
      )}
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

/** A flat, screen-wide color pulse: the whole app lighting up or dimming. */
function Tint({
  clock,
  color,
  peak,
  rise,
  fallStart,
  fall,
}: {
  clock: SharedValue<number>;
  color: string;
  peak: number;
  rise: number;
  fallStart: number;
  fall: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const up = easeOutCubic(window01(t, 0, rise));
    const down = easeInOutSine(window01(t, fallStart, fall));
    return { opacity: peak * up * (1 - down) };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: color }, style]}
    />
  );
}

/** A soft radial light that swells out from a point. */
function Bloom({
  id,
  clock,
  origin,
  size,
  color,
  peak,
  grow,
  rise,
  fallStart,
  fall,
}: {
  id: string;
  clock: SharedValue<number>;
  origin: Origin;
  size: number;
  color: string;
  peak: number;
  grow: number;
  rise: number;
  fallStart: number;
  fall: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const swell = easeOutCubic(window01(t, 0, grow));
    const up = easeOutCubic(window01(t, 0, rise));
    const down = easeInOutSine(window01(t, fallStart, fall));
    return {
      opacity: peak * up * (1 - down),
      transform: [{ scale: 0.15 + 0.85 * swell }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: origin.x - size / 2,
          top: origin.y - size / 2,
          width: size,
          height: size,
        },
        style,
      ]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** A feathered patch of the theme's background color behind the headline.
 * It has no edge: it just lets the page behind the words fade back, so
 * they stay readable without a card. No scaling, only opacity. */
function Veil({
  clock,
  y,
  width,
  color,
  peak,
  start,
  rise,
  holdUntil,
  fall,
}: {
  clock: SharedValue<number>;
  y: number;
  width: number;
  color: string;
  peak: number;
  start: number;
  rise: number;
  holdUntil: number;
  fall: number;
}) {
  const w = width * 1.4;
  const h = 320;
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const up = easeOutCubic(window01(t, start, rise));
    const down = easeInOutSine(window01(t, holdUntil, fall));
    return { opacity: peak * up * (1 - down) };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (width - w) / 2,
          top: y - h / 2,
          width: w,
          height: h,
        },
        style,
      ]}
    >
      <Svg width={w} height={h}>
        <Defs>
          <RadialGradient id="veil" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.7} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx={w / 2}
          cy={h / 2}
          rx={w / 2}
          ry={h / 2}
          fill="url(#veil)"
        />
      </Svg>
    </Animated.View>
  );
}

const RING = 220;

/** A single hairline ring spreading outward, like a ripple in still water. */
function Ring({
  clock,
  origin,
  color,
  start,
  length,
  endScale,
  borderWidth,
  peak,
}: {
  clock: SharedValue<number>;
  origin: Origin;
  color: string;
  start: number;
  length: number;
  endScale: number;
  borderWidth: number;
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
          left: origin.x - RING / 2,
          top: origin.y - RING / 2,
          width: RING,
          height: RING,
          borderRadius: RING / 2,
          borderWidth,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}

/** One piece of morning confetti: small and translucent, it unfolds
 * outward, drifts, turns slowly, and fades like dust in morning light. */
function BurstPiece({
  p,
  clock,
  color,
}: {
  p: BurstParticle;
  clock: SharedValue<number>;
  color: string;
}) {
  const w = p.kind === 'streamer' ? p.size * 0.35 : p.size;
  const h =
    p.kind === 'streamer'
      ? p.size * 1.5
      : p.kind === 'diamond'
        ? p.size * 0.9
        : p.size;
  const style = useAnimatedStyle(() => {
    const u = clamp01((clock.get() - p.delay) / p.life);
    const out = easeOutCubic(u);
    const alpha =
      u < 0.15 ? u / 0.15 : u > 0.5 ? 1 - ((u - 0.5) / 0.5) ** 2 : 1;
    return {
      opacity: u <= 0 ? 0 : alpha * 0.85,
      transform: [
        { translateX: Math.cos(p.angle) * p.distance * out },
        { translateY: Math.sin(p.angle) * p.distance * out + p.fall * u * u },
        { rotate: `${p.spin * u}rad` },
        { scale: (0.5 + 0.5 * easeOutSoft(clamp01(u * 4))) * (1 - 0.25 * u) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: -w / 2,
          top: -h / 2,
          width: w,
          height: h,
          borderRadius:
            p.kind === 'dot' ? w / 2 : p.kind === 'streamer' ? 2 : 3,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

/** One piece of night light: rises slowly, sways, and twinkles. */
function DriftPiece({
  p,
  clock,
  color,
}: {
  p: DriftParticle;
  clock: SharedValue<number>;
  color: string;
}) {
  const s = p.size;
  const style = useAnimatedStyle(() => {
    const u = clamp01((clock.get() - p.delay) / p.life);
    const glow =
      Math.sin(Math.PI * u) ** 1.2 * (0.65 + 0.35 * Math.sin(u * p.twinkle));
    return {
      opacity: u <= 0 ? 0 : glow * 0.8,
      transform: [
        { translateX: p.dx + Math.sin(u * p.swayTurns * Math.PI * 2) * p.sway },
        { translateY: p.dy - p.rise * easeOutCubic(u) },
        { scale: 0.6 + 0.4 * u },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: -s / 2,
          top: -s / 2,
          width: s,
          height: s,
        },
        style,
      ]}
    >
      {p.kind === 'dot' ? (
        <View
          style={{ flex: 1, borderRadius: s / 2, backgroundColor: color }}
        />
      ) : (
        <>
          <View
            style={[
              styles.bar,
              {
                top: s / 2 - 0.5,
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
                left: s / 2 - 0.5,
                top: 0,
                bottom: 0,
                width: 1,
                backgroundColor: color,
              },
            ]}
          />
        </>
      )}
    </Animated.View>
  );
}

/** The morning headline, set straight onto the screen. The letters rise one
 * after another with a barely-there overshoot, hold, then lift away. */
function MorningText({
  clock,
  headline,
  colors,
  top,
}: {
  clock: SharedValue<number>;
  headline: string;
  colors: ThemeTokens;
  top: number;
}) {
  const wrap = useAnimatedStyle(() => {
    const exit = easeInOutSine(window01(clock.get(), 1900, 600));
    return { opacity: 1 - exit, transform: [{ translateY: -10 * exit }] };
  });
  let letterIndex = 0;
  return (
    <View pointerEvents="none" style={[styles.textWrap, { top }]}>
      <Animated.View style={[styles.words, wrap]}>
        {headline.split(' ').map((word, w) => (
          <View key={w} style={styles.word}>
            {word.split('').map((char, c) => (
              <Letter
                key={c}
                char={char}
                index={letterIndex++}
                clock={clock}
                color={colors.foreground}
                halo={colors.background}
              />
            ))}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

function Letter({
  char,
  index,
  clock,
  color,
  halo,
}: {
  char: string;
  index: number;
  clock: SharedValue<number>;
  color: string;
  halo: string;
}) {
  const style = useAnimatedStyle(() => {
    const p = window01(clock.get(), 150 + index * 26, 520);
    const soft = easeOutSoft(p);
    return {
      opacity: clamp01(p * 2.5),
      transform: [
        { translateY: (1 - soft) * 12 },
        { scale: 0.92 + 0.08 * soft },
      ],
    };
  });
  return (
    <Animated.Text
      style={[
        styles.letter,
        {
          color,
          textShadowColor: halo,
          textShadowRadius: 12,
          textShadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

/** The night message: no spring, no scaling. It fades up a few points,
 * rests, and fades away slowly as the day comes to a close. */
function EveningText({
  clock,
  headline,
  detail,
  colors,
  top,
}: {
  clock: SharedValue<number>;
  headline: string;
  detail?: string;
  colors: ThemeTokens;
  top: number;
}) {
  const wrap = useAnimatedStyle(() => {
    const t = clock.get();
    const enter = easeOutCubic(window01(t, 400, 1100));
    const exit = easeInOutSine(window01(t, 2800, 700));
    return {
      opacity: enter * (1 - exit),
      transform: [{ translateY: (1 - enter) * 8 - exit * 8 }],
    };
  });
  const sub = useAnimatedStyle(() => ({
    opacity: easeOutCubic(window01(clock.get(), 900, 900)),
  }));
  const halo = {
    textShadowColor: colors.background,
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
  };
  return (
    <View pointerEvents="none" style={[styles.textWrap, { top }]}>
      <Animated.View style={[styles.eveningBlock, wrap]}>
        <Animated.Text
          style={[styles.eveningHeadline, halo, { color: colors.foreground }]}
        >
          {headline}
        </Animated.Text>
        {detail && (
          <Animated.Text
            style={[
              styles.detail,
              halo,
              { color: colors.mutedForeground },
              sub,
            ]}
          >
            {detail}
          </Animated.Text>
        )}
      </Animated.View>
    </View>
  );
}

/** Reduce Motion: no movement at all, just a gentle fade in and out. */
function ReducedText({
  clock,
  headline,
  detail,
  colors,
  top,
}: {
  clock: SharedValue<number>;
  headline: string;
  detail?: string;
  colors: ThemeTokens;
  top: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    return { opacity: window01(t, 0, 300) * (1 - window01(t, 1200, 400)) };
  });
  const halo = {
    textShadowColor: colors.background,
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
  };
  return (
    <View pointerEvents="none" style={[styles.textWrap, { top }]}>
      <Animated.View style={[styles.eveningBlock, style]}>
        <Animated.Text
          style={[styles.eveningHeadline, halo, { color: colors.foreground }]}
        >
          {headline}
        </Animated.Text>
        {detail && (
          <Animated.Text
            style={[styles.detail, halo, { color: colors.mutedForeground }]}
          >
            {detail}
          </Animated.Text>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { position: 'absolute', width: 0, height: 0 },
  bar: { position: 'absolute', borderRadius: 1 },
  textWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 12,
    rowGap: 2,
  },
  word: { flexDirection: 'row' },
  letter: { fontSize: 32, fontWeight: '600', letterSpacing: -0.2 },
  eveningBlock: { alignItems: 'center', gap: 6 },
  eveningHeadline: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  detail: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
