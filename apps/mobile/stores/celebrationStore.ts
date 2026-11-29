import { Dimensions } from 'react-native';
import { create } from 'zustand';
import {
  eveningConfetti,
  morningConfetti,
  resolveStyle,
  tallyTicks,
  type ConfettiPiece,
  type Origin,
  type StyleId,
  type Tally,
  type Tone,
} from '@/components/day/celebrationMath';
import { useThemeStore } from '@/stores/themeStore';

export interface CelebrationEvent {
  id: number;
  tone: Tone;
  preview?: boolean;
  style: StyleId;
  origin: Origin;
  pieces: ConfettiPiece[];
  /** The night ring: one tick per exercise scheduled today. */
  tally: Tally | null;
  onDone?: () => void;
}

interface CelebrationState {
  event: CelebrationEvent | null;
  /** The event whose slider-anchored parts (ripple, ring, inward sparkles)
   * have been told to fade, because the screen has moved on from the
   * slider. The falling celebration is unaffected. */
  settledId: number | null;
  celebrate: (input: {
    tone: Tone;
    preview?: boolean;
    origin: Origin;
    /** Forces a specific style (for testing); otherwise the saved choice
     * applies: by default the one that suits the active MoveStack theme. */
    style?: StyleId;
    /** Per-exercise "done" flags for today, in list order. Night only. */
    tally?: boolean[];
    /** Runs when this event finishes or is replaced by another. */
    onDone?: () => void;
  }) => void;
  clear: (id: number) => void;
  settle: () => void;
}

let counter = 0;

/** Any screen can trigger a celebration; <CelebrationHost /> in the root
 * layout draws it above everything, headers and tab bar included. The
 * pieces are scattered here, in the event handler, so each celebration is
 * a little different without randomness during render. */
export const useCelebrationStore = create<CelebrationState>((set, get) => ({
  event: null,
  settledId: null,
  celebrate: ({ tone, origin, style, tally, preview, onDone }) => {
    const previous = get().event;
    const { width, height } = Dimensions.get('window');
    const { celebrationStyle, themeId } = useThemeStore.getState();
    const resolved =
      style ?? resolveStyle(celebrationStyle, themeId, new Date());
    const field = { width, height, origin, style: resolved };
    set({
      event: {
        id: ++counter,
        tone,
        preview,
        style: resolved,
        origin,
        pieces:
          tone === 'morning' ? morningConfetti(field) : eveningConfetti(field),
        tally: tone === 'evening' && tally ? tallyTicks(tally) : null,
        onDone,
      },
    });
    previous?.onDone?.();
  },
  clear: (id) => {
    const event = get().event;
    if (event?.id !== id) return;
    set({ event: null });
    event.onDone?.();
  },
  settle: () => set((s) => ({ settledId: s.event?.id ?? null })),
}));
