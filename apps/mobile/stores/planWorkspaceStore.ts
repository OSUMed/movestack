import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SplitName } from '@/lib/planWorkspace';

/** How the Plan workspace divides its space between browsing and the
 * board - a per-device layout preference, kept across launches. */
interface PlanWorkspaceState {
  split: SplitName;
  setSplit: (split: SplitName) => void;
}

export const usePlanWorkspaceStore = create<PlanWorkspaceState>()(
  persist(
    (set) => ({
      split: 'balanced',
      setSplit: (split) => set({ split }),
    }),
    {
      name: 'movestack:plan-workspace',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
