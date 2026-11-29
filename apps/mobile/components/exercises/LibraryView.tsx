import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { closeOpenRow } from '@/components/quiet/SwipeRow';
import { useDay } from '@/hooks/useDay';
import { useExercises, useSleepExercise } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { usePractice } from '@/hooks/usePractice';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { useCollections } from '@/hooks/useCollections';
import { useSpotlight } from '@/hooks/useSpotlight';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { pickOne } from '@/lib/actions';
import {
  SORTS,
  STATUS_FILTERS,
  STATUS_FILTER_LABELS,
  collectionsIn,
  filterExercises,
  groupByCollection,
  sortExercises,
  statsLookup,
} from '@/lib/library';
import {
  FOUNDATIONS_FILTER,
  foundationCollectionIds,
  inFoundations,
} from '@/lib/foundations';
import type { Exercise } from '@/lib/types';
import { useLibraryStore } from '@/stores/libraryStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { ExerciseRow } from './ExerciseRow';

const STATUS_OPTIONS = STATUS_FILTERS.map((value) => ({
  value,
  label: STATUS_FILTER_LABELS[value],
}));

/**
 * The Library segment: search, collection pills, filter and sort, then the
 * exercises grouped by collection in foldable groups. The rules (filtering,
 * sorting, grouping, the status line) are the web app's, shared from
 * apps/web/src/lib. Its working context lives in libraryStore, so it is
 * exactly as you left it when you come back from an exercise.
 */
