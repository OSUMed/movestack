import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AttributePills } from '@/components/quiet/AttributePills';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { COLLECTION_KINDS, isFoundation, matchesKind } from '@/lib/foundations';
import { useLibraryStore } from '@/stores/libraryStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { CollectionGoalControls } from './CollectionGoalControls';

type StatusTab = 'active' | 'sleeping' | 'all';
const TABS: { value: StatusTab; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'sleeping', label: 'Sleeping' },
  { value: 'all', label: 'All' },
];

/**
 * Edit · Collections: configure collections quickly, the same pattern as
 * Edit · Exercises. Each row has its name (opens the details), exercise
 * count, a subtle Foundation tag, and the shared Priority / Weekly Target /
 * Sleep controls, which save at once. Descriptions live in the details.
 */
export function CollectionEditView() {
  const styles = useQuietStyles(makeStyles);
  const refresh = usePullRefresh('exercises', 'collections');
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { data, isPending, isError, refetch } = useCollections();
  const exercises = useExercises(undefined, 'all');
  const [tab, setTab] = useState<StatusTab>('active');
  const [search, setSearch] = useState('');
  const kind = useLibraryStore((s) => s.collectionKind);
  const setLibrary = useLibraryStore((s) => s.set);

  // Counted from the exercises' memberships, like the Library.
  const counts = useMemo(() => {
    const byId = new Map<string, number>();
    for (const e of exercises.data ?? [])
      for (const { collection } of e.collectionExercises ?? [])
        byId.set(collection.id, (byId.get(collection.id) ?? 0) + 1);
    return byId;
  }, [exercises.data]);

  const query = search.trim().toLowerCase();
  // Foundations / Custom only mean something once the pack is installed.
  const hasFoundations = (data ?? []).some(isFoundation);
  const rows = useMemo(
    () =>
      [...(data ?? [])]
        .filter((c) =>
          tab === 'all' ? true : tab === 'sleeping' ? c.sleeping : !c.sleeping,
        )
        .filter((c) => c.name.toLowerCase().includes(query))
        .filter((c) => matchesKind(c, hasFoundations ? kind : 'all'))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, tab, query, kind, hasFoundations],
  );

  if (isPending)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={q.strongAccent} />
      </View>
    );
  if (isError)
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Could not load collections.</Text>
        <QuietButton
          label="Retry"
          variant="secondary"
          onPress={() => void refetch()}
        />
      </View>
    );

  return (
    <FlatList
      refreshControl={
        <RefreshControl {...refresh} tintColor={q.strongAccent} />
      }
      data={rows}
      keyExtractor={(c) => c.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingBottom: space[8],
      }}
      ListHeaderComponent={
        <View style={styles.header}>
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search collections"
            placeholderTextColor={q.secondary}
            accessibilityLabel="Search collections"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {hasFoundations && (
            <PillRow
              options={COLLECTION_KINDS}
              value={kind}
              onChange={(value) => setLibrary({ collectionKind: value })}
              accessibilityLabel="Filter collections"
            />
          )}
          <Segmented options={TABS} value={tab} onChange={setTab} />
        </View>
      }
      ItemSeparatorComponent={() => <View style={styles.divider} />}
      ListEmptyComponent={
        <Text style={[styles.muted, styles.empty]}>
          {(data ?? []).length === 0
            ? 'No collections yet.'
            : 'Nothing matches.'}
        </Text>
      }
      renderItem={({ item }) => {
        const count = counts.get(item.id) ?? 0;
        return (
          <View style={styles.row}>
            <Pressable
              onPress={() => router.push(`/collections/${item.id}`)}
              accessibilityRole="button"
              accessibilityHint="Opens the collection"
              style={({ pressed }) => [styles.top, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.name} numberOfLines={2}>
                {item.name}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.meta}>
                  {count} {count === 1 ? 'exercise' : 'exercises'}
                  {item.sleeping ? ' · Sleeping' : ''}
                </Text>
                {isFoundation(item) && (
                  <AttributePills
                    pills={[
                      { key: 'f', label: 'Foundation', emphasized: true },
                    ]}
                  />
                )}
              </View>
            </Pressable>
            <CollectionGoalControls collection={item} />
          </View>
        );
      }}
    />
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
    },
    header: { gap: space[3], paddingTop: space[3], paddingBottom: space[2] },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    muted: { ...type('body'), color: q.secondary },
    empty: { paddingVertical: space[6] },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: { paddingVertical: layout.rowVerticalPadding, gap: space[2] },
    top: { gap: space[1] },
    name: { ...type('title'), color: q.text },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      columnGap: space[2],
    },
    meta: { ...type('meta'), color: q.secondary },
  });
