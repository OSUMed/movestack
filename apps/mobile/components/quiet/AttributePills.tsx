import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

export interface AttributePill {
  key: string;
  label: string;
  /** A softer accent fill, for membership worth telling apart (Foundations). */
  emphasized?: boolean;
}

/** Compact attributes. With `max`, the rest collapse into "+N". With
 * `onPressPill`, each pill is tappable and gets its `key` (a collection's id,
 * say); without it they are read-only labels. */
export function AttributePills({
  pills,
  max,
  onPressPill,
}: {
  pills: AttributePill[];
  max?: number;
  onPressPill?: (key: string) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  if (pills.length === 0) return null;
  const shown = max === undefined ? pills : pills.slice(0, max);
  const hidden = pills.length - shown.length;
  return (
    <View
      style={styles.row}
      // Read-only pills read as one phrase; tappable ones are each a button.
      accessible={!onPressPill}
      accessibilityLabel={
        onPressPill ? undefined : pills.map((p) => p.label).join(', ')
      }
    >
      {shown.map((p) =>
        onPressPill ? (
          <Pressable
            key={p.key}
            onPress={() => onPressPill(p.key)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={p.label}
            accessibilityHint="Opens it"
            style={({ pressed }) => [
              styles.pill,
              p.emphasized && styles.emphasized,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={styles.text} numberOfLines={1}>
              {p.label}
            </Text>
          </Pressable>
        ) : (
          <View
            key={p.key}
            style={[styles.pill, p.emphasized && styles.emphasized]}
          >
            <Text style={styles.text} numberOfLines={1}>
              {p.label}
            </Text>
          </View>
        ),
      )}
      {hidden > 0 && (
        <View style={styles.pill}>
          <Text style={styles.text}>+{hidden}</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
    pill: {
      minHeight: 24,
      justifyContent: 'center',
      paddingHorizontal: space[2],
      borderRadius: radius.pill,
      backgroundColor: q.surface,
      maxWidth: '100%',
    },
    emphasized: { backgroundColor: q.accentSoft },
    text: { ...type('meta'), color: q.text },
  });
