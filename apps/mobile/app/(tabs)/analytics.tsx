import { useRouter } from 'expo-router';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { MenuButton } from '@/components/quiet/MenuButton';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { showActions } from '@/lib/actions';
import {
  ANALYTICS_PERIODS,
  ANALYTICS_SORTS,
  COLLECTION_WEEKLY_TARGET,
  withCollectionTarget,
  PACE_LABEL,
  collectionsIn,
  filterAnalytics,
  nextSort,
  sortAnalytics,
  type AnalyticsCollection,
  type AnalyticsDays,
  type AnalyticsExercise,
  type AnalyticsSortKey,
  type PaceFilter,
} from '@/lib/library';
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
  { value: 'good', label: 'Good pace' },
  { value: 'behind', label: 'Behind' },
];

/** "+6", "−2", "0" */
const signed = (n: number) =>
  n > 0 ? `+${Math.round(n)}` : n < 0 ? `−${Math.abs(Math.round(n))}` : '0';

/**
 * Analytics: what you're keeping up with over a rolling 7, 14 or 28 days.
 * Collections first, each as one bar for its goal fulfillment and its
 * change from the window before; then every exercise, with days practiced
 * against expected and the change. All numbers come from the API; filtering
 * and sorting are the web table's rules, shared from apps/web/src/lib.
 * See docs/design/analytics-approach.md.
 */
