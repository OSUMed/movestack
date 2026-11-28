import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { AnimatedBar } from '@/components/quiet/AnimatedBar';
import { QuietButton } from '@/components/quiet/Button';
import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { PillRow } from '@/components/quiet/PillRow';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useExercises } from '@/hooks/useExercises';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import {
  describeCollection,
  describeExercise,
} from '@/lib/analyticsPresentation';
import { MENU_ICONS, choiceGroup } from '@/lib/exerciseMenu';
import {
  ANALYTICS_SORT_OPTIONS,
  COLLECTION_WEEKLY_TARGET,
  collectionsIn,
  filterAnalytics,
  sortAnalytics,
  withCollectionFallback,
  type AnalyticsExercise,
  type AnalyticsPace,
  type PaceFilter,
} from '@/lib/library';
import { useAnalyticsStore } from '@/stores/analyticsStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const PACE_FILTERS: { value: PaceFilter; label: string }[] = [
  { value: 'all', label: 'All exercises' },
  { value: 'good', label: 'On track' },
  { value: 'behind', label: 'Behind' },
];
const PACE_WORD: Record<AnalyticsPace, string> = {
  good: 'On track',
  behind: 'Behind',
  no_target: 'No target',
};
const PRACTICE_DAYS_EXPLANATION =
  'Practice days: days with at least one practice, against the days the ' +
  'frequency calls for.';

/**
 * Comprehensive exercise analytics, reached three ways: a specific
 * collection (its own exercises, regardless of what's individually
 * spotlighted), Spotlight's individually spotlighted exercises, or
 * everything. Search, filters and sort live only here - the dashboard
 * stays a summary. Shares its filtering and sorting with the web app.
 */
export default function ExerciseAnalyticsScreen() {
  return (
    <QuietSurface context="functional">
      <ExerciseAnalyticsScreenBody />
    </QuietSurface>
  );
}

