import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { coastalNight } from '@/theme/coastalNight';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/settings` keeps a back button present.
  anchor: '(tabs)',
};

export default function RootLayout() {
  // One QueryClient per app session, created once - same pattern as
  // apps/web/src/app/providers.tsx.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Render Free sleeps when idle; retry with backoff while it wakes.
            retry: 3,
            retryDelay: (attempt) => Math.min(2_000 * 2 ** attempt, 15_000),
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="settings"
          options={{
            presentation: 'modal',
            title: 'Settings',
            headerStyle: { backgroundColor: coastalNight.colors.structure },
            headerTintColor: coastalNight.colors.base,
          }}
        />
      </Stack>
    </QueryClientProvider>
  );
}
