import { StyleSheet, Text, View } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/** A Lora section title with an optional meta on the trailing edge, 16 above
 * what follows. The meta drops below the title when there isn't room (narrow
 * screens, large text). No badge, no card. */
export function SectionHeader({
  title,
  meta,
}: {
  title: string;
  meta?: string;
}) {
  const styles = useQuietStyles(makeStyles);
  return (
    <View style={styles.row} accessibilityRole="header">
      <Text style={styles.title}>{title}</Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: space[3],
      rowGap: space[1],
      marginBottom: space[4],
    },
    title: { ...type('section'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
  });
