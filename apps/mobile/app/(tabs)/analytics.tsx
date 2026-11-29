import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ReorderCollectionList } from '@/components/quiet/ReorderCollectionList';
import { PracticeCalendar } from '@/components/history/PracticeCalendar';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import { AnimatedBar } from '@/components/quiet/AnimatedBar';
import { FoundationsRow } from '@/components/foundations/FoundationCoverage';
import { MenuButton } from '@/components/quiet/MenuButton';
import { Segmented } from '@/components/quiet/Segmented';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useExercises } from '@/hooks/useExercises';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import { describeCollection } from '@/lib/analyticsPresentation';
import {
  ANALYTICS_PERIODS,
  COLLECTION_WEEKLY_TARGET,
  withCollectionFallback,
  type AnalyticsCollection,
  type AnalyticsDays,
} from '@/lib/library';
import { useAnalyticsStore } from '@/stores/analyticsStore';
import {
  layout,
  motion,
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

type SpotlightView = 'all' | 'spotlight';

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
  return (
    <QuietSurface context="expressive">
      <AnalyticsScreenBody />
    </QuietSurface>
  );
}

function AnalyticsScreenBody() {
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
      {view === 'calendar' ? (
        <QuietSurface context="functional">
          <PracticeCalendar />
        </QuietSurface>
      ) : (
        <ProgressScreen />
      )}
    </View>
  );
}
function ProgressScreen() {
  const [dragging, setDragging] = useState(false);
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const reduced = useReducedMotion();
  const s = useAnalyticsStore();
  const spotlight = useSpotlight();
  // Relevance by default: open on Spotlight once anything is spotlighted,
  // otherwise there is nothing to narrow to, so open on everything. The
  // pill can switch for this visit; it isn't itself a saved preference.
  const [viewOverride, setViewOverride] = useState<SpotlightView | null>(null);
  const spotlightOnly =
    (viewOverride ?? (spotlight.isEmpty ? 'all' : 'spotlight')) === 'spotlight';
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
  // Sorted by the saved custom order first, regardless of which view is
  // showing, so that order is never rewritten by filtering down to it.
  const orderedCollections = [...(data?.collections ?? [])].sort(
    (a, b) =>
      (s.collectionOrder.indexOf(a.id) < 0
        ? 9999
        : s.collectionOrder.indexOf(a.id)) -
        (s.collectionOrder.indexOf(b.id) < 0
          ? 9999
          : s.collectionOrder.indexOf(b.id)) || a.name.localeCompare(b.name),
  );
  const collections = spotlightOnly
    ? orderedCollections.filter((c) => spotlight.hasCollection(c.id))
    : orderedCollections;
  const spotlightEmpty = spotlightOnly && spotlight.isEmpty;

  // The count on the "Individual exercises" row: in Spotlight, only the
  // exercises picked directly (a spotlighted collection's own exercises are
  // reached by opening that collection, not counted again here); in All,
  // every exercise the detail screen would show by default.
  const individualCount = useMemo(() => {
    const exercises = data?.exercises ?? [];
    return spotlightOnly
      ? exercises.filter((e) => spotlight.hasExercise(e.exerciseId)).length
      : exercises.filter((e) => !s.hideNoTarget || e.expected > 0).length;
  }, [data, spotlightOnly, spotlight, s.hideNoTarget]);

  function openExercises(collectionId?: string) {
    router.push({
      pathname: '/analytics/exercises',
      params: {
        ...(collectionId ? { collectionId } : {}),
        ...(!collectionId && spotlightOnly ? { spotlight: '1' } : {}),
      },
    });
  }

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
    <ScrollView
      style={styles.screen}
      scrollEnabled={!dragging}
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
    >
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          Analytics
        </Text>
        <MenuButton />
      </View>

      <Animated.View
        key={spotlightOnly ? 'spotlight' : 'all'}
        entering={reduced ? undefined : FadeIn.duration(motion.fade)}
        style={styles.viewHead}
      >
        {spotlightOnly ? (
          <>
            <View style={styles.viewHeadLeft}>
              <SymbolView
                name={{ ios: 'star', android: 'star', web: 'star' }}
                size={18}
                tintColor={q.secondary}
              />
              <Text style={styles.viewTitle} accessibilityRole="header">
                Spotlight
              </Text>
            </View>
            <Pressable
              onPress={() => setViewOverride('all')}
              accessibilityRole="button"
              style={styles.pill}
            >
              <Text style={styles.pillText}>View all</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.viewTitle} accessibilityRole="header">
              All progress
            </Text>
            <Pressable
              onPress={() => setViewOverride('spotlight')}
              accessibilityRole="button"
              style={styles.pill}
            >
              <Text style={styles.pillText}>Spotlight</Text>
            </Pressable>
          </>
        )}
      </Animated.View>

      <View style={styles.periodGap}>
        <Segmented
          options={PERIODS}
          value={String(s.days)}
          onChange={(v) => s.set({ days: Number(v) as AnalyticsDays })}
        />
      </View>

      {spotlightEmpty ? (
        <View style={styles.spotlightEmpty}>
          <SymbolView
            name={{ ios: 'star', android: 'star_border', web: 'star_border' }}
            size={28}
            tintColor={q.secondary}
          />
          <Text style={styles.sectionTitle}>Nothing spotlighted yet</Text>
          <Text style={styles.muted}>
            Long-press a collection or exercise anywhere in the app, or tap its
            star here, to watch it here.
          </Text>
        </View>
      ) : collections.length === 0 ? (
        <Text style={[styles.muted, styles.section]}>No collections yet.</Text>
      ) : spotlightOnly ? (
        // Reordering is only ever done from All, so a filtered view never
        // has to merge a partial order back into the saved one.
        <View style={styles.section}>
          {collections.map((c) => (
            <CollectionSummary
              key={c.id}
              c={c}
              days={s.days}
              spotlighted={spotlight.hasCollection(c.id)}
              onToggleSpotlight={() => spotlight.toggleCollection(c.id)}
              onPress={() => openExercises(c.id)}
            />
          ))}
        </View>
      ) : (
        <View style={styles.section}>
          <ReorderCollectionList
            ids={collections.map((c) => c.id)}
            render={(id) => (
              <CollectionSummary
                c={collections.find((c) => c.id === id)!}
                days={s.days}
                spotlighted={spotlight.hasCollection(id)}
                onToggleSpotlight={() => spotlight.toggleCollection(id)}
                onPress={() => openExercises(id)}
              />
            )}
            onReorder={(ids) => s.set({ collectionOrder: ids })}
            onDragging={setDragging}
          />
        </View>
      )}

      <View style={styles.rule} />

      <Pressable
        onPress={() => openExercises()}
        accessibilityRole="button"
        accessibilityLabel={`Individual exercises, ${individualCount}`}
        style={({ pressed }) => [
          styles.navRow,
          pressed && { backgroundColor: q.surface },
        ]}
      >
        <Text style={styles.navLabel}>Individual exercises</Text>
        <View style={styles.navRight}>
          <Text style={styles.navCount}>{individualCount}</Text>
          <SymbolView
            name={{
              ios: 'chevron.right',
              android: 'chevron_right',
              web: 'chevron_right',
            }}
            size={14}
            tintColor={q.secondary}
          />
        </View>
      </Pressable>

      <FoundationsRow onPress={() => router.push('/analytics/foundations')} />
    </ScrollView>
  );
}

