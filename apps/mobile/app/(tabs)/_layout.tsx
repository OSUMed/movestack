import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable } from 'react-native';
import { coastalNight } from '@/theme/coastalNight';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: coastalNight.colors.structure },
        headerTintColor: coastalNight.colors.base,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: coastalNight.colors.primary,
        tabBarInactiveTintColor: 'rgba(248,245,239,0.55)',
        tabBarStyle: {
          backgroundColor: coastalNight.colors.structure,
          borderTopColor: 'rgba(255,255,255,0.08)',
        },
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
                  tintColor={coastalNight.colors.base}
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
          title: 'Today',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'sun.max.fill',
                android: 'wb_sunny',
                web: 'wb_sunny',
              }}
              tintColor={color}
              size={26}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="exercises"
        options={{
          title: 'Exercises',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'figure.strengthtraining.traditional',
                android: 'fitness_center',
                web: 'fitness_center',
              }}
              tintColor={color}
              size={26}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Focus',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'scope',
                android: 'center_focus_strong',
                web: 'center_focus_strong',
              }}
              tintColor={color}
              size={26}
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
              size={26}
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
              size={26}
            />
          ),
        }}
      />
    </Tabs>
  );
}
