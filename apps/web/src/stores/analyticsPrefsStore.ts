import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SpotlightSelection } from '@/lib/spotlight';

/**
 * Analytics preferences kept in this browser, separately for each signed-in
 * account (as the mobile app keeps them on the device): the Spotlight and
 * the custom collection order. Client-only UI state - no server data here.
 */
interface AnalyticsPrefsState {
  spotlight: Record<string, SpotlightSelection>;
  collectionOrder: Record<string, string[]>;
  setSpotlight: (user: string, selection: SpotlightSelection) => void;
  setCollectionOrder: (user: string, order: string[]) => void;
}

export const useAnalyticsPrefsStore = create<AnalyticsPrefsState>()(
  persist(
    (set) => ({
      spotlight: {},
      collectionOrder: {},
      setSpotlight: (user, selection) =>
        set((s) => ({ spotlight: { ...s.spotlight, [user]: selection } })),
      setCollectionOrder: (user, order) =>
        set((s) => ({
          collectionOrder: { ...s.collectionOrder, [user]: order },
        })),
    }),
    { name: 'movekeep:analytics-preferences' },
  ),
);
