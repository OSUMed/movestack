import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { Stepper } from '@/components/quiet/Stepper';
import { useCollections } from '@/hooks/useCollections';
import { useBulkUpdateExercises, useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { confirmDestructive, pickOne } from '@/lib/actions';
import { haptics } from '@/lib/haptics';
import {
  FREQUENCY_LABELS,
  buildBulkUpdate,
  collectionsIn,
  isSleeping,
  originalCollectionIds,
  pruneDraft,
  type Draft,
  type NewCollectionDraft,
} from '@/lib/library';
import type { Exercise } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';
import { toast } from '@/stores/toastStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { CollectionPicker } from './CollectionPicker';

type StatusTab = 'active' | 'sleeping' | 'all';
const TABS: { value: StatusTab; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'sleeping', label: 'Sleeping' },
  { value: 'all', label: 'All' },
];
const FREQUENCIES = [
  { value: '', label: 'Auto' },
  ...Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

/**
 * The Edit segment: configure many exercises quickly. Each row carries its
 * own controls - priority, frequency, collections, Sleep or Wake - and every
 * change waits in a local draft until "Save N changes" sends one atomic
 * bulk update. The draft rules are the web Edit page's, shared from
 * apps/web/src/lib/bulkEdit.
 */
export function BulkEditView() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const {
    data: exercises,
    isPending,
    isError,
    refetch,
  } = useExercises(undefined, 'all');
  const collectionsQuery = useCollections();
  const save = useBulkUpdateExercises();

  const [draft, setDraft] = useState<Draft>({});
  const [newCollections, setNewCollections] = useState<NewCollectionDraft[]>(
    [],
  );
  const [tab, setTab] = useState<StatusTab>('active');
  const [search, setSearch] = useState('');
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [picking, setPicking] = useState<Exercise | null>(null);

  const list = useMemo(() => exercises ?? [], [exercises]);
  const filterCollections = useMemo(() => collectionsIn(list), [list]);
  const options = useMemo(
    () => [
      ...(collectionsQuery.data ?? []).map((c) => ({ id: c.id, name: c.name })),
      ...newCollections.map((c) => ({ id: c.tempId, name: c.name })),
    ],
    [collectionsQuery.data, newCollections],
  );
  const nameOf = (id: string) =>
    options.find((o) => o.id === id)?.name ?? 'New collection';

  const query = search.trim().toLowerCase();
  const visible = list.filter((e) => {
    if (query && !e.name.toLowerCase().includes(query)) return false;
    if (
      collectionId &&
      !e.collectionExercises?.some((c) => c.collection.id === collectionId)
    ) {
      return false;
    }
    if (tab === 'all') return true;
    return tab === 'sleeping' ? isSleeping(e, draft) : !isSleeping(e, draft);
  });
  const changed = Object.keys(draft).length;

  function apply(next: Draft, nextNew = newCollections) {
    const pruned = pruneDraft(next, list, nextNew);
    setDraft(pruned.draft);
    setNewCollections(pruned.newCollections);
  }
  const edit = (
    id: string,
    patch: Draft[string],
    nextNew?: NewCollectionDraft[],
  ) => apply({ ...draft, [id]: { ...draft[id], ...patch } }, nextNew);
  const currentCollections = (e: Exercise) =>
    draft[e.id]?.collectionIds ?? originalCollectionIds(e);

  async function onSave() {
    try {
      await save.mutateAsync(buildBulkUpdate(draft, list, newCollections));
      haptics.snap();
      toast(changed === 1 ? '1 change saved' : `${changed} changes saved`);
      setDraft({});
      setNewCollections([]);
    } catch (e) {
      // The draft stays exactly as it was, ready to try again.
      toast(e instanceof Error ? e.message : 'Could not save changes');
    }
  }

  function onDiscard() {
    confirmDestructive(
      'Discard changes?',
      `${changed} unsaved ${changed === 1 ? 'change' : 'changes'} will be lost.`,
      'Discard',
      () => {
        setDraft({});
        setNewCollections([]);
      },
    );
  }

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={q.strongAccent} />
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

  const header = (
    <View style={styles.header}>
      <Segmented options={TABS} value={tab} onChange={setTab} />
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
      {filterCollections.length > 0 && (
        <PillRow
          options={[
            { value: '__all__', label: 'All' },
            ...filterCollections.map((c) => ({ value: c.id, label: c.name })),
          ]}
          value={collectionId ?? '__all__'}
          onChange={(v) => setCollectionId(v === '__all__' ? null : v)}
          accessibilityLabel="Filter by collection"
        />
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View
        style={{
          paddingHorizontal: gutter,
          backgroundColor: q.background,
          borderBottomWidth: 1,
          borderBottomColor: q.divider,
        }}
      >
        {header}
      </View>
      <FlatList
        data={visible}
        keyExtractor={(e) => e.id}

        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: changed ? 120 : space[6],
        }}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={
          <Text style={[styles.muted, styles.empty]}>Nothing matches.</Text>
        }
        renderItem={({ item }) => {
          const d = draft[item.id];
          const sleeping = isSleeping(item, draft);
          const priority = d?.priority ?? item.priority;
          const frequency =
            d?.frequency !== undefined ? d.frequency : item.frequency;
          const ids = currentCollections(item);
          return (
            <View style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {(d || sleeping) && (
                    <Text style={styles.meta}>
                      {[sleeping ? 'Sleeping' : null, d ? 'Edited' : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  )}
                </View>
                <QuietButton
                  label={sleeping ? 'Wake' : 'Sleep'}
                  variant="text"
                  onPress={() => edit(item.id, { archived: !sleeping })}
                />
              </View>
              <View style={styles.controls}>
                <View>
                  <Text style={styles.meta}>Priority</Text>
                  <Stepper
                    label={`Priority for ${item.name}`}
                    value={priority}
                    min={1}
                    max={5}
                    onChange={(v) => edit(item.id, { priority: v })}
                  />
                </View>
                <Pressable
                  onPress={(e) =>
                    pickOne(
                      e.currentTarget,
                      'Frequency',
                      FREQUENCIES,
                      frequency ?? '',
                      (v) => edit(item.id, { frequency: v }),
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Frequency for ${item.name}`}
                  style={styles.value}
                >
                  <Text style={styles.valueText} numberOfLines={1}>
                    {frequency
                      ? (FREQUENCY_LABELS[
                          frequency as keyof typeof FREQUENCY_LABELS
                        ] ?? frequency)
                      : 'Auto'}
                  </Text>
                  <SymbolView
                    name={{
                      ios: 'chevron.up.chevron.down',
                      android: 'unfold_more',
                      web: 'unfold_more',
                    }}
                    size={12}
                    tintColor={q.secondary}
                  />
                </Pressable>
              </View>
              <Pressable
                onPress={() => setPicking(item)}
                accessibilityRole="button"
                accessibilityLabel={`Collections for ${item.name}`}
                style={styles.collections}
              >
                <SymbolView
                  name={{ ios: 'folder', android: 'folder', web: 'folder' }}
                  size={14}
                  tintColor={q.secondary}
                />
                <Text style={styles.collectionsText} numberOfLines={1}>
                  {ids.length
                    ? ids.map(nameOf).join(', ')
                    : 'Add to a collection'}
                </Text>
              </Pressable>
            </View>
          );
        }}
      />

      {changed > 0 && (
        <View style={[styles.bar, { paddingHorizontal: gutter }]}>
          <QuietButton label="Discard" variant="text" onPress={onDiscard} />
          <QuietButton
            label={
              save.isPending
                ? 'Saving...'
                : `Save ${changed} ${changed === 1 ? 'change' : 'changes'}`
            }
            disabled={save.isPending}
            onPress={() => void onSave()}
          />
        </View>
      )}

      <CollectionPicker
        visible={picking !== null}
        title={picking?.name ?? ''}
        options={options}
        selected={picking ? currentCollections(picking) : []}
        onToggle={(id) => {
          if (!picking) return;
          const current = currentCollections(picking);
          edit(picking.id, {
            collectionIds: current.includes(id)
              ? current.filter((x) => x !== id)
              : [...current, id],
          });
        }}
        onCreate={(name) => {
          if (!picking) return;
          const tempId = `temp-${uuidv4()}`;
          const nextNew = [...newCollections, { tempId, name }];
          edit(
            picking.id,
            { collectionIds: [...currentCollections(picking), tempId] },
            nextNew,
          );
        }}
        onClose={() => setPicking(null)}
      />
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
    },
    muted: { ...type('body'), color: q.secondary },
    empty: { paddingVertical: space[8] },
    flex: { flex: 1 },
    header: { gap: space[3], paddingTop: space[4], paddingBottom: space[3] },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: { paddingVertical: layout.rowVerticalPadding, gap: space[2] },
    rowTop: { flexDirection: 'row', alignItems: 'center', columnGap: space[3] },
    name: { ...type('title'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    value: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: layout.hitTarget,
      paddingHorizontal: space[3],
      borderRadius: radius.field,
      backgroundColor: q.surface,
      maxWidth: 190,
    },
    valueText: { ...type('label'), color: q.text, flexShrink: 1 },
    collections: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: layout.hitTarget,
    },
    collectionsText: {
      ...type('meta'),
      fontSize: 13,
      color: q.secondary,
      flex: 1,
    },
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingVertical: space[3],
      backgroundColor: q.elevated,
      borderTopWidth: stroke.divider,
      borderTopColor: q.divider,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
  });
