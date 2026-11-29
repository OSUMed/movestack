import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  GestureDetector,
  useNativeGesture,
} from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import { targetForItem } from '@/hooks/usePlanScheduler';
import {
  BOARD_PAD,
  COL_GAP,
  COL_HEADER_H,
  CARD_H,
  CARD_GAP,
  itemSublabel,
  rangeLabel,
  PLAN_WEEK_DAYS,
  WEEK_ROW_GAP,
  type PlanHorizon,
} from '@/lib/planWorkspace';
import { dateLabel } from '@/lib/practiceHistory';
import type { PlanItem } from '@/lib/types';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import {
  ContextMenuTrigger,
  type ContextMenuGroups,
} from '@/components/quiet/ContextMenu';
import { usePlanDrag } from './PlanDrag';
import { PlanEntityRow } from './PlanEntityRow';

export const chevron = {
  previous: {
    ios: 'chevron.left',
    android: 'chevron_left',
    web: 'chevron_left',
  },
  next: {
    ios: 'chevron.right',
    android: 'chevron_right',
    web: 'chevron_right',
  },
} as const;

export type BoardActions = {
  dayMenu: (date: string, items: PlanItem[]) => ContextMenuGroups;
  menu: (item: PlanItem) => ContextMenuGroups;
  open: (item: PlanItem) => void;
  blocked: (item: PlanItem) => boolean[];
  reorder: (item: PlanItem, slot: number, ids: string[]) => void;
};

