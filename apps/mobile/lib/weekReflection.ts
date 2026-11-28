/** One exercise's week, from the stats endpoint (or Practice's samples). */
export interface WeekExercise {
  id?: string;
  name?: string;
  targetPerWeek: number;
  /** Completions this week, today included. */
  weekCount: number;
  todayLogs: readonly unknown[];
  /** Local dates (YYYY-MM-DD) practiced since the week began, today
   * included. Older API versions omit it. */
  weekDays?: readonly string[];
}

export type WeekDayState =
  /** Practiced earlier in the week. */
  | 'done'
  /** Practiced today: the day this closing adds to the strip. */
  | 'today'
  /** A day without practice, in the past or today. Neutral, never a miss. */
  | 'quiet'
  /** A day still to come. */
  | 'ahead';

export interface WeekDay {
  date: string;
  letter: string;
  state: WeekDayState;
  isToday: boolean;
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

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_MS = 86_400_000;

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** Calendar arithmetic on YYYY-MM-DD strings, in UTC so DST never shifts a
 * date. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** 0 for Monday through 6 for Sunday. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = parts(date);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** The Monday that starts the week containing `date` - the same week the
 * API counts (Postgres date_trunc('week')). */
export function weekStartOf(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

/** The seven days of the current week, each marked with what happened. */
export function buildWeek(
  date: string,
  stats: readonly WeekExercise[],
): WeekDay[] {
  const practiced = new Set(stats.flatMap((s) => s.weekDays ?? []));
  // Anything logged today counts, even if the API predates weekDays.
  if (stats.some((s) => s.todayLogs.length > 0)) practiced.add(date);
  const start = weekStartOf(date);
  return LETTERS.map((letter, i) => {
    const day = addDays(start, i);
    const isToday = day === date;
    const state: WeekDayState =
      day > date
        ? 'ahead'
        : !practiced.has(day)
          ? 'quiet'
          : isToday
            ? 'today'
            : 'done';
    return { date: day, letter, state, isToday };
  });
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
