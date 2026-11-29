/** One exercise's week, from the stats endpoint (or Practice's samples). */
export interface WeekExercise {
  id?: string;
  name?: string;
  /** A Foundation collection's weekly target rather than one exercise's. */
  collection?: boolean;
  targetPerWeek: number;
  /** Completions this week, today included. */
  weekCount: number;
  todayLogs: readonly unknown[];
  /** Local dates (YYYY-MM-DD) practiced since the week began, today
   * included. Older API versions omit it. */
  weekDays?: readonly string[];
}

export interface WeekGoal {
  /** Planned practices this week, summed over exercises with a weekly
   * target. */
  total: number;
  /** Counted toward those plans before today, and after it. An exercise
   * never counts past its own target. */
  before: number;
  after: number;
}

/** How today moved the week's planned practices, or null when nothing has a
 * weekly target. */
export function weeklyGoal(stats: readonly WeekExercise[]): WeekGoal | null {
  const planned = stats.filter((s) => s.targetPerWeek > 0);
  if (planned.length === 0) return null;
  let total = 0;
  let before = 0;
  let after = 0;
  for (const s of planned) {
    total += s.targetPerWeek;
    after += Math.min(s.weekCount, s.targetPerWeek);
    before += Math.min(
      Math.max(0, s.weekCount - s.todayLogs.length),
      s.targetPerWeek,
    );
  }
  return { total, before, after };
}
