import { SymbolView } from 'expo-symbols';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  type useNativeGesture,
} from 'react-native-gesture-handler';
import Animated, {
  measure,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { usePlanWorkspaceStore } from '@/stores/planWorkspaceStore';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import type { PlanTarget } from '@/hooks/usePlanScheduler';
import { haptics } from '@/lib/haptics';
import {
  BOARD_PAD,
  CARD_GAP,
  CARD_H,
  COL_GAP,
  COL_HEADER_H,
  autoScrollStep,
  boardContentWidth,
  boardRowRect,
  WEEK_ROW_GAP,
  WEEK_RESIZE_GAP,
  PLAN_WEEK_DAYS,
  columnAt,
  insertionIndex,
  type BoardRect,
} from '@/lib/planWorkspace';
import type { PlanItem, PlanTargetType } from '@/lib/types';
import {
  motion,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

export const entityIcons = {
  exercise: {
    ios: 'figure.strengthtraining.functional',
    android: 'fitness_center',
    web: 'fitness_center',
  },
  collection: { ios: 'square.stack', android: 'folder', web: 'folder' },
  workout: {
    ios: 'list.bullet.rectangle',
    android: 'list_alt',
    web: 'list_alt',
  },
} as const satisfies Record<
  PlanTargetType,
  React.ComponentProps<typeof SymbolView>['name']
>;

export type DragSource =
  | { kind: 'browser'; target: PlanTarget }
  | { kind: 'board'; target: PlanTarget; item: PlanItem }
  | { kind: 'today'; target: PlanTarget; assignmentId: string; date: string };

type NativeScrollGesture = ReturnType<typeof useNativeGesture>;
const spring = { ...motion.springFallback, overshootClamping: true };
const emptyRect = { pageX: 0, pageY: 0, width: 0, height: 0 };

function useDragController({
  days,
  counts,
  colWidth,
  ready,
  onDrop,
}: {
  days: string[];
  counts: number[];
  colWidth: number;
  ready: boolean;
  onDrop: (source: DragSource, date: string, slot: number) => void;
}) {
  const root = useAnimatedRef<View>();
  const board = useAnimatedRef<View>();
  const boardScroll = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const columnScroll = useSharedValue<Record<number, number>>({});
  const reducedMotion = useReducedMotion();
  const [source, setSource] = useState<DragSource | null>(null);
  const [dragging, setDragging] = useState(false);
  const phase = useSharedValue(0);
  const rect = useSharedValue<BoardRect>(emptyRect);
  const origin = useSharedValue({ x: 0, y: 0 });
  const rootOrigin = useSharedValue({ x: 0, y: 0, width: 0 });
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fingerX = useSharedValue(0);
  const fingerY = useSharedValue(0);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0);
  const column = useSharedValue(-1);
  const slot = useSharedValue(-1);
  const homeColumn = useSharedValue(-1);
  const blocked = useSharedValue<boolean[]>([]);
  const width = useSharedValue(colWidth);

  const columnsPerRow = PLAN_WEEK_DAYS;
  const rows = days.length / columnsPerRow;
  const weekFraction = useSharedValue(0.5);
  const boardOnly = usePlanWorkspaceStore((state) => state.split === 'board');
  const rowGap = boardOnly ? WEEK_RESIZE_GAP : WEEK_ROW_GAP;

  function pickup(next: DragSource) {
    setSource(next);
    setDragging(true);
    haptics.engage();
    Keyboard.dismiss();
  }

  function finish(next: DragSource, date?: string, insertAt = 0) {
    setSource(null);
    setDragging(false);
    if (date) onDrop(next, date, insertAt);
  }

  function hitTest() {
    'worklet';
    const boardRect = rect.get();
    const raw = columnAt(
      fingerX.get(),
      fingerY.get(),
      boardRect,
      scrollX.get(),
      colWidth,
      days.length,
      rows,
      boardOnly ? weekFraction.get() : 0.5,
      rowGap,
    );
    const next = blocked.get()[raw] ? -1 : raw;
    if (next !== column.get()) {
      column.set(next);
      if (next >= 0) scheduleOnRN(haptics.tick);
    }
    slot.set(
      next >= 0 && next === homeColumn.get()
        ? insertionIndex(
            fingerY.get(),
            boardRowRect(
              boardRect,
              Math.floor(next / columnsPerRow),
              rows,
              boardOnly ? weekFraction.get() : 0.5,
              rowGap,
            ),
            columnScroll.get()[next] ?? 0,
            counts[next],
          )
        : -1,
    );
  }

  function begin(
    next: DragSource,
    row: BoardRect,
    absX: number,
    absY: number,
    unavailable: boolean[],
  ) {
    'worklet';
    if (!ready || phase.get() !== 0) return false;
    const pane = measure(board);
    const screen = measure(root);
    if (!pane || !screen || pane.height <= 0) return false;
    phase.set(1);
    rect.set(pane);
    rootOrigin.set({ x: screen.pageX, y: screen.pageY, width: screen.width });
    const previewWidth = Math.min(236, row.width);
    const left =
      row.width > previewWidth
        ? Math.max(
            0,
            Math.min(
              screen.width - previewWidth,
              absX - screen.pageX - previewWidth / 2,
            ),
          )
        : row.pageX - screen.pageX;
    origin.set({ x: left, y: row.pageY - screen.pageY });
    x.set(origin.get().x);
    y.set(origin.get().y);
    offsetX.set(absX - screen.pageX - left);
    offsetY.set(absY - row.pageY);
    fingerX.set(absX);
    fingerY.set(absY);
    blocked.set(unavailable);
    homeColumn.set(
      next.kind === 'browser'
        ? -1
        : days.indexOf(next.kind === 'board' ? next.item.date : next.date),
    );
    width.set(previewWidth);
    opacity.set(1);
    scale.set(reducedMotion ? 1 : withTiming(1.025, { duration: 120 }));
    scheduleOnRN(pickup, next);
    return true;
  }

  function update(absX: number, absY: number) {
    'worklet';
    const pane = measure(board);
    if (pane) rect.set(pane);
    fingerX.set(absX);
    fingerY.set(absY);
    const screen = rootOrigin.get();
    x.set(
      Math.max(
        0,
        Math.min(screen.width - width.get(), absX - screen.x - offsetX.get()),
      ),
    );
    y.set(absY - rootOrigin.get().y - offsetY.get());
    hitTest();
  }

  function release(next: DragSource, canceled: boolean) {
    'worklet';
    const dest = canceled ? -1 : column.get();
    const insertAt = slot.get();
    phase.set(2);
    column.set(-1);
    slot.set(-1);
    const done = () => {
      'worklet';
      opacity.set(0);
      phase.set(0);
      scheduleOnRN(finish, next, days[dest], insertAt);
    };
    if (reducedMotion) {
      done();
      return;
    }
    const start = origin.get();
    if (dest < 0) {
      x.set(withSpring(start.x, spring));
      y.set(withSpring(start.y, spring));
      scale.set(withTiming(1, { duration: 130 }));
      opacity.set(withTiming(0, { duration: 220 }, done));
      return;
    }
    const pane = boardRowRect(
      rect.get(),
      Math.floor(dest / columnsPerRow),
      rows,
      boardOnly ? weekFraction.get() : 0.5,
      rowGap,
    );
    const index = insertAt >= 0 ? insertAt : counts[dest];
    const top = pane.pageY + COL_HEADER_H;
    const lastY = Math.max(top, pane.pageY + pane.height - CARD_H);
    x.set(
      withTiming(
        pane.pageX -
          rootOrigin.get().x +
          BOARD_PAD +
          (dest % columnsPerRow) * (colWidth + COL_GAP) -
          scrollX.get(),
        { duration: 135 },
      ),
    );
    y.set(
      withTiming(
        Math.min(
          lastY,
          Math.max(
            top,
            top + index * (CARD_H + CARD_GAP) - (columnScroll.get()[dest] ?? 0),
          ),
        ) - rootOrigin.get().y,
        { duration: 135 },
      ),
    );
    width.set(withTiming(colWidth, { duration: 135 }));
    scale.set(withTiming(0.98, { duration: 135 }));
    opacity.set(withTiming(0, { duration: 150 }, done));
  }

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (phase.get() !== 1) return;
    const pane = rect.get();
    const currentY = fingerY.get();
    if (currentY < pane.pageY || currentY > pane.pageY + pane.height) return;
    const step = autoScrollStep(fingerX.get(), pane);
    if (!step) return;
    const limit = Math.max(
      0,
      boardContentWidth(columnsPerRow, colWidth) - pane.width,
    );
    const next = Math.max(
      0,
      Math.min(
        limit,
        scrollX.get() +
          step * Math.min(2, (timeSincePreviousFrame ?? 16.7) / 16.7),
      ),
    );
    if (next === scrollX.get()) return;
    scrollTo(boardScroll, next, 0, false);
    scrollX.set(next);
    hitTest();
  });

  const overlayStyle = useAnimatedStyle(() => ({
    width: width.get(),
    opacity: opacity.get(),
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: scale.get() },
    ],
  }));

  return {
    weekFraction,
    boardOnly,
    rowGap,
    root,
    board,
    boardScroll,
    scrollX,
    columnScroll,
    dragging,
    source,
    begin,
    update,
    release,
    column,
    slot,
    overlayStyle,
  };
}

