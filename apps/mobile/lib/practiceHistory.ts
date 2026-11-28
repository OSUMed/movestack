import type { PracticeLog } from './types';

export interface HistoryLog extends PracticeLog {
  date: string;
}
export const cellKey = (exerciseId: string, date: string) =>
  `${exerciseId}:${date}`;

/** UTC arithmetic on date-only strings, never 24-hour local-time arithmetic. */
export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function mondayOf(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return shiftDate(date, -((day + 6) % 7));
}
export const weekDates = (start: string) =>
  Array.from({ length: 7 }, (_, i) => shiftDate(start, i));
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dateLabel(
  date: string,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  },
) {
  return new Intl.DateTimeFormat(undefined, {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
export function weekLabel(start: string) {
  const end = shiftDate(start, 6);
  if (start.slice(0, 7) === end.slice(0, 7))
    return `${dateLabel(start, { month: 'short', day: 'numeric' })}–${Number(end.slice(8))}, ${start.slice(0, 4)}`;
  return `${dateLabel(start)} – ${dateLabel(end)}`;
}
export function gridGutter(width: number, preferred: number) {
  // Seven 44dp targets plus six 4dp gaps. Accessibility beats sample margins.
  return Math.max(0, Math.min(preferred, (width - 332) / 2));
}
export type HistoryEdit = {
  exerciseId: string;
  date: string;
  requestId: string;
  removeId?: string;
};
/** Pending overlays do not overwrite the query cache, so one failed edit
 * cannot roll back another square's successful save. */
export function applyPending(logs: HistoryLog[], edits: HistoryEdit[]) {
  return edits.reduce(
    (rows, edit) =>
      edit.removeId
        ? rows.filter((log) => log.id !== edit.removeId)
        : rows.some(
              (log) =>
                log.exerciseId === edit.exerciseId && log.date === edit.date,
            )
          ? rows
          : [
              ...rows,
              {
                id: edit.requestId,
                exerciseId: edit.exerciseId,
                date: edit.date,
                performedAt: `${edit.date}T12:00:00Z`,
              },
            ],
    logs,
  );
}