export default function AnalyticsScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [days, setDays] = useState<AnalyticsDays>(14);
  const [includeSleeping, setIncludeSleeping] = useState(false);
  const [pace, setPace] = useState<PaceFilter>('all');
  const [sort, setSort] = useState<{ key: AnalyticsSortKey; asc: boolean }>({
    key: 'shortfall',
    asc: false,
  });
  const [search, setSearch] = useState('');
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const {
    data: raw,
    isPending,
    isError,
    failureCount,
    refetch,
    isRefetching,
  } = useAnalytics(days, includeSleeping);
  const exercises = useExercises(undefined, 'all');

  const memberships = useMemo(
    () =>
      new Map(
        (exercises.data ?? []).map((e) => [
          e.id,
          (e.collectionExercises ?? []).map((c) => c.collection),
        ]),
      ),
    [exercises.data],
  );
  const collections = useMemo(
    () => collectionsIn(exercises.data),
    [exercises.data],
  );
  // For now, every collection aims for five practices a week.
  const data = useMemo(
    () =>
      raw
        ? withCollectionTarget(
            raw,
            COLLECTION_WEEKLY_TARGET,
            (id) => memberships.get(id) ?? [],
          )
        : undefined,
    [raw, memberships],
  );
  const rows = useMemo(
    () =>
      sortAnalytics(
        filterAnalytics(
          data?.exercises ?? [],
          { search, collectionId, pace },
          (id) => memberships.get(id) ?? [],
        ),
        sort.key,
        sort.asc,
      ),
    [data, search, collectionId, pace, sort, memberships],
  );
  const collectionCards = [...(data?.collections ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  function openFilter() {
    showActions('Show', [
      ...PACE_FILTERS.map((f) => ({
        label: f.value === pace ? `${f.label}  ✓` : f.label,
        onPress: () => setPace(f.value),
      })),
      {
        label: includeSleeping
          ? 'Hide sleeping exercises'
          : 'Include sleeping exercises',
        onPress: () => setIncludeSleeping((v) => !v),
      },
    ]);
  }

  function openSort() {
    showActions(
      'Sort by',
      ANALYTICS_SORTS.map((o) => ({
        label:
          o.value === sort.key
            ? `${o.label}  ${sort.asc ? '↑' : '↓'}`
            : o.label,
        onPress: () => setSort(nextSort(sort, o.value)),
      })),
    );
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          Analytics
        </Text>
        <MenuButton />
      </View>
      <Text style={styles.subtitle}>
        {"What you're keeping up with, and what needs attention."}
      </Text>
      <Segmented
        options={PERIODS}
        value={String(days)}
        onChange={(v) => setDays(Number(v) as AnalyticsDays)}
      />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Collections</Text>
        <Text style={styles.note}>
          Each collection aims for {COLLECTION_WEEKLY_TARGET} practices a week.
        </Text>
        {collectionCards.length === 0 ? (
          <Text style={styles.muted}>No collections yet.</Text>
        ) : (
          collectionCards.map((c) => (
            <CollectionRow key={c.id} c={c} days={days} />
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Exercises</Text>
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search exercises"
          placeholderTextColor={q.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Search exercises"
        />
        {collections.length > 0 && (
          <View style={styles.pills}>
            <PillRow
              options={[
                { value: '__all__', label: 'All' },
                ...collections.map((c) => ({ value: c.id, label: c.name })),
              ]}
              value={collectionId ?? '__all__'}
              onChange={(v) => setCollectionId(v === '__all__' ? null : v)}
            />
          </View>
        )}
        <View style={styles.toolbar}>
          <Text style={styles.count}>
            {rows.length} {rows.length === 1 ? 'exercise' : 'exercises'}
          </Text>
          <View style={styles.tools}>
            <Pressable
              onPress={openFilter}
              accessibilityRole="button"
              style={styles.tool}
            >
              <Text
                style={[
                  styles.toolText,
                  (pace !== 'all' || includeSleeping) && {
                    color: q.strongAccent,
                  },
                ]}
              >
                Filter
              </Text>
            </Pressable>
            <Pressable
              onPress={openSort}
              accessibilityRole="button"
              style={styles.tool}
            >
              <Text style={styles.toolText}>Sort</Text>
            </Pressable>
          </View>
        </View>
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
        data={rows}
        keyExtractor={(r) => r.exerciseId}
        ListHeaderComponent={header}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: insets.top + space[3],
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
          <Text style={[styles.muted, styles.empty]}>Nothing matches.</Text>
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

/** One collection: its goal fulfillment as a bar, and the change. */
function CollectionRow({ c, days }: { c: AnalyticsCollection; days: number }) {
  const styles = useQuietStyles(makeStyles);
  return (
    <View
      style={styles.collection}
      accessible
      accessibilityLabel={`${c.name}: ${
        c.score == null
          ? 'no target'
          : c.target != null
            ? `${c.practices} of ${c.target} practices`
            : `${Math.round(c.score)} percent of goals`
      }${c.deltaPp != null ? `, ${signed(c.deltaPp)} points versus the previous ${days} days` : ''}`}
    >
      <View style={styles.collectionTop}>
        <Text style={styles.name} numberOfLines={1}>
          {c.name}
        </Text>
        <Text style={styles.value}>
          {c.target != null
            ? `${c.practices} of ${c.target}`
            : c.score == null
              ? 'No target'
              : `${Math.round(c.score)}%`}
        </Text>
      </View>
      <View style={styles.bar}>
        <View
          style={[styles.fill, { width: `${Math.min(100, c.score ?? 0)}%` }]}
        />
      </View>
      <Text style={styles.meta}>
        {c.deltaPp == null
          ? `${c.exerciseCount} ${c.exerciseCount === 1 ? 'exercise' : 'exercises'}`
          : `${signed(c.deltaPp)} pp vs previous ${days} days · ${c.exerciseCount} ${
              c.exerciseCount === 1 ? 'exercise' : 'exercises'
            }`}
      </Text>
    </View>
  );
}

/** One exercise: days practiced against expected, pace, and the change. */
function ExerciseRow({
  e,
  onPress,
}: {
  e: AnalyticsExercise;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const line =
    e.pace === 'no_target'
      ? `${e.current} ${e.current === 1 ? 'day' : 'days'} · No target`
      : `${e.current} of ${e.expected} days · ${PACE_LABEL[e.pace]}`;
  const change = e.insufficientHistory ? 'New' : signed(e.delta);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}. ${line}. ${
        e.insufficientHistory ? 'New exercise' : `Change ${change} days`
      }`}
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
        <Text style={styles.meta}>{line}</Text>
      </View>
      <Text
        style={[styles.change, e.pace === 'good' && { color: q.strongAccent }]}
      >
        {change}
      </Text>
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
    subtitle: { ...type('body'), color: q.secondary, marginTop: -space[2] },
    section: { marginTop: space[4], gap: space[3] },
    sectionTitle: { ...type('section'), color: q.text },
    muted: { ...type('body'), color: q.secondary },
    note: { ...type('meta'), color: q.secondary, marginTop: -space[2] },
    empty: { paddingVertical: space[6] },
    collection: {
      gap: space[2],
      paddingVertical: space[3],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    collectionTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    value: { ...type('label'), color: q.text },
    bar: {
      height: 8,
      borderRadius: 4,
      backgroundColor: q.accentSoft,
      overflow: 'hidden',
    },
    fill: { height: 8, backgroundColor: q.strongAccent },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    pills: {},
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    count: { ...type('meta'), color: q.secondary },
    tools: { flexDirection: 'row', columnGap: space[1] },
    tool: {
      minHeight: layout.hitTarget,
      justifyContent: 'center',
      paddingHorizontal: space[2],
    },
    toolText: { ...type('label'), color: q.secondary },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
    },
    rowText: { flex: 1, gap: layout.rowGap },
    name: { ...type('title'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
    change: {
      ...type('label'),
      color: q.secondary,
      fontVariant: ['tabular-nums'],
    },
  });
