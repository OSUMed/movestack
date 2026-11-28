import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { useThemeStore } from '@/stores/themeStore';
import {
  functionalPalette,
  gutterFor,
  quietPalette,
  type QuietContext,
  type QuietPalette,
} from '@/theme/quietJoy';
import { useTheme } from './useTheme';

const QuietContextCtx = createContext<QuietContext>('immersive');

/**
 * Declares a subtree's color context (see QuietContext in theme/quietJoy).
 * Wraps a screen's root once; every `useQuiet`/`useQuietStyles` call inside
 * it - its own and every shared component's - resolves against it with no
 * further plumbing. Defaults to `immersive`, so nothing has to opt in.
 */
export function QuietSurface({
  context,
  children,
}: {
  context: QuietContext;
  children: ReactNode;
}) {
  return (
    <QuietContextCtx.Provider value={context}>
      {children}
    </QuietContextCtx.Provider>
  );
}

/** The Quiet Joy palette for the active theme and color context, plus the
 * screen gutter. */
export function useQuiet() {
  const { theme, colors } = useTheme();
  const mode = useThemeStore((s) => s.mode);
  const context = useContext(QuietContextCtx);
  const { width } = useWindowDimensions();
  const { palette, dark } = useMemo(
    () => quietPalette(theme.id, mode, colors),
    [theme.id, mode, colors],
  );
  const q = useMemo(
    () =>
      context === 'functional' ? functionalPalette(palette, dark) : palette,
    [context, palette, dark],
  );
  return { q, dark, gutter: gutterFor(width), width };
}

/** Like useThemedStyles, for the Quiet Joy palette. `factory` should be
 * defined at module level so styles rebuild only when the theme changes. */
export function useQuietStyles<T>(factory: (q: QuietPalette) => T): T {
  const { q } = useQuiet();
  return useMemo(() => factory(q), [q, factory]);
}
