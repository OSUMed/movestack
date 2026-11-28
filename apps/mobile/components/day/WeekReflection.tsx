import { SymbolView } from 'expo-symbols';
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
import { SectionHeader } from '@/components/quiet/SectionHeader';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import type { WeekDay, WeekGoal } from '@/lib/weekReflection';
import {
  component,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const MARKER = component.weekly.marker;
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
 * The quiet payoff at the end of the day, laid out as the design doc has it:
 * a "This week" section, seven day markers, the week's planned practices as
 * a progress bar, then one milestone sentence with its supporting line. The
 * bar holds what was there before today and today's share slides in beside
 * it. With `animate` off (a day restored from the server, or reduced motion)
 * it shows the settled result, so reopening the app never replays it.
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
  const styles = useQuietStyles(makeStyles);
  const reduced = useReducedMotion();
  const play = animate && !reduced;
  const { days, goal, insight, goalReachedToday } = reflection;
  const gained = goal ? goal.after - goal.before : 0;
  const body = goal ? `${goal.after} of ${goal.total} weekly practices.` : null;

  const practiced = days.filter(
    (d) => d.state === 'done' || d.state === 'today',
  ).length;
  const summary = [
    `This week you practiced on ${practiced} ${practiced === 1 ? 'day' : 'days'}.`,
    body,
    insight,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Animated.View
      entering={play ? FadeInDown.delay(delay).duration(420) : undefined}
      accessible
      accessibilityLabel={summary}
    >
      <SectionHeader
        title="This week"
        meta={gained > 0 ? `+${gained} today` : undefined}
      />
      <View
        style={styles.strip}
        importantForAccessibility="no-hide-descendants"
      >
        {days.map((day, index) => (
          <Marker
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
        <Animated.View
          entering={
            play ? FadeIn.delay(delay + INSIGHT_AT).duration(600) : undefined
          }
          style={styles.milestone}
        >
          <Text style={styles.milestoneText}>{insight}</Text>
          {body && <Text style={styles.body}>{body}</Text>}
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** One day: a square marker with the weekday below. Days with practice pop
 * into place; today's pops last, with a ring that blooms outward. */
function Marker({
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
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const practiced = day.state === 'done' || day.state === 'today';
  const isNew = day.state === 'today';
  const pop = useSharedValue(play && practiced ? 0 : 1);
  const bloom = useSharedValue(0);

  useEffect(() => {
    if (!play || !practiced) return;
    const at = delay + (isNew ? TODAY_AT : DOTS_AT + index * DOT_STEP);
    // Today's marker lands with a lively spring; earlier days settle softly.
    pop.set(
      withDelay(
        at,
        withSpring(1, isNew ? { damping: 7, stiffness: 240 } : { damping: 14 }),
      ),
    );
    if (!isNew) return;
    bloom.set(withDelay(at + 80, withTiming(1, { duration: 750 })));
    const timer = setTimeout(haptics.tick, at + 60);
    return () => clearTimeout(timer);
  }, [play, practiced, isNew, index, delay, pop, bloom]);

  const markerStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.4),
    transform: [{ scale: 0.4 + 0.6 * pop.get() }],
  }));
  const bloomStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - bloom.get()),
    transform: [{ scale: 1 + 0.9 * bloom.get() }],
  }));

  return (
    <View style={styles.column}>
      <View style={styles.slot}>
        {isNew && (
          <Animated.View
            style={[styles.bloom, { borderColor: q.focus }, bloomStyle]}
          />
        )}
        {day.isToday && (
          <View style={[styles.todayRing, { borderColor: q.focus }]} />
        )}
        <Animated.View
          style={[
            styles.marker,
            practiced
              ? { backgroundColor: q.strongAccent }
              : day.state === 'ahead'
                ? { borderWidth: stroke.control, borderColor: q.divider }
                : { backgroundColor: q.accentSoft },
            markerStyle,
          ]}
        >
          {practiced && (
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              size={component.exercise.checkIcon}
              weight="semibold"
              tintColor={q.onAccent}
            />
          )}
        </Animated.View>
      </View>
      <Text
        style={[
          styles.letter,
          day.isToday && { color: q.text, fontFamily: 'Inter_600SemiBold' },
        ]}
      >
        {day.letter}
      </Text>
    </View>
  );
}

/** The week's planned practices as a progress bar: what stood before today in
 * strongAccent, and today's share sliding in beside it. */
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
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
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
    // A goal met today gets one more beat: a ring blooming from the end of
    // the bar, once the bar has arrived.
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
    <View
      style={styles.barWrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: goal.total, now: goal.after }}
      accessibilityLabel="Weekly practices"
    >
      <View
        style={styles.track}
        onLayout={(e) => trackWidth.set(e.nativeEvent.layout.width)}
      >
        <View
          style={[
            styles.fill,
            { width: `${beforeRatio * 100}%`, backgroundColor: q.strongAccent },
          ]}
        />
        <Animated.View
          style={[
            styles.fill,
            { left: `${beforeRatio * 100}%`, backgroundColor: q.accent },
            gainStyle,
          ]}
        />
      </View>
      {reached && play && (
        <Animated.View
          pointerEvents="none"
          style={[styles.bar, { borderColor: q.focus }, bloom]}
        />
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    strip: { flexDirection: 'row', columnGap: component.weekly.gap },
    column: { flex: 1, alignItems: 'center', gap: space[1] },
    slot: {
      width: MARKER,
      height: MARKER,
      alignItems: 'center',
      justifyContent: 'center',
    },
    marker: {
      width: MARKER,
      height: MARKER,
      borderRadius: component.weekly.markerRadius,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Today: a 2dp focus outline, drawn outside the marker so it shows on
    // a filled one too.
    todayRing: {
      position: 'absolute',
      width: MARKER + 8,
      height: MARKER + 8,
      borderRadius: component.weekly.markerRadius + 4,
      borderWidth: stroke.focus,
    },
    bloom: {
      position: 'absolute',
      width: MARKER,
      height: MARKER,
      borderRadius: component.weekly.markerRadius,
      borderWidth: stroke.focus,
    },
    letter: { ...type('meta'), color: q.secondary },
    barWrap: { marginTop: space[4] },
    track: {
      height: BAR,
      borderRadius: BAR / 2,
      backgroundColor: q.accentSoft,
      overflow: 'hidden',
    },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
    bar: {
      position: 'absolute',
      top: -3,
      left: 0,
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: stroke.focus,
    },
    milestone: { marginTop: space[6], gap: space[2] },
    milestoneText: { ...type('milestone'), color: q.text },
    body: { ...type('body'), color: q.secondary },
  });
