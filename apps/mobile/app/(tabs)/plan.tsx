import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { MenuButton } from '@/components/quiet/MenuButton';
import { PlanAddSheet } from '@/components/plan/PlanAddSheet';
import { QuietButton } from '@/components/quiet/Button';
import { ReorderCollectionList } from '@/components/quiet/ReorderCollectionList';
import { SwipeRow } from '@/components/quiet/SwipeRow';
import {
  useCreatePlanItem,
  usePlan,
  useReorderPlanDay,
  useRemovePlanItem,
} from '@/hooks/usePlan';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import {
  dateLabel,
  localToday,
  shiftDate,
  weekLabel,
} from '@/lib/practiceHistory';
import type { PlanItem, PlanTargetType } from '@/lib/types';
import { toast } from '@/stores/toastStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const WINDOW_DAYS = 14;

function itemName(item: PlanItem) {
  return (
    item.exercise?.name ?? item.collection?.name ?? item.workout?.name ?? ''
  );
}

/**
 * Plan: look a day to two weeks ahead, schedule exercises and collections
 * onto specific days, and reorder or remove them. Native counterpart to
 * the web Plan workspace's drag-and-drop - here, a tap schedules, a long
 * press opens the item, a swipe removes it, and a drag handle reorders the
 * day, the same reordering already used for collections and the focus
 * queue. Workouts aren't offered yet; mobile has no Workouts feature.
 */
