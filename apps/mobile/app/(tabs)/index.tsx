import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Burst, makeBurst, type Particle } from '@/components/day/Burst';
import { DaySlider } from '@/components/day/DaySlider';
import { AddExercisesModal } from '@/components/practice/AddExercisesModal';
import { TodayProgress } from '@/components/practice/TodayProgress';
import { TodayRow, type RowMode } from '@/components/practice/TodayRow';
import { Button } from '@/components/ui/Button';
import { useDay } from '@/hooks/useDay';
import { usePractice } from '@/hooks/usePractice';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { uuidv4 } from '@/lib/uuid';
import type { DayStatus } from '@/lib/types';
import type { ThemeTokens } from '@/theme/tokens';

// How "awake" the screen looks for each state: dormant, on, or resting.
const AWAKE: Record<DayStatus, number> = {
  not_started: 0,
  active: 1,
  completed: 0.4,
};
// The slider's success state stays on screen this long after it commits.
const CELEBRATION_MS = 1100;

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const { day, start, reopen } = useDay();
  const state = day.data;
  const p = usePractice(state?.behavioralDate);
  const [adding, setAdding] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [burst, setBurst] = useState<Particle[] | null>(null);
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const awaken = useSharedValue(0);
  const status = state?.status;

  // Follow the server's state (another device, a day reset, an app
  // restart). During a drag the slider drives `awaken` directly.
  useEffect(() => {
    if (status) awaken.value = withTiming(AWAKE[status], { duration: 450 });
  }, [status, awaken]);

  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(() => setCelebrating(false), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [celebrating]);

  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(null), 1200);
    return () => clearTimeout(timer);
  }, [burst]);

  const rows = p.today.data;
  const logsByExercise = useMemo(
    () => new Map((p.stats.data ?? []).map((s) => [s.exerciseId, s.todayLogs])),
    [p.stats.data],
  );
  const logsFor = (exerciseId: string) => logsByExercise.get(exerciseId) ?? [];
  const completedCount = (rows ?? []).filter(
    (item) => logsFor(item.exerciseId).length > 0,
  ).length;
  const firstUp = (rows ?? []).find(
    (item) => logsFor(item.exerciseId).length === 0,
  );
  const busy = p.complete.isPending || p.undo.isPending || p.remove.isPending;
  const mode: RowMode =
    status === 'active'
      ? 'active'
      : status === 'completed'
        ? 'rest'
        : 'dormant';
  const showSlider = status === 'not_started' || celebrating;

  async function startDay() {
    setCelebrating(true);
    try {
      await start.mutateAsync();
    } catch (error) {
      setCelebrating(false);
      Alert.alert(
        'Could not start your day',
        'Check your connection and try again.',
      );
      throw error;
    }
    setBurst(
      makeBurst([
        colors.primary,
        colors.achievement,
        colors.warm,
        colors.chart[1],
      ]),
    );
    setRevealKey((k) => k + 1);
  }

  function refresh() {
    void day.refetch();
    void p.today.refetch();
    void p.stats.refetch();
  }

  function complete(exerciseId: string) {
    p.complete.mutate(
      { exerciseIds: [exerciseId], requestId: uuidv4() },
      { onError: () => Alert.alert('Could not record practice') },
    );
  }

  function undo(logId: string) {
    p.undo.mutate(logId, { onError: () => Alert.alert('Could not undo') });
  }

  function remove(id: string) {
    p.remove.mutate(id, {
      onError: () => Alert.alert('Could not remove exercise'),
    });
  }

  function add(exerciseIds: string[]) {
    p.add.mutate(exerciseIds, {
      onSuccess: () => setAdding(false),
      onError: () => Alert.alert('Could not add exercises'),
    });
  }

  if (day.isPending || (state && p.today.isPending)) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.muted}>
          {day.failureCount + p.today.failureCount === 0
            ? 'Loading your day...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Text>
      </View>
    );
  }

  if (day.isError || !state) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.muted}>Could not load your day.</Text>
        <Button label="Try again" variant="outline" onPress={refresh} />
      </View>
    );
  }

  const count = rows?.length ?? 0;
  let title: string;
  let subtitle: string;
  if (showSlider) {
    title = greeting;
    subtitle =
      count > 0
        ? `${count} exercise${count === 1 ? '' : 's'} ready when you are.`
        : 'Your day is ready when you are.';
  } else if (status === 'active') {
    title = revealKey > 0 ? "Let's move." : 'Every little movement counts.';
    subtitle = firstUp
      ? `Start with ${firstUp.exercise.name}.`
      : count > 0
        ? 'Everything on today is done. Add more, or call it a day.'
        : 'Add an exercise whenever you like.';
  } else {
    title = 'Done for today.';
    subtitle = "There's nothing more you need to do. Rest well.";
  }

  const header = (
    <View style={styles.header}>
      <View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {showSlider && (
        <View>
          <DaySlider
            tone="morning"
            label="Slide to start your day"
            doneLabel="Day started"
            fallbackLabel="Start my day"
            progress={awaken}
            onComplete={startDay}
          />
          {burst && <Burst particles={burst} />}
        </View>
      )}

      {status === 'completed' && (
        <Pressable
          onPress={() =>
            reopen.mutate(state.behavioralDate, {
              onError: () => Alert.alert('Could not reopen the day'),
            })
          }
          disabled={reopen.isPending}
          accessibilityRole="button"
          style={styles.reopen}
        >
          <Text style={styles.reopenText}>Reopen today</Text>
        </Pressable>
      )}

      {status !== 'completed' && (
        <View style={styles.toolbar}>
          {rows && rows.length > 0 && (
            <View style={styles.progress}>
              <TodayProgress completed={completedCount} total={rows.length} />
            </View>
          )}
          <Button
            label="Add Exercises"
            variant="outline"
            onPress={() => setAdding(true)}
          />
        </View>
      )}

      {(p.today.isError || p.stats.isError) && (
        <Pressable onPress={refresh}>
          <Text style={styles.error}>
            Could not load practice data. Tap to retry.
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <Glow awaken={awaken} color={colors.primary} style={styles.glowCool} />
      <Glow
        awaken={awaken}
        color={colors.achievement}
        style={styles.glowWarm}
        strength={0.1}
      />
      <FlatList
        data={rows ?? []}
        keyExtractor={(item) => `${item.id}-${revealKey}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={day.isRefetching || p.today.isRefetching}
            onRefresh={refresh}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          p.today.isError ? undefined : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Nothing scheduled for today</Text>
              <Text style={styles.muted}>
                {status === 'completed'
                  ? 'Rest is part of the process.'
                  : 'Add an exercise to start your practice.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <AwakeRow
            awaken={awaken}
            index={index}
            animateIn={revealKey > 0 && !reducedMotion}
          >
            <TodayRow
              item={item}
              todayLogs={logsFor(item.exerciseId)}
              mode={mode}
              highlight={mode === 'active' && item.id === firstUp?.id}
              busy={busy || p.stats.isPending || p.stats.isError}
              onComplete={() => complete(item.exerciseId)}
              onUndo={undo}
              onRemove={() => remove(item.id)}
            />
          </AwakeRow>
        )}
      />

      <AddExercisesModal
        visible={adding}
        excludeIds={(rows ?? []).map((item) => item.exerciseId)}
        saving={p.add.isPending}
        onClose={() => setAdding(false)}
        onAdd={add}
      />
    </View>
  );
}

/** Rows breathe with the day: dimmer and slightly smaller while dormant,
 * full and crisp once it starts, and they cascade in after activation. */
function AwakeRow({
  awaken,
  index,
  animateIn,
  children,
}: {
  awaken: SharedValue<number>;
  index: number;
  animateIn: boolean;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(awaken.value, [0, 1], [0.6, 1]),
    transform: [{ scale: interpolate(awaken.value, [0, 1], [0.985, 1]) }],
  }));
  return (
    <Animated.View
      entering={
        animateIn
          ? FadeInDown.delay(index * 60)
              .springify()
              .damping(16)
          : undefined
      }
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/** Soft theme-colored light that rises as the day wakes up. */
function Glow({
  awaken,
  color,
  style,
  strength = 0.18,
}: {
  awaken: SharedValue<number>;
  color: string;
  style: object;
  strength?: number;
}) {
  const animated = useAnimatedStyle(() => ({
    opacity: awaken.value * strength,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[style, { backgroundColor: color }, animated]}
    />
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background, overflow: 'hidden' },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 32,
    },
    list: { padding: 16, paddingBottom: 48 },
    header: { gap: 16, marginBottom: 16 },
    title: { fontSize: 26, fontWeight: '700', color: c.foreground },
    subtitle: {
      fontSize: 15,
      lineHeight: 21,
      color: c.mutedForeground,
      marginTop: 2,
    },
    toolbar: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
    progress: { flex: 1 },
    reopen: { alignSelf: 'flex-start', paddingVertical: 6 },
    reopenText: { fontSize: 15, fontWeight: '600', color: c.mutedForeground },
    separator: { height: 10 },
    muted: { fontSize: 15, color: c.mutedForeground, textAlign: 'center' },
    error: { fontSize: 14, color: c.destructive },
    empty: {
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
      borderRadius: 14,
      padding: 32,
    },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: c.foreground },
    glowCool: {
      position: 'absolute',
      top: -260,
      left: -80,
      width: 520,
      height: 420,
      borderRadius: 260,
    },
    glowWarm: {
      position: 'absolute',
      top: -220,
      right: -160,
      width: 380,
      height: 320,
      borderRadius: 190,
    },
  });
