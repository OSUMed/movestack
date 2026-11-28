import { useRouter } from 'expo-router';
import { ReorderCollectionList } from '@/components/quiet/ReorderCollectionList';
import { PracticeCalendar } from '@/components/history/PracticeCalendar';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { AnimatedBar } from '@/components/quiet/AnimatedBar';
import { MenuButton } from '@/components/quiet/MenuButton';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { MENU_ICONS, choiceGroup } from '@/lib/exerciseMenu';
import {
  ANALYTICS_PERIODS,
  ANALYTICS_SORT_OPTIONS,
  COLLECTION_WEEKLY_TARGET,
  collectionsIn,
  comparisonText,
  filterAnalytics,
  sortAnalytics,
  withCollectionFallback,
  type AnalyticsCollection,
  type AnalyticsDays,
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

const PERIODS = ANALYTICS_PERIODS.map((d) => ({
  value: String(d),
  label: `${d} days`,
}));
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

/**
 * Analytics: how well you're keeping up over a rolling 7, 14 or 28 days.
 * Collections first, each as one bar for its goal fulfillment and how that
 * changed from the window before; then every exercise by how many practice
 * days it got against how many it needed. The numbers come from the API
 * (equal-weight collections, each exercise capped at 100%); filtering and
 * sorting are shared with the web in apps/web/src/lib/analyticsTable.
 * Informational, so rows open the exercise and nothing swipes.
 */
export default function AnalyticsScreen() {
  const [view, setView] = useState('progress');
  const { q } = useQuiet();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{ flex: 1, backgroundColor: q.background, paddingTop: insets.top }}
    >
      <View style={{ paddingHorizontal: 28, paddingVertical: 8 }}>
        <Segmented
          options={[
            { value: 'progress', label: 'Progress' },
            { value: 'calendar', label: 'Calendar' },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      {view === 'calendar' ? <PracticeCalendar /> : <ProgressScreen />}
    </View>
  );
}
function ProgressScreen() {
  const [dragging, setDragging] = useState(false);
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const s = useAnalyticsStore();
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
  // Every collection, however it is named. One the API couldn't score (none of
  // its exercises has a target) falls back to a default of five practices a week.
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
  const sortOption =
    ANALYTICS_SORT_OPTIONS.find((o) => o.id === s.sort) ??
    ANALYTICS_SORT_OPTIONS[0];
  const rows = useMemo(
    () =>
      sortAnalytics(
        filterAnalytics(
          (data?.exercises ?? []).filter(
            (e) => !s.hideNoTarget || e.expected > 0,
          ),
          { search: s.search, collectionId: s.collectionId, pace: s.pace },
          (id) => memberships.get(id) ?? [],
        ),
        sortOption.key,
        sortOption.asc,
      ),
    [
      data,
      s.hideNoTarget,
      s.search,
      s.collectionId,
      s.pace,
      sortOption,
      memberships,
    ],
  );
  const collections = [...(data?.collections ?? [])].sort(
    (a, b) =>
      (s.collectionOrder.indexOf(a.id) < 0
        ? 9999
        : s.collectionOrder.indexOf(a.id)) -
        (s.collectionOrder.indexOf(b.id) < 0
          ? 9999
          : s.collectionOrder.indexOf(b.id)) || a.name.localeCompare(b.name),
  );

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

  const filtered = s.pace !== 'all' || s.includeSleeping || s.hideNoTarget;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          Analytics
        </Text>
        <MenuButton />
      </View>
      <Segmented
        options={PERIODS}
        value={String(s.days)}
        onChange={(v) => s.set({ days: Number(v) as AnalyticsDays })}
      />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Collections</Text>
        {collections.length === 0 ? (
          <Text style={styles.muted}>No collections yet.</Text>
        ) : (
          <ReorderCollectionList
            ids={collections.map((c) => c.id)}
            render={(id) => (
              <CollectionSummary
                c={collections.find((c) => c.id === id)!}
                days={s.days}
              />
            )}
            onReorder={(ids) => s.set({ collectionOrder: ids })}
            onDragging={setDragging}
          />
        )}
      </View>

      <View style={styles.rule} />

      <View style={styles.section}>
        <View style={styles.exercisesHead}>
          <Text style={styles.sectionTitle}>Exercises</Text>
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
        <Text style={styles.note}>
          Practice days: days with at least one practice, against the days the
          frequency calls for.
        </Text>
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
        {filterCollections.length > 0 && (
          <PillRow
            options={[
              { value: '__all__', label: 'All' },
              ...filterCollections.map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={s.collectionId ?? '__all__'}
            onChange={(v) =>
              s.set({ collectionId: v === '__all__' ? null : v })
            }
            accessibilityLabel="Filter by collection"
          />
        )}
      </View>
    </View>
  );

  if (isPending && !data) {
    return (
      <View style={[styles.screen, styles.center]}>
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
      <FlatList
        scrollEnabled={!dragging}
        data={rows}
        keyExtractor={(r) => r.exerciseId}
        ListHeaderComponent={header}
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
          <Text style={[styles.muted, styles.empty]}>No exercises match.</Text>
        }
        renderItem={({ item }) => (
          <ExerciseRow
            e={item}
            onPress={() => router.push(`/exercises/${item.exerciseId}`)}
          />
        )}
      />
    </View>
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** One collection: its fulfillment, an 8dp bar, and the change in words. */
function CollectionSummary({
  c,
  days,
}: {
  c: AnalyticsCollection;
  days: number;
}) {
  const styles = useQuietStyles(makeStyles);
  const scored = c.score != null;
  const compare = comparisonText(c.deltaPp, days);
  const count = plural(c.exerciseCount, 'exercise', 'exercises');
  const lines = [
    c.usesDefaultTarget ? `${c.practices} of ${c.target} practices` : null,
    c.usesDefaultTarget
      ? `Default target: ${COLLECTION_WEEKLY_TARGET} practices a week`
      : null,
    scored ? compare : null,
    !scored
      ? c.exerciseCount === 0
        ? 'No exercises yet'
        : 'No exercises with a target yet'
      : null,
  ].filter(Boolean) as string[];
  const value = scored ? `${Math.round(c.score!)}%` : '—';
  return (
    <View
      style={styles.collection}
      accessible
      accessibilityLabel={`${c.name}. ${
        scored
          ? c.usesDefaultTarget
            ? `${c.practices} of ${c.target} practices`
            : `${Math.round(c.score!)} percent of goals met`
          : 'No target'
      }. ${lines.join('. ')}. ${count}.`}
    >
      <View style={styles.collectionTop}>
        <Text style={styles.name} numberOfLines={1}>
          {c.name}
        </Text>
        <Text style={styles.value}>{value}</Text>
      </View>
      <AnimatedBar percent={c.score ?? 0} />
      <Text style={styles.meta}>{[...lines, count].join(' · ')}</Text>
    </View>
  );
}

/** One exercise: its name, practice days against what's needed, pace and a
 * small bar. A new exercise shows no change; a no-target one stays neutral. */
function ExerciseRow({
  e,
  onPress,
}: {
  e: AnalyticsExercise;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const noTarget = e.pace === 'no_target';
  const days =
    noTarget || e.expected <= 0
      ? plural(e.current, 'practice day', 'practice days')
      : `${e.current} of ${e.expected} practice days`;
  const change = e.insufficientHistory
    ? 'New'
    : e.delta === 0
      ? null
      : `${e.delta > 0 ? 'Up' : 'Down'} ${Math.abs(e.delta)} from before`;
  const meta = [days, change].filter(Boolean).join(' · ');
  const percent =
    !noTarget && e.expected > 0
      ? Math.min(100, (e.current / e.expected) * 100)
      : 0;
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
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('page'), color: q.text },
    section: { gap: space[3] },
    sectionTitle: { ...type('section'), color: q.text },
    muted: { ...type('body'), color: q.secondary },
    note: { ...type('meta'), color: q.secondary },
    empty: { paddingVertical: space[6] },
    collection: { gap: space[2], paddingVertical: space[2] },
    collectionTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    value: { ...type('title'), color: q.text, fontVariant: ['tabular-nums'] },
    rule: {
      height: stroke.divider,
      backgroundColor: q.divider,
      marginTop: space[2],
    },
    exercisesHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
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
  });
