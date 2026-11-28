import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  DEFAULT_SHORTCUTS,
  validShortcuts,
  type DestinationId,
} from '@/lib/navigation';

/** Which screens appear in the bottom tab bar (up to five, or none).
 * Saved on this device, like the web's mobile navigation setting. */
interface NavState {
  shortcuts: DestinationId[];
  setShortcuts: (ids: DestinationId[]) => void;
}

export const useNavStore = create<NavState>()(
  persist(
    (set) => ({
      shortcuts: [...DEFAULT_SHORTCUTS],
      setShortcuts: (ids) => set({ shortcuts: validShortcuts(ids) }),
    }),
    {
      name: 'movestack:bottom-navigation',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ shortcuts: s.shortcuts }),
      merge: (saved, current) => ({
        ...current,
        shortcuts: validShortcuts(
          (saved as { shortcuts?: unknown } | undefined)?.shortcuts,
        ),
      }),
    },
  ),
);
