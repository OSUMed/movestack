import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StyleChoice } from '@/components/day/celebrationMath';
import {
  DEFAULT_START_DAY_HAPTIC_LEVEL,
  type StartDayHapticLevel,
} from '@/lib/startDayHaptics';
import { DEFAULT_THEME_ID } from '@/theme/registry';

export type ColorMode = 'system' | 'light' | 'dark';

/** Theme, light/dark, and celebration style - per-device UI preferences,
 * persisted like apps/web/src/stores/themeStore.ts does with localStorage. */
interface ThemeState {
  themeId: string;
  mode: ColorMode;
  /** What falls when the day starts or ends: by default, whatever suits the
   * active theme (leaves for Autumn Cafe, bubbles for Coastal Night...). */
  celebrationStyle: StyleChoice;
  startDayHapticLevel: StartDayHapticLevel;
  setTheme: (id: string) => void;
  setMode: (mode: ColorMode) => void;
  setCelebrationStyle: (style: StyleChoice) => void;
  setStartDayHapticLevel: (level: StartDayHapticLevel) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: DEFAULT_THEME_ID,
      mode: 'system',
      celebrationStyle: 'theme',
      startDayHapticLevel: DEFAULT_START_DAY_HAPTIC_LEVEL,
      setTheme: (themeId) => set({ themeId }),
      setMode: (mode) => set({ mode }),
      setCelebrationStyle: (celebrationStyle) => set({ celebrationStyle }),
      setStartDayHapticLevel: (startDayHapticLevel) =>
        set({ startDayHapticLevel }),
    }),
    {
      name: 'movestack:theme',
      storage: createJSONStorage(() => AsyncStorage),
      // v1 renamed the old 'auto' celebration choice to 'theme'/'seasonal'.
      version: 1,
      migrate: (persisted) => {
        const state = persisted as Partial<ThemeState>;
        if ((state.celebrationStyle as string) === 'auto') {
          state.celebrationStyle = 'theme';
        }
        return state as ThemeState;
      },
    },
  ),
);
