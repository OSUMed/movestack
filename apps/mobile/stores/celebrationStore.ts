import { Dimensions } from 'react-native';
import { create } from 'zustand';
import {
  EVENING_HEADLINES,
  MORNING_HEADLINES,
  eveningParticles,
  morningParticles,
  pick,
  type BurstParticle,
  type DriftParticle,
  type Origin,
  type Tone,
} from '@/components/day/celebrationMath';

// Palette sizes the overlay builds in Celebration.tsx (it owns the colors).
export const MORNING_PALETTE_SIZE = 6;
export const EVENING_PALETTE_SIZE = 5;

// How big the morning burst is. Turn these down for calmer, up for bolder.
const MORNING_PIECES = 34;
const MORNING_REACH = 0.46; // fraction of the screen diagonal

interface Base {
  id: number;
  origin: Origin;
  headline: string;
  /** Optional second line, e.g. the real weekly-progress summary at night. */
  detail?: string;
}
export type CelebrationEvent =
  | (Base & { tone: 'morning'; particles: BurstParticle[] })
  | (Base & { tone: 'evening'; particles: DriftParticle[] });

interface CelebrationState {
  event: CelebrationEvent | null;
  celebrate: (input: {
    tone: Tone;
    origin: Origin;
    /** Overrides the random headline, e.g. to match what actually happened. */
    headline?: string;
    detail?: string;
  }) => void;
  clear: (id: number) => void;
}

let counter = 0;

/** Any screen can trigger a celebration; <CelebrationHost /> in the root
 * layout draws it above everything, headers and tab bar included. The
 * particles and headline are chosen here, in the event handler, so each
 * celebration is a little different without randomness during render. */
export const useCelebrationStore = create<CelebrationState>((set) => ({
  event: null,
  celebrate: ({ tone, origin, headline, detail }) => {
    const { width, height } = Dimensions.get('window');
    const id = ++counter;
    set({
      event:
        tone === 'morning'
          ? {
              id,
              tone,
              origin,
              detail,
              headline: headline ?? pick(MORNING_HEADLINES),
              particles: morningParticles(
                MORNING_PIECES,
                Math.hypot(width, height) * MORNING_REACH,
                MORNING_PALETTE_SIZE,
              ),
            }
          : {
              id,
              tone,
              origin,
              detail,
              headline: headline ?? pick(EVENING_HEADLINES),
              particles: eveningParticles(40, width, EVENING_PALETTE_SIZE),
            },
    });
  },
  clear: (id) => set((s) => (s.event?.id === id ? { event: null } : s)),
}));