/** One collection: its fulfillment, an 8dp bar, and the change in words.
 * The whole row opens that collection's exercises; the star beside it is a
 * separate, smaller action and stays independently reachable. */
function CollectionSummary({
  c,
  days,
  spotlighted,
  onToggleSpotlight,
  onPress,
}: {
  c: AnalyticsCollection;
  days: number;
  spotlighted: boolean;
  onToggleSpotlight: () => void;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const { scored, value, lines, count, summary } = describeCollection(c, days);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${summary}`}
      accessibilityHint="Opens this collection's exercises"
      style={({ pressed }) => [
        styles.collection,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <View style={styles.collectionTop}>
        <Text style={[styles.name, { flex: 1 }]} numberOfLines={1}>
          {c.name}
        </Text>
        <Text style={styles.value}>{value}</Text>
        <Pressable
          onPress={onToggleSpotlight}
          accessibilityRole="button"
          accessibilityLabel={
            spotlighted ? 'Remove from Spotlight' : 'Add to Spotlight'
          }
          style={styles.star}
        >
          <SymbolView
            name={
              spotlighted ? MENU_ICONS.spotlightOn : MENU_ICONS.spotlightOff
            }
            size={18}
            tintColor={spotlighted ? q.strongAccent : q.secondary}
          />
        </Pressable>
        <SymbolView
          name={{
            ios: 'chevron.right',
            android: 'chevron_right',
            web: 'chevron_right',
          }}
          size={14}
          tintColor={q.secondary}
        />
      </View>
      <AnimatedBar percent={scored ? (c.score ?? 0) : 0} />
      <Text style={styles.meta}>{[...lines, count].join(' · ')}</Text>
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
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: space[4],
    },
    title: { ...type('page'), color: q.text },
    periodGap: { marginBottom: space[4] },
    // Matches the 12dp ReorderCollectionList already pads each row with,
    // so the static Spotlight list (which bypasses it) looks the same.
    section: { gap: space[3] },
    sectionTitle: { ...type('section'), color: q.text },
    muted: { ...type('body'), color: q.secondary },
    collection: {
      gap: space[2],
      minHeight: layout.rowMinHeight,
      justifyContent: 'center',
      paddingVertical: space[2],
    },
    collectionTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    value: { ...type('title'), color: q.text, fontVariant: ['tabular-nums'] },
    rule: { height: stroke.divider, backgroundColor: q.divider },
    name: { ...type('title'), color: q.text, flexShrink: 1 },
    meta: { ...type('meta'), color: q.secondary },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
    },
    navLabel: { ...type('title'), color: q.text },
    navRight: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
    },
    navCount: {
      ...type('body'),
      color: q.secondary,
      fontVariant: ['tabular-nums'],
    },
    spotlightEmpty: {
      alignItems: 'flex-start',
      gap: space[2],
      paddingVertical: space[6],
    },
    star: {
      minWidth: layout.hitTarget,
      minHeight: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    viewHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
      marginBottom: space[4],
    },
    viewHeadLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
    },
    viewTitle: { ...type('section'), color: q.text },
    pill: {
      minHeight: 32,
      justifyContent: 'center',
      paddingHorizontal: space[3],
      borderRadius: radius.pill,
      borderWidth: stroke.divider,
      borderColor: q.divider,
    },
    pillText: { ...type('label'), color: q.secondary },
  });
