/**
 * Pure, DB-free rules for "is this exercise due today" and "is it on track
 * over 14/28 days". Deliberately simple and centralized here per the brief -
 * no weighting, no scoring, just the weekly target and plain date arithmetic.
 *
 * Every date in/out of this module is a plain `YYYY-MM-DD` string already
 * resolved to the user's local calendar day (the SQL caller does the
 * timezone conversion once, via `AT TIME ZONE`, before these strings exist -
 * see practice.service.ts). That keeps this module's own date math free of
 * timezone concerns: it only ever compares calendar dates as such.
 */

export type PracticeStatus =
  'on_track' | 'needs_attention' | 'no_target' | 'not_started';

/** Calendar days after the last completed day before an exercise with this
 * weekly target is due again. Target 0 has no goal and is never auto-due. */
const DUE_AFTER_DAYS: Record<number, number> = {
  1: 7,
  2: 3,
  3: 2,
  4: 2,
  5: 1,
  6: 1,
  7: 1,
};

/** The weekly target as a whole number of practices, 0-7. */
const clampTarget = (targetPerWeek: number) =>
  Math.min(7, Math.max(0, Math.round(targetPerWeek)));

/**
 * Cadence derived from the weekly target - the one setting for how often:
 * expected practices over 14 and 28 days are 2x and 4x the weekly target,
 * and `dueAfterDays` spaces them across the week.
 */
export function cadence(targetPerWeek: number) {
  const target = clampTarget(targetPerWeek);
  return {
    expected14: target * 2,
    expected28: target * 4,
    dueAfterDays: target > 0 ? DUE_AFTER_DAYS[target] : null,
  };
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
  targetPerWeek: number,
  lastCompletedDate: string | null,
  today: string,
): boolean {
  const { dueAfterDays } = cadence(targetPerWeek);
  if (dueAfterDays === null) return false; // no weekly target: never auto-due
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
 * Returns `null` for both when there's no meaningful target yet: a weekly target of 0
 * exercises (no target by design) and exercises with no tracking start date
 * (nothing to measure against - status handles this as "not started", not
 * "needs attention").
 */
export function adherenceTargets(
  targetPerWeek: number,
  trackingStartedDate: string | null,
  today: string,
): { expected14: number | null; expected28: number | null } {
  const config = cadence(targetPerWeek);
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
  targetPerWeek: number,
  trackingStartedDate: string | null,
  actual: number,
  expected: number | null,
): PracticeStatus {
  if (cadence(targetPerWeek).dueAfterDays === null) return 'no_target';
  if (!trackingStartedDate) return 'not_started';
  return actual >= (expected ?? 0) ? 'on_track' : 'needs_attention';
}

/**
 * Expected practice count for an arbitrary rolling window of `days` calendar
 * days (not just 14/28), scaled proportionally from the same 14-day config
 * used everywhere else - 7/14/28 all land on exact integers for every
 * weekly target since expected28 is always exactly 2x expected14. No
 * new-exercise grace-period ramp-up (see `adherenceTargets` for that);
 * analytics instead flags exercises newer than the comparison window as
 * having insufficient history. A weekly target of 0 has no target: 0.
 */
export function expectedForWindow(targetPerWeek: number, days: number): number {
  return Math.round((cadence(targetPerWeek).expected14 * days) / 14);
}

/**
 * One exercise's contribution to a collection's goal-fulfillment score:
 * `min(actual / expected, 1) * 100`, capped so practicing one exercise
 * excessively can't offset neglecting another when averaged. `null` when
 * there's no meaningful target to measure against (weekly target 0, or expected
 * computes to 0) - callers should exclude nulls from an average rather than
 * treating them as 0%.
 */
export function goalFulfillmentPercent(
  actual: number,
  expected: number,
): number | null {
  if (expected <= 0) return null;
  return Math.min(actual / expected, 1) * 100;
}

export type Pace = 'good' | 'behind' | 'no_target';

/** Whether actual practices meet the expected target for the window -
 * independent of priority, which is importance, not intended cadence. */
export function paceFor(actual: number, expected: number): Pace {
  if (expected <= 0) return 'no_target';
  return actual >= expected ? 'good' : 'behind';
}
