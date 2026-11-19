/**
 * Pure, DB-free rules for "is this exercise due today" and "is it on track
 * over 14/28 days". Deliberately simple and centralized here per the brief -
 * no weighting, no scoring, just a lookup table and plain date arithmetic.
 *
 * Every date in/out of this module is a plain `YYYY-MM-DD` string already
 * resolved to the user's local calendar day (the SQL caller does the
 * timezone conversion once, via `AT TIME ZONE`, before these strings exist -
 * see practice.service.ts). That keeps this module's own date math free of
 * timezone concerns: it only ever compares calendar dates as such.
 */

export const FREQUENCIES = [
  'daily',
  'every_other_day',
  'three_per_week',
  'two_per_week',
  'weekly',
  'as_needed',
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export type PracticeStatus =
  'on_track' | 'needs_attention' | 'no_target' | 'not_started';

interface FrequencyConfig {
  /** Expected practice days in a rolling 14-day window, full target. */
  expected14: number;
  /** Expected practice days in a rolling 28-day window, full target. */
  expected28: number;
  /** Calendar days since the last completed day before it's due again. `null` = never auto-due. */
  dueAfterDays: number | null;
}

const FREQUENCY_CONFIG: Record<Frequency, FrequencyConfig> = {
  daily: { expected14: 14, expected28: 28, dueAfterDays: 1 },
  // ~3-4x/week in practice, but its real cadence is 7 completions per 14
  // days, not a rounded weekly count - represented explicitly, per the brief.
  every_other_day: { expected14: 7, expected28: 14, dueAfterDays: 2 },
  three_per_week: { expected14: 6, expected28: 12, dueAfterDays: 2 },
  two_per_week: { expected14: 4, expected28: 8, dueAfterDays: 3 },
  weekly: { expected14: 2, expected28: 4, dueAfterDays: 7 },
  as_needed: { expected14: 0, expected28: 0, dueAfterDays: null },
};

/**
 * Fallback for exercises with no explicit `frequency` chosen yet (imported
 * data, or any exercise created before this feature existed). Maps the
 * existing free-form 0-7 `targetPerWeek` to the nearest of the six fixed
 * frequencies, by distance to each one's typical weekly rate. Never writes
 * this back - it's a read-time fallback only, so existing data is untouched.
 */
export function frequencyFromTargetPerWeek(targetPerWeek: number): Frequency {
  if (targetPerWeek <= 0) return 'as_needed';
  const weeklyRate: Record<Exclude<Frequency, 'as_needed'>, number> = {
    weekly: 1,
    two_per_week: 2,
    three_per_week: 3,
    every_other_day: 3.5,
    daily: 7,
  };
  let best: Frequency = 'weekly';
  let bestDistance = Infinity;
  for (const [frequency, rate] of Object.entries(weeklyRate)) {
    const distance = Math.abs(rate - targetPerWeek);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = frequency as Frequency;
    }
  }
  return best;
}

function daysBetween(laterDate: string, earlierDate: string): number {
  const later = Date.parse(`${laterDate}T00:00:00Z`);
  const earlier = Date.parse(`${earlierDate}T00:00:00Z`);
  return Math.round((later - earlier) / 86_400_000);
}

/** `date` shifted by `delta` calendar days (negative to go back), as a plain
 * YYYY-MM-DD string. Pure date-string arithmetic, no timezone involved -
 * the caller already resolved `date` to the user's local calendar day. */
