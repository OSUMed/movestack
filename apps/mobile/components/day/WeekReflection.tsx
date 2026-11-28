import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import type { WeekDay, WeekGoal } from '@/lib/weekReflection';
import type { ThemeTokens } from '@/theme/tokens';

const DOT = 28;
const BAR = 8;

/** Offsets, in ms after the reflection appears: each beat waits for the
 * one before it, so the eye is led from the week, to today, to the total. */
const DOTS_AT = 150;
const DOT_STEP = 70;
const TODAY_AT = 650;
const BAR_AT = 1150;
const INSIGHT_AT = 1900;

export interface Reflection {
  days: WeekDay[];
  goal: WeekGoal | null;
  insight: string | null;
  goalReachedToday: boolean;
}

/**
 * The quiet payoff at the end of the day: this week as seven dots, today's
 * dot landing in place, and the week's planned practices filling by exactly
 * what today added, then one sentence about it. With `animate` off (a day
 * restored from the server, or reduced motion) it simply shows the settled
 * result, so reopening the app never replays the ceremony.
 */
export function WeekReflection({
  reflection,
  animate,
  delay,
}: {
  reflection: Reflection;
  animate: boolean;
  delay: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const play = animate && !reduced;
  const { days, goal, insight, goalReachedToday } = reflection;
  const gained = goal ? goal.after - goal.before : 0;

  const practicedLetters = days
    .filter((d) => d.state === 'done' || d.state === 'today')
    .map((d) => d.letter);
  const summary = [
    `This week you practiced on ${practicedLetters.length} ${practicedLetters.length === 1 ? 'day' : 'days'}.`,
    goal ? `${goal.after} of ${goal.total} weekly practices.` : null,
    insight,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Animated.View
      entering={play ? FadeInDown.delay(delay).duration(420) : undefined}
      style={styles.card}
      accessible
      accessibilityLabel={summary}
    >
      <View
        style={styles.strip}
        importantForAccessibility="no-hide-descendants"
      >
        {days.map((day, index) => (
          <Dot
            key={day.date}
            day={day}
            index={index}
            play={play}
            delay={delay}
          />
        ))}
      </View>

      {goal && (
        <Goal
          goal={goal}
          gained={gained}
          reached={goalReachedToday}
          play={play}
          delay={delay}
        />
      )}

      {insight && (
        <Animated.Text
          entering={
            play ? FadeIn.delay(delay + INSIGHT_AT).duration(600) : undefined
          }
          style={styles.insight}
        >
          {insight}
        </Animated.Text>
      )}
    </Animated.View>
  );
}

/** One day of the week: a settled dot, or, for the days with practice, a
 * dot that pops into place. Today's pops last and brightest, with a ring. */
function Dot({
  day,
  index,
  play,
  delay,
}: {
  day: WeekDay;
  index: number;
  play: boolean;
  delay: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const practiced = day.state === 'done' || day.state === 'today';
  const isNew = day.state === 'today';
  const pop = useSharedValue(play && practiced ? 0 : 1);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (!play || !practiced) return;
    const at = delay + (isNew ? TODAY_AT : DOTS_AT + index * DOT_STEP);
    // Today's dot lands with a lively spring; earlier days settle softly.
    pop.set(
      withDelay(
        at,
        withSpring(1, isNew ? { damping: 7, stiffness: 240 } : { damping: 14 }),
      ),
    );
    if (!isNew) return;
    ring.set(withDelay(at + 80, withTiming(1, { duration: 750 })));
    const timer = setTimeout(haptics.tick, at + 60);
    return () => clearTimeout(timer);
  }, [play, practiced, isNew, index, delay, pop, ring]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.4),
    transform: [{ scale: 0.4 + 0.6 * pop.get() }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - ring.get()),
    transform: [{ scale: 1 + 1.1 * ring.get() }],
  }));

  const fill = isNew
    ? colors.achievement
    : practiced
      ? colors.primary
      : 'transparent';

  return (
    <View style={styles.dayColumn}>
      <View style={styles.dotSlot}>
        {isNew && (
          <Animated.View
            style={[
              styles.ring,
              { borderColor: colors.achievement },
              ringStyle,
            ]}
          />
        )}
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: fill },
            !practiced && {
              borderWidth: 1.5,
              borderColor: day.state === 'ahead' ? colors.border : colors.input,
              borderStyle: day.state === 'ahead' ? 'dashed' : 'solid',
            },
            dotStyle,
          ]}
        />
      </View>
      <Text style={[styles.letter, day.isToday && styles.letterToday]}>
        {day.letter}
      </Text>
    </View>
  );
}

