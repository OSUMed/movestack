import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { layout, space, type, type QuietPalette } from '@/theme/quietJoy';

/** A quiet text action at the end of the list: the day can be ended. Swiping
 * up reveals the slider; tapping does the same, for anyone who can't swipe. */
export function EndHint({ onPress }: { onPress: () => void }) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="End your day"
      style={styles.hint}
    >
      <SymbolView
        name={{ ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }}
        size={16}
        weight="regular"
        tintColor={q.strongAccent}
      />
      <Text style={styles.text}>Swipe up to end your day</Text>
    </Pressable>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    hint: {
      minHeight: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
      // 24 below the last row.
      marginTop: space[6],
      gap: space[1],
    },
    text: { ...type('label'), color: q.strongAccent },
  });
