import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MenuButton } from '@/components/quiet/MenuButton';
import type { ContextMenuGroups } from '@/components/quiet/ContextMenu';
import { PlanBoard } from '@/components/plan/PlanBoard';
import { PlanBrowser } from '@/components/plan/PlanBrowser';
import {
  PlanDateSheet,
  type DateChoice,
} from '@/components/plan/PlanDateSheet';
import { PlanSplit } from '@/components/plan/PlanDivider';
import {
  PlanDragProvider,
  usePlanDrag,
  type DragSource,
} from '@/components/plan/PlanDrag';
import { useDay } from '@/hooks/useDay';
import { useTodayQueue } from '@/hooks/usePractice';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { usePlan } from '@/hooks/usePlan';
import {
  targetForItem,
  targetForTodayItem,
  usePlanScheduler,
  type PlanTarget,
} from '@/hooks/usePlanScheduler';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { confirmDestructive } from '@/lib/actions';
import { MENU_ICONS } from '@/lib/exerciseMenu';
import {
  PLAN_HORIZONS,
  type PlanHorizon,
  browserActions,
  cardActions,
  columnWidth,
  horizonDays,
  relativeDay,
  scheduledDates,
  targetKey,
  todayQueueOnly,
} from '@/lib/planWorkspace';
import { dateLabel, localToday, shiftDate } from '@/lib/practiceHistory';
import type { PlanItem, TodayItem } from '@/lib/types';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

export default function PlanScreen() {
  return (
    <QuietSurface context="functional">
      <Workspace />
    </QuietSurface>
  );
}

const calendarIcon = {
  ios: 'calendar',
  android: 'calendar_today',
  web: 'calendar_today',
} as const;