export function PlanBoard({
  days,
  today,
  destination,
  byDate,
  width,
  loading,
  error,
  onRetry,
  onNavigate,
  onHorizon,
  onSelect,
  actions,
}: {
  days: string[];
  today: string;
  destination: string;
  byDate: Map<string, PlanItem[]>;
  width: number;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onNavigate: (direction: -1 | 0 | 1) => void;
  onHorizon: (next: PlanHorizon) => void;
  onSelect: (date: string) => void;
  actions: BoardActions;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const { board, boardScroll, scrollX, dragging } = usePlanDrag();
  const scrollGesture = useNativeGesture({});
  const onScroll = useAnimatedScrollHandler((e) =>
    scrollX.set(e.contentOffset.x),
  );

  const twoWeeks = days.length > PLAN_WEEK_DAYS;
  const weeks = twoWeeks
    ? [days.slice(0, PLAN_WEEK_DAYS), days.slice(PLAN_WEEK_DAYS)]
    : [days];

  return (
    <View style={styles.board}>
      <View style={styles.toolbar}>
        <Text style={styles.range} numberOfLines={1}>
          {rangeLabel(days)}
        </Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Show two weeks"
          accessibilityState={{ checked: twoWeeks, disabled: dragging }}
          disabled={dragging}
          style={styles.toggle}
          onPress={() => {
            haptics.tick();
            onHorizon(twoWeeks ? 'week' : 'fortnight');
          }}
        >
          <Text style={[styles.toggleLabel, twoWeeks && styles.toggleOn]}>
            2 weeks
          </Text>
        </Pressable>
        {([-1, 0, 1] as const).map((direction) => (
          <Pressable
            key={direction}
            style={styles.nav}
            onPress={() => onNavigate(direction)}
            disabled={dragging}
            accessibilityRole="button"
            accessibilityLabel={
              direction === 0
                ? 'Jump to today'
                : direction < 0
                  ? days.length === PLAN_WEEK_DAYS
                    ? 'Previous week'
                    : 'Previous two weeks'
                  : days.length === PLAN_WEEK_DAYS
                    ? 'Next week'
                    : 'Next two weeks'
            }
          >
            {direction === 0 ? (
              <Text style={styles.todayButton}>Today</Text>
            ) : (
              <SymbolView
                name={direction < 0 ? chevron.previous : chevron.next}
                size={15}
                tintColor={q.strongAccent}
              />
            )}
          </Pressable>
        ))}
      </View>
      <Animated.View ref={board} collapsable={false} style={styles.viewport}>
        {loading || error ? (
          <View style={styles.message}>
            {loading ? (
              <ActivityIndicator
                accessibilityLabel="Loading plan"
                color={q.strongAccent}
              />
            ) : (
              <Pressable
                onPress={onRetry}
                accessibilityRole="button"
                style={styles.nav}
              >
                <Text style={styles.todayButton}>
                  Could not load Plan. Retry
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <GestureDetector gesture={scrollGesture}>
            <Animated.ScrollView
              key={days[0] + ':' + days.length}
              ref={boardScroll}
              horizontal
              directionalLockEnabled
              nestedScrollEnabled
              bounces={false}
              scrollEnabled={!dragging}
              onScroll={onScroll}
              scrollEventThrottle={16}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.columns}
              automaticallyAdjustContentInsets={false}
            >
              <View style={styles.weeks}>
                {weeks.map((week, rowIndex) => (
                  <View key={week[0]} style={styles.week}>
                    {week.map((date, columnIndex) => (
                      <DayColumn
                        key={date}
                        {...{
                          date,
                          index: rowIndex * PLAN_WEEK_DAYS + columnIndex,
                          today,
                          destination,
                          width,
                          onSelect,
                          actions,
                          scrollGesture,
                          items: byDate.get(date) ?? [],
                        }}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </Animated.ScrollView>
          </GestureDetector>
        )}
      </Animated.View>
    </View>
  );
}

function DayColumn({
  date,
  index,
  today,
  destination,
  width,
  items,
  onSelect,
  actions,
  scrollGesture,
}: {
  date: string;
  index: number;
  today: string;
  destination: string;
  width: number;
  items: PlanItem[];
  onSelect: (date: string) => void;
  actions: BoardActions;
  scrollGesture: ReturnType<typeof useNativeGesture>;
}) {
  const { q } = useQuiet();
  const styles = useQuietStyles(makeStyles);
  const { dragging, column, slot, columnScroll } = usePlanDrag();
  const reduced = useReducedMotion();
  const native = useNativeGesture({});
  const onScroll = useAnimatedScrollHandler((e) => {
    columnScroll.modify((offsets) => {
      offsets[index] = e.contentOffset.y;
      return offsets;
    });
  });
  const highlight = useAnimatedStyle(() => ({
    opacity: column.get() === index ? 1 : 0,
  }));
  const line = useAnimatedStyle(() => {
    const position = slot.get();
    return {
      opacity: column.get() === index && position >= 0 ? 1 : 0,
      transform: [
        { translateY: Math.max(0, position * (CARD_H + CARD_GAP) - 2) },
      ],
    };
  });
  const ids = items.map((item) => item.id);
  const selected = date === destination;

  return (
    <View style={[styles.column, { width }]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.highlight, highlight]}
      />
      <ContextMenuTrigger
        menuLabel={dateLabel(date)}
        menu={() => actions.dayMenu(date, items)}
        menuDisabled={dragging || items.length === 0}
        onPress={() => onSelect(date)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={
          dateLabel(date, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          }) +
          ', ' +
          items.length +
          ' scheduled'
        }
        style={[styles.day, selected && styles.selected]}
      >
        <Text
          style={[
            styles.weekday,
            (date === today || selected) && { color: q.strongAccent },
          ]}
          numberOfLines={1}
        >
          {date === today ? 'Today' : dateLabel(date, { weekday: 'long' })}
        </Text>
        <Text style={styles.dayDate}>
          {dateLabel(date, { month: 'short', day: 'numeric' })}
        </Text>
      </ContextMenuTrigger>
      <GestureDetector gesture={native}>
        <Animated.ScrollView
          style={styles.cards}
          contentContainerStyle={styles.cardContent}
          directionalLockEnabled
          nestedScrollEnabled
          scrollEnabled={!dragging && items.length > 0}
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          {items.length === 0 && (
            <Text style={styles.empty}>Nothing scheduled</Text>
          )}
          {items.map((item, i) => {
            const target = targetForItem(item);
            if (item.missing || !target.label) target.label = 'Deleted item';
            return (
              <Animated.View
                key={item.id}
                entering={reduced ? undefined : FadeIn.duration(140)}
                layout={reduced ? undefined : LinearTransition.duration(160)}
              >
                <PlanEntityRow
                  source={{ kind: 'board', target, item }}
                  detail={itemSublabel(item)}
                  open={item.missing ? undefined : () => actions.open(item)}
                  menu={() => actions.menu(item)}
                  scrollGestures={[native, scrollGesture]}
                  blocked={actions.blocked(item)}
                  disabled={item.id.startsWith('temp-')}
                  accessibilityActions={[
                    ...(i > 0
                      ? [{ name: 'up', label: 'Move up within day' }]
                      : []),
                    ...(i < items.length - 1
                      ? [{ name: 'down', label: 'Move down within day' }]
                      : []),
                  ]}
                  onAccessibilityAction={(action) =>
                    actions.reorder(item, action === 'up' ? i - 1 : i + 2, ids)
                  }
                />
              </Animated.View>
            );
          })}
          <Animated.View pointerEvents="none" style={[styles.line, line]} />
        </Animated.ScrollView>
      </GestureDetector>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    board: { flex: 1, minHeight: 0 },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space[2],
      borderTopWidth: stroke.divider,
      borderColor: q.divider,
    },
    range: { ...type('meta'), color: q.text, flex: 1, paddingLeft: space[2] },
    toggle: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: space[1],
    },
    toggleLabel: {
      ...type('meta'),
      color: q.secondary,
      backgroundColor: q.surface,
      borderRadius: radius.pill,
      overflow: 'hidden',
      paddingHorizontal: space[2],
      paddingVertical: space[1],
    },
    toggleOn: { color: q.strongAccent, backgroundColor: q.accentSoft },
    nav: {
      minHeight: 44,
      minWidth: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    todayButton: { ...type('label'), color: q.strongAccent },
    viewport: { flex: 1, minHeight: 0 },
    message: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    columns: { paddingHorizontal: BOARD_PAD },
    weeks: { alignSelf: 'stretch', gap: WEEK_ROW_GAP },
    week: { flex: 1, minHeight: 0, flexDirection: 'row', gap: COL_GAP },
    column: {
      backgroundColor: q.surface,
      borderRadius: radius.field,
      overflow: 'hidden',
      minHeight: 0,
    },
    highlight: {
      ...StyleSheet.absoluteFill,
      backgroundColor: q.accentSoft,
      borderColor: q.strongAccent,
      borderWidth: stroke.control,
      borderRadius: radius.field,
    },
    day: {
      height: COL_HEADER_H,
      paddingHorizontal: space[2],
      justifyContent: 'center',
      borderBottomWidth: stroke.divider,
      borderColor: q.divider,
    },
    selected: {
      backgroundColor: q.accentSoft,
      borderBottomColor: q.strongAccent,
      borderBottomWidth: stroke.control,
    },
    weekday: { ...type('label'), color: q.text },
    dayDate: { ...type('meta'), color: q.secondary },
    cards: { flex: 1, minHeight: 0 },
    cardContent: { gap: CARD_GAP, paddingBottom: CARD_GAP },
    empty: { ...type('meta'), color: q.secondary, padding: space[2] },
    line: {
      position: 'absolute',
      left: 2,
      right: 2,
      top: 0,
      height: 3,
      borderRadius: 2,
      backgroundColor: q.strongAccent,
    },
  });
