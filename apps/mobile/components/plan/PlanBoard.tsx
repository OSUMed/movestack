import { Fragment } from 'react';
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
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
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
  type PlanHorizon,
} from '@/lib/planWorkspace';
import { dateLabel } from '@/lib/practiceHistory';
import type { PlanItem, TodayItem } from '@/lib/types';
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

function clampWeekSplit(value: number) {
  'worklet';
  return Math.max(0.3, Math.min(0.7, value));
}

export function PlanBoard({
  days,
  today,
  destination,
  byDate,
  todayQueue,
  onOpenQueued,
  refresh,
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
  todayQueue: TodayItem[];
  onOpenQueued: (id: string) => void;
  refresh: { refreshing: boolean; onRefresh: () => void };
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
  const {
    board,
    boardScroll,
    scrollX,
    dragging,
    weekFraction,
    boardOnly,
    rowGap,
  } = usePlanDrag();
  const scrollGesture = useNativeGesture({});
  const onScroll = useAnimatedScrollHandler((e) =>
    scrollX.set(e.contentOffset.x),
  );

  const twoWeeks = days.length > PLAN_WEEK_DAYS;
  const weeks = twoWeeks
    ? [days.slice(0, PLAN_WEEK_DAYS), days.slice(PLAN_WEEK_DAYS)]
    : [days];

  const available = useSharedValue(0);
  const start = useSharedValue(0);
  const startY = useSharedValue(0);
  const resizable = boardOnly && twoWeeks;
  const weekDivider = usePanGesture({
    enabled: resizable && !dragging,
    block: scrollGesture,
    activeOffsetY: [-3, 3],
    maxPointers: 1,
    onBegin: (event) => {
      'worklet';
      start.set(weekFraction.get());
      startY.set(event.absoluteY);
    },
    onUpdate: (event) => {
      'worklet';
      if (available.get() <= 0) return;
      weekFraction.set(
        clampWeekSplit(
          start.get() +
            (event.absoluteY - startY.get()) /
              Math.max(1, available.get() - rowGap),
        ),
      );
    },
    onFinalize: (event) => {
      'worklet';
      if (event.canceled) weekFraction.set(start.get());
    },
  });
  const firstWeekStyle = useAnimatedStyle(() => ({
    flex: !twoWeeks ? 1 : resizable ? weekFraction.get() : 0.5,
  }));
  const secondWeekStyle = useAnimatedStyle(() => ({
    flex: resizable ? 1 - weekFraction.get() : 0.5,
  }));
  const dividerStyle = useAnimatedStyle(() => ({
    top: Math.max(0, available.get() - rowGap) * weekFraction.get(),
  }));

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
          style={styles.switchButton}
          onPress={() => {
            haptics.tick();
            onHorizon(twoWeeks ? 'week' : 'fortnight');
          }}
        >
          <View style={[styles.switchTrack, twoWeeks && styles.switchTrackOn]}>
            <View
              style={[styles.switchThumb, twoWeeks && styles.switchThumbOn]}
            />
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh Plan"
          disabled={dragging || refresh.refreshing}
          onPress={refresh.onRefresh}
          style={styles.nav}
        >
          {refresh.refreshing ? (
            <ActivityIndicator color={q.strongAccent} />
          ) : (
            <SymbolView
              name={{
                ios: 'arrow.clockwise',
                android: 'refresh',
                web: 'refresh',
              }}
              size={16}
              tintColor={q.secondary}
            />
          )}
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
      <Animated.View
        ref={board}
        collapsable={false}
        style={styles.viewport}
        onLayout={(event) => available.set(event.nativeEvent.layout.height)}
      >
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
                  <Fragment key={week[0]}>
                    {rowIndex === 1 && <View style={{ height: rowGap }} />}
                    <Animated.View
                      style={[
                        styles.week,
                        rowIndex === 0 ? firstWeekStyle : secondWeekStyle,
                      ]}
                    >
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
                            queued: date === today ? todayQueue : [],
                            onOpenQueued,
                          }}
                        />
                      ))}
                    </Animated.View>
                  </Fragment>
                ))}
              </View>
            </Animated.ScrollView>
          </GestureDetector>
        )}
        {resizable && !loading && !error && (
          <GestureDetector gesture={weekDivider}>
            <Animated.View
              collapsable={false}
              style={[styles.weekDivider, { height: rowGap }, dividerStyle]}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Week row split"
              accessibilityActions={[
                { name: 'increment', label: 'More first-week space' },
                { name: 'decrement', label: 'More second-week space' },
              ]}
              onAccessibilityAction={(event) => {
                if (dragging) return;
                const change =
                  event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
                weekFraction.set(clampWeekSplit(weekFraction.get() + change));
              }}
            >
              <View style={styles.weekHandle} />
            </Animated.View>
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
  queued,
  onOpenQueued,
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
  queued: TodayItem[];
  onOpenQueued: (id: string) => void;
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
          (items.length + queued.length) +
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
          scrollEnabled={!dragging && (items.length > 0 || queued.length > 0)}
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          {items.length === 0 && queued.length === 0 && (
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
          {queued.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityHint="Opens exercise details"
              style={styles.queuedCard}
              onPress={() => onOpenQueued(item.exerciseId)}
              disabled={dragging}
            >
              <Text style={styles.queuedName} numberOfLines={2}>
                {item.exercise.name}
              </Text>
              <Text style={styles.queuedDetail}>On Today</Text>
            </Pressable>
          ))}
          <Animated.View pointerEvents="none" style={[styles.line, line]} />
        </Animated.ScrollView>
      </GestureDetector>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    board: { flex: 1, minHeight: 0 },
    queuedCard: {
      minHeight: CARD_H,
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      justifyContent: 'center',
      borderRadius: radius.field,
      backgroundColor: q.background,
    },
    queuedName: { ...type('label'), color: q.text },
    queuedDetail: { ...type('meta'), color: q.secondary },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space[2],
      borderTopWidth: stroke.divider,
      borderColor: q.divider,
    },
    range: { ...type('meta'), color: q.text, flex: 1, paddingLeft: space[2] },
    switchButton: {
      minHeight: 44,
      minWidth: 52,
      alignItems: 'center',
      justifyContent: 'center',
    },
    switchTrack: {
      width: 38,
      height: 22,
      borderRadius: radius.pill,
      padding: 3,
      backgroundColor: q.secondary,
    },
    switchTrackOn: { backgroundColor: q.strongAccent, alignItems: 'flex-end' },
    switchThumb: {
      width: 16,
      height: 16,
      borderRadius: radius.pill,
      backgroundColor: q.background,
    },
    switchThumbOn: { backgroundColor: q.onAccent },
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
    weeks: { alignSelf: 'stretch' },
    weekDivider: {
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekHandle: {
      width: 38,
      height: 5,
      borderRadius: radius.pill,
      backgroundColor: q.secondary,
      opacity: 0.5,
    },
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
