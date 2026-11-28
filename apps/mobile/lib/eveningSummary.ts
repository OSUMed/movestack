interface ExerciseWeek {
  targetPerWeek: number;
  /** Completions this week, today included. */
  weekCount: number;
  todayLogs: readonly unknown[];
}

export interface EveningSummary {
  headline: string;
  detail: string;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * The message that closes the day, from the same weekly numbers the stats
 * endpoint already returns. It only states what was recorded: no guilt for
 * a quiet day, and no claims about what exercise did for the body.
 */
export function eveningSummary(stats: readonly ExerciseWeek[]): EveningSummary {
  const practiced = stats.filter((s) => s.todayLogs.length > 0);
  // A weekly target reached today: met now, but not before today's logs.
  const reachedToday = practiced.filter(
    (s) =>
      s.targetPerWeek > 0 &&
      s.weekCount >= s.targetPerWeek &&
      s.weekCount - s.todayLogs.length < s.targetPerWeek,
  ).length;
  const metThisWeek = stats.filter(
    (s) => s.targetPerWeek > 0 && s.weekCount >= s.targetPerWeek,
  ).length;

  if (reachedToday > 0) {
    return {
      headline: "Look how far you've come",
      detail: `${plural(reachedToday, 'weekly target', 'weekly targets')} reached today.`,
    };
  }
  if (practiced.length > 0) {
    const moved = `You moved on ${plural(practiced.length, 'exercise', 'exercises')} today.`;
    return {
      headline: 'Every little movement counts',
      detail:
        metThisWeek > 0
          ? `${moved} ${plural(metThisWeek, 'weekly target', 'weekly targets')} met this week.`
          : moved,
    };
  }
  return {
    headline: 'Tomorrow is a fresh start',
    detail: 'Rest is part of the process.',
  };
}
