/**
 * Today's list order: pending exercises first, ticked ones after. While the
 * active layout is shown (`grouping`), ticked rows fold behind a "Completed"
 * entry that expands on tap. The closed layout shows every row in the same
 * order.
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
