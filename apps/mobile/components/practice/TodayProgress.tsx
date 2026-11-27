import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

/** Today's completion bar - native counterpart to the web's TodayProgress.
 * At 100% the fill switches to the theme's own "complete" color. */
export function TodayProgress({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const ratio = total === 0 ? 0 : completed / total;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring(ratio, { stiffness: 280, damping: 28 });
  }, [ratio, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(1, Math.max(0, progress.value)) * 100}%`,
  }));

  if (total === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.labels}>
        <Text style={styles.label}>Today&apos;s progress</Text>
        <Text style={styles.label}>
          {completed}/{total} completed
        </Text>
      </View>
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor:
                ratio >= 1
                  ? colors.progressComplete.gradientEnd
                  : colors.primary,
            },
            fillStyle,
          ]}
        />
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    container: { gap: 6 },
    labels: { flexDirection: 'row', justifyContent: 'space-between' },
    label: { fontSize: 14, color: c.mutedForeground },
    track: {
      height: 8,
      borderRadius: 999,
      backgroundColor: c.muted,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: 999 },
  });