function ExerciseAnalyticsScreenBody() {
  const { collectionId, spotlight: spotlightParam } = useLocalSearchParams<{
    collectionId?: string;
    spotlight?: string;
  }>();
  const spotlightOnly = !collectionId && spotlightParam === '1';
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const s = useAnalyticsStore();
  const spotlight = useSpotlight();
  const {
    data: raw,
    isPending,
    isError,
    failureCount,
    refetch,
    isRefetching,
  } = useAnalytics(s.days, s.includeSleeping);
  const library = useExercises(undefined, 'all');

  const memberships = useMemo(
    () =>
      new Map(
        (library.data ?? []).map((e) => [
          e.id,
          (e.collectionExercises ?? []).map((c) => c.collection),
        ]),
      ),
    [library.data],
  );
  const filterCollections = useMemo(
    () => collectionsIn(library.data),
    [library.data],
  );
  const data = useMemo(
    () =>
      raw
        ? withCollectionFallback(
            raw,
            COLLECTION_WEEKLY_TARGET,
            (id) => memberships.get(id) ?? [],
          )
        : undefined,
    [raw, memberships],
  );
  const collection = collectionId
    ? data?.collections.find((c) => c.id === collectionId)
    : undefined;
  const sortOption =
    ANALYTICS_SORT_OPTIONS.find((o) => o.id === s.sort) ??
    ANALYTICS_SORT_OPTIONS[0];

  const rows = useMemo(() => {
    const base = (data?.exercises ?? []).filter(
      (e) => !s.hideNoTarget || e.expected > 0,
    );
    // A collection sets its own scope outright; Spotlight narrows to what
    // was picked directly. Never both - a collection link always shows
    // every applicable exercise that belongs to it.
    const scoped = collectionId
      ? base.filter((e) =>
          (memberships.get(e.exerciseId) ?? []).some(
            (c) => c.id === collectionId,
          ),
        )
      : spotlightOnly
        ? base.filter((e) => spotlight.hasExercise(e.exerciseId))
        : base;
    return sortAnalytics(
      filterAnalytics(
        scoped,
        {
          search: s.search,
          collectionId: collectionId ? null : s.collectionId,
          pace: s.pace,
        },
        (id) => memberships.get(id) ?? [],
      ),
      sortOption.key,
      sortOption.asc,
    );
  }, [
    data,
    s.hideNoTarget,
    s.search,
    s.collectionId,
    s.pace,
    sortOption,
    memberships,
    collectionId,
    spotlightOnly,
    spotlight,
  ]);

  function openFilter(e: GestureResponderEvent) {
    void openAnchoredMenu(e.currentTarget, 'Show', [
      [
        {
          label: 'Hide no-target exercises',
          checked: s.hideNoTarget,
          onPress: () => s.set({ hideNoTarget: !s.hideNoTarget }),
        },
      ],
      choiceGroup(PACE_FILTERS, s.pace, (pace) => s.set({ pace })),
      [
        {
          label: 'Include sleeping',
          icon: MENU_ICONS.sleep,
          checked: s.includeSleeping,
          onPress: () => s.set({ includeSleeping: !s.includeSleeping }),
        },
      ],
    ]);
  }
  function openSort(e: GestureResponderEvent) {
    void openAnchoredMenu(e.currentTarget, 'Sort by', [
      choiceGroup(
        ANALYTICS_SORT_OPTIONS.map((o) => ({ value: o.id, label: o.label })),
        sortOption.id,
        (sort) => s.set({ sort }),
      ),
    ]);
  }
  function explainPracticeDays() {
    Alert.alert('Practice days', PRACTICE_DAYS_EXPLANATION);
  }

  const filtered = s.pace !== 'all' || s.includeSleeping || s.hideNoTarget;
  const title = collection
    ? collection.name
    : spotlightOnly
      ? 'Spotlight exercises'
      : 'All exercises';

  const header = (
    <View style={styles.header}>
      {collection && (
        <View style={styles.collectionHead}>
          <Text style={styles.period}>Last {s.days} days</Text>
          <Text style={styles.percent}>
            {describeCollection(collection, s.days).value}
          </Text>
          <AnimatedBar percent={collection.score ?? 0} />
          <View style={styles.collectionMetaRow}>
            <Text style={styles.muted}>
              {describeCollection(collection, s.days).count} · Goal fulfillment
            </Text>
            <Pressable
              onPress={() => spotlight.toggleCollection(collection.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                spotlight.hasCollection(collection.id)
                  ? 'Remove from Spotlight'
                  : 'Add to Spotlight'
              }
            >
              <SymbolView
                name={
                  spotlight.hasCollection(collection.id)
                    ? MENU_ICONS.spotlightOn
                    : MENU_ICONS.spotlightOff
                }
                size={18}
                tintColor={
                  spotlight.hasCollection(collection.id)
                    ? q.strongAccent
                    : q.secondary
                }
              />
            </Pressable>
          </View>
        </View>
      )}

      {!collection && <Text style={styles.period}>Last {s.days} days</Text>}

      <View style={styles.exercisesHead}>
        <View style={styles.exercisesHeadLeft}>
          <Text style={styles.sectionTitle}>Exercises</Text>
          <Pressable
            onPress={explainPracticeDays}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="What is a practice day?"
          >
            <SymbolView
              name={{
                ios: 'info.circle',
                android: 'info',
                web: 'info',
              }}
              size={16}
              tintColor={q.secondary}
            />
          </Pressable>
        </View>
        <View style={styles.tools}>
          <Pressable
            onPress={openFilter}
            accessibilityRole="button"
            style={styles.tool}
          >
            <Text
              style={[styles.toolText, filtered && { color: q.strongAccent }]}
            >
              Filter
            </Text>
          </Pressable>
          <Text style={styles.toolText}>·</Text>
          <Pressable
            onPress={openSort}
            accessibilityRole="button"
            style={styles.tool}
          >
            <Text
              style={[
                styles.toolText,
                sortOption.id !== 'attention' && { color: q.strongAccent },
              ]}
            >
              Sort
            </Text>
          </Pressable>
        </View>
      </View>
      <TextInput
        style={styles.search}
        value={s.search}
        onChangeText={(search) => s.set({ search })}
        placeholder="Search exercises"
        placeholderTextColor={q.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Search exercises"
      />
      {!collection && filterCollections.length > 0 && (
        <PillRow
          options={[
            { value: '__all__', label: 'All' },
            ...filterCollections.map((c) => ({ value: c.id, label: c.name })),
          ]}
          value={s.collectionId ?? '__all__'}
          onChange={(v) => s.set({ collectionId: v === '__all__' ? null : v })}
          accessibilityLabel="Filter by collection"
        />
      )}
    </View>
  );

  if (isPending && !data) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={q.strongAccent} />
        <Text style={styles.muted}>
          {failureCount === 0
            ? 'Loading analytics...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Text>
      </View>
    );
  }
  if (isError && !data) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: '' }} />
        <Text style={styles.muted}>Could not load analytics.</Text>
        <QuietButton
          label="Retry"
          variant="secondary"
          onPress={() => void refetch()}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{ title, headerBackButtonDisplayMode: 'minimal' }}
      />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.exerciseId}
        ListHeaderComponent={header}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: space[3],
          paddingBottom: space[8],
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={q.strongAccent}
          />
        }
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={
          <Text style={[styles.muted, styles.empty]}>
            {spotlightOnly
              ? 'Nothing spotlighted yet. Add exercises to Spotlight from their menu.'
              : 'No exercises match.'}
          </Text>
        }
        renderItem={({ item }) => (
          <ExerciseRow
            e={item}
            onPress={() => router.push(`/exercises/${item.exerciseId}`)}
            spotlighted={spotlight.hasExercise(item.exerciseId)}
            onToggleSpotlight={() => spotlight.toggleExercise(item.exerciseId)}
          />
        )}
      />
    </View>
  );
}

