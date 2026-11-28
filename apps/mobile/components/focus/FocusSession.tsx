import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { Stepper } from '@/components/quiet/Stepper';
import { useExercises } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useTimer } from '@/hooks/useTimer';
import { haptics } from '@/lib/haptics';
import { formatMs, type TimerMode } from '@/lib/timer';
import { useFocusSessionStore } from '@/stores/focusSessionStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';
import { FocusOrbit } from './FocusOrbit';

const PRESETS = [2, 5, 10, 15] as const;
const MODES: { value: TimerMode; label: string }[] = [
  { value: 'stopwatch', label: 'Stopwatch' },
  { value: 'countdown', label: 'Countdown' },
];

/** Keeps the screen on only while the timer runs. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/**
 * A focus session: the basket, one exercise at a time. Time each one with a
 * stopwatch or a countdown, log it (with Undo) and move on, skip it, or step
 * back. The same flow as the web Focus page, on the Quiet Joy canvas. Ends
 * with a short summary of what was done and how long you focused.
 */
export function FocusSession() {
  const styles = useQuietStyles(makeStyles);
  const { gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduced = useReducedMotion();
  const s = useFocusSessionStore();
  const focus = useFocusBasket();
  const actions = usePracticeActions();
  const { data: exercises } = useExercises(undefined, 'all');

  const [mode, setMode] = useState<TimerMode>('stopwatch');
  const [minutes, setMinutes] = useState(5);
  const [summary, setSummary] = useState(false);
  const timer = useTimer(mode, minutes * 60_000);

  const id = s.ids[s.index];
  const exercise = exercises?.find((e) => e.id === id);
  const upNext = exercises?.find((e) => e.id === s.ids[s.index + 1]);
  const allDone =
    s.ids.length > 0 && s.ids.every((x) => s.progress[x]?.completed);

  // A countdown reaching zero gets one soft haptic.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && timer.status === 'completed') haptics.softSnap();
    wasRunning.current = timer.status === 'running';
  }, [timer.status]);

  /** Bank this exercise's time, then move. */
  function leave(to: number) {
    if (id) s.addElapsed(id, timer.elapsedNow());
    timer.reset();
    if (to >= s.ids.length) setSummary(true);
    else s.goTo(to);
  }

  async function logIt() {
    if (!id) return;
    await actions.log([id]);
    s.markCompleted(id);
    leave(s.index + 1);
  }

  function skip() {
    if (!id) return;
    s.markSkipped(id);
    leave(s.index + 1);
  }

  function finish(clearBasket: boolean) {
    if (clearBasket) focus.clear();
    s.end();
    setSummary(false);
    router.navigate('/');
  }

  if (summary || allDone) {
    const completed = s.ids.filter((x) => s.progress[x]?.completed).length;
    const focused = s.ids.reduce(
      (sum, x) => sum + (s.progress[x]?.elapsedMs ?? 0),
      0,
    );
    return (
      <Animated.View
        entering={reduced ? undefined : FadeIn.duration(320)}
        style={[
          styles.summary,
          { paddingHorizontal: gutter, paddingTop: insets.top + space[8] },
        ]}
      >
        <Text style={styles.title}>
          {allDone ? 'Basket cleared.' : 'Session paused.'}
        </Text>
        <Text style={styles.body}>
          {allDone
            ? 'Another step forward.'
            : 'Pick up where you left off whenever you like.'}
        </Text>
        <View style={styles.stats}>
          <View>
            <Text style={styles.statValue}>{completed}</Text>
            <Text style={styles.meta}>completed</Text>
          </View>
          <View>
            <Text style={styles.statValue}>{formatMs(focused)}</Text>
            <Text style={styles.meta}>focused time</Text>
          </View>
        </View>
        <View style={styles.summaryActions}>
          <QuietButton
            label="Return to Today"
            onPress={() => finish(allDone)}
          />
          {!allDone && (
            <QuietButton
              label="Keep going"
              variant="text"
              onPress={() => setSummary(false)}
            />
          )}
        </View>
      </Animated.View>
    );
  }

  const countdown = mode === 'countdown';
  const progress = countdown
    ? timer.elapsedMs / (minutes * 60_000)
    : (timer.elapsedMs / 60_000) % 1;
  const statusLabel =
    timer.status === 'completed'
      ? "Time's up"
      : timer.status === 'paused'
        ? 'Paused'
        : timer.status === 'running'
          ? countdown
            ? 'Counting down'
            : 'Stopwatch running'
          : 'Ready';

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingTop: insets.top + space[3],
        paddingBottom: space[8],
        gap: space[6],
      }}
    >
      {timer.status === 'running' && <KeepAwake />}
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>
            {s.index + 1} OF {s.ids.length}
          </Text>
          <Text
            style={styles.title}
            numberOfLines={2}
            accessibilityRole="header"
          >
            {exercise?.name ?? ' '}
          </Text>
        </View>
        <QuietButton
          label="End"
          variant="text"
          onPress={() => leave(s.ids.length)}
        />
      </View>

      {exercise?.notes ? (
        <Text style={styles.cues}>{exercise.notes}</Text>
      ) : null}

      <View style={styles.center}>
        <FocusOrbit
          progress={progress}
          status={timer.status}
          timeLabel={formatMs(countdown ? timer.remainingMs : timer.elapsedMs)}
          statusLabel={statusLabel}
        />
      </View>

      {timer.status === 'completed' ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <QuietButton label="Log practice" onPress={() => void logIt()} />
          </View>
          <View style={styles.flex}>
            <QuietButton
              label="Add 2 min"
              variant="secondary"
              onPress={() => timer.addMs(2 * 60_000)}
            />
          </View>
        </View>
      ) : (
        <View style={styles.controls}>
          <View style={styles.row}>
            <View style={styles.flex}>
              {timer.status === 'running' ? (
                <QuietButton
                  label="Pause"
                  variant="secondary"
                  onPress={timer.pause}
                />
              ) : (
                <QuietButton
                  label={timer.status === 'paused' ? 'Resume' : 'Start'}
                  variant="secondary"
                  onPress={() => {
                    haptics.tick();
                    timer.start();
                  }}
                />
              )}
            </View>
            <View style={styles.flex}>
              <QuietButton label="Log practice" onPress={() => void logIt()} />
            </View>
          </View>
          <View style={styles.row}>
            <QuietButton label="Reset" variant="text" onPress={timer.reset} />
            <QuietButton label="Skip" variant="text" onPress={skip} />
          </View>
        </View>
      )}

      <Segmented
        options={MODES}
        value={mode}
        onChange={(m) => {
          setMode(m);
          timer.reset();
        }}
      />
      {countdown && (
        <View style={styles.countdown}>
          <PillRow
            options={PRESETS.map((m) => ({
              value: String(m),
              label: `${m} min`,
            }))}
            value={String(minutes)}
            onChange={(v) => {
              setMinutes(Number(v));
              timer.reset();
            }}
          />
          <View style={styles.row}>
            <Text style={styles.meta}>Minutes</Text>
            <Stepper
              label="Countdown minutes"
              value={minutes}
              min={1}
              max={60}
              onChange={(m) => {
                setMinutes(m);
                timer.reset();
              }}
            />
          </View>
        </View>
      )}

      <View style={styles.row}>
        <QuietButton
          label="Previous"
          variant="text"
          disabled={s.index === 0}
          onPress={() => leave(s.index - 1)}
        />
        <QuietButton
          label="Next"
          variant="text"
          disabled={s.index >= s.ids.length - 1}
          onPress={() => leave(s.index + 1)}
        />
      </View>
      {upNext && (
        <Text style={[styles.meta, styles.centerText]}>
          Up next: {upNext.name}
        </Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    head: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: space[3],
    },
    eyebrow: { ...type('eyebrow'), color: q.secondary, marginBottom: space[2] },
    title: { ...type('page'), color: q.text },
    cues: { ...type('body'), color: q.secondary },
    center: { alignItems: 'center' },
    controls: { gap: space[2] },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    countdown: { gap: space[3] },
    meta: { ...type('meta'), color: q.secondary },
    centerText: { textAlign: 'center' },
    body: { ...type('body'), color: q.secondary },
    summary: { flex: 1, gap: space[4] },
    stats: { flexDirection: 'row', columnGap: space[10], marginTop: space[4] },
    statValue: {
      ...type('section'),
      color: q.text,
      fontVariant: ['tabular-nums'],
    },
    summaryActions: {
      gap: space[2],
      marginTop: space[6],
      alignItems: 'flex-start',
    },
  });
