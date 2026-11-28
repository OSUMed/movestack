import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useThemeStore } from '@/stores/themeStore';
import { gutterFor, quietPalette, type QuietPalette } from '@/theme/quietJoy';
import { useTheme } from './useTheme';

/** The Quiet Joy palette for the active theme, plus the screen gutter. */
export function useQuiet() {
  const { theme, colors } = useTheme();
  const mode = useThemeStore((s) => s.mode);
  const { width } = useWindowDimensions();
  const { palette, dark } = useMemo(
    () => quietPalette(theme.id, mode, colors),
    [theme.id, mode, colors],
  );
  return { q: palette, dark, gutter: gutterFor(width), width };
}

/** Like useThemedStyles, for the Quiet Joy palette. `factory` should be
 * defined at module level so styles rebuild only when the theme changes. */
export function useQuietStyles<T>(factory: (q: QuietPalette) => T): T {
  const { q } = useQuiet();
  return useMemo(() => factory(q), [q, factory]);
}
