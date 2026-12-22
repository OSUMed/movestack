import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MenuButton } from '@/components/quiet/MenuButton';
import { useQuiet } from '@/hooks/useQuiet';
import { tabOrder } from '@/lib/navigation';
import { useNavStore } from '@/stores/navStore';
import { layout, stroke, type } from '@/theme/quietJoy';

// Screens that draw their own heading on the canvas.
const OWN_HEADER = new Set([
  'index',
  'exercises',
  'edit-exercises',
  'collections',
  'focus',
  'plan',
  'analytics',
]);

/**
 * The tab bar shows the shortcuts chosen in Settings (up to five, in that
 * order) and hides itself entirely when there are none. Every screen stays
 * a tab route, so the menu can always reach it.
 */
export default function TabLayout() {
  const { q, navigation } = useQuiet();
  const insets = useSafeAreaInsets();
  const shortcuts = useNavStore((s) => s.shortcuts);

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitleStyle: { fontWeight: '700' },
        // Quiet Joy tab bar: 60 above the safe inset, surface with a hairline
        // on top; the active tab is strongAccent at weight 600.
        tabBarStyle:
          shortcuts.length === 0
            ? { display: 'none' }
            : {
                height: layout.tabHeight + insets.bottom,
                backgroundColor: navigation.surface,
                borderTopColor: navigation.divider,
                borderTopWidth: stroke.divider,
              },
        tabBarActiveTintColor: navigation.active,
        tabBarInactiveTintColor: navigation.inactive,
        tabBarLabel: ({ focused, color, children }) => (
          <Text
            style={[
              type('tab'),
              focused && { fontFamily: 'Inter_600SemiBold' },
              { color },
            ]}
            numberOfLines={1}
          >
            {children}
          </Text>
        ),
        headerLeft: () => <MenuButton />,
        headerRight: () => (
          <Link href="/settings" asChild>
            <Pressable
              style={{ marginRight: 16 }}
              accessibilityLabel="Settings"
            >
              {({ pressed }) => (
                <SymbolView
                  name={{
                    ios: 'gearshape',
                    android: 'settings',
                    web: 'settings',
                  }}
                  size={22}
                  tintColor={q.secondary}
                  style={{ opacity: pressed ? 0.5 : 1 }}
                />
              )}
            </Pressable>
          </Link>
        ),
      }}
    >
      {tabOrder(shortcuts).map((d) => (
        <Tabs.Screen
          key={d.route}
          name={d.route}
          options={{
            title: 'tab' in d ? d.tab : d.label,
            headerShown: !OWN_HEADER.has(d.route),
            // The Settings tab needn't link to itself.
            ...(d.route === 'settings-tab' ? { headerRight: () => null } : {}),
            // Not a shortcut: off the bar, still reachable from the menu.
            // (`href: null` would hide the route itself: Expo Router 58 then
            // redirects away from it and renders nothing with no tabs left.)
            tabBarItemStyle: shortcuts.includes(d.id)
              ? { gap: 4 }
              : { display: 'none' },
            // Otherwise VoiceOver reads the SF Symbol names before the label.
            tabBarAccessibilityLabel: 'tab' in d ? d.tab : d.label,
            tabBarIcon: ({ color }) => (
              <SymbolView name={d.icon} tintColor={color} size={24} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
