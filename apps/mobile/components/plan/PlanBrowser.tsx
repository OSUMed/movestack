import { SymbolView } from 'expo-symbols';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  FlatList,
  RefreshControl,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  GestureDetector,
  useNativeGesture,
} from 'react-native-gesture-handler';
import Animated, {
  FadeInLeft,
  FadeInRight,
  useReducedMotion,
} from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import type { ContextMenuGroups } from '@/components/quiet/ContextMenu';
import {
  useCollection,
  useCollectionProgress,
  useCollections,
} from '@/hooks/useCollections';
import { useDay } from '@/hooks/useDay';
import { useExercise, useExercises } from '@/hooks/useExercises';
import type { PlanTarget } from '@/hooks/usePlanScheduler';
import { usePractice } from '@/hooks/usePractice';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import { useWorkout, useWorkouts } from '@/hooks/useWorkouts';
import {
  exerciseCountLabel,
  relativeDay,
  targetKey,
} from '@/lib/planWorkspace';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import { todaySuggestions } from '@/lib/todaySuggestions';
import { isFoundation } from '@/lib/foundations';
import type { Collection, Exercise, Workout } from '@/lib/types';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { chevron } from './PlanBoard';
import { usePlanDrag } from './PlanDrag';
import { PlanEntityRow } from './PlanEntityRow';

type Section =
  'suggestions' | 'foundations' | 'spotlight' | 'collections' | 'workouts';
type BrowserView =
  | { kind: 'root' | Section }
  | { kind: 'inspect'; target: PlanTarget; parent?: string };
function pathFor(stack: BrowserView[]) {
  return stack
    .map((view) =>
      view.kind === 'inspect'
        ? targetKey(view.target.targetType, view.target.targetId)
        : view.kind,
    )
    .join('/');
}

export type PlanBrowserActions = {
  menu: (target: PlanTarget, inspect: () => void) => ContextMenuGroups;
  blocked: (target: PlanTarget) => boolean[];
  dates: (target: PlanTarget) => string[];
  choose: (target: PlanTarget) => void;
  schedule: (target: PlanTarget, date: string) => void;
};

const titles: Record<Section, string> = {
  spotlight: 'Spotlight',
  suggestions: 'Suggested Exercises',
  foundations: 'Foundations',
  collections: 'Collections',
  workouts: 'Workouts',
};

function exerciseTarget(exercise: Exercise): PlanTarget {
  return {
    targetType: 'exercise',
    targetId: exercise.id,
    label: exercise.name,
    preview: { exercise },
  };
}
function collectionTarget(collection: Collection): PlanTarget {
  return {
    targetType: 'collection',
    targetId: collection.id,
    label: collection.name,
    preview: { collection },
  };
}
function workoutTarget(workout: Workout): PlanTarget {
  return {
    targetType: 'workout',
    targetId: workout.id,
    label: workout.name,
    preview: { workout },
  };
}

type BrowserRow = { target: PlanTarget; detail?: string; key?: string };

