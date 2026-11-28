import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useQuiet } from '@/hooks/useQuiet';
import { layout, stroke, type } from '@/theme/quietJoy';

export default function TabLayout() {
  const { colors } = useTheme();
  const { q } = useQuiet();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitleStyle: { fontWeight: '700' },
        // Quiet Joy tab bar: 60 above the safe inset, surface with a hairline
        // on top; the active tab is strongAccent at weight 600.
        tabBarStyle: {
          height: layout.tabHeight + insets.bottom,
          backgroundColor: q.surface,
          borderTopColor: q.divider,
          borderTopWidth: stroke.divider,
        },
        tabBarItemStyle: { gap: 4 },
        tabBarActiveTintColor: q.strongAccent,
        tabBarInactiveTintColor: q.secondary,
        tabBarLabel: ({ focused, color, children }) => (
          <Text
            style={[
              type('tab'),
              focused && { fontFamily: 'Inter_600SemiBold' },
              { color },
            ]}
          >
            {children}
          </Text>
        ),
        headerRight: () => (
          <Link href="/settings" asChild>
            <Pressable style={{ marginRight: 16 }}>
              {({ pressed }) => (
                <SymbolView
                  name={{
                    ios: 'gearshape.fill',
                    android: 'settings',
                    web: 'settings',
                  }}
                  size={22}
                  tintColor={colors.chromeForeground}
                  style={{ opacity: pressed ? 0.5 : 1 }}
                />
              )}
            </Pressable>
          </Link>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          // Today draws its own header: date, greeting and the settings button.
          headerShown: false,
          title: 'Today',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'sun.max.fill',
                android: 'wb_sunny',
                web: 'wb_sunny',
              }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="exercises"
        options={{
          // The Library draws its own heading, Add action and segments.
          headerShown: false,
          title: 'Exercises',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'figure.strengthtraining.traditional',
                android: 'fitness_center',
                web: 'fitness_center',
              }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          headerShown: false,
          title: 'Focus',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'scope',
                android: 'center_focus_strong',
                web: 'center_focus_strong',
              }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Plan',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'calendar', android: 'event', web: 'event' }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'chart.bar.fill',
                android: 'bar_chart',
                web: 'bar_chart',
              }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
    </Tabs>
  );
}
