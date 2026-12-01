import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Whether tutorial videos play with sound. Shared by both tutorials and
 * saved on the device; tutorials start muted until someone turns sound on.
 */
interface TutorialState {
  muted: boolean;
  setMuted: (muted: boolean) => void;
}

export const useTutorialStore = create<TutorialState>()(
  persist(
    (set) => ({
      muted: true,
      setMuted: (muted) => set({ muted }),
    }),
    {
      name: 'movestack:tutorials',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
