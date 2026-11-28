import type { DayStatus } from '@/lib/types';

/** How "awake" the screen looks for each state: dormant, on, or resting. */
export const AWAKE: Record<DayStatus, number> = {
  not_started: 0,
  active: 1,
  completed: 0.4,
};
/** The start slider's success state stays on screen this long after it
 * commits. */
export const CELEBRATION_MS = 1500;
/** The night slider lingers through its convergence and shimmer before the
 * completed-day state takes over. */
export const CLOSING_MS = 3000;
/** The slider folds away over this long once the closing note is due. */
export const FOLD_MS = 520;
/** How long the active layout is held after the night slider commits: the
 * tally ring, check pulses and the slider's fold all play before the screen
 * settles into the ended layout. */
export const LAYOUT_HOLD_MS = CLOSING_MS + FOLD_MS;
/** After the ended layout appears (and the list has scrolled up), the week
 * reflection waits this long, then plays. */
export const REFLECTION_MS = 700;
