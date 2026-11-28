import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useQuiet } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';

type Positions = Record<string, number>;
const spring = { damping: 22, stiffness: 260 };
export function ReorderCollectionList({
  ids,
  render,
  onReorder,
  onDragging,
}: {
  ids: string[];
  render: (id: string) => ReactNode;
  onReorder: (ids: string[]) => void;
  onDragging: (value: boolean) => void;
}) {
  const positions = useSharedValue<Positions>({});
  const [height, setHeight] = useState(112);
  const key = ids.join(',');
  useEffect(() => {
    positions.set(
      Object.fromEntries(
        key
          .split(',')
          .filter(Boolean)
          .map((id, i) => [id, i]),
      ),
    );
  }, [key, positions]);
  return (
    <View style={{ height: ids.length * height }}>
      {ids.map((id, i) => (
        <Row
          key={id}
          id={id}
          index={i}
          count={ids.length}
          height={height}
          positions={positions}
          onMeasure={(h) => setHeight((old) => Math.max(old, h))}
          onDragging={onDragging}
          onDrop={(order) => {
            onDragging(false);
            onReorder(Object.keys(order).sort((a, b) => order[a] - order[b]));
          }}
        >
          {render(id)}
        </Row>
      ))}
    </View>
  );
}
function Row({
  id,
  index,
  count,
  height,
  positions,
  onMeasure,
  onDragging,
  onDrop,
  children,
}: {
  id: string;
  index: number;
  count: number;
  height: number;
  positions: SharedValue<Positions>;
  onMeasure: (h: number) => void;
  onDragging: (v: boolean) => void;
  onDrop: (p: Positions) => void;
  children: ReactNode;
}) {
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const y = useSharedValue(index * height);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);
  useAnimatedReaction(
    () => positions.get()[id],
    (slot) => {
      if (slot !== undefined && !dragging.get())
        y.set(reduced ? slot * height : withSpring(slot * height, spring));
    },
  );
  const pan = usePanGesture({
    activeOffsetY: [-4, 4],
    onBegin: () => {
      'worklet';
      dragging.set(true);
      start.set(y.get());
      scheduleOnRN(onDragging, true);
      scheduleOnRN(haptics.engage);
    },
    onUpdate: (e) => {
      'worklet';
      const next = Math.max(
        0,
        Math.min((count - 1) * height, start.get() + e.translationY),
      );
      y.set(next);
      const order = positions.get();
      const from = order[id];
      const to = Math.round(next / height);
      if (from !== undefined && from !== to) {
        const moved = { ...order };
        for (const key in moved) {
          const p = order[key];
          moved[key] =
            key === id
              ? to
              : from < to && p > from && p <= to
                ? p - 1
                : from > to && p >= to && p < from
                  ? p + 1
                  : p;
        }
        positions.set(moved);
        scheduleOnRN(haptics.tick);
      }
    },
    onFinalize: () => {
      'worklet';
      y.set(
        reduced
          ? (positions.get()[id] ?? 0) * height
          : withSpring((positions.get()[id] ?? 0) * height, spring),
      );
      dragging.set(false);
      scheduleOnRN(haptics.softSnap);
      scheduleOnRN(onDrop, positions.get());
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.get() },
      { scale: dragging.get() && !reduced ? 1.02 : 1 },
    ],
    zIndex: dragging.get() ? 10 : 0,
  }));
  function move(delta: number) {
    const order = positions.get();
    const ids = Object.keys(order).sort((a, b) => order[a] - order[b]);
    const from = ids.indexOf(id);
    const to = Math.max(0, Math.min(ids.length - 1, from + delta));
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    onDrop(Object.fromEntries(ids.map((key, i) => [key, i])));
  }
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          backgroundColor: q.background,
        },
        style,
      ]}
    >
      <View
        onLayout={(e) => onMeasure(e.nativeEvent.layout.height)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingBottom: 12,
        }}
      >
        <View style={{ flex: 1 }}>{children}</View>
        <GestureDetector gesture={pan}>
          <View>
            <Pressable
              style={{
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              accessibilityRole="adjustable"
              accessibilityLabel="Drag to reorder collection"
              accessibilityActions={[
                { name: 'increment', label: 'Move down' },
                { name: 'decrement', label: 'Move up' },
              ]}
              onAccessibilityAction={(e) =>
                move(e.nativeEvent.actionName === 'increment' ? 1 : -1)
              }
            >
              {/* Same handle as the focus timer's reorderable queue. */}
              <SymbolView
                name={{
                  ios: 'line.3.horizontal',
                  android: 'drag_handle',
                  web: 'drag_handle',
                }}
                size={18}
                tintColor={q.secondary}
              />
            </Pressable>
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}