/** One exercise: its name, practice days against what's needed, pace and a
 * small bar. A new exercise shows no change; a no-target one stays neutral. */
function ExerciseRow({
  e,
  onPress,
  spotlighted,
  onToggleSpotlight,
}: {
  e: AnalyticsExercise;
  onPress: () => void;
  spotlighted: boolean;
  onToggleSpotlight: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const { noTarget, meta, percent } = describeExercise(e);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}. ${meta}. ${PACE_WORD[e.pace]}.`}
      accessibilityHint="Opens the exercise"
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={2}>
          {e.name}
          {e.sleeping ? <Text style={styles.meta}> Sleeping</Text> : null}
        </Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>
      <View style={styles.rowEnd}>
        <Text
          style={[styles.pace, e.pace === 'good' && { color: q.strongAccent }]}
        >
          {PACE_WORD[e.pace]}
        </Text>
        {!noTarget && <AnimatedBar percent={percent} height={6} />}
      </View>
      <Pressable
        onPress={onToggleSpotlight}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={
          spotlighted ? 'Remove from Spotlight' : 'Add to Spotlight'
        }
        style={styles.star}
      >
        <SymbolView
          name={spotlighted ? MENU_ICONS.spotlightOn : MENU_ICONS.spotlightOff}
          size={16}
          tintColor={spotlighted ? q.strongAccent : q.secondary}
        />
      </Pressable>
    </Pressable>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      padding: space[8],
    },
    header: { gap: space[4], paddingBottom: space[2] },
    muted: { ...type('body'), color: q.secondary },
    empty: { paddingVertical: space[6] },
    collectionHead: {
      gap: space[2],
      paddingBottom: space[3],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    period: { ...type('meta'), color: q.secondary },
    percent: { ...type('greeting'), color: q.text },
    collectionMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: { ...type('section'), color: q.text },
    exercisesHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    exercisesHeadLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
    },
    tools: { flexDirection: 'row', alignItems: 'center' },
    tool: {
      minHeight: layout.hitTarget,
      justifyContent: 'center',
      paddingHorizontal: space[2],
    },
    toolText: { ...type('label'), color: q.secondary },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[4],
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
    },
    rowText: { flex: 1, gap: layout.rowGap },
    rowEnd: { width: 104, gap: space[2], alignItems: 'flex-end' },
    pace: { ...type('meta'), fontSize: 13, color: q.secondary },
    name: { ...type('title'), color: q.text, flexShrink: 1 },
    meta: { ...type('meta'), color: q.secondary },
    star: {
      minWidth: layout.hitTarget,
      minHeight: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
