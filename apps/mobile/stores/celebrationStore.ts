import { Dimensions } from 'react-native';
import { create } from 'zustand';
import {
  eveningConfetti,
  morningConfetti,
  type ConfettiPiece,
  type Origin,
  type Tone,
} from '@/components/day/celebrationMath';

// Palette sizes the overlay builds in Celebration.tsx (it owns the colors).
export const MORNING_PALETTE_SIZE = 6;
export const EVENING_PALETTE_SIZE = 5;

export interface CelebrationEvent {
  id: number;
  tone: Tone;
  origin: Origin;
  pieces: ConfettiPiece[];
}

interface CelebrationState {
  event: CelebrationEvent | null;
  celebrate: (input: { tone: Tone; origin: Origin }) => void;
  clear: (id: number) => void;
}

let counter = 0;

/** Any screen can trigger a celebration; <CelebrationHost /> in the root
 * layout draws it above everything, headers and tab bar included. The
 * pieces are scattered here, in the event handler, so each celebration is
 * a little different without randomness during render. */
export const useCelebrationStore = create<CelebrationState>((set) => ({
  event: null,
  celebrate: ({ tone, origin }) => {
    const { width, height } = Dimensions.get('window');
    const field = {
      width,
      height,
      origin,
      paletteSize:
        tone === 'morning' ? MORNING_PALETTE_SIZE : EVENING_PALETTE_SIZE,
    };
    set({
      event: {
        id: ++counter,
        tone,
        origin,
        pieces:
          tone === 'morning' ? morningConfetti(field) : eveningConfetti(field),
      },
    });
  },
  clear: (id) => set((s) => (s.event?.id === id ? { event: null } : s)),
}));
