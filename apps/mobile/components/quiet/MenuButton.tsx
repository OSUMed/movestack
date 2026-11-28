import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';
import { useQuiet } from '@/hooks/useQuiet';
import { layout } from '@/theme/quietJoy';

/** Opens the menu of every screen. On every tab, so nothing is ever out
 * of reach, even with the tab bar turned off. */
export function MenuButton() {
  const router = useRouter();
  const { q } = useQuiet();
  return (
    <Pressable
      onPress={() => router.push('/menu')}
      accessibilityRole="button"
      accessibilityLabel="Menu"
      hitSlop={4}
      style={({ pressed }) => ({
        width: layout.hitTarget,
        height: layout.hitTarget,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <SymbolView
        name={{ ios: 'line.3.horizontal', android: 'menu', web: 'menu' }}
        size={22}
        tintColor={q.secondary}
      />
    </Pressable>
  );
}
