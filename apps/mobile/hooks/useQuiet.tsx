import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  gutterFor,
  quietPalette,
  type QuietContext,
  type QuietPalette,
} from '@/theme/quietJoy';
import { useTheme } from './useTheme';

const QuietContextCtx = createContext({
  context: 'functional' as QuietContext,
  tinted: false,
});

export function QuietSurface({
  context,
  tinted = false,
  children,
}: {
  context: QuietContext;
  tinted?: boolean;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ context, tinted }), [context, tinted]);
  return (
    <QuietContextCtx.Provider value={value}>
      {children}
    </QuietContextCtx.Provider>
  );
}

export function useQuiet() {
  const { theme, colors, dark } = useTheme();
  const { context, tinted } = useContext(QuietContextCtx);
  const { width } = useWindowDimensions();
  const { palette: q, navigation } = useMemo(
    () => quietPalette(theme.id, dark, colors, context, tinted),
    [theme.id, dark, colors, context, tinted],
  );
  return { q, navigation, dark, gutter: gutterFor(width), width };
}

/** Like useThemedStyles, for the Quiet Joy palette. `factory` should be
 * defined at module level so styles rebuild only when the theme changes. */
export function useQuietStyles<T>(factory: (q: QuietPalette) => T): T {
  const { q } = useQuiet();
  return useMemo(() => factory(q), [q, factory]);
}
