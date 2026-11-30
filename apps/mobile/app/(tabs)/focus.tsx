import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusSession } from '@/components/focus/FocusSession';
import { QuietButton } from '@/components/quiet/Button';
import { MenuButton } from '@/components/quiet/MenuButton';
import { ReorderCollectionList } from '@/components/quiet/ReorderCollectionList';
import { SwipeRow, closeOpenRow } from '@/components/quiet/SwipeRow';
import { useExercises } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useSpotlight } from '@/hooks/useSpotlight';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import { useFocusSessionStore } from '@/stores/focusSessionStore';
import { useLibraryStore } from '@/stores/libraryStore';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * The Focus basket: the exercises set aside for a focused practice, in the
 * order you'll do them. Saved on this device for your account. A long press
 * opens the item's menu; dragging its handle reorders it - the same
 * interaction as the queue in the guided timer.
 */
export default function FocusScreen() {
  return (
    <QuietSurface context="expressive">
      <FocusScreenContent />
    </QuietSurface>
  );
}

function FocusScreenContent() {
  const styles = useQuietStyles(makeStyles);
  const refresh = usePullRefresh('exercises');
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focus = useFocusBasket();
  const spotlight = useSpotlight();
  const { data, isPending } = useExercises(undefined, 'all');
  const setLibrary = useLibraryStore((s) => s.set);
  const [dragging, setDragging] = useState(false);
  const sessionActive = useFocusSessionStore((s) => s.active);
  const begin = useFocusSessionStore((s) => s.begin);

  const byId = useMemo(
    () => new Map((data ?? []).map((e) => [e.id, e])),
    [data],
  );
  const items = focus.ids
    .map((id) => byId.get(id))
    .filter((e) => e !== undefined);

  // An exercise deleted elsewhere quietly leaves the basket.
  const { prune } = focus;
  useEffect(() => {
    if (data) prune(new Set(data.map((e) => e.id)));
  }, [data, prune]);

  const count = items.length;

  if (sessionActive) return <FocusSession />;

  function renderRow(id: string) {
    const index = items.findIndex((e) => e.id === id);
    const item = items[index];
    if (!item) return null;
    return (
      <SwipeRow
        right={[
          {
            label: 'Remove',
            icon: { ios: 'minus.circle', android: 'remove', web: 'remove' },
            tone: 'quiet',
            onPress: () => focus.remove(item.id),
          },
        ]}
      >
        <ContextMenuTrigger
          menuLabel={item.name}
          menu={() => [
            [
              {
                label: 'View exercise',
                icon: MENU_ICONS.view,
                onPress: () => router.push(`/exercises/${item.id}`),
              },
            ],
            [
              {
                label: spotlight.hasExercise(item.id)
                  ? 'Remove from Spotlight'
                  : 'Add to Spotlight',
                icon: spotlight.hasExercise(item.id)
                  ? MENU_ICONS.spotlightOn
                  : MENU_ICONS.spotlightOff,
                onPress: () => spotlight.toggleExercise(item.id),
              },
            ],
            [
              {
                label: 'Remove from Focus',
                icon: MENU_ICONS.unfocus,
                onPress: () => focus.remove(item.id),
              },
            ],
          ]}
          onPress={() => router.push(`/exercises/${item.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${index + 1}. ${item.name}`}
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: q.surface },
          ]}
        >
          <Text style={styles.index}>{index + 1}</Text>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
        </ContextMenuTrigger>
      </SwipeRow>
    );
  }

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.top,
          { paddingTop: insets.top + space[3], paddingHorizontal: gutter },
        ]}
      >
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            Focus
          </Text>
          <MenuButton />
        </View>
        <Text style={styles.subtitle}>
          {count === 0
            ? 'Add exercises to start a session.'
            : `${count} ${count === 1 ? 'exercise' : 'exercises'}, in the order you'll do them.`}
        </Text>
        {count > 0 && (
          <View style={styles.start}>
            <QuietButton
              label={`Start focus with ${count} ${count === 1 ? 'exercise' : 'exercises'}`}
              onPress={() => begin(items[0]?.id ?? null)}
            />
          </View>
        )}
      </View>

      {isPending && focus.ids.length > 0 ? (
        <ActivityIndicator color={q.strongAccent} style={styles.loading} />
      ) : (
        <ScrollView
          refreshControl={
            <RefreshControl {...refresh} tintColor={q.strongAccent} />
          }
          scrollEnabled={!dragging}
          onScrollBeginDrag={closeOpenRow}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: space[4],
            paddingBottom: space[6],
          }}
        >
          {count === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Your Focus basket is empty</Text>
              <Text style={styles.muted}>
                {
                  'Add exercises from the Library, an exercise’s page, or Today.'
                }
              </Text>
              <QuietButton
                label="Browse exercises"
                variant="secondary"
                onPress={() => {
                  setLibrary({ segment: 'library', entity: 'exercises' });
                  router.navigate('/exercises');
                }}
              />
            </View>
          ) : (
            <ReorderCollectionList
              ids={items.map((e) => e.id)}
              render={renderRow}
              onReorder={focus.setOrder}
              onDragging={setDragging}
            />
          )}
          {count > 0 && (
            <View style={styles.footer}>
              <QuietButton
                label="Clear Focus"
                variant="text"
                onPress={focus.clear}
              />
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    top: { gap: space[2] },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('page'), color: q.text },
    subtitle: { ...type('body'), color: q.secondary },
    loading: { marginTop: space[8] },
    start: { marginTop: space[3] },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
      backgroundColor: q.background,
    },
    index: { ...type('meta'), color: q.secondary, width: 18 },
    name: { ...type('title'), color: q.text, flex: 1 },
    muted: { ...type('body'), color: q.secondary },
    empty: {
      paddingVertical: space[8],
      gap: space[3],
      alignItems: 'flex-start',
    },
    emptyTitle: { ...type('milestone'), color: q.text },
    footer: { marginTop: space[4] },
  });