export function PlanBrowser({
  today,
  destination,
  actions,
  external,
  onClearExternal,
  refresh,
}: {
  today: string;
  destination: string;
  actions: PlanBrowserActions;
  external: PlanTarget | null;
  onClearExternal: () => void;
  refresh: { refreshing: boolean; onRefresh: () => void };
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const { dragging } = usePlanDrag();
  const reduced = useReducedMotion();
  const [stack, setStack] = useState<BrowserView[]>([{ kind: 'root' }]);
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState<'push' | 'pop'>('push');
  const offsets = useRef<Record<string, number>>({});
  const native = useNativeGesture({});
  const view: BrowserView = external
    ? { kind: 'inspect', target: external }
    : stack[stack.length - 1];
  const browserPath = pathFor(stack);
  const key = external
    ? 'board:' + targetKey(external.targetType, external.targetId)
    : browserPath;
  const [nested, setNested] = useState<{
    from: PlanTarget;
    target: PlanTarget;
  } | null>(null);
  const child = nested?.from === external ? nested : null;
  const activeView: BrowserView = child
    ? { kind: 'inspect', target: child.target, parent: child.from.label }
    : view;
  const listKey = child ? key + '/' + child.target.targetId : key;
  const [restoredOffset, setRestoredOffset] = useState({ key: '', y: 0 });
  const initialOffset = useMemo(
    () => ({ x: 0, y: restoredOffset.key === listKey ? restoredOffset.y : 0 }),
    [restoredOffset, listKey],
  );
  const exerciseId =
    activeView.kind === 'inspect' && activeView.target.targetType === 'exercise'
      ? activeView.target.targetId
      : undefined;
  const collectionId =
    activeView.kind === 'inspect' &&
    activeView.target.targetType === 'collection'
      ? activeView.target.targetId
      : undefined;
  const workoutId =
    activeView.kind === 'inspect' && activeView.target.targetType === 'workout'
      ? activeView.target.targetId
      : undefined;

  const exercises = useExercises();
  const collections = useCollections();
  const workouts = useWorkouts();
  const exercise = useExercise(exerciseId);
  const collection = useCollection(collectionId);
  const workout = useWorkout(workoutId);
  const { day } = useDay();
  const practice = usePractice(day.data?.behavioralDate);
  const progress = useCollectionProgress();
  const suggestions = useMemo(
    () =>
      todaySuggestions(
        exercises.data ?? [],
        practice.stats.data ?? [],
        (practice.today.data ?? []).map((row) => row.exerciseId),
        progress.data,
        day.data?.behavioralDate,
      ),
    [
      exercises.data,
      practice.stats.data,
      practice.today.data,
      progress.data,
      day.data?.behavioralDate,
    ],
  );

  // Foundations are ordinary collections and workouts, gathered in one place
  // (most important first) once the pack is installed.
  const foundationCollections = useMemo(
    () =>
      (collections.data ?? [])
        .filter(isFoundation)
        .sort(
          (a, b) =>
            (b.priority ?? 0) - (a.priority ?? 0) ||
            a.name.localeCompare(b.name),
        ),
    [collections.data],
  );
  const foundationWorkouts = useMemo(
    () =>
      (workouts.data ?? [])
        .filter(isFoundation)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [workouts.data],
  );
  // Spotlight is the collections and exercises already starred for Analytics.
  const spotlight = useSpotlight();
  const spotlightCollections = useMemo(
    () => (collections.data ?? []).filter((c) => spotlight.hasCollection(c.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collections.data, spotlight.selection],
  );
  const spotlightExercises = useMemo(
    () => (exercises.data ?? []).filter((e) => spotlight.hasExercise(e.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exercises.data, spotlight.selection],
  );
  const spotlightCount =
    spotlightCollections.length + spotlightExercises.length;
  const sections = (Object.keys(titles) as Section[]).filter(
    (section) =>
      (section !== 'foundations' || foundationCollections.length > 0) &&
      (section !== 'spotlight' || !spotlight.isEmpty),
  );

  const query = search.trim().toLowerCase();
  const inspector = activeView.kind === 'inspect' ? activeView : null;
  const activeTarget =
    exerciseId && exercise.data
      ? exerciseTarget(exercise.data)
      : collectionId && collection.data
        ? collectionTarget(collection.data)
        : workoutId && workout.data
          ? workoutTarget(workout.data)
          : inspector?.target;
  const detailQuery = exerciseId
    ? exercise
    : collectionId
      ? collection
      : workout;
  const rows = useMemo<BrowserRow[]>(() => {
    if (collectionId)
      return (collection.data?.exercises ?? []).map(({ exercise }) => ({
        target: exerciseTarget(exercise),
      }));
    if (workoutId)
      return (workout.data?.exercises ?? []).map((entry) => ({
        target: exerciseTarget(entry.exercise),
        key: entry.id,
        detail: [
          entry.sets != null ? entry.sets + ' sets' : '',
          entry.reps != null ? entry.reps + ' reps' : '',
          entry.durationSeconds != null ? entry.durationSeconds + ' sec' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      }));
    if (exerciseId) return [];
    if (activeView.kind === 'suggestions')
      return suggestions.map(({ exercise }) => ({
        target: exerciseTarget(exercise),
      }));
    if (activeView.kind === 'foundations')
      return [
        ...foundationCollections.map((entry) => ({
          target: collectionTarget(entry),
          detail: 'Collection',
        })),
        ...foundationWorkouts.map((entry) => ({
          target: workoutTarget(entry),
          detail: ['Workout', exerciseCountLabel(entry._count?.exercises)]
            .filter(Boolean)
            .join(' · '),
        })),
      ];
    if (activeView.kind === 'spotlight')
      return [
        ...spotlightCollections.map((entry) => ({
          target: collectionTarget(entry),
          detail: 'Collection',
        })),
        ...spotlightExercises.map((entry) => ({
          target: exerciseTarget(entry),
        })),
      ];
    if (activeView.kind === 'collections')
      return (collections.data ?? []).map((entry) => ({
        target: collectionTarget(entry),
      }));
    if (activeView.kind === 'workouts')
      return (workouts.data ?? []).map((entry) => ({
        target: workoutTarget(entry),
        detail: exerciseCountLabel(entry._count?.exercises),
      }));
    if (activeView.kind !== 'root' || !query) return [];
    return [
      ...(exercises.data ?? [])
        .filter((entry) => entry.name.toLowerCase().includes(query))
        .map((entry) => ({
          target: exerciseTarget(entry),
        })),
      ...(collections.data ?? [])
        .filter((entry) => entry.name.toLowerCase().includes(query))
        .map((entry) => ({
          target: collectionTarget(entry),
          detail: 'Collection',
        })),
      ...(workouts.data ?? [])
        .filter((entry) => entry.name.toLowerCase().includes(query))
        .map((entry) => ({ target: workoutTarget(entry), detail: 'Workout' })),
    ];
  }, [
    activeView.kind,
    exerciseId,
    collectionId,
    workoutId,
    collection.data,
    workout.data,
    suggestions,
    foundationCollections,
    foundationWorkouts,
    spotlightCollections,
    spotlightExercises,
    collections.data,
    workouts.data,
    exercises.data,
    query,
  ]);

  function push(next: BrowserView) {
    Keyboard.dismiss();
    setDirection('push');
    setRestoredOffset({ key: '', y: 0 });
    if (external && next.kind === 'inspect') {
      setNested({ from: external, target: next.target });
    } else {
      setStack((old) => [...old, next]);
    }
  }

  function back() {
    Keyboard.dismiss();
    setDirection('pop');
    const parentKey = child
      ? key
      : external
        ? browserPath
        : pathFor(stack.slice(0, -1));
    setRestoredOffset({ key: parentKey, y: offsets.current[parentKey] ?? 0 });
    if (child) setNested(null);
    else if (external) onClearExternal();
    else setStack((old) => old.slice(0, -1));
  }

  const loading = inspector
    ? detailQuery.isPending
    : activeView.kind === 'suggestions'
      ? exercises.isPending ||
        day.isPending ||
        practice.stats.isPending ||
        practice.today.isPending
      : activeView.kind === 'spotlight'
        ? collections.isPending || exercises.isPending
        : activeView.kind === 'foundations'
          ? collections.isPending || workouts.isPending
          : activeView.kind === 'collections'
            ? collections.isPending
            : activeView.kind === 'workouts'
              ? workouts.isPending
              : !!query &&
                (exercises.isPending ||
                  collections.isPending ||
                  workouts.isPending);
  const errors = inspector
    ? [detailQuery]
    : activeView.kind === 'suggestions'
      ? [exercises, day, practice.stats, practice.today]
      : activeView.kind === 'spotlight'
        ? [collections, exercises]
        : activeView.kind === 'foundations'
          ? [collections, workouts]
          : activeView.kind === 'collections'
            ? [collections]
            : activeView.kind === 'workouts'
              ? [workouts]
              : query
                ? [exercises, collections, workouts]
                : [];
  const failed = errors.filter((result) => result.isError);
  const isRoot = activeView.kind === 'root';
  const rootSections = isRoot && !query;
  const scheduleLabel = 'Add to ' + relativeDay(destination, today);
  const selected = activeTarget
    ? actions.dates(activeTarget).includes(destination)
    : false;
  const currentExercise = activeTarget?.preview?.exercise;
  const metadata = currentExercise
    ? [
        inspector?.parent ||
          (currentExercise.collectionExercises ?? [])
            .map(({ collection }) => collection.name)
            .join(', '),
        currentExercise.archivedAt ? 'Sleeping' : '',
        currentExercise.targetPerWeek
          ? currentExercise.targetPerWeek + '× a week'
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : exerciseCountLabel(
        activeTarget?.preview?.collection?.exercises?.length ??
          activeTarget?.preview?.workout?.exercises?.length,
      );
  const description =
    currentExercise?.description ??
    activeTarget?.preview?.collection?.description ??
    activeTarget?.preview?.workout?.description;

  return (
    <View style={styles.pane}>
      {isRoot ? (
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={(value) => {
            offsets.current.root = 0;
            setSearch(value);
          }}
          accessibilityLabel="Search Plan library"
          placeholder="Search exercises, collections, workouts"
          placeholderTextColor={q.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      ) : (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back in Plan library"
            onPress={back}
            style={styles.back}
          >
            <SymbolView
              name={chevron.previous}
              size={16}
              tintColor={q.strongAccent}
            />
          </Pressable>
          <Text
            style={styles.heading}
            numberOfLines={2}
            accessibilityRole="header"
          >
            {activeTarget?.label ?? titles[activeView.kind as Section]}
          </Text>
        </View>
      )}
      <Animated.View
        key={listKey}
        entering={
          reduced
            ? undefined
            : (direction === 'pop' ? FadeInLeft : FadeInRight).duration(145)
        }
        style={styles.list}
      >
        <GestureDetector gesture={native}>
          <FlatList
            data={rows}
            style={styles.list}
            contentContainerStyle={styles.content}
            keyExtractor={({ target, key }) =>
              key ?? targetKey(target.targetType, target.targetId)
            }
            contentOffset={initialOffset}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEnabled={!dragging}
            refreshControl={
              <RefreshControl {...refresh} tintColor={q.strongAccent} />
            }
            scrollEventThrottle={16}
            onScroll={(e) => {
              offsets.current[listKey] = Math.max(
                0,
                e.nativeEvent.contentOffset.y,
              );
            }}
            ListHeaderComponent={
              rootSections ? (
                <View>
                  {sections.map((section) =>
                    section === 'spotlight' ? (
                      // The one section with flair: the theme's soft accent
                      // and star, so it follows every theme and light/dark.
                      <Pressable
                        key={section}
                        accessibilityRole="button"
                        accessibilityLabel={`Spotlight, ${spotlightCount} items`}
                        style={styles.spotlight}
                        onPress={() => push({ kind: section })}
                      >
                        <SymbolView
                          name={MENU_ICONS.spotlightOn}
                          size={18}
                          tintColor={q.strongAccent}
                        />
                        <Text style={styles.sectionLabel}>
                          {titles[section]}
                        </Text>
                        <Text style={styles.spotlightCount}>
                          {spotlightCount}
                        </Text>
                        <SymbolView
                          name={chevron.next}
                          size={14}
                          tintColor={q.secondary}
                        />
                      </Pressable>
                    ) : (
                      <Pressable
                        key={section}
                        accessibilityRole="button"
                        style={styles.section}
                        onPress={() => push({ kind: section })}
                      >
                        <Text style={styles.sectionLabel}>
                          {titles[section]}
                        </Text>
                        <SymbolView
                          name={chevron.next}
                          size={14}
                          tintColor={q.secondary}
                        />
                      </Pressable>
                    ),
                  )}
                </View>
              ) : activeTarget ? (
                <View style={styles.inspector}>
                  <View style={styles.schedule}>
                    <QuietButton
                      label={
                        selected
                          ? 'Already on ' + relativeDay(destination, today)
                          : scheduleLabel
                      }
                      variant="secondary"
                      disabled={selected || detailQuery.isError}
                      onPress={() =>
                        actions.schedule(activeTarget, destination)
                      }
                    />
                    <QuietButton
                      label="Choose date"
                      variant="text"
                      disabled={detailQuery.isError}
                      onPress={() => actions.choose(activeTarget)}
                    />
                  </View>
                  {!!metadata && <Text style={styles.meta}>{metadata}</Text>}
                  {!!description && (
                    <Text style={styles.body}>{description}</Text>
                  )}
                  {!!currentExercise?.notes &&
                    currentExercise.notes !== description && (
                      <Text style={styles.body}>{currentExercise.notes}</Text>
                    )}
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              rootSections ? undefined : failed.length > 0 ? (
                <QuietButton
                  label="Could not load. Retry"
                  variant="text"
                  onPress={() =>
                    failed.forEach((result) => void result.refetch())
                  }
                />
              ) : loading ? (
                <ActivityIndicator
                  accessibilityLabel="Loading library"
                  color={q.strongAccent}
                  style={styles.loading}
                />
              ) : !exerciseId ? (
                <Text style={styles.meta}>
                  {isRoot
                    ? 'Nothing matches your search.'
                    : 'No exercises or items to show.'}
                </Text>
              ) : undefined
            }
            ListFooterComponent={
              rows.length > 0 && failed.length > 0 ? (
                <QuietButton
                  label="Retry missing results"
                  variant="text"
                  onPress={() =>
                    failed.forEach((result) => void result.refetch())
                  }
                />
              ) : undefined
            }
            renderItem={({ item }) => {
              const inspect = () =>
                push({
                  kind: 'inspect',
                  target: item.target,
                  parent: activeTarget?.label,
                });
              const onDates = actions.dates(item.target);
              const detail = [item.detail, onDates.length ? 'Scheduled' : '']
                .filter(Boolean)
                .join(' · ');
              return (
                <PlanEntityRow
                  source={{ kind: 'browser', target: item.target }}
                  detail={detail}
                  open={inspect}
                  menu={() => actions.menu(item.target, inspect)}
                  blocked={actions.blocked(item.target)}
                  scrollGestures={[native]}
                  accessibilityActions={[
                    {
                      name: 'schedule',
                      label: onDates.includes(destination)
                        ? 'Choose scheduling date'
                        : scheduleLabel,
                    },
                  ]}
                  onAccessibilityAction={() => {
                    if (onDates.includes(destination))
                      actions.choose(item.target);
                    else actions.schedule(item.target, destination);
                  }}
                />
              );
            }}
          />
        </GestureDetector>
      </Animated.View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    pane: { flex: 1, minHeight: 0, paddingHorizontal: 16 },
    search: {
      ...type('body'),
      color: q.text,
      minHeight: 44,
      paddingHorizontal: space[3],
      borderRadius: radius.field,
      backgroundColor: q.surface,
    },
    header: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
    back: {
      width: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: -space[2],
    },
    heading: { ...type('title'), color: q.text, flex: 1 },
    list: { flex: 1, minHeight: 0 },
    content: { paddingBottom: space[2] },
    section: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
      paddingHorizontal: space[2],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    sectionLabel: { ...type('label'), color: q.text, flex: 1 },
    spotlight: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: 48,
      marginTop: space[2],
      marginBottom: space[2],
      paddingHorizontal: space[3],
      borderRadius: radius.field,
      backgroundColor: q.accentSoft,
    },
    spotlightCount: {
      ...type('meta'),
      color: q.secondary,
      fontVariant: ['tabular-nums'],
    },
    schedule: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
    inspector: { gap: space[2], paddingBottom: space[2] },
    loading: { margin: space[3] },
    meta: {
      ...type('meta'),
      color: q.secondary,
      paddingHorizontal: space[2],
      marginTop: space[1],
    },
    body: { ...type('body'), color: q.text, paddingHorizontal: space[2] },
  });
