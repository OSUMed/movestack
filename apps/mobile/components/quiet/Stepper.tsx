import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** An inline number stepper: decrease, the value (which pops when it
 * changes), increase. Both buttons are 44dp targets. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, value + d));
    if (next !== value) {
      haptics.tick();
      onChange(next);
    }
  };
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        step(e.nativeEvent.actionName === 'increment' ? 1 : -1)
      }
    >
      <Pressable
        onPress={() => step(-1)}
        disabled={value <= min}
        style={[styles.button, value <= min && styles.off]}
        importantForAccessibility="no"
      >
        <SymbolView
          name={{ ios: 'minus', android: 'remove', web: 'remove' }}
          size={16}
          tintColor={q.text}
        />
      </Pressable>
      <Animated.Text
        key={value}
        entering={reduced ? undefined : ZoomIn.springify().damping(14)}
        style={styles.value}
      >
        {value}
      </Animated.Text>
      <Pressable
        onPress={() => step(1)}
        disabled={value >= max}
        style={[styles.button, value >= max && styles.off]}
        importantForAccessibility="no"
      >
        <SymbolView
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          size={16}
          tintColor={q.text}
        />
      </Pressable>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', columnGap: space[1] },
    button: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      borderRadius: layout.hitTarget / 2,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    off: { opacity: 0.35 },
    value: {
      ...type('title'),
      color: q.text,
      minWidth: 28,
      textAlign: 'center',
    },
  });
