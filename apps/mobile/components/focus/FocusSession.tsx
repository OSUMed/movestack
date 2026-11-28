import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { Segmented } from '@/components/quiet/Segmented';
import { useExercises } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSessionTimer } from '@/hooks/useSessionTimer';
import { hasInstructions, videosOf } from '@/lib/exerciseMedia';
import { playChime } from '@/lib/chime';
import { nowMs } from '@/lib/clock';
import { haptics } from '@/lib/haptics';
import { elapsedMs, formatMs, type TimerMode } from '@/lib/timer';
import { useFocusSessionStore } from '@/stores/focusSessionStore';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { SessionQueue } from './SessionQueue';

const MODES: { value: TimerMode; label: string }[] = [
  { value: 'countdown', label: 'Countdown' },
  { value: 'stopwatch', label: 'Stopwatch' },
];
const PLAY = 76;

/** Keeps the screen on only while a timer runs. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/**
 * The practice space: the current exercise, its instructions or video, one
 * dominant timer with a single play/pause control, Log practice, and the
 * queue. Any exercise can be chosen at any time; each keeps its own timer,
 * so switching pauses one and coming back resumes it. Reference material
 * opens as a sheet over the session and pauses the timer.
 */
export function FocusSession() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduced = useReducedMotion();
  const s = useFocusSessionStore();
  const focus = useFocusBasket();
  const actions = usePracticeActions();
  const { data: exercises } = useExercises(undefined, 'all');
  const [summary, setSummary] = useState(false);
  const [dragging, setDragging] = useState(false);

  const byId = useMemo(
    () => new Map((exercises ?? []).map((e) => [e.id, e])),
    [exercises],
  );
  const queue = focus.ids
    .map((id) => byId.get(id))
    .filter((e) => e !== undefined);
  const activeId =
    s.activeId && focus.ids.includes(s.activeId)
      ? s.activeId
      : (queue[0]?.id ?? null);
  const exercise = activeId ? byId.get(activeId) : undefined;
  const timer = useSessionTimer(activeId);
  const position = queue.findIndex((e) => e.id === activeId) + 1;
  const videos = exercise ? videosOf(exercise) : [];
  const countdown = timer.mode === 'countdown';
  const done = timer.status === 'completed';

  // Countdown finished: one gentle haptic and one quiet pulse, once.
  const pulse = useSharedValue(0);
  const seen = useRef(s.finishes);
  useEffect(() => {
    if (s.finishes === seen.current) return;
    seen.current = s.finishes;
    haptics.timesUp();
    void playChime();
    if (!reduced) {
      pulse.set(0);
      pulse.set(
        withSequence(
          withTiming(1, { duration: 900 }),
          withTiming(0, { duration: 0 }),
        ),
      );
    }
  }, [s.finishes, reduced, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - pulse.get()) * (pulse.get() > 0 ? 1 : 0),
    transform: [{ scale: 0.8 + 0.7 * pulse.get() }],
  }));

  function openSheet(pathname: '/focus-instructions' | '/focus-video') {
    if (!exercise) return;
    s.pauseAll(nowMs());
    router.push({ pathname, params: { id: exercise.id } });
  }

  async function logIt() {
    if (!activeId) return;
    s.pause(activeId, nowMs());
    await actions.log([activeId]);
    s.markCompleted(activeId);
    // Move on to the next exercise not yet done, if there is one.
    const next = queue.find((e) => e.id !== activeId && !s.completed[e.id]);
    if (next) s.select(next.id, nowMs());
  }

  function finish(clear: boolean) {
    if (clear) focus.clear();
    s.end();
    setSummary(false);
    router.navigate('/');
  }

  const allDone = queue.length > 0 && queue.every((e) => s.completed[e.id]);

  if (summary || queue.length === 0) {
    const completed = queue.filter((e) => s.completed[e.id]).length;
    const focused = Object.values(s.timers).reduce(
      // Timers are paused before the summary, so no clock is needed.
      (sum, timerOf) => sum + elapsedMs(timerOf.state, 0),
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
        <Text style={styles.muted}>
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
          {!allDone && queue.length > 0 && (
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

  const icon = (
    name: SymbolViewProps['name'],
    size = 18,
    color = q.secondary,
  ) => <SymbolView name={name} size={size} tintColor={color} />;

  return (
    <ScrollView
      scrollEnabled={!dragging}
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingTop: insets.top + space[3],
        paddingBottom: space[10],
      }}
    >
      {timer.status === 'running' && <KeepAwake />}

      <View style={styles.top}>
        <View style={styles.side} />
        <Text style={styles.eyebrow}>
          Exercise {position} of {queue.length}
        </Text>
        <View style={[styles.side, styles.sideEnd]}>
          <QuietButton
            label="End"
            variant="text"
            onPress={() => {
              s.pauseAll(nowMs());
              setSummary(true);
            }}
          />
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
        {exercise?.name ?? ' '}
      </Text>
      {exercise?.collectionExercises?.[0] && (
        <Text style={styles.meta}>
          {exercise.collectionExercises[0].collection.name}
        </Text>
      )}

      {exercise && (hasInstructions(exercise) || videos.length > 0) && (
        <View style={styles.refs}>
          {hasInstructions(exercise) ? (
            <Pressable
              onPress={() => openSheet('/focus-instructions')}
              accessibilityRole="button"
              style={styles.ref}
            >
              {icon({ ios: 'book', android: 'menu_book', web: 'menu_book' })}
              <Text style={styles.refText}>Instructions</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {videos.length > 0 && (
            <Pressable
              onPress={() => openSheet('/focus-video')}
              accessibilityRole="button"
              style={styles.ref}
            >
              {icon({
                ios: 'play.rectangle',
                android: 'smart_display',
                web: 'smart_display',
              })}
              <Text style={styles.refText}>Watch video</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.modes}>
        <Segmented
          options={MODES}
          value={timer.mode}
          onChange={(mode) => activeId && s.setMode(activeId, mode)}
        />
      </View>

      <View style={styles.timer}>
        <Animated.View
          pointerEvents="none"
          style={[styles.pulse, { borderColor: q.strongAccent }, pulseStyle]}
        />
        {countdown && (
          <Pressable
            onPress={() => activeId && s.adjust(activeId, -60_000, nowMs())}
            accessibilityRole="button"
            accessibilityLabel="One minute less"
            style={styles.adjust}
          >
            {icon(
              { ios: 'minus', android: 'remove', web: 'remove' },
              18,
              q.text,
            )}
          </Pressable>
        )}
        <Text
          style={styles.digits}
          accessibilityRole="timer"
          accessibilityLabel={`${formatMs(countdown ? timer.remainingMs : timer.elapsedMs)}${done ? ", time's up" : ''}`}
        >
          {formatMs(countdown ? timer.remainingMs : timer.elapsedMs)}
        </Text>
        {countdown && (
          <Pressable
            onPress={() => activeId && s.adjust(activeId, 60_000, nowMs())}
            accessibilityRole="button"
            accessibilityLabel="One minute more"
            style={styles.adjust}
          >
            {icon({ ios: 'plus', android: 'add', web: 'add' }, 18, q.text)}
          </Pressable>
        )}
      </View>
      {done && <Text style={styles.timesUp}>{"Time's up!"}</Text>}

      <View style={styles.controls}>
        <Pressable
          onPress={() => activeId && s.reset(activeId)}
          disabled={timer.status === 'idle'}
          accessibilityRole="button"
          accessibilityLabel="Reset timer"
          style={[styles.reset, timer.status === 'idle' && styles.off]}
        >
          {icon(
            {
              ios: 'arrow.counterclockwise',
              android: 'restart_alt',
              web: 'restart_alt',
            },
            20,
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            if (!activeId || done) return;
            haptics.tick();
            if (timer.status === 'running') s.pause(activeId, nowMs());
            else s.start(activeId, nowMs());
          }}
          disabled={done}
          accessibilityRole="button"
          accessibilityLabel={
            timer.status === 'running'
              ? 'Pause'
              : timer.status === 'paused'
                ? 'Resume'
                : 'Start'
          }
          style={({ pressed }) => [
            styles.play,
            { backgroundColor: q.strongAccent },
            done && styles.off,
            pressed && !reduced && { transform: [{ scale: 0.97 }] },
          ]}
        >
          {icon(
            timer.status === 'running'
              ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
              : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
            28,
            q.onAccent,
          )}
        </Pressable>
        <View style={styles.reset} />
      </View>

      <View style={styles.log}>
        <QuietButton
          label={actions.logging ? 'Logging...' : 'Log practice'}
          disabled={actions.logging}
          onPress={() => void logIt()}
        />
      </View>

      <View style={styles.divider} />
      <View style={styles.queueHead}>
        <Text style={styles.section}>Session queue</Text>
        <Text style={styles.meta}>Drag to reorder</Text>
      </View>
      <SessionQueue
        items={queue.map((e) => ({ id: e.id, name: e.name }))}
        activeId={activeId}
        completed={s.completed}
        onSelect={(id) => {
          haptics.tick();
          s.select(id, nowMs());
        }}
        onReorder={focus.setOrder}
        onDragging={setDragging}
      />
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', marginBottom: space[4] },
    side: { flex: 1 },
    sideEnd: { alignItems: 'flex-end' },
    eyebrow: { ...type('meta'), fontSize: 13, color: q.secondary },
    title: { ...type('page'), color: q.text },
    meta: { ...type('meta'), color: q.secondary, marginTop: space[1] },
    muted: { ...type('body'), color: q.secondary },
    refs: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: space[4],
    },
    ref: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: layout.hitTarget,
    },
    refText: { ...type('label'), color: q.text },
    modes: { marginTop: space[5] },
    timer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: space[5],
      marginTop: space[8],
    },
    pulse: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: 110,
      borderWidth: 2,
    },
    adjust: {
      width: layout.hitTarget + 4,
      height: layout.hitTarget + 4,
      borderRadius: 24,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    digits: {
      fontFamily: 'Inter_500Medium',
      fontSize: 68,
      lineHeight: 80,
      letterSpacing: -2,
      color: q.text,
      fontVariant: ['tabular-nums'],
    },
    timesUp: {
      ...type('label'),
      color: q.strongAccent,
      textAlign: 'center',
      marginTop: space[2],
    },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: space[6],
      marginTop: space[6],
    },
    reset: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    play: {
      width: PLAY,
      height: PLAY,
      borderRadius: PLAY / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    off: { opacity: 0.35 },
    log: { marginTop: space[6] },
    divider: {
      height: stroke.divider,
      backgroundColor: q.divider,
      marginTop: space[8],
    },
    queueHead: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: space[6],
      marginBottom: space[3],
    },
    section: { ...type('section'), color: q.text },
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
