import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import {
  useCollections,
  useCreateCollection,
  useDeleteCollection,
} from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import { confirmDestructive } from '@/lib/actions';
import type { Collection } from '@/lib/types';
import { toast } from '@/stores/toastStore';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { CollectionFormSheet } from './CollectionFormSheet';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { apiClient } from '@/lib/apiClient';
import { useQueryClient } from '@tanstack/react-query';
import { MENU_ICONS } from '@/lib/exerciseMenu';

/** The Collections segment: each collection with its description and how
 * many exercises it holds. Tap to open; long press to open or delete. */
export function CollectionsView() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { data, isPending, isError, refetch } = useCollections();
  const exercises = useExercises(undefined, 'all');
  const client = useQueryClient();
  const create = useCreateCollection();
  const remove = useDeleteCollection();
  const spotlight = useSpotlight();
  const [creating, setCreating] = useState(false);

  // Counted from the exercises' memberships, so it always matches the Library.
  const counts = useMemo(() => {
    const byId = new Map<string, number>();
    for (const e of exercises.data ?? []) {
      for (const { collection } of e.collectionExercises ?? []) {
        byId.set(collection.id, (byId.get(collection.id) ?? 0) + 1);
      }
    }
    return byId;
  }, [exercises.data]);

  function del(c: Collection) {
    confirmDestructive(
      `Delete ${c.name}?`,
      'The collection is removed. Its exercises stay in your library.',
      'Delete',
      async () => {
        try {
          await remove.mutateAsync(c.id);
          toast(`Deleted ${c.name}`);
        } catch {
          toast('Could not delete that collection');
        }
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
        <Text style={styles.muted}>Could not load collections.</Text>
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
        data={[...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name))}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space[6],
        }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.muted}>
              Create a collection to organize exercises.
            </Text>
            <QuietButton
              label="New collection"
              variant="secondary"
              onPress={() => setCreating(true)}
            />
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={
          <Text style={[styles.muted, styles.empty]}>
            No collections yet. Create one to group exercises.
          </Text>
        }
        renderItem={({ item }) => {
          const count = counts.get(item.id) ?? 0;
          return (
            <ContextMenuTrigger
              menuLabel={item.name}
              menu={() => [
                [
                  {
                    label: 'Open',
                    icon: MENU_ICONS.open,
                    onPress: () => router.push(`/collections/${item.id}`),
                  },
                ],
                [
                  {
                    label: (item as Collection & { sleeping?: boolean })
                      .sleeping
                      ? 'Wake collection'
                      : 'Sleep collection',
                    icon: MENU_ICONS.sleep,
                    onPress: () => {
                      void (async () => {
                        try {
                          await apiClient.patch(`/collections/${item.id}`, {
                            sleeping: !(
                              item as Collection & { sleeping?: boolean }
                            ).sleeping,
                          });
                          await client.invalidateQueries();
                        } catch {
                          toast('Could not change collection availability');
                        }
                      })();
                    },
                  },
                ],
                [
                  {
                    label: spotlight.hasCollection(item.id)
                      ? 'Remove from Spotlight'
                      : 'Add to Spotlight',
                    icon: spotlight.hasCollection(item.id)
                      ? MENU_ICONS.spotlightOn
                      : MENU_ICONS.spotlightOff,
                    onPress: () => spotlight.toggleCollection(item.id),
                  },
                ],
                [
                  {
                    label: 'Delete collection',
                    icon: MENU_ICONS.delete,
                    destructive: true,
                    onPress: () => del(item),
                  },
                ],
              ]}
              onPress={() => router.push(`/collections/${item.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${count} ${count === 1 ? 'exercise' : 'exercises'}`}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: q.surface },
              ]}
            >
              <View style={styles.text}>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                  {(item as Collection & { sleeping?: boolean }).sleeping
                    ? ' · Sleeping'
                    : ''}
                </Text>
                {item.description ? (
                  <Text style={styles.meta} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.count}>{count}</Text>
            </ContextMenuTrigger>
          );
        }}
      />
      <CollectionFormSheet
        visible={creating}
        saving={create.isPending}
        onClose={() => setCreating(false)}
        onSave={async (input) => {
          try {
            const created = await create.mutateAsync(input);
            setCreating(false);
            router.push(`/collections/${created.id}`);
          } catch {
            toast('Could not create that collection');
          }
        }}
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
    header: { gap: space[3], paddingTop: space[4], paddingBottom: space[3] },
    muted: { ...type('body'), color: q.secondary },
    empty: { paddingVertical: space[6] },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
    },
    text: { flex: 1, gap: layout.rowGap },
    name: { ...type('title'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
    count: { ...type('meta'), color: q.secondary },
  });
