/**
 * The behavioral day and its weekly summary, ported from the mobile app
 * (apps/mobile/lib/types.ts, dayCopy.ts, weekReflection.ts, eveningSummary.ts,
 * foundations.ts#weekGoals) so both apps say the same things from the same
 * numbers. Web-only copy: the mobile app does not import this file.
 */
import type { CollectionProgress } from './types';

export type DayStatus = 'not_started' | 'active' | 'completed';

/** Mirrors DayState in apps/api/src/day/day.service.ts. */
export interface DayState {
  behavioralDate: string;
  status: DayStatus;
  startedAt: string | null;
  endedAt: string | null;
  extendedUntil: string | null;
  resetsAt: string;
  scheduledResetAt: string;
  maxExtendUntil: string;
  dayResetHour: number;
  timezone: string;
}

/** One exercise's (or one collection's) week. */
export interface WeekExercise {
  id?: string;
  name?: string;
  /** A collection's weekly target rather than one exercise's. */
  collection?: boolean;
  targetPerWeek: number;
  /** Completions this week, today included. */
  weekCount: number;
  todayLogs: readonly unknown[];
  /** Local dates practiced since the week began, today included. */
  weekDays?: readonly string[];
}

export interface WeekGoal {
  /** Planned practices this week, summed over everything with a target. */
  total: number;
  /** Counted toward those plans before today, and after it. Nothing counts
   * past its own target. */
  before: number;
  after: number;
}

/** Exercise stats plus collection goals, as one list of weekly targets. A
 * sleeping exercise or collection has no goal while it sleeps. */
export function weekGoals(
  stats: readonly {
    exerciseId: string;
    targetPerWeek: number;
    weekCount: number;
    todayLogs: readonly unknown[];
    weekDays?: readonly string[];
    sleeping?: boolean;
  }[],
  progress: readonly CollectionProgress[] | undefined,
  names: ReadonlyMap<string, string> = new Map(),
): WeekExercise[] {
  return [
    ...stats.map((s) => ({
      ...s,
      id: s.exerciseId,
      name: names.get(s.exerciseId),
      targetPerWeek: s.sleeping ? 0 : s.targetPerWeek,
    })),
    ...(progress ?? [])
      .filter((c) => !c.sleeping && c.weeklyTarget > 0)
      .map((c) => ({
        id: `collection:${c.id}`,
        name: c.name,
        collection: true,
        targetPerWeek: c.weeklyTarget,
        weekCount: c.weekDays.length,
        // One entry however many logs: today is one practice day.
        todayLogs: c.practicedToday ? [true] : [],
        weekDays: c.weekDays,
      })),
  ];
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

export interface EveningSummary {
  headline: string;
  /** One honest observation about this week, or null on a rest day. */
  insight: string | null;
  /** Something was newly achieved today. */
  milestone: boolean;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const named = (s: WeekExercise) => s.name?.trim() || 'An exercise';
const reachedToday = (s: WeekExercise) =>
  s.targetPerWeek > 0 &&
  s.todayLogs.length > 0 &&
  s.weekCount >= s.targetPerWeek &&
  s.weekCount - s.todayLogs.length < s.targetPerWeek;

/** The words that close the day, built only from what was recorded: never a
 * guess, never a scolding, never a milestone from an earlier day. */
export function eveningSummary(stats: readonly WeekExercise[]): EveningSummary {
  const practiced = stats.filter((s) => s.todayLogs.length > 0);
  if (practiced.length === 0)
    return { headline: 'Day complete.', insight: null, milestone: false };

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
    insight = 'Weekly goals complete.';
  } else if (reached.length === 1) {
    insight = `${named(reached[0])} — weekly goal reached.`;
  } else if (reached.length > 1) {
    insight = `${plural(reached.length, 'weekly goal', 'weekly goals')} reached today.`;
  } else {
    const open = practiced
      .filter((s) => s.targetPerWeek > 0 && s.weekCount < s.targetPerWeek)
      .sort(
        (a, b) => b.weekCount / b.targetPerWeek - a.weekCount / a.targetPerWeek,
      )[0];
    if (open) {
      const left = open.targetPerWeek - open.weekCount;
      insight =
        open.weekCount * 2 === open.targetPerWeek
          ? `${named(open)} — 50% of weekly goal.`
          : left === 1
            ? `${named(open)} — one session remaining.`
            : `${named(open)}: ${open.weekCount} of ${open.targetPerWeek} this week.`;
    } else if (practiceDays >= 2) {
      insight = `${practiceDays} active days this week.`;
    } else {
      const done = practiced.filter((s) => !s.collection);
      insight = `${plural(done.length, 'exercise', 'exercises')} completed today.`;
    }
  }
  return {
    headline: 'Day complete.',
    insight,
    milestone: reached.length > 0,
  };
}

/** The hour the day resets, as a short label: "Midnight", "4 AM", "Noon". */
export function resetHourLabel(hour: number) {
  if (hour === 0) return 'Midnight';
  if (hour === 12) return 'Noon';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

export function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The headline and subline at the top of Today, as on mobile. */
export function dayCopy(i: {
  status: DayStatus;
  count: number;
  firstUpName: string | undefined;
  greeting: string;
  summary: EveningSummary;
}): { title: string; subtitle: string } {
  if (i.status === 'not_started')
    return {
      title: `${i.greeting}.`,
      subtitle: 'Start your day when you’re ready.',
    };
  if (i.status === 'active')
    return {
      title: 'Today',
      subtitle: i.firstUpName
        ? `Up next: ${i.firstUpName}`
        : i.count > 0
          ? 'All exercises completed.'
          : '',
    };
  return { title: i.summary.headline, subtitle: i.summary.insight ?? '' };
}

/** "MONDAY, DECEMBER 7" for a YYYY-MM-DD behavioral date. */
export function dayLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
    .format(new Date(`${date}T12:00:00Z`))
    .toUpperCase();
}
