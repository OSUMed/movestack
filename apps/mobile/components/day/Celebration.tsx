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
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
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
  easeOutBack,
  easeOutCubic,
  easeOutSoft,
  window01,
  type BurstParticle,
  type DriftParticle,
  type Origin,
} from './celebrationMath';

const REDUCED_MS = 1600;

/**
 * The screen-level moment that follows a successful day start or end.
 * Mounted once in the root layout so it draws above every screen, header
 * and tab bar included, and never blocks touches.
 *
 * Morning releases energy: a color wash, a shockwave, and confetti flung
 * across the screen as a sticker pops in with overshoot. Night releases
 * tension: a dusk dim, a slow bloom, breathing ripples, and light drifting
 * upward as the message settles. Both run off one clock, so every layer and
 * the haptics stay in step.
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
  const top = height * 0.3;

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
            peak={0.12}
            rise={250}
            fallStart={900}
            fall={700}
          />
          <ReducedBanner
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
            peak={0.07}
            rise={180}
            fallStart={180}
            fall={760}
          />
          <Bloom
            id="m1"
            clock={clock}
            origin={event.origin}
            size={reach * 1.4}
            color={colors.achievement}
            peak={0.3}
            grow={800}
            rise={200}
            fallStart={260}
            fall={900}
          />
          <Bloom
            id="m2"
            clock={clock}
            origin={event.origin}
            size={reach}
            color={colors.primary}
            peak={0.2}
            grow={650}
            rise={160}
            fallStart={220}
            fall={800}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.primary}
            start={0}
            length={900}
            endScale={(reach / 220) * 1.1}
            borderWidth={3}
            peak={0.5}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.achievement}
            start={110}
            length={900}
            endScale={(reach / 220) * 1.1}
            borderWidth={2}
            peak={0.4}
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
          <MorningBanner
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
            peak={0.16}
            rise={900}
            fallStart={2300}
            fall={1000}
          />
          <Bloom
            id="e1"
            clock={clock}
            origin={event.origin}
            size={reach * 1.2}
            color={colors.achievement}
            peak={0.38}
            grow={1500}
            rise={700}
            fallStart={1500}
            fall={1700}
          />
          <Bloom
            id="e2"
            clock={clock}
            origin={{ x: width / 2, y: height * 0.45 }}
            size={reach}
            color={colors.primary}
            peak={0.2}
            grow={1800}
            rise={900}
            fallStart={1700}
            fall={1500}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.achievement}
            start={0}
            length={1600}
            endScale={reach / 300}
            borderWidth={2}
            peak={0.5}
          />
          <Ring
            clock={clock}
            origin={event.origin}
            color={colors.primary}
            start={380}
            length={1600}
            endScale={reach / 300}
            borderWidth={2}
            peak={0.4}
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
          <EveningBanner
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

const RING = 220;

/** An expanding ring: a shockwave in the morning, a slow breath at night. */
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

/** One confetti piece: pops outward fast, then arcs under a little gravity
 * while spinning and fading. */
function BurstPiece({
  p,
  clock,
  color,
}: {
  p: BurstParticle;
  clock: SharedValue<number>;
  color: string;
}) {
  const w = p.kind === 'streamer' ? p.size * 0.45 : p.size;
  const h =
    p.kind === 'streamer'
      ? p.size * 1.7
      : p.kind === 'diamond'
        ? p.size * 0.9
        : p.size;
  const style = useAnimatedStyle(() => {
    const u = clamp01((clock.get() - p.delay) / p.life);
    const out = easeOutCubic(u);
    const alpha =
      u < 0.08 ? u / 0.08 : u > 0.6 ? 1 - ((u - 0.6) / 0.4) ** 2 : 1;
    return {
      opacity: u <= 0 ? 0 : alpha,
      transform: [
        { translateX: Math.cos(p.angle) * p.distance * out },
        { translateY: Math.sin(p.angle) * p.distance * out + p.fall * u * u },
        { rotate: `${p.spin * u}rad` },
        { scale: (0.4 + 0.6 * easeOutBack(clamp01(u * 6))) * (1 - 0.35 * u) },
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
      opacity: u <= 0 ? 0 : glow,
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
                top: s / 2 - 1,
                left: 0,
                right: 0,
                height: 2,
                backgroundColor: color,
              },
            ]}
          />
          <View
            style={[
              styles.bar,
              {
                left: s / 2 - 1,
                top: 0,
                bottom: 0,
                width: 2,
                backgroundColor: color,
              },
            ]}
          />
        </>
      )}
    </Animated.View>
  );
}