export function addDays(date: string, delta: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + delta * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * Due Today: whether enough calendar days have passed since the exercise's
 * last completed day. A never-completed exercise with a recurring target is
 * due immediately (there's no "last completed day" to wait out) - this is
 * intentionally independent of whether tracking has started, matching the
 * brief ("a new exercise can still appear as Due Today before tracking
 * starts, but should not be marked as behind").
 */
export function isDueToday(
  frequency: Frequency,
  lastCompletedDate: string | null,
  today: string,
): boolean {
  const dueAfterDays = FREQUENCY_CONFIG[frequency].dueAfterDays;
  if (dueAfterDays === null) return false; // as_needed: never auto-due
  if (!lastCompletedDate) return true; // never completed: due
  return daysBetween(today, lastCompletedDate) >= dueAfterDays;
}

/**
 * Expected practice days for the 14- and 28-day windows, adjusted for the
 * grace period: an exercise tracked for only `n` days can't have fallen
 * behind a target measured over more days than it's existed.
 *
 * One formula covers all three phases the brief describes, because capping
 * elapsed days at 14 (then separately at 28) degrades to exactly each phase:
 *   - elapsed < 14: both targets scale by elapsed/14 and elapsed/28 - "first
 *     14 days, proportional".
 *   - 14 <= elapsed < 28: the 14-day target is already full (capped at 14),
 *     the 28-day target keeps scaling - "full 14-day target, adjusted 28-day".
 *   - elapsed >= 28: both targets are full - "normal rolling windows".
 *
 * Returns `null` for both when there's no meaningful target yet: `as_needed`
 * exercises (no target by design) and exercises with no tracking start date
 * (nothing to measure against - status handles this as "not started", not
 * "needs attention").
 */
export function adherenceTargets(
  frequency: Frequency,
  trackingStartedDate: string | null,
  today: string,
): { expected14: number | null; expected28: number | null } {
  const config = FREQUENCY_CONFIG[frequency];
  if (config.dueAfterDays === null || !trackingStartedDate) {
    return { expected14: null, expected28: null };
  }
  const elapsedDays = daysBetween(today, trackingStartedDate) + 1; // inclusive of today
  return {
    expected14: Math.round(
      (config.expected14 * Math.min(elapsedDays, 14)) / 14,
    ),
    expected28: Math.round(
      (config.expected28 * Math.min(elapsedDays, 28)) / 28,
    ),
  };
}

/**
 * On Track / Needs Attention / No Target / Not Started - kept as a separate,
 * independent signal from Due Today (an exercise can be due today while
 * still on track over 28 days, and vice versa).
 */
export function practiceStatus(
  frequency: Frequency,
  trackingStartedDate: string | null,
  actual: number,
  expected: number | null,
): PracticeStatus {
  if (frequency === 'as_needed') return 'no_target';
  if (!trackingStartedDate) return 'not_started';
  return actual >= (expected ?? 0) ? 'on_track' : 'needs_attention';
}

/**
 * Expected practice count for an arbitrary rolling window of `days` calendar
 * days (not just 14/28), scaled proportionally from the same 14-day config
 * used everywhere else - 7/14/28 all land on exact integers for every
 * frequency since expected28 is always exactly 2x expected14. No
 * new-exercise grace-period ramp-up (see `adherenceTargets` for that);
 * analytics instead flags exercises newer than the comparison window as
 * having insufficient history. `as_needed` has no target: 0.
 */
export function expectedForWindow(frequency: Frequency, days: number): number {
  const config = FREQUENCY_CONFIG[frequency];
  if (config.dueAfterDays === null) return 0;
  return Math.round((config.expected14 * days) / 14);
}

/**
 * One exercise's contribution to a collection's goal-fulfillment score:
 * `min(actual / expected, 1) * 100`, capped so practicing one exercise
 * excessively can't offset neglecting another when averaged. `null` when
 * there's no meaningful target to measure against (as_needed, or expected
 * computes to 0) - callers should exclude nulls from an average rather than
 * treating them as 0%.
 */
export function goalFulfillmentPercent(
  frequency: Frequency,
  actual: number,
  expected: number,
): number | null {
  if (frequency === 'as_needed' || expected <= 0) return null;
  return Math.min(actual / expected, 1) * 100;
}

export type Pace = 'good' | 'behind' | 'no_target';

/** Whether actual practices meet the expected target for the window -
 * independent of priority, which is importance, not intended cadence. */
export function paceFor(
  frequency: Frequency,
  actual: number,
  expected: number,
): Pace {
  if (frequency === 'as_needed' || expected <= 0) return 'no_target';
  return actual >= expected ? 'good' : 'behind';
}
