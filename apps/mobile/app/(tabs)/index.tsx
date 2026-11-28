import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AwakeRow, DayGlow } from '@/components/day/Awakening';
import { TALLY_START_MS, TALLY_STEP_MS } from '@/components/day/Celebration';
import { DURATION, type Origin } from '@/components/day/celebrationMath';
import { DaySlider } from '@/components/day/DaySlider';
import { AddExercisesModal } from '@/components/practice/AddExercisesModal';
import { TodayProgress } from '@/components/practice/TodayProgress';
import { TodayRow, type RowMode } from '@/components/practice/TodayRow';
import { Button } from '@/components/ui/Button';
import { useDay } from '@/hooks/useDay';
import { usePractice } from '@/hooks/usePractice';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { eveningSummary } from '@/lib/eveningSummary';
import { haptics } from '@/lib/haptics';
import { uuidv4 } from '@/lib/uuid';
import { useCelebrationStore } from '@/stores/celebrationStore';
import type { DayStatus } from '@/lib/types';
import type { ThemeTokens } from '@/theme/tokens';

// How "awake" the screen looks for each state: dormant, on, or resting.
const AWAKE: Record<DayStatus, number> = {
  not_started: 0,
  active: 1,
  completed: 0.4,
};
// The slider's success state stays on screen this long after it commits.
const CELEBRATION_MS = 1500;
// The night slider lingers through its slower celebration before the
// completed-day state takes over.
const CLOSING_MS = 2800;

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const celebrate = useCelebrationStore((s) => s.celebrate);
  const { day, start, end, reopen } = useDay();
  const state = day.data;
  const p = usePractice(state?.behavioralDate);
  const [adding, setAdding] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [closing, setClosing] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  // TEMP(dev-rehearsal): practice either slider on Today in dev builds. It
  // stays on, resetting itself after each run, until it is turned off.
  const [rehearse, setRehearse] = useState<'morning' | 'evening' | null>(null);
  const [rehearseRun, setRehearseRun] = useState(0);
  const rehearseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The stamps belong to one closing: they show while the server's `endedAt`
  // still matches the one we just saved, so they never replay on reload.
  const [stampedEndedAt, setStampedEndedAt] = useState<string | null>(null);
  const stampTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const awaken = useSharedValue(0);
  // Raw 0-1 drag progress of the evening slider; the screen winds down
  // with it (the morning slider writes `awaken` directly, brightening).
  const nightGesture = useSharedValue(0);
  const status = state?.status;

  // Follow the server's state (another device, a day reset, an app
  // restart). During a drag the slider drives `awaken` directly.
  useEffect(() => {
    if (!status) return;
    // Winding down is slower than waking up.
    const duration = status === 'completed' ? 900 : 450;
    awaken.set(withTiming(AWAKE[status], { duration }));
    if (status === 'active') nightGesture.set(0);
  }, [status, awaken, nightGesture]);

  useAnimatedReaction(
    () => nightGesture.get(),
    (g) => {
      if (g > 0) awaken.set(1 - 0.6 * g);
    },
  );

  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(() => setCelebrating(false), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [celebrating]);

  useEffect(
    () => () => {
      if (rehearseTimer.current) clearTimeout(rehearseTimer.current);
      stampTimers.current.forEach(clearTimeout);
    },
    [],
  );

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), CLOSING_MS);
    return () => clearTimeout(timer);
  }, [closing]);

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
  const showSlider =
    status === 'not_started' || celebrating || rehearse === 'morning';
  const showEndSlider =
    status === 'active' || closing || rehearse === 'evening';

  async function startDay(origin: Origin) {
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
    // Only now, with the day saved, does the celebration play - so it never
    // claims a start that failed. The rows cascade in on its peak.
    celebrate({ tone: 'morning', origin });
    setRevealKey((k) => k + 1);
  }

  // Which of today's exercises were done, in list order: the night ring and
  // the card stamps both read it.
  const doneFlags = () =>
    (rows ?? []).map((item) => logsFor(item.exerciseId).length > 0);

  // A light haptic tap as each completed card is stamped, in step with its
  // tick on the ring. Capped, so a long day never buzzes.
  function tapStamps(flags: boolean[]) {
    stampTimers.current.forEach(clearTimeout);
    stampTimers.current = flags
      .map((done, index) => (done ? index : -1))
      .filter((index) => index >= 0)
      .slice(0, 6)
      .map((index) =>
        setTimeout(haptics.tick, TALLY_START_MS + index * TALLY_STEP_MS),
      );
  }

  async function endDay(origin: Origin) {
    setClosing(true);
    try {
      const closed = await end.mutateAsync(state!.behavioralDate);
      setStampedEndedAt(closed.endedAt);
    } catch (error) {
      setClosing(false);
      Alert.alert(
        'Could not end your day',
        'Check your connection and try again.',
      );
      throw error;
    }
    const flags = doneFlags();
    celebrate({ tone: 'evening', origin, tally: flags });
    tapStamps(flags);
  }

  // TEMP(dev-rehearsal): pretend start and end - no API call - so each ritual
  // can be replayed on the real page. Each resets itself after its celebration.
  async function rehearseFinish(tone: 'morning' | 'evening', origin: Origin) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    celebrate({
      tone,
      origin,
      tally: tone === 'evening' ? doneFlags() : undefined,
    });
    if (tone === 'morning') setRevealKey((k) => k + 1);
    rehearseTimer.current = setTimeout(() => {
      setRehearseRun((n) => n + 1);
      nightGesture.set(0);
      awaken.set(withTiming(tone === 'morning' ? 0 : 1, { duration: 300 }));
    }, DURATION[tone] + 500);
  }

  function toggleRehearsal(mode: 'morning' | 'evening') {
    const next = rehearse === mode ? null : mode;
    if (rehearseTimer.current) clearTimeout(rehearseTimer.current);
    setRehearse(next);
    setRehearseRun((n) => n + 1);
    nightGesture.set(0);
    // Morning practice starts dormant; evening starts awake and winds down.
    const rest =
      next === 'morning'
        ? 0
        : next === 'evening'
          ? 1
          : AWAKE[status ?? 'active'];
    awaken.set(withTiming(rest, { duration: 300 }));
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
    // The closing note comes from what was actually recorded this week.
    const summary = eveningSummary(p.stats.data ?? []);
    title = summary.headline;
    subtitle = summary.detail;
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
            key={rehearseRun}
            tone="morning"
            label="Slide to start your day"
            doneLabel="Day started"
            fallbackLabel="Start my day"
            progress={awaken}
            onComplete={
              rehearse === 'morning'
                ? (origin) => rehearseFinish('morning', origin)
                : startDay
            }
          />
        </View>
      )}

      {/* TEMP(dev-rehearsal): practice either slider as often as you like. */}
      {__DEV__ && (
        <View style={styles.devRow}>
          {status !== 'not_started' && (
            <Pressable
              onPress={() => toggleRehearsal('morning')}
              style={[
                styles.devToggle,
                rehearse === 'morning' && styles.devToggleOn,
              ]}
            >
              <Text style={styles.devToggleText}>
                {rehearse === 'morning'
                  ? 'Stop practicing morning'
                  : 'Practice morning slider'}
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => toggleRehearsal('evening')}
            style={[
              styles.devToggle,
              rehearse === 'evening' && styles.devToggleOn,
            ]}
          >
            <Text style={styles.devToggleText}>
              {rehearse === 'evening'
                ? 'Stop practicing evening'
                : 'Practice evening slider'}
            </Text>
          </Pressable>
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
      <DayGlow awaken={awaken} />
      <FlatList
        data={rows ?? []}
        keyExtractor={(item) => `${item.id}-${revealKey}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListFooterComponent={
          showEndSlider ? (
            <View style={styles.footer}>
              <DaySlider
                key={rehearseRun}
                tone="evening"
                label="Slide to end your day"
                doneLabel="Rest well"
                fallbackLabel="End my day"
                progress={nightGesture}
                onComplete={
                  rehearse === 'evening'
                    ? (origin) => rehearseFinish('evening', origin)
                    : endDay
                }
              />
            </View>
          ) : undefined
        }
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
            startDelay={260}
          >
            <TodayRow
              item={item}
              todayLogs={logsFor(item.exerciseId)}
              mode={mode}
              highlight={mode === 'active' && item.id === firstUp?.id}
              busy={busy || p.stats.isPending || p.stats.isError}
              stampDelay={
                status === 'completed' &&
                stampedEndedAt !== null &&
                state.endedAt === stampedEndedAt
                  ? TALLY_START_MS + index * TALLY_STEP_MS
                  : null
              }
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
    footer: { marginTop: 24 },
    devRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    devToggleOn: { borderStyle: 'solid', borderColor: c.primary },
    devToggle: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    devToggleText: { fontSize: 13, color: c.mutedForeground },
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
  });