/** The morning sticker: pops in with overshoot, letters cascade, then lifts
 * away. */
function MorningBanner({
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
  const card = useAnimatedStyle(() => {
    const t = clock.get();
    const enter = easeOutSoft(window01(t, 120, 520));
    const exit = easeInOutSine(window01(t, 1450, 350));
    return {
      opacity: clamp01(window01(t, 120, 120) * 1.5) * (1 - exit),
      transform: [
        { rotate: '-1.5deg' },
        { scale: (0.8 + 0.2 * enter) * (1 - 0.06 * exit) },
        { translateY: -26 * exit },
      ],
    };
  });
  let letterIndex = 0;
  return (
    <View pointerEvents="none" style={[styles.bannerWrap, { top }]}>
      <Animated.View
        style={[
          styles.sticker,
          {
            backgroundColor: colors.card,
            borderColor: colors.primary,
            shadowColor: colors.primary,
          },
          card,
        ]}
      >
        <View style={styles.words}>
          {headline.split(' ').map((word, w) => (
            <View key={w} style={styles.word}>
              {word.split('').map((char, c) => (
                <Letter
                  key={c}
                  char={char}
                  index={letterIndex++}
                  clock={clock}
                  color={colors.foreground}
                />
              ))}
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function Letter({
  char,
  index,
  clock,
  color,
}: {
  char: string;
  index: number;
  clock: SharedValue<number>;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const p = window01(clock.get(), 190 + index * 32, 380);
    const back = easeOutSoft(p);
    return {
      opacity: clamp01(p * 3),
      transform: [
        { translateY: (1 - back) * 14 },
        { scale: 0.85 + 0.15 * back },
      ],
    };
  });
  return (
    <Animated.Text style={[styles.letter, { color }, style]}>
      {char}
    </Animated.Text>
  );
}

/** The night message: no pop, no bounce. It eases in, settles, and fades
 * slowly as the day comes to rest. */
function EveningBanner({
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
  const card = useAnimatedStyle(() => {
    const t = clock.get();
    const enter = easeOutCubic(window01(t, 350, 900));
    const exit = easeInOutSine(window01(t, 2500, 700));
    return {
      opacity: enter * (1 - exit),
      transform: [
        { translateY: (1 - enter) * 14 - exit * 10 },
        { scale: 1.06 - 0.06 * enter },
      ],
    };
  });
  const sub = useAnimatedStyle(() => ({
    opacity: easeOutCubic(window01(clock.get(), 750, 800)),
  }));
  return (
    <View pointerEvents="none" style={[styles.bannerWrap, { top }]}>
      <Animated.View
        style={[
          styles.sticker,
          styles.eveningCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.achievement,
            shadowColor: colors.achievement,
          },
          card,
        ]}
      >
        <Animated.Text
          style={[styles.eveningHeadline, { color: colors.foreground }]}
        >
          {headline}
        </Animated.Text>
        {detail && (
          <Animated.Text
            style={[styles.detail, { color: colors.mutedForeground }, sub]}
          >
            {detail}
          </Animated.Text>
        )}
      </Animated.View>
    </View>
  );
}

/** Reduce Motion: no movement at all, just a gentle fade in and out. */
function ReducedBanner({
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
    return { opacity: window01(t, 0, 250) * (1 - window01(t, 1200, 350)) };
  });
  return (
    <View pointerEvents="none" style={[styles.bannerWrap, { top }]}>
      <Animated.View
        style={[
          styles.sticker,
          styles.eveningCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.primary,
            shadowColor: colors.primary,
          },
          style,
        ]}
      >
        <Animated.Text
          style={[styles.eveningHeadline, { color: colors.foreground }]}
        >
          {headline}
        </Animated.Text>
        {detail && (
          <Animated.Text
            style={[styles.detail, { color: colors.mutedForeground }]}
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
  bannerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  sticker: {
    borderWidth: 3,
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 26,
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 14,
    rowGap: 2,
  },
  word: { flexDirection: 'row' },
  letter: { fontSize: 30, fontWeight: '700', letterSpacing: 0 },
  eveningCard: { alignItems: 'center', gap: 6, borderWidth: 2 },
  eveningHeadline: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 0,
    textAlign: 'center',
  },
  detail: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
