/**
 * Today's list order: pending exercises first, ticked ones after. While the
 * day is in progress (`grouping`) the ticked ones fold behind a "Completed"
 * entry that expands on tap; otherwise (before the day, while it closes, and
 * once it has ended) every row shows, in that same order, so ending the day
 * never reorders what's on screen.
 */
export type TodayEntry<T> = T | { id: string; group: true };

export function orderToday<T extends { id: string }>(
  rows: readonly T[],
  isDone: (row: T) => boolean,
  { grouping, open }: { grouping: boolean; open: boolean },
): { entries: TodayEntry<T>[]; pending: T[]; done: T[] } {
  const pending = rows.filter((r) => !isDone(r));
  const done = rows.filter(isDone);
  const entries: TodayEntry<T>[] =
    grouping && done.length > 0
      ? [
          ...pending,
          { id: 'completed-group', group: true },
          ...(open ? done : []),
        ]
      : [...pending, ...done];
  return { entries, pending, done };
}
