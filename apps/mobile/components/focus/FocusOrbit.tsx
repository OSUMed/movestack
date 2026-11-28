import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import type { TimerStatus } from '@/lib/timer';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const STROKE = 10;

/**
 * The focus timer's ring, ported from the web's FocusOrbit: a track, an arc
 * that fills with real countdown progress (or circles once a minute for a
 * stopwatch, purely as motion, never a fake percentage), and a point riding
 * its end. Calm: it never pulses; it glides between the timer's updates.
 */
export function FocusOrbit({
  progress,
  status,
  timeLabel,
  statusLabel,
  size = 248,
}: {
  progress: number;
  status: TimerStatus;
  timeLabel: string;
  statusLabel: string;
  size?: number;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const r = size / 2 - STROKE;
  const c = 2 * Math.PI * r;
  const p = useSharedValue(progress);

  useEffect(() => {
    const target = Math.max(0, Math.min(1, progress));
    // A stopwatch wrapping round from 59s to 0s jumps instead of rewinding.
    if (reduced || target < p.get() - 0.5) p.set(target);
    else p.set(withTiming(target, { duration: 250, easing: Easing.linear }));
  }, [progress, reduced, p]);

  const arcProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - p.get()),
  }));
  const dotProps = useAnimatedProps(() => {
    const angle = p.get() * 2 * Math.PI - Math.PI / 2;
    return {
      cx: size / 2 + r * Math.cos(angle),
      cy: size / 2 + r * Math.sin(angle),
    };
  });

  const done = status === 'completed';
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={q.accentSoft}
          strokeWidth={STROKE}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={done ? q.motif : q.strongAccent}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={[c, c]}
          animatedProps={arcProps}
          // Start at twelve o'clock.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        {status !== 'idle' && (
          <AnimatedCircle
            r={STROKE * 0.7}
            fill={done ? q.motif : q.strongAccent}
            stroke={q.background}
            strokeWidth={3}
            animatedProps={dotProps}
          />
        )}
      </Svg>
      <Text style={styles.time} accessibilityRole="timer">
        {timeLabel}
      </Text>
      <Text style={styles.status}>{statusLabel}</Text>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center', gap: space[1] },
    time: {
      ...type('greeting'),
      fontSize: 52,
      lineHeight: 60,
      color: q.text,
      fontVariant: ['tabular-nums'],
    },
    status: { ...type('meta'), color: q.secondary },
  });
