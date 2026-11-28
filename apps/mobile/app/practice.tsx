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
import { AwakeRow } from '@/components/day/Awakening';
import { TALLY_START_MS, TALLY_STEP_MS } from '@/components/day/Celebration';
import type { Origin } from '@/components/day/celebrationMath';
import { DayHeader } from '@/components/day/DayHeader';
import { DaySlider } from '@/components/day/DaySlider';
import { Dismissable } from '@/components/day/Dismissable';
import { EndHint } from '@/components/day/EndHint';
import {
  AWAKE,
  CELEBRATION_MS,
  CLOSING_MS,
  LAYOUT_HOLD_MS,
  REFLECTION_MS,
} from '@/components/day/dayTiming';
import { makeDayStyles } from '@/components/day/dayStyles';
import { TodayRow, type RowMode } from '@/components/practice/TodayRow';
import { WeeklyJourney } from '@/components/journey/WeeklyJourney';
import { QuietButton } from '@/components/quiet/Button';
import { SectionHeader } from '@/components/quiet/SectionHeader';
import { useEndReveal } from '@/hooks/useEndReveal';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { dayCopy, greetingFor, motifFor, practiceMeta } from '@/lib/dayCopy';
import { eveningSummary } from '@/lib/eveningSummary';
import {
  JOURNEY_SCENARIOS,
  SAMPLE_TOTAL,
  doneAfter,
  scenarioById,
} from '@/lib/journeyScenarios';
import { weeklyGoal, type WeekExercise } from '@/lib/weekReflection';
import { haptics } from '@/lib/haptics';
import type { DayStatus, Exercise, TodayItem } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';
import { useCelebrationStore } from '@/stores/celebrationStore';
import {
  layout,
  radius,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

type Log = { id: string; performedAt: string };

/** Sample exercises. The weekly numbers come from the chosen scenario
 * (lib/journeyScenarios.ts). */
const SAMPLES = [
  {
    name: 'Shoulder CARs',
    notes: 'Slow, full circles. Keep the ribs down.',
    target: 3,
  },
  {
    name: 'Deadbugs',
    notes: 'Press the low back into the floor.',
    target: 3,
  },
  {
    name: 'Hip 90/90 switches',
    notes: 'Sit tall and rotate through the hips.',
    target: 2,
  },
  { name: 'Cat-cow', notes: 'Move with your breath.', target: 2 },
] as const;

const NOW = new Date().toISOString();

const localDate = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** The sample exercises a scenario has done today, as practice logs. */
function scenarioLogs(id: string): Record<string, Log[]> {
  const at = new Date().toISOString();
  return Object.fromEntries(
    scenarioById(id).done.map((i) => [
      `practice-exercise-${i}`,
      [{ id: `practice-log-${i}`, performedAt: at }],
    ]),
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
  const styles = useQuietStyles(makeDayStyles);
  const practiceStyles = useQuietStyles(makePracticeStyles);
  const { gutter } = useQuiet();
  const reducedMotion = useReducedMotion();
  const celebrate = useCelebrationStore((s) => s.celebrate);

  const [tab, setTab] = useState<'morning' | 'evening'>('morning');
  const [scenario, setScenario] = useState('mid');
  const [status, setStatus] = useState<DayStatus>('not_started');
  const [rows, setRows] = useState<TodayItem[]>(sampleRows);
  const [logs, setLogs] = useState<Record<string, Log[]>>({});
  const [celebrating, setCelebrating] = useState(false);
  const [closing, setClosing] = useState(false);
  const [holdActive, setHoldActive] = useState(false);
  const listRef = useRef<FlatList>(null);
  // Under the translucent header the list rests at minus the inset, so "back
  // to the top" is that, not zero.
  const insetTop = useRef(0);
  // Bumped to replay the journey in place when the stepper moves.
  const [journeyKey, setJourneyKey] = useState(0);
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

  // While the closing plays (the slider commits, the ring and checks land, the
  // slider folds) the screen keeps its active layout, so nothing reflows under
  // the celebration. Then it settles into the ended layout and scrolls up so
  // the reflection arrives in view.
  useEffect(() => {
    if (!holdActive) return;
    const timer = setTimeout(() => {
      setHoldActive(false);
      useCelebrationStore.getState().settle();
      listRef.current?.scrollToOffset({
        offset: -insetTop.current,
        animated: true,
      });
    }, LAYOUT_HOLD_MS);
    return () => clearTimeout(timer);
  }, [holdActive]);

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
  // The layout's status: held at active while the closing plays.
  const shown = holdActive ? 'active' : status;
  const mode: RowMode =
    shown === 'active' ? 'active' : shown === 'completed' ? 'rest' : 'dormant';
  const showSlider = status === 'not_started' || celebrating;
  const endReveal = useEndReveal(status === 'active');
  const showEndSlider = endReveal.revealed || closing;

  // This week's numbers for the closing note: the chosen scenario's targets
  // and earlier completions, plus whatever was done in this practice day.
  const today = localDate();
  const week = scenarioById(scenario);
  const weekStats: WeekExercise[] = rows.map((item) => {
    const i = Number(item.exerciseId.split('-').pop());
    const todayLogs = logsFor(item.exerciseId);
    return {
      id: item.exerciseId,
      name: item.exercise.name,
      targetPerWeek: week.targets[i] ?? 0,
      weekCount: (week.earlier[i] ?? 0) + todayLogs.length,
      todayLogs,
    };
  });
  const goal = weeklyGoal(weekStats);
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
    if (!reducedMotion) setHoldActive(true);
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
    setHoldActive(false);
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
  function pick(next: 'morning' | 'evening', id: string = scenario) {
    startOver();
    setTab(next);
    setScenario(id);
    if (next === 'evening') {
      setStatus('active');
      setRevealKey(1);
      setLogs(scenarioLogs(id));
    }
  }

  // The stepper sits by the journey: once the day has ended it changes the
  // week in place and replays the journey; before that it sets up the evening.
  function setDone(n: number) {
    const id = `custom:${n}`;
    if (status === 'completed') {
      setScenario(id);
      setLogs(scenarioLogs(id));
      setStamped(true);
      setJourneyKey((k) => k + 1);
    } else {
      pick('evening', id);
    }
  }

  const stepper = (
    <View style={practiceStyles.stepper}>
      <Text style={practiceStyles.stepperLabel}>
        Done this week: {doneAfter(week)} of {SAMPLE_TOTAL}
      </Text>
      <View style={practiceStyles.stepperButtons}>
        <QuietButton
          label="Fewer"
          variant="text"
          disabled={doneAfter(week) <= 0}
          onPress={() => setDone(doneAfter(week) - 1)}
        />
        <QuietButton
          label="More"
          variant="text"
          disabled={doneAfter(week) >= SAMPLE_TOTAL}
          onPress={() => setDone(doneAfter(week) + 1)}
        />
      </View>
    </View>
  );

  const { title, subtitle } = dayCopy({
    status: shown,
    sliderShowing: showSlider,
    count: rows.length,
    firstUpName: firstUp?.exercise.name,
    revealed: revealKey > 0,
    greeting,
    summary,
  });

  const header = (
    <View>
      <View style={practiceStyles.banner}>
        <Text style={practiceStyles.bannerText}>
          Practice. Nothing here is saved.
        </Text>
        <QuietButton
          label="Start over"
          variant="text"
          onPress={() => pick(tab)}
        />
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
          {JOURNEY_SCENARIOS.map((sc) => (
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

      {tab === 'evening' && shown !== 'completed' && stepper}

      <View style={practiceStyles.heading}>
        <DayHeader
          date={today}
          title={title}
          subtitle={subtitle}
          motif={motifFor(shown, greeting)}
        />
      </View>

      <Dismissable visible={showSlider}>
        <View style={styles.sliderBlock}>
          <DaySlider
            tone="morning"
            label="Start day"
            doneLabel="Day started"
            fallbackLabel="Start day"
            progress={awaken}
            onComplete={startDay}
          />
        </View>
      </Dismissable>

      {shown === 'completed' && (
        <View style={styles.section}>
          <WeeklyJourney
            key={journeyKey}
            total={goal?.total ?? 0}
            progress={goal?.after ?? 0}
            previous={goal?.before ?? 0}
            insight={summary.insight}
            milestone={summary.milestone}
            animate={stamped}
            delay={journeyKey > 0 ? 150 : REFLECTION_MS}
          />
          {tab === 'evening' && stepper}
        </View>
      )}

      {shown === 'completed' && (
        <View style={styles.reopen}>
          <QuietButton
            label="Reopen today"
            variant="text"
            onPress={() => {
              setStatus('active');
              setStamped(false);
            }}
          />
        </View>
      )}

      <View style={styles.section}>
        <SectionHeader
          title="Your practice"
          meta={
            shown === 'active' && rows.length > 0
              ? `${completedCount} of ${rows.length} done`
              : practiceMeta(rows.length)
          }
        />
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        ref={listRef}
        onScroll={(e) => {
          insetTop.current = e.nativeEvent.contentInset.top;
        }}
        scrollEventThrottle={100}
        alwaysBounceVertical
        onScrollEndDrag={endReveal.onScrollEndDrag}
        data={rows}
        contentInsetAdjustmentBehavior="automatic"
        keyExtractor={(item) => `${item.id}-${revealKey}`}
        contentContainerStyle={{
          paddingTop: space[5],
          paddingHorizontal: gutter,
          paddingBottom: space[6],
          width: '100%',
          maxWidth: layout.maxContentWidth + gutter * 2,
          alignSelf: 'center',
        }}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            <Dismissable visible={status === 'active' && !showEndSlider}>
              <EndHint onPress={endReveal.reveal} />
            </Dismissable>
            <Dismissable visible={showEndSlider}>
              <View style={{ paddingTop: space[3] }}>
                <DaySlider
                  tone="evening"
                  label="End day"
                  doneLabel="Rest well"
                  fallbackLabel="End day"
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
            <QuietButton
              label="Start over"
              variant="text"
              onPress={startOver}
            />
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

const makePracticeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    bannerText: { flex: 1, ...type('meta'), color: q.secondary },
    heading: { marginTop: space[4] },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
      marginTop: space[2],
    },
    stepperLabel: { flex: 1, ...type('label'), color: q.text },
    stepperButtons: { flexDirection: 'row', columnGap: space[2] },
    tabs: {
      flexDirection: 'row',
      backgroundColor: q.surface,
      borderRadius: radius.field,
      padding: space[1],
      gap: space[1],
    },
    tab: {
      flex: 1,
      minHeight: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.small,
    },
    tabOn: { backgroundColor: q.strongAccent },
    tabText: { ...type('label'), color: q.secondary },
    tabTextOn: { color: q.onAccent },
    chips: { gap: space[2], paddingTop: space[3] },
    chip: {
      minHeight: layout.hitTarget,
      justifyContent: 'center',
      paddingHorizontal: space[4],
      borderRadius: radius.field,
      backgroundColor: q.surface,
    },
    chipOn: { backgroundColor: q.strongAccent },
    chipText: { ...type('label'), color: q.secondary },
    chipTextOn: { color: q.onAccent },
  });