export function LibraryView() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const reduced = useReducedMotion();
  const s = useLibraryStore();
  const { data, isPending, isError, failureCount, refetch, isRefetching } =
    useExercises();
  const { day } = useDay();
  const p = usePractice(day.data?.behavioralDate);
  const actions = usePracticeActions();
  const focus = useFocusBasket();
  const sleep = useSleepExercise();
  const spotlight = useSpotlight();

  const stat = useMemo(() => statsLookup(p.stats.data), [p.stats.data]);
  const collections = useMemo(() => collectionsIn(data), [data]);
  // "Foundations" is one more pill, shown once the pack is installed.
  const allCollections = useCollections();
  const foundationIds = useMemo(
    () => foundationCollectionIds(allCollections.data),
    [allCollections.data],
  );
  const foundationsOn =
    s.collectionId === FOUNDATIONS_FILTER && foundationIds.size > 0;
  // Search runs on the data already here, so results follow every keystroke.
  const query = s.search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      filterExercises(
        (foundationsOn
          ? inFoundations(data ?? [], foundationIds)
          : (data ?? [])
        ).filter((e) => e.name.toLowerCase().includes(query)),
        {
          collectionId:
            s.collectionId === FOUNDATIONS_FILTER ? null : s.collectionId,
          status: s.status,
        },
        stat,
      ),
    [data, query, s.collectionId, s.status, stat, foundationsOn, foundationIds],
  );
  const groups = useMemo(
    () =>
      groupByCollection(filtered, (list) => sortExercises(list, s.sort, stat)),
    [filtered, s.sort, stat],
  );
  // Your own folding choices; until you make one, the first group is open.
  // While searching every matching group opens, and your choices come back
  // when the search is cleared.
  const chosen = s.expanded ?? (groups[0] ? [groups[0].key] : []);
  const open = query ? groups.map((g) => g.key) : chosen;
  const sections = groups.map((g) => ({
    key: g.key,
    title: g.name,
    count: g.exercises.length,
    data: open.includes(g.key) ? g.exercises : [],
  }));
  const allFilteredIds = useMemo(
    () => [...new Set(filtered.map((e) => e.id))],
    [filtered],
  );

  function toggleGroup(key: string) {
    if (!reduced) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(240, 'easeInEaseOut', 'opacity'),
      );
    }
    s.set({
      expanded: chosen.includes(key)
        ? chosen.filter((k) => k !== key)
        : [...chosen, key],
    });
  }

  function toggleSelect(id: string) {
    s.set({
      selected: s.selected.includes(id)
        ? s.selected.filter((x) => x !== id)
        : [...s.selected, id],
    });
  }

  function endSelect() {
    s.set({ selectMode: false, selected: [] });
  }

  async function bulk(kind: 'today' | 'focus' | 'log') {
    const ids = [...new Set(s.selected)];
    s.set({ selected: [], selectMode: false });
    if (kind === 'today') await actions.addToToday(ids);
    else if (kind === 'focus') focus.add(ids);
    else await actions.log(ids);
  }

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={q.strongAccent} />
        <Text style={styles.muted}>
          {failureCount === 0
            ? 'Loading exercises...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Text>
      </View>
    );
  }
  if (isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Could not load exercises.</Text>
        <QuietButton
          label="Retry"
          variant="secondary"
          onPress={() => void refetch()}
        />
      </View>
    );
  }

  const filtersActive = s.status !== 'all';
  const sortLabel = SORTS.find((o) => o.value === s.sort)?.label ?? 'Sort';

  const header = (
    <View style={styles.header}>
      <View style={styles.search}>
        <SymbolView
          name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          size={16}
          tintColor={q.secondary}
        />
        <TextInput
          style={styles.searchInput}
          value={s.search}
          onChangeText={(search) => s.set({ search })}
          placeholder="Search exercises"
          placeholderTextColor={q.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search exercises"
        />
        {s.search ? (
          <Pressable
            onPress={() => s.set({ search: '' })}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clear}
          >
            <SymbolView
              name={{
                ios: 'xmark.circle.fill',
                android: 'close',
                web: 'close',
              }}
              size={16}
              tintColor={q.secondary}
            />
          </Pressable>
        ) : null}
      </View>

      {collections.length > 0 && (
        <PillRow
          options={[
            { value: '__all__', label: 'All' },
            ...(foundationIds.size > 0
              ? [{ value: FOUNDATIONS_FILTER, label: 'Foundations' }]
              : []),
            ...collections.map((c) => ({ value: c.id, label: c.name })),
          ]}
          value={
            s.collectionId === FOUNDATIONS_FILTER && !foundationsOn
              ? '__all__'
              : (s.collectionId ?? '__all__')
          }
          onChange={(v) => s.set({ collectionId: v === '__all__' ? null : v })}
          accessibilityLabel="Filter by collection"
        />
      )}

      <View style={styles.toolbar}>
        <Text style={styles.count}>
          {allFilteredIds.length}{' '}
          {allFilteredIds.length === 1 ? 'exercise' : 'exercises'}
        </Text>
        {s.selectMode ? (
          <View style={styles.tools}>
            <QuietButton
              label="Select all"
              variant="text"
              onPress={() => s.set({ selected: allFilteredIds })}
            />
            <QuietButton
              label="Clear"
              variant="text"
              onPress={() => s.set({ selected: [] })}
            />
          </View>
        ) : (
          <View style={styles.tools}>
            <Pressable
              onPress={(e) =>
                pickOne(
                  e.currentTarget,
                  'Show',
                  STATUS_OPTIONS,
                  s.status,
                  (status) => s.set({ status }),
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Filter: ${STATUS_FILTER_LABELS[s.status]}`}
              style={styles.tool}
            >
              <Text
                style={[styles.toolText, filtersActive && styles.toolActive]}
                numberOfLines={1}
              >
                {filtersActive ? STATUS_FILTER_LABELS[s.status] : 'Filter'}
              </Text>
            </Pressable>
            <Pressable
              onPress={(e) =>
                pickOne(e.currentTarget, 'Sort by', SORTS, s.sort, (sort) =>
                  s.set({ sort }),
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Sort: ${sortLabel}`}
              style={styles.tool}
            >
              <Text
                style={[
                  styles.toolText,
                  s.sort !== 'priority' && styles.toolActive,
                ]}
              >
                Sort
              </Text>
            </Pressable>
            <Pressable
              onPress={() => s.set({ selectMode: true, selected: [] })}
              accessibilityRole="button"
              style={styles.tool}
            >
              <Text style={styles.toolText}>Select</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );

  const empty =
    (data ?? []).length === 0 ? (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No exercises yet</Text>
        <Text style={styles.muted}>
          Add the first one you want to practice.
        </Text>
        <QuietButton
          label="Add exercise"
          onPress={() => router.push('/quick-add')}
        />
      </View>
    ) : (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Nothing matches</Text>
        <QuietButton
          label="Clear search and filters"
          variant="text"
          onPress={() =>
            s.set({ search: '', collectionId: null, status: 'all' })
          }
        />
      </View>
    );

  return (
    <View style={styles.screen}>
      <SectionList
        sections={groups.length ? sections : []}
        keyExtractor={(item: Exercise, index) => `${item.id}-${index}`}
        stickySectionHeadersEnabled={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={closeOpenRow}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: s.selectMode ? 160 : space[6],
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
              void p.stats.refetch();
            }}
            tintColor={q.strongAccent}
          />
        }
        renderSectionHeader={({ section }) => {
          const isOpen = open.includes(section.key);
          return (
            <Pressable
              onPress={() => toggleGroup(section.key)}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${section.title}, ${section.count} ${
                section.count === 1 ? 'exercise' : 'exercises'
              }`}
              style={styles.group}
            >
              <SymbolView
                name={{
                  ios: 'chevron.right',
                  android: 'chevron_right',
                  web: 'chevron_right',
                }}
                size={13}
                weight="semibold"
                tintColor={q.secondary}
                style={{ transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}
              />
              <Text style={styles.groupName}>{section.title}</Text>
              <Text style={styles.groupCount}>{section.count}</Text>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        renderItem={({ item }) => (
          <ExerciseRow
            exercise={item}
            stats={stat(item.id)}
            onToday={actions.isOnToday(item.id)}
            inFocus={focus.has(item.id)}
            selecting={s.selectMode}
            selected={s.selected.includes(item.id)}
            onToggleSelect={() => toggleSelect(item.id)}
            onAddToday={() => void actions.addToToday([item.id])}
            onToggleFocus={() => focus.toggle(item.id)}
            onLog={() => void actions.log([item.id])}
            onSleep={() => void sleep(item)}
            spotlighted={spotlight.hasExercise(item.id)}
            onToggleSpotlight={() => spotlight.toggleExercise(item.id)}
          />
        )}
      />

      {s.selectMode && (
        <View style={[styles.bar, { paddingHorizontal: gutter }]}>
          <View style={styles.barTop}>
            <Text style={styles.barCount}>
              {s.selected.length === 0
                ? 'Tap exercises to select'
                : `${s.selected.length} selected`}
            </Text>
            <QuietButton label="Done" variant="text" onPress={endSelect} />
          </View>
          <View style={styles.barActions}>
            <QuietButton
              label="Add to Today"
              disabled={s.selected.length === 0}
              onPress={() => void bulk('today')}
            />
            <QuietButton
              label="Focus"
              variant="secondary"
              disabled={s.selected.length === 0}
              onPress={() => void bulk('focus')}
            />
            <QuietButton
              label="Log"
              variant="secondary"
              disabled={s.selected.length === 0}
              onPress={() => void bulk('log')}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      padding: space[8],
    },
    muted: { ...type('body'), color: q.secondary, textAlign: 'center' },
    header: { gap: space[3], paddingTop: space[4], paddingBottom: space[2] },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: 44,
      paddingHorizontal: space[3],
      borderRadius: radius.field,
      backgroundColor: q.surface,
    },
    searchInput: {
      flex: 1,
      ...type('body'),
      color: q.text,
      paddingVertical: space[2],
    },
    clear: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -space[3],
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    count: { ...type('meta'), color: q.secondary },
    tools: { flexDirection: 'row', alignItems: 'center', columnGap: space[1] },
    tool: {
      minHeight: layout.hitTarget,
      justifyContent: 'center',
      paddingHorizontal: space[2],
      maxWidth: 180,
    },
    toolText: { ...type('label'), color: q.secondary },
    toolActive: { color: q.strongAccent },
    group: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: layout.hitTarget + space[2],
      marginTop: space[4],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    groupName: { ...type('label'), color: q.text, flex: 1 },
    groupCount: { ...type('meta'), color: q.secondary },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    empty: {
      paddingVertical: space[8],
      gap: space[3],
      alignItems: 'flex-start',
    },
    emptyTitle: { ...type('milestone'), color: q.text },
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingVertical: space[3],
      backgroundColor: q.elevated,
      borderTopWidth: stroke.divider,
      borderTopColor: q.divider,
      gap: space[2],
    },
    barTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    barCount: { ...type('label'), color: q.text },
    barActions: { flexDirection: 'row', columnGap: space[2], flexWrap: 'wrap' },
  });
