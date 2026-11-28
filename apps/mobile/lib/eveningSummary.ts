import type { WeekExercise } from './weekReflection';

export interface EveningSummary {
  /** The short closing message. */
  headline: string;
  /** A calm second line under it. */
  detail: string;
  /** One honest observation about this week, or null on a rest day. */
  insight: string | null;
  /** The sentence marks something newly achieved today (a weekly goal or
   * the whole plan), so it earns a small sparkle. */
  milestone: boolean;
}

const ORDINALS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
];

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const named = (s: WeekExercise) => s.name?.trim() || 'An exercise';

/** An exercise's weekly target is met now but wasn't before today's logs. */
const reachedToday = (s: WeekExercise) =>
  s.targetPerWeek > 0 &&
  s.todayLogs.length > 0 &&
  s.weekCount >= s.targetPerWeek &&
  s.weekCount - s.todayLogs.length < s.targetPerWeek;

/**
 * The words that close the day, built only from what was recorded. It never
 * guesses, never scolds a quiet day, and never repeats a milestone from an
 * earlier day: a target counts as "reached today" only if today's logs are
 * what tipped it over.
 */
export function eveningSummary(stats: readonly WeekExercise[]): EveningSummary {
  const practiced = stats.filter((s) => s.todayLogs.length > 0);
  if (practiced.length === 0) {
    return {
      headline: 'Rest well.',
      detail: 'Tomorrow is a fresh start.',
      insight: null,
      milestone: false,
    };
  }

  const reached = practiced.filter(reachedToday);
  const planned = stats.filter((s) => s.targetPerWeek > 0);
  const allMetNow =
    planned.length > 0 && planned.every((s) => s.weekCount >= s.targetPerWeek);
  const allMetBefore = planned.every(
    (s) => s.weekCount - s.todayLogs.length >= s.targetPerWeek,
  );
  const practiceDays = new Set(stats.flatMap((s) => s.weekDays ?? [])).size;

  let insight: string;
  if (allMetNow && !allMetBefore && planned.length > 1) {
    // 1. A milestone today: the whole week's plan is complete.
    insight = 'Your weekly practice is complete.';
  } else if (reached.length === 1) {
    // 2. A weekly exercise goal reached.
    insight = `${named(reached[0])} reached its weekly goal.`;
  } else if (reached.length > 1) {
    insight = `${plural(reached.length, 'weekly goal', 'weekly goals')} reached today.`;
  } else {
    // 3. Progress toward a goal that is still open: the exercise furthest along.
    const open = practiced
      .filter((s) => s.targetPerWeek > 0 && s.weekCount < s.targetPerWeek)
      .sort(
        (a, b) => b.weekCount / b.targetPerWeek - a.weekCount / a.targetPerWeek,
      )[0];
    if (open) {
      const left = open.targetPerWeek - open.weekCount;
      insight =
        open.weekCount * 2 === open.targetPerWeek
          ? `${named(open)} is halfway to its weekly goal.`
          : left === 1
            ? `${named(open)} is one practice from its weekly goal.`
            : `${named(open)}: ${open.weekCount} of ${open.targetPerWeek} this week.`;
    } else if (practiceDays >= 2 && practiceDays <= ORDINALS.length) {
      // 4. Consistency across days.
      insight = `That's your ${ORDINALS[practiceDays - 1]} practice day this week.`;
    } else {
      // 5. A warm acknowledgment of today.
      insight = `You moved on ${plural(practiced.length, 'exercise', 'exercises')} today.`;
    }
  }

  return {
    headline: 'Rest well.',
    detail: "That's enough for today.",
    insight,
    milestone: reached.length > 0,
  };
}
