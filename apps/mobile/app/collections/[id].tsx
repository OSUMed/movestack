import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CollectionFormSheet } from '@/components/exercises/CollectionFormSheet';
import { AttributePills } from '@/components/quiet/AttributePills';
import { isFoundation } from '@/lib/foundations';
import { goalLine } from '@/lib/library';
import { ExercisePickerSheet } from '@/components/exercises/ExercisePickerSheet';
import { QuietButton } from '@/components/quiet/Button';
import { SwipeRow, closeOpenRow } from '@/components/quiet/SwipeRow';
import {
  addToCollection,
  removeFromCollection,
  restoreToCollection,
  useCollection,
  useCollectionProgress,
  useDeleteCollection,
  useInvalidateCollections,
  useUpdateCollection,
} from '@/hooks/useCollections';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import { confirmDestructive } from '@/lib/actions';
import { toast } from '@/stores/toastStore';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { MENU_ICONS } from '@/lib/exerciseMenu';

/**
 * One collection: its exercises, in order. Add several at once from the
 * library, remove one with a swipe or long press (with Undo), rename it, or
 * delete it - deleting never touches the exercises themselves.
 */
export default function CollectionDetailScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: collection, isPending, isError } = useCollection(id);
  // This week's progress from the shared collection progress (distinct
  // practice days of its current exercises, completed logs only).
  const progress = useCollectionProgress().data?.find((c) => c.id === id);
  const update = useUpdateCollection(id);
  const del = useDeleteCollection();
  const invalidate = useInvalidateCollections();
  const spotlight = useSpotlight();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  if (isPending || isError || !collection) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: '' }} />
        {isPending ? (
          <ActivityIndicator color={q.strongAccent} />
        ) : (
          <Text style={styles.muted}>Collection not found.</Text>
        )}
      </View>
    );
  }

  const members = collection.exercises ?? [];
  const target = collection.weeklyTarget ?? 0;
  const days = progress?.weekDays.length ?? 0;
  const weekLine = collection.sleeping
    ? 'Paused while sleeping'
    : target > 0
      ? `${Math.min(days, target)} of ${target} this week`
      : `Active ${days} ${days === 1 ? 'day' : 'days'} this week`;

  async function remove(exerciseId: string, name: string, position: number) {
    try {
      await removeFromCollection(collection!.id, exerciseId);
      await invalidate();
      toast(`Removed ${name}`, async () => {
        await restoreToCollection(collection!.id, exerciseId, position);
        await invalidate();
      });
    } catch {
      toast('Could not remove that exercise');
    }
  }

  async function add(ids: string[]) {
    setBusy(true);
    try {
      const added = await addToCollection(collection!.id, ids);
      await invalidate();
      setAdding(false);
      toast(
        added.length === 1
          ? 'Added 1 exercise'
          : `Added ${added.length} exercises`,
        async () => {
          await Promise.all(
            added.map((x) => removeFromCollection(collection!.id, x)),
          );
          await invalidate();
        },
      );
    } catch {
      await invalidate();
      toast('Some exercises could not be added; try again');
    } finally {
      setBusy(false);
    }
  }

  function deleteCollection() {
    confirmDestructive(
      `Delete ${collection!.name}?`,
      (collection!.weeklyTarget ?? 0) > 0
        ? 'This collection and its weekly goal will be removed. Its exercises and practice history will be kept.'
        : 'This collection will be removed. Its exercises and practice history will be kept.',
      'Delete',
      async () => {
        try {
          await del.mutateAsync(collection!.id);
          toast(`Deleted ${collection!.name}`);
          router.back();
        } catch {
          toast('Could not delete that collection');
        }
      },
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <QuietButton
              label="Edit"
              variant="text"
              onPress={() => setEditing(true)}
            />
          ),
        }}
      />
      <FlatList
        data={members}
        keyExtractor={(m) => m.exerciseId}
        contentInsetAdjustmentBehavior="automatic"
        onScrollBeginDrag={closeOpenRow}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space[8],
        }}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text
                style={[styles.title, { flex: 1 }]}
                accessibilityRole="header"
              >
                {collection.name}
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
                  size={22}
                  tintColor={
                    spotlight.hasCollection(collection.id)
                      ? q.strongAccent
                      : q.secondary
                  }
                />
              </Pressable>
            </View>
            {isFoundation(collection) && (
              <AttributePills
                pills={[{ key: 'f', label: 'Foundation', emphasized: true }]}
              />
            )}
            {collection.description ? (
              <Text style={styles.muted}>{collection.description}</Text>
            ) : null}
            <Text style={styles.count}>
              {[
                goalLine(target, collection.priority ?? 3),
                collection.sleeping ? 'Sleeping' : 'Active',
              ].join(' · ')}
            </Text>
            <Text style={styles.count}>{weekLine}</Text>
            <View style={styles.headerRow}>
              <Text style={styles.count}>
                {members.length}{' '}
                {members.length === 1 ? 'exercise' : 'exercises'}
              </Text>
              <QuietButton
                label="Add exercises"
                variant="secondary"
                onPress={() => setAdding(true)}
              />
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={
          <Text style={[styles.muted, styles.empty]}>
            No exercises yet. Add some from your library.
          </Text>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Pressable
              onPress={deleteCollection}
              accessibilityRole="button"
              style={styles.delete}
            >
              <Text style={[styles.deleteText, { color: q.danger }]}>
                Delete collection
              </Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <SwipeRow
            right={[
              {
                label: 'Remove',
                icon: {
                  ios: 'folder.badge.minus',
                  android: 'remove',
                  web: 'remove',
                },
                tone: 'quiet',
                onPress: () =>
                  void remove(
                    item.exerciseId,
                    item.exercise.name,
                    item.position,
                  ),
              },
            ]}
          >
            <ContextMenuTrigger
              menuLabel={item.exercise.name}
              menu={() => [
                [
                  {
                    label: 'View exercise',
                    icon: MENU_ICONS.view,
                    onPress: () => router.push(`/exercises/${item.exerciseId}`),
                  },
                  {
                    label: 'Edit exercise',
                    icon: MENU_ICONS.edit,
                    onPress: () =>
                      router.push({
                        pathname: '/exercise-edit',
                        params: { id: item.exerciseId },
                      }),
                  },
                  {
                    label: spotlight.hasExercise(item.exerciseId)
                      ? 'Remove from Spotlight'
                      : 'Add to Spotlight',
                    icon: spotlight.hasExercise(item.exerciseId)
                      ? MENU_ICONS.spotlightOn
                      : MENU_ICONS.spotlightOff,
                    onPress: () => spotlight.toggleExercise(item.exerciseId),
                  },
                ],
                [
                  {
                    label: 'Remove from collection',
                    icon: MENU_ICONS.removeCollection,
                    destructive: true,
                    onPress: () =>
                      void remove(
                        item.exerciseId,
                        item.exercise.name,
                        item.position,
                      ),
                  },
                ],
              ]}
              onPress={() => router.push(`/exercises/${item.exerciseId}`)}
              accessibilityRole="button"
              accessibilityHint="Opens the exercise. Long press for more."
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: q.surface },
              ]}
            >
              <Text style={styles.name} numberOfLines={2}>
                {item.exercise.name}
              </Text>
            </ContextMenuTrigger>
          </SwipeRow>
        )}
      />

      <CollectionFormSheet
        visible={editing}
        initial={{ name: collection.name, description: collection.description }}
        saving={update.isPending}
        onClose={() => setEditing(false)}
        onSave={async (input) => {
          try {
            await update.mutateAsync(input);
            setEditing(false);
          } catch {
            toast('Could not save that collection');
          }
        }}
      />
      <ExercisePickerSheet
        visible={adding}
        title={`Add to ${collection.name}`}
        presentIds={members.map((m) => m.exerciseId)}
        addLabel={(n) => (n === 0 ? 'Add exercises' : `Add ${n}`)}
        saving={busy}
        onAdd={(ids) => void add(ids)}
        onClose={() => setAdding(false)}
      />
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    center: { alignItems: 'center', justifyContent: 'center' },
    header: { gap: space[2], paddingTop: space[4], paddingBottom: space[4] },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: space[3],
    },
    title: { ...type('page'), color: q.text },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    muted: { ...type('body'), color: q.secondary },
    count: { ...type('meta'), color: q.secondary },
    empty: { paddingVertical: space[6] },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      minHeight: layout.rowMinHeight,
      justifyContent: 'center',
      paddingVertical: layout.rowVerticalPadding,
      backgroundColor: q.background,
    },
    name: { ...type('title'), color: q.text },
    footer: {
      marginTop: space[8],
      borderTopWidth: stroke.divider,
      borderTopColor: q.divider,
      paddingTop: space[4],
    },
    delete: { minHeight: 44, justifyContent: 'center' },
    deleteText: { ...type('button') },
  });
