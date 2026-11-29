import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFoundationsOverview } from '@/hooks/useFoundations';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  coverageLine,
  type FoundationCoverage as Coverage,
} from '@/lib/foundations';
import { layout, space, type, type QuietPalette } from '@/theme/quietJoy';

/** Analytics' entry to Foundation coverage: one row, like "Individual
 * exercises", that opens the list. Renders nothing until installed. */
export function FoundationsRow({ onPress }: { onPress: () => void }) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const data = useFoundationsOverview().data;
  if (!data?.installed) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Foundations, ${data.covered} of ${data.total} covered this week`}
      style={({ pressed }) => [
        styles.navRow,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <Text style={styles.navLabel}>Foundations</Text>
      <View style={styles.navRight}>
        <Text style={styles.navCount}>
          {data.covered} of {data.total}
        </Text>
        <SymbolView
          name={{
            ios: 'chevron.right',
            android: 'chevron_right',
            web: 'chevron_right',
          }}
          size={14}
          tintColor={q.secondary}
        />
      </View>
    </Pressable>
  );
}

export function CoverageRow({
  c,
  today,
  onPress,
}: {
  c: Coverage;
  today: string;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const line = coverageLine(c, today);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${line}`}
      accessibilityHint="Opens this collection's exercises"
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <SymbolView
        name={
          c.covered
            ? {
                ios: 'checkmark.circle.fill',
                android: 'check_circle',
                web: 'check_circle',
              }
            : {
                ios: 'circle',
                android: 'radio_button_unchecked',
                web: 'radio_button_unchecked',
              }
        }
        size={18}
        tintColor={c.covered ? q.strongAccent : q.secondary}
      />
      <View style={{ flex: 1, gap: space[1] }}>
        <Text style={styles.name} numberOfLines={1}>
          {c.name}
        </Text>
        <Text style={styles.meta}>{line}</Text>
      </View>
      <SymbolView
        name={{
          ios: 'chevron.right',
          android: 'chevron_right',
          web: 'chevron_right',
        }}
        size={14}
        tintColor={q.secondary}
      />
    </Pressable>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
      marginBottom: space[3],
    },
    navLabel: { ...type('title'), color: q.text },
    navRight: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
    },
    navCount: {
      ...type('body'),
      color: q.secondary,
      fontVariant: ['tabular-nums'],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: space[2],
    },
    name: { ...type('title'), color: q.text, flexShrink: 1 },
    meta: { ...type('meta'), color: q.secondary },
  });