type PlanDragContext = Omit<
  ReturnType<typeof useDragController>,
  'root' | 'overlayStyle'
>;
const DragContext = createContext<PlanDragContext | null>(null);
export function usePlanDrag() {
  const drag = useContext(DragContext);
  if (!drag) throw new Error('Plan drag controller is missing');
  return drag;
}

export function PlanDragProvider({
  children,
  ...config
}: Parameters<typeof useDragController>[0] & { children: ReactNode }) {
  const { root, overlayStyle, source, ...drag } = useDragController(config);
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  return (
    <DragContext.Provider value={{ ...drag, source }}>
      <Animated.View ref={root} style={styles.root} collapsable={false}>
        {children}
        <Animated.View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.overlay, overlayStyle]}
        >
          {source && (
            <>
              <SymbolView
                name={entityIcons[source.target.targetType]}
                tintColor={q.strongAccent}
                size={17}
              />
              <Text style={styles.label} numberOfLines={2}>
                {source.target.label}
              </Text>
            </>
          )}
        </Animated.View>
      </Animated.View>
    </DragContext.Provider>
  );
}

export function PlanGrip({
  source,
  row,
  blocked,
  scrollGestures,
  disabled,
}: {
  source: DragSource;
  row: ReturnType<typeof useAnimatedRef<Animated.View>>;
  blocked: boolean[];
  scrollGestures: NativeScrollGesture | NativeScrollGesture[];
  disabled?: boolean;
}) {
  const { begin, update, release } = usePlanDrag();
  const { q } = useQuiet();
  const styles = useQuietStyles(makeStyles);
  const active = useSharedValue(false);
  const gesture = usePanGesture({
    enabled: !disabled,
    block: scrollGestures,
    minDistance: 3,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    onActivate: (e) => {
      'worklet';
      const measured = measure(row);
      if (measured)
        active.set(begin(source, measured, e.absoluteX, e.absoluteY, blocked));
    },
    onUpdate: (e) => {
      'worklet';
      if (active.get()) update(e.absoluteX, e.absoluteY);
    },
    onFinalize: (e) => {
      'worklet';
      if (!active.get()) return;
      active.set(false);
      release(source, e.canceled);
    },
  });
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.grip} collapsable={false} accessible={false}>
        <SymbolView
          name={{
            ios: 'line.3.horizontal',
            android: 'drag_handle',
            web: 'drag_handle',
          }}
          size={16}
          tintColor={q.secondary}
        />
      </View>
    </GestureDetector>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    root: { flex: 1, minHeight: 0 },
    overlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      zIndex: 20,
      minHeight: 48,
      padding: space[3],
      gap: space[2],
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: q.elevated,
      borderColor: q.strongAccent,
      borderWidth: stroke.control,
      borderRadius: radius.field,
    },
    label: { ...type('label'), color: q.text, flex: 1 },
    grip: {
      width: 44,
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
