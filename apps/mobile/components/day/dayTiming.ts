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
/** The night slider lingers through its slower celebration before the
 * completed-day state takes over. */
export const CLOSING_MS = 2800;
/** After the night slider commits, the tally ring and card stamps play first;
 * the week reflection waits for them, then arrives as the quiet payoff. */
export const REFLECTION_MS = 2000;
