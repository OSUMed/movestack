import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { CelebrationHost } from '@/components/day/Celebration';
import { ContextMenuHost } from '@/components/quiet/ContextMenu';
import { ConfirmHost } from '@/components/quiet/ConfirmSheet';
import { UndoToastHost } from '@/components/quiet/UndoToast';
import { useQuiet } from '@/hooks/useQuiet';
import { useTheme } from '@/hooks/useTheme';
import { supabase } from '@/lib/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import { FONT_FILES } from '@/theme/fonts';
import { useThemeStore } from '@/stores/themeStore';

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

  const session = useAuthStore((s) => s.session);
  const loading = useAuthStore((s) => s.loading);
  const setSession = useAuthStore((s) => s.setSession);
  const setLoading = useAuthStore((s) => s.setLoading);
  const { colors, dark } = useTheme();
  // iOS takes the status bar style from each native screen
  // (UIViewControllerBasedStatusBarAppearance), and every screen sits on the
  // Quiet Joy canvas, so the canvas decides: light text on dark palettes.
  const { dark: canvasDark, q } = useQuiet();
  // Lora and Inter ship inside the app; wait for them so no screen flashes
  // in a system font first. A load error falls through to system fonts
  // rather than blocking the app.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);

  // The saved theme loads from AsyncStorage asynchronously; wait for it so
  // the app doesn't flash the default theme first.
  const themeReady = useSyncExternalStore(
    (onChange) => useThemeStore.persist.onFinishHydration(onChange),
    () => useThemeStore.persist.hasHydrated(),
    () => false,
  );

  // Same session sync as apps/web/src/app/providers.tsx.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') queryClient.clear();
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, [setSession, setLoading, queryClient]);

  // Native apps have no window focus event. Tie TanStack Query's "focus" to
  // the app coming to the foreground, so the day and practice data refetch
  // then - which is what keeps phone and web in step.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => sub.remove();
  }, []);

  // React Navigation paints headers, the tab bar, and screen backgrounds
  // from this; `card` is its header/tab bar color.
  const navigationTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: q.strongAccent,
        background: q.background,
        card: q.elevated,
        text: q.text,
        border: q.divider,
      },
    };
  }, [q, dark]);

  if (loading || !themeReady || !(fontsLoaded || fontError)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator color={colors.foreground} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          {/* Signed in, the dark header sits under the status bar. */}
          <StatusBar style={canvasDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              statusBarStyle: canvasDark ? 'light' : 'dark',
              // Back buttons are icon-only ('minimal'); this is the name
              // VoiceOver reads, instead of the "(tabs)" group's route name.
              headerBackTitle: 'Back',
            }}
          >
            <Stack.Protected guard={!!session}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="past-practice"
                options={{ title: '', headerBackButtonDisplayMode: 'minimal' }}
              />
              <Stack.Screen
                name="settings"
                options={{
                  title: 'Settings',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="practice"
                options={{
                  title: 'Practice',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="focus-instructions"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.65, 0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 24,
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="exercise-preview"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.65, 0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 24,
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="workout-preview"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.65, 0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 24,
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="focus-video"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.65, 0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 24,
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="quick-tour"
                options={{ presentation: 'modal', headerShown: false }}
              />
              <Stack.Screen
                name="menu"
                options={{ presentation: 'modal', headerShown: false }}
              />
              <Stack.Screen
                name="quick-add"
                options={{ presentation: 'modal', headerShown: false }}
              />
              <Stack.Screen
                name="exercise-edit"
                options={{ presentation: 'modal', headerShown: false }}
              />
              <Stack.Screen
                name="collections/[id]"
                options={{
                  title: 'Collection',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="analytics/exercises"
                options={{
                  title: '',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="analytics/foundations"
                options={{
                  title: 'Foundations',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="exercises/[id]"
                options={{
                  title: 'Exercise',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={!session}>
              <Stack.Screen name="login" options={{ headerShown: false }} />
            </Stack.Protected>
          </Stack>
          {/* Above the navigator, so celebrations cross headers and tab bar. */}
          <CelebrationHost />
          {session && <UndoToastHost />}
          <ContextMenuHost />
          <ConfirmHost />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
