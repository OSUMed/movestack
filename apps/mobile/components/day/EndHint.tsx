import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

/** A quiet nudge at the bottom of Today that the day can be ended. Swiping
 * up reveals the slider; tapping does the same, for anyone who can't swipe. */
export function EndHint({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="End your day"
      style={styles.hint}
    >
      <SymbolView
        name={{
          ios: 'chevron.compact.up',
          android: 'expand_less',
          web: 'expand_less',
        }}
        size={20}
        tintColor={colors.mutedForeground}
      />
      <Text style={[styles.text, { color: colors.mutedForeground }]}>
        Swipe up to end your day
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { alignItems: 'center', gap: 2, paddingTop: 28, paddingBottom: 12 },
  text: { fontSize: 13 },
});
