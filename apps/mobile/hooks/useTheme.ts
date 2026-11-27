import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useThemeStore } from '@/stores/themeStore';
import { getTheme } from '@/theme/registry';
import { buildTokens, type ThemeTokens } from '@/theme/tokens';

export function useTheme() {
  const themeId = useThemeStore((s) => s.themeId);
  const mode = useThemeStore((s) => s.mode);
  const systemScheme = useColorScheme();
  const dark =
    mode === 'dark' || (mode === 'system' && systemScheme === 'dark');

  return useMemo(() => {
    const theme = getTheme(themeId);
    return { theme, dark, colors: buildTokens(theme, dark) };
  }, [themeId, dark]);
}

/** Styles that depend on the active theme. `factory` should return
 * `StyleSheet.create(...)` and be defined at module level, so styles
 * rebuild only when the theme changes. */
export function useThemedStyles<T>(factory: (colors: ThemeTokens) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
