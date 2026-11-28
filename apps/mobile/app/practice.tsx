import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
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
import type { Origin } from '@/components/day/celebrationMath';
import { DaySlider } from '@/components/day/DaySlider';
import { WeekReflection } from '@/components/day/WeekReflection';
import { Dismissable } from '@/components/day/Dismissable';
import { EndHint } from '@/components/day/EndHint';
import {
  AWAKE,
  CELEBRATION_MS,
  CLOSING_MS,
  REFLECTION_MS,
} from '@/components/day/dayTiming';
import { makeDayStyles } from '@/components/day/dayStyles';
import { TodayProgress } from '@/components/practice/TodayProgress';
import { TodayRow, type RowMode } from '@/components/practice/TodayRow';
import { useEndReveal } from '@/hooks/useEndReveal';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { dayCopy, greetingFor } from '@/lib/dayCopy';
import { eveningSummary } from '@/lib/eveningSummary';
import {
  addDays,
  buildWeek,
  weekdayIndex,
  weeklyGoal,
  type WeekExercise,
} from '@/lib/weekReflection';
import { haptics } from '@/lib/haptics';
import type { DayStatus, Exercise, TodayItem } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';
import { useCelebrationStore } from '@/stores/celebrationStore';
import type { ThemeTokens } from '@/theme/tokens';

type Log = { id: string; performedAt: string };

/** Sample exercises, with this week's earlier numbers, so Practice can show
 * every kind of closing note: a weekly target reached today, plain progress,
 * and a quiet day. */
const SAMPLES = [
  {
    name: 'Shoulder CARs',
    notes: 'Slow, full circles. Keep the ribs down.',
    target: 3,
    earlier: 2,
  },
  {
    name: 'Deadbugs',
    notes: 'Press the low back into the floor.',
    target: 3,
    earlier: 0,
  },
  {
    name: 'Hip 90/90 switches',
    notes: 'Sit tall and rotate through the hips.',
    target: 2,
    earlier: 1,
  },
  { name: 'Cat-cow', notes: 'Move with your breath.', target: 2, earlier: 0 },
] as const;

const NOW = new Date().toISOString();

/** The evenings Practice can show, as the sample exercises done "today". */
const SCENARIOS = [
  { id: 'goal', label: 'Goal reached', done: [0] },
  { id: 'progress', label: 'Progress', done: [1] },
  { id: 'full', label: 'Full day', done: [0, 1, 2, 3] },
  { id: 'partial', label: 'Partial day', done: [1, 3] },
  { id: 'rest', label: 'Rest day', done: [] },
] as const;
type ScenarioId = (typeof SCENARIOS)[number]['id'];

const localDate = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Earlier days this week the sample exercise was practiced: from Monday,
 * one per earlier completion, never reaching into today or the future. */
function earlierDays(today: string, count: number) {
  const start = addDays(today, -weekdayIndex(today));
  return Array.from({ length: Math.min(count, weekdayIndex(today)) }, (_, i) =>
    addDays(start, i),
  );
}

