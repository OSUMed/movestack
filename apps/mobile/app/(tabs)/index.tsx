import { toast } from '@/stores/toastStore';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { AwakeRow } from '@/components/day/Awakening';
import { TALLY_START_MS, TALLY_STEP_MS } from '@/components/day/Celebration';
import type { Origin } from '@/components/day/celebrationMath';
import { DayLinks, NearbyDay } from '@/components/day/NearbyDay';
import { DayHeader } from '@/components/day/DayHeader';
import { DaySlider } from '@/components/day/DaySlider';
import { Dismissable } from '@/components/day/Dismissable';
import { EndHint } from '@/components/day/EndHint';
import {
  AWAKE,
  CELEBRATION_MS,
  FOLD_MS,
  REFLECTION_MS,
} from '@/components/day/dayTiming';
import { makeDayStyles } from '@/components/day/dayStyles';
import { WeeklyJourney } from '@/components/journey/WeeklyJourney';
import { ExercisePickerSheet } from '@/components/exercises/ExercisePickerSheet';
import { TodayRow, type RowMode } from '@/components/practice/TodayRow';
import { QuietButton } from '@/components/quiet/Button';
import { SectionHeader } from '@/components/quiet/SectionHeader';
import { useDay } from '@/hooks/useDay';
import { useExercises } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { useSpotlight } from '@/hooks/useSpotlight';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { closeOpenRow } from '@/components/quiet/SwipeRow';
import { MENU_ICONS, exerciseMenuGroups } from '@/lib/exerciseMenu';
import { confirm } from '@/lib/actions';
import { todaySuggestions } from '@/lib/todaySuggestions';
import { weekGoals, workoutSuggestions } from '@/lib/foundations';
import { orderToday } from '@/lib/todayOrder';
import { useFoundationsOverview } from '@/hooks/useFoundations';
import { useCollectionProgress } from '@/hooks/useCollections';
import { useExercisePreview } from '@/hooks/useExercisePreview';
import { FoundationWorkoutRow } from '@/components/foundations/FoundationWorkoutRow';
import { usePractice } from '@/hooks/usePractice';
import { useEndReveal } from '@/hooks/useEndReveal';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { layout, radius, space, type } from '@/theme/quietJoy';
import { dayCopy, greetingFor, motifFor, practiceMeta } from '@/lib/dayCopy';
import { eveningSummary } from '@/lib/eveningSummary';
import { weeklyGoal, type WeekExercise } from '@/lib/weekReflection';
import { haptics } from '@/lib/haptics';
import { useCelebrationStore } from '@/stores/celebrationStore';

/** The real day: start it once, end it once, and it is done. Practice (in
 * Settings) is where the sliders can be tried again and again. */
export default function TodayScreen() {
  return (
    <QuietSurface context="expressive" tinted>
      <TodayScreenContent />
    </QuietSurface>
  );
}