export default function PlanScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [anchor, setAnchor] = useState(() => localToday());
  const [selected, setSelected] = useState(() => localToday());
  const [adding, setAdding] = useState(false);
  const [dragging, setDragging] = useState(false);

  const days = useMemo(
    () => Array.from({ length: WINDOW_DAYS }, (_, i) => shiftDate(anchor, i)),
    [anchor],
  );
  const {
    data: items,
    isPending,
    isError,
    refetch,
  } = usePlan(days[0], days[days.length - 1]);
  const createItem = useCreatePlanItem();
  const reorderDay = useReorderPlanDay();
  const removeItem = useRemovePlanItem();

  const byDate = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const item of items ?? []) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    for (const list of map.values())
      list.sort((a, b) => a.position - b.position);
    return map;
  }, [items]);

  const dayItems = byDate.get(selected) ?? [];
  const today = localToday();

  function schedule(type: PlanTargetType, id: string, name: string) {
    createItem.mutate(
      { date: selected, targetType: type, targetId: id, label: name },
      { onError: () => toast('Could not schedule that') },
    );
    setAdding(false);
  }

  function remove(item: PlanItem) {
    removeItem.mutate(item.id, {
      onError: () => toast('Could not remove that'),
    });
  }

  function open(item: PlanItem) {
    if (item.missing) return;
    if (item.targetType === 'exercise' && item.exercise)
      router.push(`/exercises/${item.exercise.id}`);
    else if (item.targetType === 'collection' && item.collection)
      router.push(`/collections/${item.collection.id}`);
  }

  function renderDay(id: string) {
    const item = dayItems.find((i) => i.id === id);
    if (!item) return null;
    const name = item.missing ? 'Deleted' : itemName(item);
    return (
      <SwipeRow
        right={[
          {
            label: 'Remove',
            icon: { ios: 'xmark.circle', android: 'cancel', web: 'cancel' },
            tone: 'quiet',
            onPress: () => remove(item),
          },
        ]}
      >
        <ContextMenuTrigger
          menuLabel={name}
          menu={() => [
            [
              ...(item.missing
                ? []
                : [
                    {
                      label: 'View',
                      icon: MENU_ICONS.view,
                      onPress: () => open(item),
                    },
                  ]),
            ],
            [
              {
                label: 'Remove from Plan',
                icon: MENU_ICONS.remove,
                destructive: true,
                onPress: () => remove(item),
              },
            ],
          ]}
          onPress={() => open(item)}
          accessibilityRole="button"
          accessibilityLabel={name}
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: q.surface },
          ]}
        >
          <SymbolView
            name={
              item.targetType === 'collection'
                ? MENU_ICONS.collections
                : {
                    ios: 'figure.strengthtraining.functional',
                    android: 'fitness_center',
                    web: 'fitness_center',
                  }
            }
            size={18}
            tintColor={item.missing ? q.muted : q.secondary}
          />
          <Text
            style={[styles.name, item.missing && { color: q.muted }]}
            numberOfLines={1}
          >
            {name}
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
            Plan
          </Text>
          <View style={styles.titleActions}>
            <Pressable
              onPress={() => {
                setAnchor(localToday());
                setSelected(localToday());
              }}
              accessibilityRole="button"
              accessibilityLabel="Jump to today"
              style={styles.iconButton}
            >
              <SymbolView
                name={{ ios: 'calendar', android: 'today', web: 'today' }}
                size={20}
                tintColor={q.secondary}
              />
            </Pressable>
            <MenuButton />
          </View>
        </View>
        <View style={styles.weekNav}>
          <Pressable
            onPress={() => setAnchor((a) => shiftDate(a, -WINDOW_DAYS))}
            accessibilityRole="button"
            accessibilityLabel="Earlier"
            style={styles.navButton}
          >
            <SymbolView
              name={{
                ios: 'chevron.left',
                android: 'chevron_left',
                web: 'chevron_left',
              }}
              size={16}
              tintColor={q.secondary}
            />
          </Pressable>
          <Text style={styles.weekLabel}>
            {weekLabel(days[0])} – {dateLabel(days[days.length - 1])}
          </Text>
          <Pressable
            onPress={() => setAnchor((a) => shiftDate(a, WINDOW_DAYS))}
            accessibilityRole="button"
            accessibilityLabel="Later"
            style={styles.navButton}
          >
            <SymbolView
              name={{
                ios: 'chevron.right',
                android: 'chevron_right',
                web: 'chevron_right',
              }}
              size={16}
              tintColor={q.secondary}
            />
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayStrip}
        >
          {days.map((d) => {
            const on = d === selected;
            const count = byDate.get(d)?.length ?? 0;
            return (
              <Pressable
                key={d}
                onPress={() => setSelected(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${dateLabel(d, { weekday: 'long', month: 'long', day: 'numeric' })}${count ? `, ${count} scheduled` : ''}`}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayWeekday, on && styles.dayTextOn]}>
                  {dateLabel(d, { weekday: 'short' }).slice(0, 2)}
                </Text>
                <Text style={[styles.dayNumber, on && styles.dayTextOn]}>
                  {Number(d.slice(8))}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    count > 0 && {
                      backgroundColor: on ? q.onAccent : q.strongAccent,
                    },
                  ]}
                />
                {d === today && !on && <View style={styles.todayRing} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isPending ? (
        <ActivityIndicator color={q.strongAccent} style={styles.loading} />
      ) : isError ? (
        <View style={styles.center}>
          <Text style={styles.muted}>Could not load your plan.</Text>
          <QuietButton
            label="Retry"
            variant="secondary"
            onPress={() => void refetch()}
          />
        </View>
      ) : (
        <ScrollView
          scrollEnabled={!dragging}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: space[4],
            paddingBottom: space[8],
          }}
        >
          <Text style={styles.sectionTitle}>
            {dateLabel(selected, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
          {dayItems.length === 0 ? (
            <Text style={styles.muted}>Nothing scheduled for this day.</Text>
          ) : (
            <ReorderCollectionList
              ids={dayItems.map((i) => i.id)}
              render={renderDay}
              onReorder={(ids) =>
                reorderDay.mutate({ date: selected, itemIds: ids })
              }
              onDragging={setDragging}
            />
          )}
          <View style={styles.addRow}>
            <QuietButton
              label="Add to this day"
              icon={{ ios: 'plus', android: 'add', web: 'add' }}
              variant="secondary"
              onPress={() => setAdding(true)}
            />
          </View>
        </ScrollView>
      )}

      <PlanAddSheet
        visible={adding}
        date={selected}
        onClose={() => setAdding(false)}
        onSchedule={schedule}
      />
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    top: { gap: space[3] },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('page'), color: q.text },
    titleActions: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[1],
    },
    iconButton: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navButton: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekLabel: { ...type('label'), color: q.secondary },
    dayStrip: { columnGap: space[2], paddingVertical: space[1] },
    day: {
      width: 48,
      height: 64,
      borderRadius: radius.field,
      backgroundColor: q.surface,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[1],
    },
    dayOn: { backgroundColor: q.strongAccent },
    dayWeekday: { ...type('meta'), color: q.secondary },
    dayNumber: {
      ...type('title'),
      color: q.text,
      fontVariant: ['tabular-nums'],
    },
    dayTextOn: { color: q.onAccent },
    dayDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: 'transparent',
    },
    todayRing: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderRadius: radius.field,
      borderWidth: stroke.control,
      borderColor: q.strongAccent,
    },
    loading: { marginTop: space[8] },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      paddingTop: space[8],
    },
    muted: { ...type('body'), color: q.secondary },
    sectionTitle: { ...type('section'), color: q.text, marginBottom: space[3] },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
      backgroundColor: q.background,
    },
    name: { ...type('title'), color: q.text, flex: 1 },
    addRow: { marginTop: space[4], alignItems: 'flex-start' },
  });
