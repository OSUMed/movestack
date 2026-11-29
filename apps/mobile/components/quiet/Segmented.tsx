import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  layout,
  radius,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** The design system's segmented control: equal segments on the surface,
 * the selected one in the strong accent. At least 44dp tall. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const styles = useQuietStyles(makeStyles);
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) haptics.tick();
              onChange(o.value);
            }}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected: on, disabled }}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Text
              style={[styles.label, on && styles.labelOn]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      backgroundColor: q.surface,
      borderRadius: radius.field,
      padding: space[1],
      gap: space[1],
    },
    segment: {
      flex: 1,
      minHeight: layout.hitTarget - space[2],
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.small,
      paddingHorizontal: space[2],
    },
    segmentOn: { backgroundColor: q.accentSoft },
    label: { ...type('label'), color: q.secondary },
    labelOn: { color: q.strongAccent },
  });
