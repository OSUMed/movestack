import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusSession } from '@/components/focus/FocusSession';
import { QuietButton } from '@/components/quiet/Button';
import { MenuButton } from '@/components/quiet/MenuButton';
import { SwipeRow, closeOpenRow } from '@/components/quiet/SwipeRow';
import { useExercises } from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import { haptics } from '@/lib/haptics';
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
 * order you'll do them. Saved on this device for your account. Reordering
 * is its own mode (with up and down buttons), so a long press is always the
 * item's menu and never also a drag. The guided timer comes later.
 */
export default function FocusScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focus = useFocusBasket();
  const { data, isPending } = useExercises(undefined, 'all');
  const setLibrary = useLibraryStore((s) => s.set);
  const [reordering, setReordering] = useState(false);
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
          <View style={styles.actions}>
            {count > 1 && (
              <QuietButton
                label={reordering ? 'Done' : 'Reorder'}
                variant="text"
                onPress={() => setReordering((r) => !r)}
              />
            )}
            <MenuButton />
          </View>
        </View>
        <Text style={styles.subtitle}>
          {count === 0
            ? 'Set aside the exercises for a focused practice.'
            : `${count} ${count === 1 ? 'exercise' : 'exercises'}, in the order you'll do them.`}
        </Text>
        {count > 0 && !reordering && (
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
        <FlatList
          data={items}
          keyExtractor={(e) => e.id}
          onScrollBeginDrag={closeOpenRow}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: space[4],
            paddingBottom: space[6],
          }}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Your Focus basket is empty</Text>
              <Text style={styles.muted}>
                {
                  'Add exercises from the Library, an exercise\u2019s page, or Today.'
                }
              </Text>
              <QuietButton
                label="Browse exercises"
                variant="secondary"
                onPress={() => {
                  setLibrary({ segment: 'library' });
                  router.navigate('/exercises');
                }}
              />
            </View>
          }
          ListFooterComponent={
            count > 0 ? (
              <View style={styles.footer}>
                <QuietButton
                  label="Clear Focus"
                  variant="text"
                  onPress={focus.clear}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const row = (
              <ContextMenuTrigger
                menuLabel={item.name}
                menuDisabled={reordering}
                menu={() => [
                  [
                    {
                      label: 'View exercise',
                      icon: MENU_ICONS.view,
                      onPress: () => router.push(`/exercises/${item.id}`),
                    },
                  ],
                  [
                    ...(index > 0
                      ? [
                          {
                            label: 'Move up',
                            icon: MENU_ICONS.up,
                            onPress: () => focus.move(item.id, -1),
                          },
                        ]
                      : []),
                    ...(index < count - 1
                      ? [
                          {
                            label: 'Move down',
                            icon: MENU_ICONS.down,
                            onPress: () => focus.move(item.id, 1),
                          },
                        ]
                      : []),
                  ],
                  [
                    {
                      label: 'Remove from Focus',
                      icon: MENU_ICONS.unfocus,
                      onPress: () => focus.remove(item.id),
                    },
                  ],
                ]}
                onPress={
                  reordering
                    ? undefined
                    : () => router.push(`/exercises/${item.id}`)
                }
                accessibilityRole="button"
                accessibilityLabel={`${index + 1}. ${item.name}`}
                style={({ pressed }) => [
                  styles.row,
                  pressed && !reordering && { backgroundColor: q.surface },
                ]}
              >
                <Text style={styles.index}>{index + 1}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                {reordering && (
                  <View style={styles.moves}>
                    <Pressable
                      onPress={() => {
                        haptics.tick();
                        focus.move(item.id, -1);
                      }}
                      disabled={index === 0}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${item.name} up`}
                      style={[styles.move, index === 0 && styles.off]}
                    >
                      <SymbolView
                        name={{
                          ios: 'chevron.up',
                          android: 'expand_less',
                          web: 'expand_less',
                        }}
                        size={16}
                        tintColor={q.text}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        haptics.tick();
                        focus.move(item.id, 1);
                      }}
                      disabled={index === count - 1}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${item.name} down`}
                      style={[styles.move, index === count - 1 && styles.off]}
                    >
                      <SymbolView
                        name={{
                          ios: 'chevron.down',
                          android: 'expand_more',
                          web: 'expand_more',
                        }}
                        size={16}
                        tintColor={q.text}
                      />
                    </Pressable>
                  </View>
                )}
              </ContextMenuTrigger>
            );
            return reordering ? (
              row
            ) : (
              <SwipeRow
                right={[
                  {
                    label: 'Remove',
                    icon: {
                      ios: 'minus.circle',
                      android: 'remove',
                      web: 'remove',
                    },
                    tone: 'quiet',
                    onPress: () => focus.remove(item.id),
                  },
                ]}
              >
                {row}
              </SwipeRow>
            );
          }}
        />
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
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[1],
    },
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
    moves: { flexDirection: 'row', columnGap: space[1] },
    move: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      borderRadius: layout.hitTarget / 2,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    off: { opacity: 0.35 },
    muted: { ...type('body'), color: q.secondary },
    empty: {
      paddingVertical: space[8],
      gap: space[3],
      alignItems: 'flex-start',
    },
    emptyTitle: { ...type('milestone'), color: q.text },
    footer: { marginTop: space[4] },
  });
