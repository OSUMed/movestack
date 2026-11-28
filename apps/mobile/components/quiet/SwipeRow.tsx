import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useQuiet } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import { type } from '@/theme/quietJoy';

export interface SwipeAction {
  label: string;
  icon: SymbolViewProps['name'];
  /** Constructive actions use the strong accent; others stay quiet. */
  tone: 'primary' | 'quiet';
  onPress: () => void;
}

const ACTION_WIDTH = 84;

// Only one row is open at a time, across every list.
let openRow: SwipeableMethods | null = null;

/** Closes whichever row is open: lists call this when they start scrolling. */
export function closeOpenRow() {
  openRow?.close();
  openRow = null;
}

/**
 * A compact list row with swipe shortcuts. Swiping right reveals the
 * constructive action, swiping left the secondary one; each is revealed
 * before it does anything, a released half-swipe springs back, and every
 * action is also available without the gesture (long press or the screen's
 * own controls). At most two actions per side.
 */
export function SwipeRow({
  children,
  left = [],
  right = [],
}: {
  children: ReactNode;
  left?: SwipeAction[];
  right?: SwipeAction[];
}) {
  const ref = useRef<SwipeableMethods>(null);
  const { q } = useQuiet();

  const renderActions = (actions: SwipeAction[]) =>
    function Actions() {
      return (
        <View style={styles.actions}>
          {actions.slice(0, 2).map((a) => {
            const primary = a.tone === 'primary';
            const fg = primary ? q.onAccent : q.text;
            return (
              <Pressable
                key={a.label}
                onPress={() => {
                  ref.current?.close();
                  a.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={[
                  styles.action,
                  { backgroundColor: primary ? q.strongAccent : q.accentSoft },
                ]}
              >
                <SymbolView name={a.icon} size={20} tintColor={fg} />
                <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
                  {a.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      );
    };

  if (left.length === 0 && right.length === 0) return <>{children}</>;

  return (
    <Swipeable
      ref={ref}
      friction={1.6}
      overshootLeft={false}
      overshootRight={false}
      leftThreshold={ACTION_WIDTH * 0.5}
      rightThreshold={ACTION_WIDTH * 0.5}
      renderLeftActions={left.length ? renderActions(left) : undefined}
      renderRightActions={right.length ? renderActions(right) : undefined}
      onSwipeableWillOpen={() => {
        if (openRow && openRow !== ref.current) openRow.close();
        openRow = ref.current;
        haptics.tick();
      }}
      onSwipeableClose={() => {
        if (openRow === ref.current) openRow = null;
      }}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row' },
  action: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: { ...type('meta'), fontFamily: 'Inter_500Medium' },
});
