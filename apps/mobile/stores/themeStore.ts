import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_THEME_ID } from '@/theme/registry';

export type ColorMode = 'system' | 'light' | 'dark';

/** Theme and light/dark choice - a per-device UI preference, persisted
 * like apps/web/src/stores/themeStore.ts does with localStorage. */
interface ThemeState {
  themeId: string;
  mode: ColorMode;
  setTheme: (id: string) => void;
  setMode: (mode: ColorMode) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: DEFAULT_THEME_ID,
      mode: 'system',
      setTheme: (themeId) => set({ themeId }),
      setMode: (mode) => set({ mode }),
    }),
    { name: 'movestack:theme', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
