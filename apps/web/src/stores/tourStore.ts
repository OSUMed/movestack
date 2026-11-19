import { create } from 'zustand';

const ENABLED_KEY = 'movestack:tour-enabled';

function readEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function writeEnabled(value: boolean) {
  try {
    window.localStorage.setItem(ENABLED_KEY, String(value));
  } catch {
    // Private browsing / blocked storage - the toggle just won't persist.
  }
}

interface TourState {
  /** The Settings-page toggle: whether the tour can be offered/started at
   * all. Persisted to localStorage (a per-device UI preference, not
   * server state). `?tour=1` bypasses this for demos. */
  enabled: boolean;
  /** Whether the tour is currently running. Owned here (not inside
   * ProductTour) so the Starter Guide and Settings can start/reflect it
   * without rendering the tour engine themselves. */
  active: boolean;
  setEnabled: (enabled: boolean) => void;
  start: () => void;
  stop: () => void;
}

export const useTourStore = create<TourState>((set) => ({
  enabled: readEnabled(),
  active: false,
  setEnabled: (enabled) => {
    writeEnabled(enabled);
    set({ enabled });
  },
  start: () => set({ active: true }),
  stop: () => set({ active: false }),
}));
