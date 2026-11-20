import { create } from 'zustand';
import { DEFAULT_THEME_ID, getTheme } from '@/themes/registry';

const THEME_KEY = 'movestack:theme';

function readThemeId(): string {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  try {
    return window.localStorage.getItem(THEME_KEY) || DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

function writeThemeId(id: string) {
  try {
    window.localStorage.setItem(THEME_KEY, id);
  } catch {
    // Private browsing / blocked storage - the choice just won't persist.
  }
}

/** Sets the `data-theme` attribute that every theme's CSS override block
 * in globals.css targets - the actual re-skin is just this one attribute
 * swap, instant and flash-free (same mechanism next-themes already uses
 * for `.dark`, just a second, independent attribute). */
function applyThemeAttribute(id: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', id);
  }
}

interface ThemeState {
  /** The active theme's id - persisted to localStorage (a per-device UI
   * preference, not server state), independent of next-themes' own
   * light/dark mode. */
  themeId: string;
  setTheme: (id: string) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  themeId: readThemeId(),
  setTheme: (id) => {
    writeThemeId(id);
    applyThemeAttribute(id);
    set({ themeId: id });
  },
}));

/** For call sites that aren't React components (e.g. celebrate.ts), which
 * need the active theme's literal color values, not just the id. */
export function getActiveTheme() {
  return getTheme(useThemeStore.getState().themeId);
}
