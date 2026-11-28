import { ThemeLandscape } from '@/components/quiet/ThemeLandscape';
import { useTheme } from '@/hooks/useTheme';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  PATH_D,
  PATH_LENGTH,
  VIEWBOX,
  fractionOf,
  pointAt,
  tierFor,
  type EnergyTier,
} from '@/lib/journeyGeometry';
import { arrivalBurst, energyField } from '@/lib/journeyParticles';
import { space, type, type QuietPalette } from '@/theme/quietJoy';
import { Destination, Sparkle } from './destinations';
import { OriginalJourneyLandscape } from './OriginalJourneyArt';
import { Spark } from './Spark';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const ENTER_MS = 220;
/** The traveler sets off a beat after the section has settled in. */
const SET_OFF_MS = 150;
const STROKE = 9;
const DEST = { x: 300, y: 30 };
const DEST_SIZE = 32;
const TRAVELER = 36;

const HALO: Record<EnergyTier, { size: number; opacity: number }> = {
  steady: { size: 0, opacity: 0 },
  building: { size: 28, opacity: 0.18 },
  final: { size: 32, opacity: 0.24 },
  almost: { size: 36, opacity: 0.3 },
  arrived: { size: 32, opacity: 0.2 },
};

export interface WeeklyJourneyProps {
  /** The week's plan: the sum of every exercise's weekly target. */
  total: number;
  /** Capped progress after today, and before it. */
  progress: number;
  previous: number;
  /** One data-grounded sentence, or null. */
  insight: string | null;
  /** The sentence marks a genuine milestone, so it earns a sparkle. */
  milestone: boolean;
  /** Play the entrance and the journey (just ended), or show it settled
   * (restored). */
  animate: boolean;
  /** Wait this long before starting. */
  delay: number;
}

/**
 * The Weekly Journey: a winding trail from lower left to upper right, a
 * traveler on it at exactly this week's progress along the path's real
 * length, and a small theme-specific destination at its end. When the day
 * ends, the traveler moves from where the week stood to where it stands now,
 * revealing the trail behind it; the nearer the destination, the more quiet
 * energy gathers around it, and arriving there gets a small payoff.
 *
 * The position is never sprung: only the traveler's scale and the effects
 * around it are. Everything animates on the UI thread from shared values.
 */
export function WeeklyJourney(props: WeeklyJourneyProps) {
  return (
    <QuietSurface context="immersive">
      <Journey {...props} />
    </QuietSurface>
  );
}

