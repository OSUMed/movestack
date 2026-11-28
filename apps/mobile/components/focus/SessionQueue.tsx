import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  layout,
  radius,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const ROW = 56;
const SETTLE = { damping: 22, stiffness: 260 };

type Positions = Record<string, number>;

function move(positions: Positions, from: number, to: number): Positions {
  'worklet';
  const next: Positions = {};
  for (const key in positions) {
    const p = positions[key];
    if (p === from) next[key] = to;
    else if (from < to && p > from && p <= to) next[key] = p - 1;
    else if (from > to && p >= to && p < from) next[key] = p + 1;
    else next[key] = p;
  }
  return next;
}

/**
 * The session queue: tap any exercise to make it active; drag its handle to
 * reorder. The order is kept on the UI thread while dragging (the finger
 * leads, neighbours spring aside) and handed back once, on drop.
 */
export function SessionQueue({
  items,
  activeId,
  completed,
  onSelect,
  onReorder,
  onDragging,
}: {
  items: { id: string; name: string }[];
  activeId: string | null;
  completed: Record<string, boolean>;
  onSelect: (id: string) => void;
  onReorder: (ids: string[]) => void;
  /** Lets the screen pause its scrolling while a row is held. */
  onDragging: (dragging: boolean) => void;
}) {
  const positions = useSharedValue<Positions>({});
  const key = items.map((i) => i.id).join(',');
  useEffect(() => {
    positions.set(Object.fromEntries(items.map((item, i) => [item.id, i])));
    // Only when the set or order of items changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, positions]);

  function commit(order: Positions) {
    onDragging(false);
    const ids = Object.keys(order).sort((a, b) => order[a] - order[b]);
    if (ids.join(',') !== key) onReorder(ids);
  }

  return (
    <View style={{ height: items.length * ROW }} accessibilityRole="list">
      {items.map((item, index) => (
        <QueueRow
          key={item.id}
          item={item}
          index={index}
          count={items.length}
          positions={positions}
          active={item.id === activeId}
          done={!!completed[item.id]}
          onSelect={() => onSelect(item.id)}
          onDragStart={() => onDragging(true)}
          onDrop={commit}
        />
      ))}
    </View>
  );
}

function QueueRow({
  item,
  index,
  count,
  positions,
  active,
  done,
  onSelect,
  onDragStart,
  onDrop,
}: {
  item: { id: string; name: string };
  index: number;
  count: number;
  positions: SharedValue<Positions>;
  active: boolean;
  done: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDrop: (order: Positions) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const y = useSharedValue(index * ROW);
  const startY = useSharedValue(0);
  const dragging = useSharedValue(false);

  useAnimatedReaction(
    () => positions.get()[item.id],
    (slot) => {
      if (slot === undefined || dragging.get()) return;
      y.set(reduced ? slot * ROW : withSpring(slot * ROW, SETTLE));
    },
  );

  const pan = usePanGesture({
    activeOffsetY: [-4, 4],
    onBegin: () => {
      'worklet';
      dragging.set(true);
      startY.set(y.get());
      scheduleOnRN(onDragStart);
      scheduleOnRN(haptics.engage);
    },
    onUpdate: (e) => {
      'worklet';
      const next = Math.max(
        0,
        Math.min((count - 1) * ROW, startY.get() + e.translationY),
      );
      y.set(next);
      const from = positions.get()[item.id];
      const to = Math.round(next / ROW);
      if (from !== undefined && to !== from) {
        positions.set(move(positions.get(), from, to));
        scheduleOnRN(haptics.tick);
      }
    },
    onFinalize: () => {
      'worklet';
      const slot = positions.get()[item.id] ?? 0;
      y.set(withSpring(slot * ROW, SETTLE));
      dragging.set(false);
      scheduleOnRN(haptics.softSnap);
      scheduleOnRN(onDrop, positions.get());
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }, { scale: dragging.get() ? 1.02 : 1 }],
    zIndex: dragging.get() ? 10 : 0,
  }));

  return (
    <Animated.View style={[styles.wrap, style]}>
      <View style={[styles.row, active && { backgroundColor: q.accentSoft }]}>
        <Pressable
          onPress={onSelect}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          accessibilityLabel={`${item.name}${done ? ', done' : ''}${active ? ', current' : ''}`}
          accessibilityHint="Makes this the current exercise"
          style={styles.select}
        >
          <SymbolView
            name={
              done
                ? {
                    ios: 'checkmark.circle.fill',
                    android: 'check_circle',
                    web: 'check_circle',
                  }
                : active
                  ? {
                      ios: 'play.circle.fill',
                      android: 'play_circle',
                      web: 'play_circle',
                    }
                  : {
                      ios: 'circle',
                      android: 'radio_button_unchecked',
                      web: 'radio_button_unchecked',
                    }
            }
            size={20}
            tintColor={done || active ? q.strongAccent : q.divider}
          />
          <Text
            style={[styles.name, done && !active && { color: q.secondary }]}
            numberOfLines={1}
          >
            {item.name}
          </Text>
        </Pressable>
        <GestureDetector gesture={pan}>
          <View
            style={styles.handle}
            accessibilityLabel={`Reorder ${item.name}`}
            accessibilityHint="Drag up or down"
          >
            <SymbolView
              name={{
                ios: 'line.3.horizontal',
                android: 'drag_handle',
                web: 'drag_handle',
              }}
              size={18}
              tintColor={q.secondary}
            />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrap: { position: 'absolute', left: 0, right: 0, top: 0, height: ROW },
    row: {
      height: ROW - 4,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.field,
      paddingLeft: space[3],
      backgroundColor: q.background,
    },
    select: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.hitTarget,
    },
    name: { ...type('title'), color: q.text, flex: 1 },
    handle: {
      width: layout.hitTarget + space[2],
      height: ROW - 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
