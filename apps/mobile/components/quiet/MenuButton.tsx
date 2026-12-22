import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';
import { useQuiet } from '@/hooks/useQuiet';
import { menuNeeded } from '@/lib/navigation';
import { useNavStore } from '@/stores/navStore';
import { layout } from '@/theme/quietJoy';

/** Opens the menu of every screen. Hidden while the tab bar holds the
 * default shortcuts; it appears as soon as one of them is off the bar (or the
 * bar is turned off), so no screen is ever out of reach. */
export function MenuButton() {
  const router = useRouter();
  const { q } = useQuiet();
  const needed = useNavStore((s) => menuNeeded(s.shortcuts));
  if (!needed) return null;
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