function Workspace() {
  const styles = useQuietStyles(makeStyles);
  const { gutter, width } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { day } = useDay();
  const today = day.data?.behavioralDate ?? localToday();
  const [chosenAnchor, setAnchor] = useState<string | null>(null);
  const anchor = chosenAnchor ?? today;
  const [horizon, setHorizon] = useState<PlanHorizon>('week');
  const dayCount = PLAN_HORIZONS[horizon];
  const [chosenDate, setSelected] = useState<string | null>(null);
  const selected = chosenDate ?? today;
  const [external, setExternal] = useState<PlanTarget | null>(null);
  const [choice, setChoice] = useState<DateChoice | null>(null);
  const days = useMemo(() => horizonDays(anchor, dayCount), [anchor, dayCount]);
  // Both layouts render the same cached window. Toggling only changes how
  // many day columns are shown, so it cannot trigger a new range request.
  const planEnd = shiftDate(anchor, PLAN_HORIZONS.fortnight - 1);
  const plan = usePlan(anchor, planEnd);
  const tomorrow = shiftDate(today, 1);
  const needsQuickDates = today < anchor || tomorrow > planEnd;
  const quickDays = usePlan(today, tomorrow, needsQuickDates);
  const todayQueue = useTodayQueue(day.data?.behavioralDate);
  const refresh = usePullRefresh(
    'plan',
    'day',
    'practice',
    'exercises',
    'collections',
    'workouts',
  );
  const { refetch: refreshDay } = day;
  const { refetch: refreshQueue } = todayQueue;
  const { refetch: refreshPlan } = plan;
  const hasDay = !!day.data;
  useFocusEffect(
    useCallback(() => {
      void refreshDay();
      void refreshPlan();
      if (hasDay) void refreshQueue();
    }, [hasDay, refreshDay, refreshPlan, refreshQueue]),
  );
  const scheduler = usePlanScheduler();
  const colWidth = columnWidth(width);
  const dates = useMemo(
    () =>
      scheduledDates([
        ...(plan.data ?? []),
        ...(needsQuickDates ? (quickDays.data ?? []) : []),
      ]),
    [plan.data, quickDays.data, needsQuickDates],
  );
  const byDate = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const item of plan.data ?? []) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    for (const list of map.values())
      list.sort((a, b) => a.position - b.position);
    return map;
  }, [plan.data]);
  const counts = useMemo(
    () => days.map((date) => byDate.get(date)?.length ?? 0),
    [days, byDate],
  );
  const queueOnly = todayQueueOnly(
    byDate.get(today) ?? [],
    todayQueue.data ?? [],
  );
  const destination = days.includes(selected) ? selected : days[0];
  const onDates = (target: PlanTarget) =>
    dates.get(targetKey(target.targetType, target.targetId)) ?? [];
  const blocked = (target: PlanTarget, except?: string) =>
    days.map((date) => date !== except && onDates(target).includes(date));

  function chooseDate(target: PlanTarget, item?: PlanItem, copy = false) {
    Keyboard.dismiss();
    setChoice({
      title: item && !copy ? 'Move to date' : 'Schedule on date',
      initial: item && !copy ? item.date : destination,
      unavailable: [...onDates(target), ...(item ? [item.date] : [])],
      onChoose: (date) => {
        if (item && !copy) void scheduler.moveTo(item, date);
        else void scheduler.add(target, date);
      },
    });
  }

  function libraryMenu(
    target: PlanTarget,
    inspect: () => void,
  ): ContextMenuGroups {
    return browserActions({
      today,
      destination,
      onDates: onDates(target),
      hasContents: target.targetType !== 'exercise',
    }).map((group) =>
      group.flatMap((action) => {
        switch (action.kind) {
          case 'add':
            return [
              {
                label: 'Add to ' + relativeDay(action.date, today),
                icon: calendarIcon,
                onPress: () => void scheduler.add(target, action.date),
              },
            ];
          case 'choose':
            return [
              {
                label: 'Choose date…',
                icon: calendarIcon,
                onPress: () => chooseDate(target),
              },
            ];
          case 'browse':
            return [
              {
                label: 'Browse contents',
                icon: MENU_ICONS.collections,
                onPress: inspect,
              },
            ];
          case 'details':
            if (target.targetType === 'workout') return [];
            return [
              {
                label: 'View details',
                icon: MENU_ICONS.view,
                onPress:
                  target.targetType === 'collection'
                    ? () =>
                        router.push({
                          pathname: '/collections/[id]',
                          params: { id: target.targetId },
                        })
                    : inspect,
              },
            ];
        }
      }),
    );
  }

  function dayMenu(date: string, items: PlanItem[]): ContextMenuGroups {
    return [
      items.some((item) => !item.missing)
        ? [
            {
              label: 'Copy day to…',
              icon: {
                ios: 'plus.square.on.square',
                android: 'content_copy',
                web: 'content_copy',
              },
              onPress: () => {
                Keyboard.dismiss();
                setChoice({
                  title: 'Copy day to',
                  initial: shiftDate(date, 1),
                  unavailable: [date],
                  unavailableDescription: 'source date',
                  onChoose: (to) => void scheduler.copyDay(date, to),
                });
              },
            },
          ]
        : [],
      [
        {
          label: 'Clear day',
          icon: MENU_ICONS.delete,
          destructive: true,
          onPress: () =>
            confirmDestructive(
              'Clear ' +
                dateLabel(date, { month: 'short', day: 'numeric' }) +
                '?',
              'Remove all Plan assignments for this date. Practice history is preserved.',
              'Clear day',
              () => void scheduler.clearSchedule({ scope: 'day', date }),
            ),
        },
      ],
    ];
  }

  function cardMenu(item: PlanItem): ContextMenuGroups {
    const target = targetForItem(item);
    return cardActions({ date: item.date, today, missing: item.missing }).map(
      (group) =>
        group.flatMap((action) => {
          switch (action.kind) {
            case 'move':
              return onDates(target).includes(action.date)
                ? []
                : [
                    {
                      label: action.label,
                      icon: calendarIcon,
                      onPress: () => void scheduler.moveTo(item, action.date),
                    },
                  ];
            case 'moveTo':
              return [
                {
                  label: 'Move to date…',
                  icon: calendarIcon,
                  onPress: () => chooseDate(target, item),
                },
              ];
            case 'also':
              return [
                {
                  label: 'Also schedule on…',
                  icon: calendarIcon,
                  onPress: () => chooseDate(target, item, true),
                },
              ];
            case 'details':
              return [
                {
                  label: 'View details',
                  icon: MENU_ICONS.view,
                  onPress: () => setExternal(target),
                },
              ];
            case 'remove':
              return [
                {
                  label: 'Remove from Plan',
                  icon: MENU_ICONS.remove,
                  destructive: true,
                  onPress: () => void scheduler.removeFromPlan(item),
                },
              ];
          }
        }),
    );
  }

  function queuedMenu(item: TodayItem): ContextMenuGroups {
    const target = targetForTodayItem(item);
    return [
      [
        {
          label: 'Move to date…',
          icon: calendarIcon,
          onPress: () => {
            Keyboard.dismiss();
            setChoice({
              title: 'Move to date',
              initial: tomorrow,
              unavailable: [today, ...onDates(target)],
              onChoose: (date) =>
                void scheduler.moveToday(item.id, today, date),
            });
          },
        },
      ],
    ];
  }

  function drop(source: DragSource, date: string, slot: number) {
    if (source.kind === 'browser')
      return void scheduler.add(source.target, date);
    if (source.kind === 'today')
      return void scheduler.moveToday(source.assignmentId, source.date, date);
    if (date !== source.item.date)
      return void scheduler.moveTo(source.item, date);
    scheduler.reorderWithin(
      source.item,
      slot,
      (byDate.get(date) ?? []).map((item) => item.id),
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { paddingTop: insets.top }]}
    >
      <PlanDragProvider
        days={days}
        counts={counts}
        colWidth={colWidth}
        ready={!!plan.data}
        onDrop={drop}
      >
        <BoardRange
          anchor={anchor}
          today={today}
          horizon={horizon}
          onHorizon={(next) => {
            if (selected >= shiftDate(anchor, PLAN_HORIZONS[next]))
              setSelected(anchor);
            setHorizon(next);
          }}
          onRange={(next) => {
            setAnchor(next === today ? null : next);
            setSelected(next === today ? null : next);
          }}
        >
          {(navigate, changeHorizon) => (
            <>
              <View style={[styles.top, { paddingHorizontal: gutter }]}>
                <Text style={styles.title} accessibilityRole="header">
                  Plan
                </Text>
                <MenuButton />
              </View>
              <PlanSplit
                upper={
                  <PlanBrowser
                    today={today}
                    destination={destination}
                    external={external}
                    onClearExternal={() => setExternal(null)}
                    refresh={refresh}
                    actions={{
                      menu: libraryMenu,
                      blocked,
                      dates: onDates,
                      choose: chooseDate,
                      schedule: scheduler.add,
                    }}
                  />
                }
                lower={
                  <PlanBoard
                    days={days}
                    today={today}
                    destination={destination}
                    width={colWidth}
                    byDate={byDate}
                    todayQueue={queueOnly}
                    onOpenQueued={(id) => router.push(`/exercises/${id}`)}
                    refresh={refresh}
                    loading={plan.isPending}
                    error={plan.isError && !plan.data}
                    onRetry={() => void plan.refetch()}
                    onSelect={setSelected}
                    onNavigate={navigate}
                    onHorizon={changeHorizon}
                    actions={{
                      dayMenu,
                      menu: cardMenu,
                      open: (item) => setExternal(targetForItem(item)),
                      blocked: (item) =>
                        blocked(targetForItem(item), item.date),
                      reorder: scheduler.reorderWithin,
                      queuedMenu,
                      blockedQueued: (target) =>
                        days.map(
                          (date) =>
                            date === today || onDates(target).includes(date),
                        ),
                    }}
                  />
                }
              />
            </>
          )}
        </BoardRange>
      </PlanDragProvider>
      <PlanDateSheet choice={choice} onClose={() => setChoice(null)} />
    </KeyboardAvoidingView>
  );
}

function BoardRange({
  anchor,
  today,
  horizon,
  onHorizon,
  onRange,
  children,
}: {
  anchor: string;
  today: string;
  horizon: PlanHorizon;
  onHorizon: (next: PlanHorizon) => void;
  onRange: (next: string) => void;
  children: (
    navigate: (direction: -1 | 0 | 1) => void,
    changeHorizon: (next: PlanHorizon) => void,
  ) => React.ReactNode;
}) {
  const { scrollX, columnScroll, boardScroll, dragging } = usePlanDrag();
  return children(
    (direction) => {
      Keyboard.dismiss();
      const next =
        direction === 0
          ? today
          : shiftDate(anchor, direction * PLAN_HORIZONS[horizon]);
      if (next === anchor)
        boardScroll.current?.scrollTo({ x: 0, animated: false });
      else columnScroll.set({});
      scrollX.set(0);
      onRange(next);
    },
    (next) => {
      if (next === horizon || dragging) return;
      scrollX.set(0);
      columnScroll.set({});
      onHorizon(next);
    },
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, minHeight: 0, backgroundColor: q.background },
    top: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: space[1],
    },
    title: { ...type('page'), fontSize: 27, lineHeight: 34, color: q.text },
  });
