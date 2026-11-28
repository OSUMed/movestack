import { Dimensions } from 'react-native';
import { create } from 'zustand';
import {
  eveningConfetti,
  morningConfetti,
  resolveStyle,
  type ConfettiPiece,
  type Origin,
  type StyleId,
  type Tone,
} from '@/components/day/celebrationMath';
import { useThemeStore } from '@/stores/themeStore';

export interface CelebrationEvent {
  id: number;
  tone: Tone;
  style: StyleId;
  origin: Origin;
  pieces: ConfettiPiece[];
}

interface CelebrationState {
  event: CelebrationEvent | null;
  celebrate: (input: {
    tone: Tone;
    origin: Origin;
    /** Forces a specific style (the Lab uses this); otherwise the saved
     * choice applies, with 'auto' following the season. */
    style?: StyleId;
  }) => void;
  clear: (id: number) => void;
}

let counter = 0;

/** Any screen can trigger a celebration; <CelebrationHost /> in the root
 * layout draws it above everything, headers and tab bar included. The
 * pieces are scattered here, in the event handler, so each celebration is
 * a little different without randomness during render. */
export const useCelebrationStore = create<CelebrationState>((set) => ({
  event: null,
  celebrate: ({ tone, origin, style }) => {
    const { width, height } = Dimensions.get('window');
    const resolved =
      style ??
      resolveStyle(useThemeStore.getState().celebrationStyle, new Date());
    const field = { width, height, origin, style: resolved };
    set({
      event: {
        id: ++counter,
        tone,
        style: resolved,
        origin,
        pieces:
          tone === 'morning' ? morningConfetti(field) : eveningConfetti(field),
      },
    });
  },
  clear: (id) => set((s) => (s.event?.id === id ? { event: null } : s)),
}));
