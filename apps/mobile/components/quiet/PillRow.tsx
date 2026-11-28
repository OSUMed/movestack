import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

/** A horizontally scrolling row of choice pills: names only, the selected
 * one in the strong accent. Used for collection filters and Practice's
 * scenarios. Scrolls on its own, so it never fights a row's swipe. */
export function PillRow<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const styles = useQuietStyles(makeStyles);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) haptics.tick();
              onChange(o.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.pill, on && styles.pillOn]}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: { gap: space[2] },
    pill: {
      minHeight: 36,
      justifyContent: 'center',
      paddingHorizontal: space[4],
      borderRadius: radius.pill,
      backgroundColor: q.surface,
    },
    // Soft emphasis, not a filled control: accentSoft reads as "selected"
    // without competing with the screen's one strongAccent action.
    pillOn: { backgroundColor: q.accentSoft },
    label: { ...type('label'), fontSize: 14, color: q.secondary },
    labelOn: { color: q.strongAccent },
  });
