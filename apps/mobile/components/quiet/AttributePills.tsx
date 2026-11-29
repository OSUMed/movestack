import { StyleSheet, Text, View } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

export interface AttributePill {
  key: string;
  label: string;
  /** A softer accent fill, for membership worth telling apart (Foundations). */
  emphasized?: boolean;
}

/** Compact, read-only attributes. With `max`, the rest collapse into "+N". */
export function AttributePills({
  pills,
  max,
}: {
  pills: AttributePill[];
  max?: number;
}) {
  const styles = useQuietStyles(makeStyles);
  if (pills.length === 0) return null;
  const shown = max === undefined ? pills : pills.slice(0, max);
  const hidden = pills.length - shown.length;
  return (
    <View
      style={styles.row}
      accessibilityLabel={pills.map((p) => p.label).join(', ')}
      accessible
    >
      {shown.map((p) => (
        <View
          key={p.key}
          style={[styles.pill, p.emphasized && styles.emphasized]}
        >
          <Text style={styles.text} numberOfLines={1}>
            {p.label}
          </Text>
        </View>
      ))}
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