function Journey({
  total,
  progress,
  previous,
  insight,
  milestone,
  animate,
  delay,
}: WeeklyJourneyProps) {
  const styles = useQuietStyles(makeStyles);
  const { q, dark } = useQuiet();
  const { theme } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const scale = width / VIEWBOX.width;

  const before = fractionOf(previous, total);
  const after = fractionOf(progress, total);
  const gained = Math.max(0, progress - previous);
  const hasPlan = total > 0;
  // A fictional increase is never animated: travel needs real progress.
  const travels = animate && !reduced && hasPlan && gained > 0;
  const arrives = travels && before < 1 && after >= 1;
  const tier = tierFor(after);
  const seed = total * 1009 + progress * 31 + 7;
  const field = useMemo(() => energyField(seed, tier), [seed, tier]);
  const burst = useMemo(() => arrivalBurst(seed), [seed]);

  // Shared values: the journey's position and everything that rides on it.
  const enter = useSharedValue(animate ? 0 : 1);
  const p = useSharedValue(travels ? before : after);
  const energy = useSharedValue(travels ? 0 : 1);
  const moving = useSharedValue(0);
  const landed = useSharedValue(1);
  const arrive = useSharedValue(0);
  const burstT = useSharedValue(0);
  const destScale = useSharedValue(1);
  const complete = useSharedValue(
    after >= 1 || arrives ? (arrives ? 0 : 1) : 0,
  );
  const glintT = useSharedValue(0);

  const duration = 700 + 400 * Math.min(1, (after - before) / 0.3);
  const start = delay + ENTER_MS + SET_OFF_MS;
  const landAt = start + duration;

  useEffect(() => {
    if (!animate) return;
    enter.set(
      withDelay(delay, withTiming(1, { duration: reduced ? 150 : ENTER_MS })),
    );
    if (!travels) return;

    const ease = Easing.inOut(Easing.cubic);
    p.set(withDelay(start, withTiming(after, { duration, easing: ease })));
    energy.set(withDelay(start, withTiming(1, { duration: duration + 500 })));
    moving.set(
      withDelay(
        start,
        withSequence(
          withTiming(1, { duration: 140 }),
          withDelay(duration - 140, withTiming(0, { duration: 350 })),
        ),
      ),
    );
    // The traveler's scale settles with a little life; its position never
    // overshoots.
    landed.set(
      withDelay(
        landAt,
        withSequence(
          withTiming(1.28, { duration: 110 }),
          withSpring(1, { damping: 7, stiffness: 240 }),
        ),
      ),
    );
    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(haptics.tick, landAt),
    ];
    if (tier === 'final' || tier === 'almost') {
      // The destination answers: a readiness shimmer, and for the last
      // stretch a brief twinkle.
      glintT.set(
        withDelay(
          landAt + 80,
          withSequence(
            withTiming(1, { duration: 280 }),
            withTiming(0, { duration: 420 }),
          ),
        ),
      );
    }
    if (arrives) {
      complete.set(withDelay(landAt, withTiming(1, { duration: 400 })));
      arrive.set(
        withDelay(
          landAt + 120,
          withTiming(1, { duration: 520, easing: Easing.in(Easing.quad) }),
        ),
      );
      destScale.set(
        withDelay(
          landAt + 520,
          withSequence(
            withTiming(0.86, { duration: 110 }),
            withSpring(1, { damping: 5, stiffness: 200 }),
          ),
        ),
      );
      burstT.set(
        withDelay(
          landAt + 600,
          withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) }),
        ),
      );
      timers.push(setTimeout(haptics.softSnap, landAt + 600));
    }
    return () => timers.forEach(clearTimeout);
  }, [
    animate,
    travels,
    arrives,
    tier,
    reduced,
    delay,
    start,
    duration,
    landAt,
    after,
    enter,
    p,
    energy,
    moving,
    landed,
    arrive,
    burstT,
    destScale,
    complete,
    glintT,
  ]);

  const sectionStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateY: (1 - enter.get()) * 8 }],
  }));
  const trailProps = useAnimatedProps(() => ({
    strokeDashoffset: PATH_LENGTH * (1 - p.get()),
    strokeOpacity: p.get() > 0.002 ? 1 : 0,
  }));
  const travelerStyle = useAnimatedStyle(() => {
    const at = pointAt(p.get());
    return {
      transform: [
        { translateX: at.x * scale - (TRAVELER * scale) / 2 },
        { translateY: at.y * scale - (TRAVELER * scale) / 2 },
        { scale: landed.get() },
      ],
    };
  });
  const destStyle = useAnimatedStyle(() => ({
    opacity:
      0.6 + 0.4 * complete.get() + 0.12 * glintT.get() * (1 - complete.get()),
    transform: [{ scale: destScale.get() }],
  }));
  const glintStyle = useAnimatedStyle(() => ({
    opacity: glintT.get() * (tier === 'almost' ? 0.9 : 0.55),
    transform: [{ scale: 0.7 + 0.5 * glintT.get() }],
  }));

  const showParticles = !reduced && hasPlan;
  const halo = HALO[tier];
  const summary = [
    hasPlan
      ? `Weekly practice: ${progress} of ${total} planned practices completed.`
      : 'Weekly practice: no weekly targets set.',
    gained > 0 ? `${gained} added today.` : null,
    insight,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Animated.View style={sectionStyle} accessible accessibilityLabel={summary}>
      <Text style={styles.title} accessibilityRole="header">
        This week
      </Text>
      <Text style={styles.support}>A little further, a little freer.</Text>

      <View
        style={styles.canvas}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        importantForAccessibility="no-hide-descendants"
      >
        {width > 0 && (
          <View style={{ width, height: scale * VIEWBOX.height }}>
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { opacity: 0.24, overflow: 'hidden', borderRadius: 12 },
              ]}
            >
              <ThemeLandscape themeId={theme.id} dark={dark} />
              <OriginalJourneyLandscape themeId={theme.id} q={q} dark={dark} />
            </View>
            <Svg
              width={width}
              height={scale * VIEWBOX.height}
              viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
            >
              <Path
                d={PATH_D}
                stroke={q.accentSoft}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <AnimatedPath
                d={PATH_D}
                stroke={q.accent}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
                animatedProps={trailProps}
              />
            </Svg>

            <Animated.View
              pointerEvents="none"
              style={[
                fixed.abs,
                { width: TRAVELER * scale, height: TRAVELER * scale },
                travelerStyle,
              ]}
            >
              <Traveler q={q} scale={scale} halo={halo} />
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[
                fixed.abs,
                {
                  left: (DEST.x - DEST_SIZE / 2) * scale,
                  top: (DEST.y - DEST_SIZE / 2) * scale,
                  width: DEST_SIZE * scale,
                  height: DEST_SIZE * scale,
                },
                destStyle,
              ]}
            >
              <Destination size={DEST_SIZE * scale} q={q} themeId={theme.id} />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[
                fixed.abs,
                {
                  left: (DEST.x - 11) * scale,
                  top: (DEST.y - 11) * scale,
                },
                glintStyle,
              ]}
            >
              <Sparkle size={22 * scale} color={q.motif} />
            </Animated.View>

            {showParticles &&
              field.map((particle, i) => (
                <Spark
                  key={i}
                  particle={particle}
                  scale={scale}
                  progress={p}
                  energy={energy}
                  moving={moving}
                  arrive={arrive}
                  dest={DEST}
                  color={i % 2 === 0 ? q.motif : q.accent}
                />
              ))}
            {arrives &&
              burst.map((spark, i) => (
                <BurstSpark
                  key={i}
                  spark={spark}
                  scale={scale}
                  t={burstT}
                  color={q.motif}
                />
              ))}
          </View>
        )}
      </View>

      {hasPlan && (
        <View style={styles.labels}>
          <Text style={styles.count}>
            {progress} of {total} planned practices
          </Text>
          {gained > 0 && (
            <Animated.Text
              entering={
                travels ? FadeIn.delay(landAt).duration(350) : undefined
              }
              style={styles.today}
            >
              +{gained} today
            </Animated.Text>
          )}
        </View>
      )}

      {insight && (
        <Animated.View
          entering={
            travels ? FadeIn.delay(landAt + 250).duration(500) : undefined
          }
          style={styles.insightRow}
        >
          {milestone && (
            <SymbolView
              name={{
                ios: 'sparkles',
                android: 'auto_awesome',
                web: 'auto_awesome',
              }}
              size={14}
              tintColor={q.strongAccent}
            />
          )}
          <Text style={styles.insight}>{insight}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** The traveler: a ring with the screen's own background inside, and an
 * accent dot at its heart, in a soft halo that grows as the destination
 * nears. The same in every theme. */
function Traveler({
  q,
  scale,
  halo,
}: {
  q: QuietPalette;
  scale: number;
  halo: { size: number; opacity: number };
}) {
  const ring = 18 * scale;
  const dot = 8 * scale;
  return (
    <View style={fixed.travelerBox}>
      {halo.size > 0 && (
        <View
          style={{
            position: 'absolute',
            width: halo.size * scale,
            height: halo.size * scale,
            borderRadius: halo.size * scale,
            backgroundColor: q.accent,
            opacity: halo.opacity,
          }}
        />
      )}
      <View
        style={{
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: 2 * scale,
          borderColor: q.strongAccent,
          backgroundColor: q.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: q.accent,
          }}
        />
      </View>
    </View>
  );
}

/** One spark of the arrival burst, flying out from the destination and
 * dissolving. */
function BurstSpark({
  spark,
  scale,
  t,
  color,
}: {
  spark: { angle: number; distance: number; size: number };
  scale: number;
  t: import('react-native-reanimated').SharedValue<number>;
  color: string;
}) {
  const box = spark.size * 2.6 * scale;
  const style = useAnimatedStyle(() => {
    const k = t.get();
    return {
      opacity: Math.sin(Math.PI * k) * 0.95,
      transform: [
        {
          translateX:
            (DEST.x + Math.cos(spark.angle) * spark.distance * k) * scale -
            box / 2,
        },
        {
          translateY:
            (DEST.y + Math.sin(spark.angle) * spark.distance * k) * scale -
            box / 2,
        },
        { scale: 0.6 + 0.6 * k },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[fixed.abs, style]}>
      <Sparkle size={box} color={color} />
    </Animated.View>
  );
}

const fixed = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  travelerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    title: { ...type('section'), color: q.text },
    support: {
      ...type('body'),
      fontSize: 13,
      lineHeight: 20,
      color: q.secondary,
      marginTop: space[1],
    },
    canvas: { marginTop: space[4] },
    labels: {
      marginTop: space[3],
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    count: { ...type('label'), fontSize: 14, lineHeight: 20, color: q.text },
    today: {
      ...type('label'),
      fontSize: 12,
      lineHeight: 18,
      color: q.strongAccent,
    },
    insightRow: {
      marginTop: 22,
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: space[2],
    },
    insight: {
      flex: 1,
      ...type('body'),
      fontSize: 13,
      lineHeight: 20,
      color: q.secondary,
    },
  });