function sampleRows(): TodayItem[] {
  return SAMPLES.map((sample, index) => {
    const exercise: Exercise = {
      id: `practice-exercise-${index}`,
      ownerId: 'practice',
      name: sample.name,
      description: null,
      notes: sample.notes,
      visibility: 'private',
      metadata: {},
      priority: index,
      targetPerWeek: sample.target,
      frequency: null,
      createdAt: NOW,
      updatedAt: NOW,
      archivedAt: null,
    };
    return {
      id: `practice-row-${index}`,
      exerciseId: exercise.id,
      position: index,
      exercise,
    };
  });
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Practice: a copy of Today that saves nothing. It shares Today's layout,
 * copy, and sliders, so what happens here is what will happen there; the
 * difference is that the day can be started, ended, reopened and reset as
 * many times as you like, with your chosen theme and celebration style.
 */
export default function PracticeScreen() {
  const styles = useThemedStyles(makeDayStyles);
  const practiceStyles = useThemedStyles(makePracticeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const celebrate = useCelebrationStore((s) => s.celebrate);

  const [tab, setTab] = useState<'morning' | 'evening'>('morning');
  const [scenario, setScenario] = useState<ScenarioId>('goal');
  const [status, setStatus] = useState<DayStatus>('not_started');
  const [rows, setRows] = useState<TodayItem[]>(sampleRows);
  const [logs, setLogs] = useState<Record<string, Log[]>>({});
  const [celebrating, setCelebrating] = useState(false);
  const [closing, setClosing] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [stamped, setStamped] = useState(false);
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const stampTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const awaken = useSharedValue(0);
  const nightGesture = useSharedValue(0);

  useEffect(() => {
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

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), CLOSING_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  useEffect(
    () => () => {
      stampTimers.current.forEach(clearTimeout);
    },
    [],
  );

  const logsFor = (exerciseId: string) => logs[exerciseId] ?? [];
  const doneFlags = () =>
    rows.map((item) => logsFor(item.exerciseId).length > 0);
  const completedCount = doneFlags().filter(Boolean).length;
  const firstUp = rows.find((item) => logsFor(item.exerciseId).length === 0);
  const mode: RowMode =
    status === 'active'
      ? 'active'
      : status === 'completed'
        ? 'rest'
        : 'dormant';
  const showSlider = status === 'not_started' || celebrating;
  const endReveal = useEndReveal(status === 'active');
  const showEndSlider = endReveal.revealed || closing;

  // This week's numbers for the closing note: the samples' earlier
  // completions plus whatever was done in this practice day.
  const today = localDate();
  const weekStats: WeekExercise[] = rows.map((item, index) => {
    const sample = SAMPLES[index % SAMPLES.length];
    const todayLogs = logsFor(item.exerciseId);
    return {
      id: item.exerciseId,
      name: item.exercise.name,
      targetPerWeek: item.exercise.targetPerWeek ?? 0,
      weekCount: sample.earlier + todayLogs.length,
      todayLogs,
      weekDays: [
        ...earlierDays(today, sample.earlier),
        ...(todayLogs.length > 0 ? [today] : []),
      ],
    };
  });
  const summary = eveningSummary(weekStats);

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

  // The same sequence as Today, minus the server: a short pretend save, then
  // the wait for the thumb's impact, then the celebration.
  async function startDay(origin: Origin, impact: Promise<void>) {
    setCelebrating(true);
    await wait(160);
    setStatus('active');
    await impact;
    celebrate({ tone: 'morning', origin });
    setRevealKey((k) => k + 1);
  }

  async function endDay(origin: Origin, impact: Promise<void>) {
    endReveal.hide();
    setClosing(true);
    await wait(160);
    setStatus('completed');
    setStamped(true);
    await impact;
    const flags = doneFlags();
    celebrate({ tone: 'evening', origin, tally: flags });
    tapStamps(flags);
  }

  function complete(exerciseId: string) {
    const log = { id: uuidv4(), performedAt: new Date().toISOString() };
    setLogs((prev) => ({
      ...prev,
      [exerciseId]: [log, ...(prev[exerciseId] ?? [])],
    }));
  }

  function undo(exerciseId: string) {
    setLogs((prev) => ({
      ...prev,
      [exerciseId]: (prev[exerciseId] ?? []).slice(1),
    }));
  }

  function startOver() {
    endReveal.hide();
    stampTimers.current.forEach(clearTimeout);
    setStatus('not_started');
    setRows(sampleRows());
    setLogs({});
    setCelebrating(false);
    setClosing(false);
    setStamped(false);
    setRevealKey(0);
    nightGesture.set(0);
  }

  // Jump straight to either ritual: a fresh morning, or an evening in one of
  // the scenarios, with the matching exercises already done.
  function pick(next: 'morning' | 'evening', id: ScenarioId = scenario) {
    startOver();
    setTab(next);
    setScenario(id);
    if (next === 'evening') {
      const fresh = sampleRows();
      const at = new Date().toISOString();
      setStatus('active');
      setRevealKey(1);
      setLogs(
        Object.fromEntries(
          SCENARIOS.find((sc) => sc.id === id)!
            .done.map((i) => fresh[i])
            .map((item, i) => [
              item.exerciseId,
              [{ id: `practice-log-${i}`, performedAt: at }],
            ]),
        ),
      );
    }
  }

  const { title, subtitle } = dayCopy({
    status,
    sliderShowing: showSlider,
    count: rows.length,
    firstUpName: firstUp?.exercise.name,
    revealed: revealKey > 0,
    greeting,
    summary,
  });

  const header = (
    <View style={styles.header}>
      <View style={practiceStyles.banner}>
        <Text style={practiceStyles.bannerText}>
          Practice. Nothing here is saved.
        </Text>
        <Pressable
          onPress={() => pick(tab)}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={practiceStyles.startOver}>Start over</Text>
        </Pressable>
      </View>

      <View style={practiceStyles.tabs}>
        {(['morning', 'evening'] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => pick(value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === value }}
            style={[practiceStyles.tab, tab === value && practiceStyles.tabOn]}
          >
            <Text
              style={[
                practiceStyles.tabText,
                tab === value && practiceStyles.tabTextOn,
              ]}
            >
              {value === 'morning' ? 'Start day' : 'End day'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'evening' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={practiceStyles.chips}
        >
          {SCENARIOS.map((sc) => (
            <Pressable
              key={sc.id}
              onPress={() => pick('evening', sc.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: scenario === sc.id }}
              style={[
                practiceStyles.chip,
                scenario === sc.id && practiceStyles.chipOn,
              ]}
            >
              <Text
                style={[
                  practiceStyles.chipText,
                  scenario === sc.id && practiceStyles.chipTextOn,
                ]}
              >
                {sc.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <Dismissable visible={showSlider} gap={16}>
        <DaySlider
          tone="morning"
          label="Slide to start your day"
          doneLabel="Day started"
          fallbackLabel="Start my day"
          progress={awaken}
          onComplete={startDay}
        />
      </Dismissable>

      {status === 'completed' && (
        <WeekReflection
          reflection={{
            days: buildWeek(today, weekStats),
            goal: weeklyGoal(weekStats),
            insight: summary.insight,
            goalReachedToday: summary.goalReachedToday,
          }}
          animate={stamped}
          delay={REFLECTION_MS}
        />
      )}

      {status === 'completed' && (
        <Pressable
          onPress={() => {
            setStatus('active');
            setStamped(false);
          }}
          accessibilityRole="button"
          style={styles.reopen}
        >
          <Text style={styles.reopenText}>Reopen today</Text>
        </Pressable>
      )}

      {status !== 'completed' && rows.length > 0 && (
        <TodayProgress completed={completedCount} total={rows.length} />
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <DayGlow awaken={awaken} />
      <FlatList
        alwaysBounceVertical
        onScrollEndDrag={endReveal.onScrollEndDrag}
        data={rows}
        contentInsetAdjustmentBehavior="automatic"
        keyExtractor={(item) => `${item.id}-${revealKey}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            <Dismissable visible={status === 'active' && !showEndSlider}>
              <EndHint onPress={endReveal.reveal} />
            </Dismissable>
            <Dismissable visible={showEndSlider}>
              <View style={{ paddingTop: 24 }}>
                <DaySlider
                  tone="evening"
                  label="Slide to end your day"
                  doneLabel="Rest well"
                  fallbackLabel="End my day"
                  progress={nightGesture}
                  onComplete={endDay}
                />
              </View>
            </Dismissable>
          </>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing scheduled</Text>
            <Pressable onPress={startOver}>
              <Text style={[styles.muted, { color: colors.foreground }]}>
                Start over to bring the sample exercises back.
              </Text>
            </Pressable>
          </View>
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
              busy={false}
              stampDelay={
                status === 'completed' && stamped
                  ? TALLY_START_MS + index * TALLY_STEP_MS
                  : null
              }
              onComplete={() => complete(item.exerciseId)}
              onUndo={() => undo(item.exerciseId)}
              onRemove={() =>
                setRows((prev) => prev.filter((row) => row.id !== item.id))
              }
            />
          </AwakeRow>
        )}
      />
    </View>
  );
}

const makePracticeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    tabs: {
      flexDirection: 'row',
      backgroundColor: c.muted,
      borderRadius: 12,
      padding: 4,
      gap: 4,
    },
    tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
    tabOn: { backgroundColor: c.card },
    tabText: { fontSize: 14, fontWeight: '500', color: c.mutedForeground },
    tabTextOn: { color: c.foreground, fontWeight: '600' },
    chips: { gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.input,
    },
    chipOn: { backgroundColor: c.card, borderColor: c.primary },
    chipText: { fontSize: 13, color: c.mutedForeground },
    chipTextOn: { color: c.foreground, fontWeight: '600' },
    bannerText: { flex: 1, fontSize: 13, color: c.mutedForeground },
    startOver: { fontSize: 14, fontWeight: '600', color: c.foreground },
  });
