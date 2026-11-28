import { useRouter, type Href } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { DESTINATIONS } from '@/lib/navigation';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const MORE: { label: string; path: Href; icon: SymbolViewProps['name'] }[] = [
  {
    label: 'Practice',
    path: '/practice',
    icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: { ios: 'gearshape', android: 'settings', web: 'settings' },
  },
];

/** Every screen, always: the menu works whether or not a screen has a tab
 * bar shortcut, so the bar can be trimmed or turned off freely. */
export default function MenuScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();

  function go(path: Href) {
    router.back();
    router.navigate(path);
  }

  const row = (label: string, path: Href, icon: SymbolViewProps['name']) => (
    <Pressable
      key={label}
      onPress={() => go(path)}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <SymbolView name={icon} size={20} tintColor={q.secondary} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingBottom: space[8],
      }}
    >
      <View style={styles.head}>
        <Text style={styles.title}>Menu</Text>
        <QuietButton
          label="Done"
          variant="text"
          onPress={() => router.back()}
        />
      </View>
      {DESTINATIONS.map((d) => row(d.label, d.path as Href, d.icon))}
      <View style={styles.gap} />
      {MORE.map((m) => row(m.label, m.path, m.icon))}
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: space[4],
      paddingBottom: space[3],
    },
    title: { ...type('section'), color: q.text },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[4],
      minHeight: layout.hitTarget + space[3],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    label: { ...type('title'), color: q.text },
    gap: { height: space[6] },
  });
