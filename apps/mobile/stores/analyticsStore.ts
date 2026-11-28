import AsyncStorage from '@react-native-async-storage/async-storage';
import { persist, createJSONStorage } from 'zustand/middleware';
import { create } from 'zustand';
import {
  DEFAULT_ANALYTICS_SORT,
  type AnalyticsDays,
  type PaceFilter,
} from '@/lib/library';

/**
 * Analytics' working context - period, search, filters, sort - kept outside
 * the screen so it is exactly as you left it after opening an exercise or
 * switching tabs. In memory only; a fresh launch starts at the defaults
 * (14 days, everything, most attention first).
 *
 * Whether the Progress view shows Spotlight or everything isn't kept here:
 * it defaults from whether anything is spotlighted (see useSpotlight) each
 * time the screen opens, with the "View all" / "Spotlight" pill overriding
 * that default only for the current visit.
 */
interface AnalyticsState {
  days: AnalyticsDays;
  includeSleeping: boolean;
  hideNoTarget: boolean;
  collectionOrder: string[];
  pace: PaceFilter;
  sort: string;
  search: string;
  collectionId: string | null;
  set: (patch: Partial<Omit<AnalyticsState, 'set'>>) => void;
}

export const useAnalyticsStore = create<AnalyticsState>()(
  persist(
    (set) => ({
      days: 14,
      includeSleeping: false,
      hideNoTarget: false,
      collectionOrder: [],
      pace: 'all',
      sort: DEFAULT_ANALYTICS_SORT,
      search: '',
      collectionId: null,
      set: (patch) => set(patch),
    }),
    {
      name: 'movestack-analytics-preferences',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        hideNoTarget: s.hideNoTarget,
        collectionOrder: s.collectionOrder,
      }),
    },
  ),
);