function TodayScreenContent() {
  const styles = useQuietStyles(makeDayStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const celebrate = useCelebrationStore((s) => s.celebrate);
  const { day, start, end, reopen, restart } = useDay();
  const state = day.data;
  const p = usePractice(state?.behavioralDate);
  const actions = usePracticeActions();
  const focus = useFocusBasket();
  const spotlight = useSpotlight();
  const library = useExercises();
  const collectionProgress = useCollectionProgress();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // Possibilities on demand: collapsed by default, so Today stays about
  // what's committed. Expanding is a this-visit choice, not a preference.
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  // Ticked items fold into a Completed group while the day is in progress.
  const [completedOpen, setCompletedOpen] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [closing, setClosing] = useState<'idle' | 'holding' | 'folding'>(
    'idle',
  );
  const listRef = useRef<FlatList>(null);
  const [revealKey, setRevealKey] = useState(0);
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
  // Preserve the active layout through the save, celebration and slider fold.
  const shown = closing === 'idle' ? status : 'active';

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
      stampTimers.current.forEach(clearTimeout);
    },
    [],
  );

  // The celebration starts the fold. Only after it folds can the list change
  // and scroll up to the reflection.
  useEffect(() => {
    if (closing !== 'folding') return;
    const timer = setTimeout(
      () => {
        setClosing('idle');
        listRef.current?.scrollToOffset({
          offset: 0,
          animated: !reducedMotion,
        });
      },
      reducedMotion ? 0 : FOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [closing, reducedMotion]);

  const rows = p.today.data;
  const suggestions = useMemo(
    () =>
      todaySuggestions(
        library.data ?? [],
        p.stats.data ?? [],
        (rows ?? []).map((r) => r.exerciseId),
        collectionProgress.data,
        state?.behavioralDate,
      ),
    [library.data, p.stats.data, rows, collectionProgress.data, state],
  );
  // Foundation workouts join the same suggestions (only once installed), so
  // there's one place for possibilities, not two.
  const foundations = useFoundationsOverview();
  const exercisePreview = useExercisePreview();
  const workoutRecs = useMemo(
    () =>
      workoutSuggestions(
        foundations.data?.recommendations ?? [],
        (rows ?? []).map((r) => r.exerciseId),
      ),
    [foundations.data, rows],
  );
  const suggestionCount = [
    workoutRecs.length
      ? `${workoutRecs.length} ${workoutRecs.length === 1 ? 'workout' : 'workouts'}`
      : '',
    suggestions.length
      ? `${suggestions.length} ${suggestions.length === 1 ? 'exercise' : 'exercises'}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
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
  // Ticked items sit below the pending ones, folded into "Completed" while the
  // day is in progress. Ending the day shows them all, in this same order, so
  // nothing reorders under the closing celebration.
  const { entries, done: doneRows } = orderToday(
    rows ?? [],
    (item) => logsFor(item.exerciseId).length > 0,
    {
      grouping: shown === 'active',
      open: completedOpen,
    },
  );
  const busy = p.complete.isPending || p.undo.isPending || p.remove.isPending;
  const mode: RowMode =
    shown === 'active' ? 'active' : shown === 'completed' ? 'rest' : 'dormant';
  // This week's goals - exercise and collection targets - for the Weekly
  // Journey and the closing reflection.
  const weekStats = useMemo<WeekExercise[]>(
    () => weekGoals(p.stats.data ?? [], collectionProgress.data),
    [p.stats.data, collectionProgress.data],
  );
  const summary = useMemo(() => eveningSummary(weekStats), [weekStats]);
  // The reflection plays only for the closing we just saved; a day restored
  // from the server shows it already settled.
  const justEnded =
    stampedEndedAt !== null && state?.endedAt === stampedEndedAt;
  const stampDelays = new Map(
    justEnded && closing === 'holding'
      ? (rows ?? []).map((item, i) => [
          item.id,
          TALLY_START_MS + i * TALLY_STEP_MS,
        ])
      : [],
  );
  const showSlider = status === 'not_started' || celebrating;
  const endReveal = useEndReveal(status === 'active');
  const showEndSlider =
    closing === 'holding' || (closing === 'idle' && endReveal.revealed);

  async function startDay(
    measureOrigin: () => Promise<Origin>,
    impact: Promise<void>,
  ) {
    const origin = await measureOrigin();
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
    // claims a start that failed. Wait for the thumb to hit the end of the
    // track, so the confetti reads as the slider's release.
    await impact;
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

  async function endDay(
    measureOrigin: () => Promise<Origin>,
    impact: Promise<void>,
  ) {
    setClosing('holding');
    let endedAt: string | null;
    try {
      const closed = await end.mutateAsync(state!.behavioralDate);
      endedAt = closed.endedAt;
    } catch (error) {
      setClosing('idle');
      Alert.alert(
        'Could not end your day',
        'Check your connection and try again.',
      );
      throw error;
    }
    await impact;
    const origin = await measureOrigin();
    const flags = doneFlags();
    setStampedEndedAt(endedAt);
    celebrate({
      tone: 'evening',
      origin,
      tally: flags,
      onDone: () => {
        endReveal.hide();
        setClosing('folding');
      },
    });
    tapStamps(flags);
  }

  function refresh() {
    void day.refetch();
    void p.today.refetch();
    void p.stats.refetch();
  }

  function complete(exerciseId: string) {
    void actions.log([exerciseId]);
  }

  function undo(logId: string) {
    p.undo.mutate(logId, { onError: () => Alert.alert('Could not undo') });
  }

  async function add(exerciseIds: string[]) {
    await actions.addToToday(exerciseIds);
    setAdding(false);
  }

  if (day.isPending || (state && p.today.isPending)) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={q.strongAccent} />
        <Text style={styles.muted}>
          {day.failureCount + p.today.failureCount === 0
            ? 'Loading your day...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Text>
      </View>
    );
  }

  // A failed refetch keeps the cached day (TanStack keeps `data` on error), so
  // only a day that never loaded gets the full-screen error; otherwise the
  // inline retry below says the refresh failed.
  if (!state) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.muted}>Could not load your day.</Text>
        <QuietButton label="Try again" variant="secondary" onPress={refresh} />
      </View>
    );
  }

  const { title, subtitle } = dayCopy({
    status: shown ?? state.status,
    sliderShowing: showSlider,
    count: rows?.length ?? 0,
    firstUpName: firstUp?.exercise.name,
    revealed: revealKey > 0,
    greeting,
    // The closing note comes from what was actually recorded this week.
    summary,
  });

  const total = rows?.length ?? 0;
  const goal = weeklyGoal(weekStats);

  function confirmRestart() {
    if (!state) return;
    const behavioralDate = state.behavioralDate;
    confirm(
      'Restart day?',
      "You'll see the start slider again. Anything already logged today stays.",
      'Restart',
      () => {
        void restart.mutateAsync(behavioralDate).catch(() => {
          toast('Could not restart the day');
        });
      },
    );
  }

  const today = state.behavioralDate;
  const selectDate = (date: string) =>
    setSelectedDate(date === today ? null : date);

  if (selectedDate && selectedDate !== today) {
    return (
      <NearbyDay date={selectedDate} today={today} onSelect={selectDate} />
    );
  }

  const header = (
    <View>
      <DayHeader
        date={state.behavioralDate}
        title={title}
        subtitle={subtitle}
        motif={motifFor(shown ?? state.status, greeting)}
        onSettings={() => router.push('/settings')}
        onRestart={status !== 'not_started' ? confirmRestart : undefined}
        showMenu
      />
      <DayLinks date={today} today={today} onSelect={selectDate} />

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

      {shown === 'completed' && p.stats.data && (
        <View style={styles.section}>
          <WeeklyJourney
            total={goal?.total ?? 0}
            progress={goal?.after ?? 0}
            previous={goal?.before ?? 0}
            insight={summary.insight}
            milestone={summary.milestone}
            animate={justEnded}
            delay={REFLECTION_MS}
          />
        </View>
      )}

      {shown === 'completed' && (
        <View style={styles.reopen}>
          <QuietButton
            label="Reopen today"
            variant="text"
            disabled={reopen.isPending}
            onPress={() =>
              reopen.mutate(state.behavioralDate, {
                onError: () => Alert.alert('Could not reopen the day'),
              })
            }
          />
        </View>
      )}

      <View style={styles.section}>
        <SectionHeader
          title="Exercises"
          meta={
            shown === 'active' && total > 0
              ? `${completedCount} of ${total} done`
              : practiceMeta(total)
          }
        />
      </View>

      {(day.isError || p.today.isError || p.stats.isError) && (
        <Pressable
          onPress={refresh}
          accessibilityRole="button"
          style={{ minHeight: layout.hitTarget, justifyContent: 'center' }}
        >
          <Text style={styles.error}>
            {day.isError
              ? 'Could not refresh your day. Tap to retry.'
              : 'Could not load practice data. Tap to retry.'}
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        ref={listRef}
        pointerEvents={closing === 'holding' ? 'none' : 'auto'}
        onScrollBeginDrag={closeOpenRow}
        alwaysBounceVertical
        onScrollEndDrag={endReveal.onScrollEndDrag}
        data={entries}
        keyExtractor={(item) => `${item.id}-${revealKey}`}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + layout.headerTop,
          paddingHorizontal: gutter,
          paddingBottom: space[6],
          width: '100%',
          maxWidth: layout.maxContentWidth + gutter * 2,
          alignSelf: 'center',
        }}
        ListHeaderComponent={header}
        ListFooterComponent={
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View>
              {shown !== 'completed' && (
                <View style={styles.reopen}>
                  <QuietButton
                    label="Add exercises"
                    icon={{ ios: 'plus', android: 'add', web: 'add' }}
                    variant={total === 0 ? 'secondary' : 'text'}
                    disabled={status === 'not_started'}
                    onPress={() => setAdding(true)}
                  />
                  {shown === 'active' && firstUp && (
                    <QuietButton
                      label="Focus on what's left"
                      icon={{
                        ios: 'play.fill',
                        android: 'play_arrow',
                        web: 'play_arrow',
                      }}
                      variant="primary"
                      onPress={() =>
                        focus.add(
                          (rows ?? [])
                            .filter((i) => logsFor(i.exerciseId).length === 0)
                            .map((i) => i.exerciseId),
                        )
                      }
                    />
                  )}
                </View>
              )}
              {shown === 'active' && suggestionCount !== '' && (
                <View style={{ marginTop: space[4] }}>
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setSuggestionsOpen((v) => !v);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: suggestionsOpen }}
                    accessibilityLabel={`Suggested for you, ${suggestionCount}`}
                    accessibilityHint={
                      suggestionsOpen ? 'Collapses the list' : 'Shows the list'
                    }
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        minHeight: layout.hitTarget,
                        columnGap: space[2],
                        borderRadius: radius.field,
                      },
                      pressed && { backgroundColor: q.surface },
                    ]}
                  >
                    <SymbolView
                      name={{
                        ios: 'sparkles',
                        android: 'auto_awesome',
                        web: 'auto_awesome',
                      }}
                      size={16}
                      tintColor={q.secondary}
                    />
                    <Text
                      style={[type('title'), { color: q.text, flex: 1 }]}
                      numberOfLines={1}
                    >
                      Suggested for you
                    </Text>
                    <Text style={[type('meta'), { color: q.secondary }]}>
                      {suggestionCount}
                    </Text>
                    <SymbolView
                      name={{
                        ios: suggestionsOpen ? 'chevron.up' : 'chevron.down',
                        android: suggestionsOpen
                          ? 'expand_less'
                          : 'expand_more',
                        web: suggestionsOpen ? 'expand_less' : 'expand_more',
                      }}
                      size={14}
                      tintColor={q.secondary}
                    />
                  </Pressable>

                  {suggestionsOpen && (
                    <Animated.View
                      entering={reducedMotion ? undefined : FadeIn}
                      exiting={reducedMotion ? undefined : FadeOut}
                      style={{ gap: space[3], marginTop: space[3] }}
                    >
                      {workoutRecs.map((w) => (
                        <FoundationWorkoutRow
                          key={w.workoutId}
                          workout={w}
                          coverage={foundations.data?.collections ?? []}
                          disabled={actions.adding}
                          onAdd={() => void actions.addToToday(w.exerciseIds)}
                        />
                      ))}
                      {suggestions.map(({ exercise, reasons }) => (
                        <View
                          key={exercise.id}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space[3],
                            paddingVertical: space[3],
                            borderBottomWidth: 1,
                            borderBottomColor: q.divider,
                          }}
                        >
                          <Pressable
                            onPress={() => exercisePreview.open(exercise.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`${exercise.name}. ${reasons.join(', ')}`}
                            accessibilityHint="Opens the exercise"
                            style={({ pressed }) => [
                              { flex: 1, gap: space[1] },
                              pressed && { opacity: 0.6 },
                            ]}
                          >
                            <Text style={[type('title'), { color: q.text }]}>
                              {exercise.name}
                            </Text>
                            <Text
                              style={[type('meta'), { color: q.secondary }]}
                            >
                              {reasons.join(' · ')}
                            </Text>
                          </Pressable>
                          <QuietButton
                            label="Add"
                            variant="text"
                            accessibilityLabel={`Add ${exercise.name} to Today`}
                            disabled={actions.adding}
                            onPress={() =>
                              void actions.addToToday([exercise.id])
                            }
                          />
                        </View>
                      ))}
                    </Animated.View>
                  )}
                </View>
              )}
            </View>

            {shown === 'active' && (
              <View>
                <View style={styles.endSeparator} />
                <Dismissable visible={closing === 'idle' && !showEndSlider}>
                  <EndHint onPress={endReveal.reveal} />
                </Dismissable>
                <Dismissable visible={showEndSlider}>
                  <View style={{ paddingTop: space[3] }}>
                    <DaySlider
                      tone="evening"
                      label="End day"
                      doneLabel="Day complete"
                      fallbackLabel="End day"
                      progress={nightGesture}
                      onComplete={endDay}
                    />
                  </View>
                </Dismissable>
              </View>
            )}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={
              closing === 'idle' && (day.isRefetching || p.today.isRefetching)
            }
            onRefresh={refresh}
            tintColor={q.strongAccent}
          />
        }
        ListEmptyComponent={
          p.today.isError ? undefined : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Nothing scheduled.</Text>
            </View>
          )
        }
        renderItem={({ item, index }) =>
          'group' in item ? (
            <Pressable
              onPress={() => {
                haptics.tick();
                setCompletedOpen((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: completedOpen }}
              accessibilityLabel={`Completed, ${doneRows.length}`}
              accessibilityHint={
                completedOpen ? 'Hides completed exercises' : 'Shows them'
              }
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: layout.hitTarget,
                  columnGap: space[2],
                  marginTop: space[2],
                  borderRadius: radius.field,
                },
                pressed && { backgroundColor: q.surface },
              ]}
            >
              <Text style={[type('title'), { color: q.text, flex: 1 }]}>
                Completed
              </Text>
              <Text style={[type('meta'), { color: q.secondary }]}>
                {doneRows.length}
              </Text>
              <SymbolView
                name={{
                  ios: completedOpen ? 'chevron.up' : 'chevron.down',
                  android: completedOpen ? 'expand_less' : 'expand_more',
                  web: completedOpen ? 'expand_less' : 'expand_more',
                }}
                size={14}
                tintColor={q.secondary}
              />
            </Pressable>
          ) : (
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
                stampDelay={stampDelays.get(item.id) ?? null}
                onComplete={() => complete(item.exerciseId)}
                onUndo={undo}
                onRemove={() => void actions.removeFromToday(item)}
                menu={() =>
                  exerciseMenuGroups({
                    inFocus: focus.has(item.exerciseId),
                    onToggleFocus: () => focus.toggle(item.exerciseId),
                    // The row's own check logs the first time.
                    onLog:
                      logsFor(item.exerciseId).length > 0
                        ? () => complete(item.exerciseId)
                        : undefined,
                    logLabel: 'Log again',
                    onView: () => router.push(`/exercises/${item.exerciseId}`),
                    onEdit: () =>
                      router.push({
                        pathname: '/exercise-edit',
                        params: { id: item.exerciseId },
                      }),
                    onCollections: () =>
                      router.push({
                        pathname: '/exercise-edit',
                        params: { id: item.exerciseId, focus: 'collections' },
                      }),
                    spotlighted: spotlight.hasExercise(item.exerciseId),
                    onToggleSpotlight: () =>
                      spotlight.toggleExercise(item.exerciseId),
                    extra: [
                      {
                        label: 'Remove from Today',
                        icon: MENU_ICONS.removeToday,
                        onPress: () => void actions.removeFromToday(item),
                      },
                    ],
                  })
                }
                swipeLeft={
                  mode === 'active' && logsFor(item.exerciseId).length === 0
                    ? [
                        {
                          label: 'Done',
                          icon: {
                            ios: 'checkmark',
                            android: 'check',
                            web: 'check',
                          },
                          tone: 'primary',
                          onPress: () => complete(item.exerciseId),
                        },
                      ]
                    : []
                }
                swipeRight={[
                  {
                    label: focus.has(item.exerciseId) ? 'Unfocus' : 'Focus',
                    icon: {
                      ios: 'scope',
                      android: 'center_focus_strong',
                      web: 'center_focus_strong',
                    },
                    tone: 'quiet',
                    onPress: () => focus.toggle(item.exerciseId),
                  },
                ]}
              />
            </AwakeRow>
          )
        }
      />
      {/* Scrolled rows would otherwise run under the clock: a flat strip of
          the canvas behind the status bar, nothing more. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          backgroundColor: q.background,
        }}
      />

      <ExercisePickerSheet
        visible={adding}
        title="Today exercises"
        onSelectionChange={(ids) => {
          void (async () => {
            try {
              const additions = ids.filter(
                (id) => !(rows ?? []).some((row) => row.exerciseId === id),
              );
              if (additions.length) await p.add.mutateAsync(additions);
              for (const row of rows ?? [])
                if (!ids.includes(row.exerciseId))
                  await p.remove.mutateAsync(row.id);
              setAdding(false);
            } catch {
              toast('Could not update Today. Please try again.');
            }
          })();
        }}
        presentIds={(rows ?? []).map((item) => item.exerciseId)}
        suggestions={suggestions}
        addLabel={(n) => (n === 0 ? 'Add to Today' : `Add ${n} to Today`)}
        saving={p.add.isPending || p.remove.isPending}
        onClose={() => setAdding(false)}
        onAdd={(ids) => void add(ids)}
      />
    </View>
  );
}