/** The week's planned practices: the bar holds what was there before today,
 * and today's share slides in beside it in the warm accent. */
function Goal({
  goal,
  gained,
  reached,
  play,
  delay,
}: {
  goal: WeekGoal;
  gained: number;
  reached: boolean;
  play: boolean;
  delay: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const beforeRatio = goal.before / goal.total;
  const gainRatio = gained / goal.total;
  const slide = useSharedValue(play ? 0 : 1);
  const pulse = useSharedValue(0);
  const trackWidth = useSharedValue(0);

  useEffect(() => {
    if (!play || gained <= 0) return;
    const at = delay + BAR_AT;
    slide.set(withDelay(at, withSpring(1, { damping: 13, stiffness: 120 })));
    if (!reached) return;
    // A target met today gets one more beat: a ring blooming from the end
    // of the bar, once the bar has arrived.
    pulse.set(withDelay(at + 520, withTiming(1, { duration: 800 })));
    const timer = setTimeout(haptics.softSnap, at + 520);
    return () => clearTimeout(timer);
  }, [play, gained, reached, delay, slide, pulse]);

  const gainStyle = useAnimatedStyle(() => ({
    width: `${gainRatio * 100 * slide.get()}%`,
  }));
  const bloom = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - pulse.get()),
    transform: [
      { translateX: trackWidth.get() * (beforeRatio + gainRatio) - 7 },
      { scale: 1 + 2.2 * pulse.get() },
    ],
  }));

  return (
    <View>
      <View style={styles.goalLabels}>
        <Text style={styles.goalText}>
          {goal.after} of {goal.total} weekly practices
        </Text>
        {gained > 0 && (
          <Animated.Text
            entering={
              play
                ? FadeIn.delay(delay + BAR_AT + 150).duration(400)
                : undefined
            }
            style={[styles.goalText, { color: colors.achievement }]}
          >
            +{gained} today
          </Animated.Text>
        )}
      </View>
      <View
        style={styles.track}
        onLayout={(e) => trackWidth.set(e.nativeEvent.layout.width)}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${beforeRatio * 100}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.fill,
            {
              left: `${beforeRatio * 100}%`,
              backgroundColor: colors.achievement,
            },
            gainStyle,
          ]}
        />
      </View>
      {reached && play && (
        <Animated.View
          pointerEvents="none"
          style={[styles.bloom, { borderColor: colors.achievement }, bloom]}
        />
      )}
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    card: { gap: 18, paddingVertical: 8 },
    strip: { flexDirection: 'row', justifyContent: 'space-between' },
    dayColumn: { alignItems: 'center', gap: 6, flex: 1 },
    dotSlot: {
      width: DOT,
      height: DOT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
    ring: {
      position: 'absolute',
      width: DOT,
      height: DOT,
      borderRadius: DOT / 2,
      borderWidth: 2,
    },
    letter: { fontSize: 12, color: c.mutedForeground },
    letterToday: { color: c.foreground, fontWeight: '700' },
    goalLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    goalText: { fontSize: 13, color: c.mutedForeground },
    track: {
      height: BAR,
      borderRadius: BAR / 2,
      backgroundColor: c.muted,
      overflow: 'hidden',
    },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
    bloom: {
      position: 'absolute',
      bottom: -3,
      left: 0,
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 2,
    },
    insight: {
      fontSize: 16,
      lineHeight: 23,
      color: c.foreground,
      textAlign: 'center',
      paddingHorizontal: 8,
    },
  });
