import { addDays } from '../practice/scheduling.util.js';

/**
 * Behavioral-day rules - the single source of truth for "which day is it?"
 * Mobile and web never compute this themselves; they ask GET /day.
 *
 * A behavioral day D runs from D's reset (local `resetHour`:00 on date D)
 * until the next day's reset, unless a one-time extension pushes the end
 * later. Intentionally ending a day does not move this boundary.
 */

export type DayStatus = 'not_started' | 'active' | 'completed';

/** An extension may push a day's end at most this far past its scheduled
 * reset. Capping it well below 24h means the next day always still starts
 * (just later) and two days can never overlap. */
export const MAX_EXTENSION_HOURS = 12;

const HOUR_MS = 3_600_000;

interface WallClock {
  date: string;
  hour: number;
  minute: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string) {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

function fields(instant: number, timeZone: string) {
  const out: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(new Date(instant))) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }
  return out;
}

/** The local calendar date and time of `instant` in `timeZone`. */
export function wallClock(instant: Date, timeZone: string): WallClock {
  const f = fields(instant.getTime(), timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${f.year}-${pad(f.month)}-${pad(f.day)}`,
    hour: f.hour,
    minute: f.minute,
  };
}

/** How far `timeZone` is ahead of UTC at `instant`, in milliseconds. */
function offsetMs(instant: number, timeZone: string): number {
  const f = fields(instant, timeZone);
  const asUtc = Date.UTC(
    f.year,
    f.month - 1,
    f.day,
    f.hour,
    f.minute,
    f.second,
  );
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant at which local time `hour`:00 on `date` happens in `timeZone`.
 * If that time is skipped by a daylight-saving jump, returns the first
 * instant after the jump; if it happens twice, the first occurrence.
 */
export function wallClockToInstant(
  date: string,
  hour: number,
  timeZone: string,
): Date {
  const [y, m, d] = date.split('-').map(Number);
  const naive = Date.UTC(y, m - 1, d, hour);
  // Offsets on either side of any transition near this time.
  const candidates = [
    ...new Set([
      naive - offsetMs(naive - 12 * HOUR_MS, timeZone),
      naive - offsetMs(naive + 12 * HOUR_MS, timeZone),
    ]),
  ];
  const exact = candidates.filter((t) => {
    const local = wallClock(new Date(t), timeZone);
    return local.date === date && local.hour === hour && local.minute === 0;
  });
  return new Date(
    exact.length > 0 ? Math.min(...exact) : Math.max(...candidates),
  );
}

/** The behavioral date by the clock alone: before the reset hour it is
 * still the previous day. */
export function naturalBehavioralDate(
  now: Date,
  timeZone: string,
  resetHour: number,
): string {
  const local = wallClock(now, timeZone);
  return local.hour < resetHour ? addDays(local.date, -1) : local.date;
}

/** When day `date` is scheduled to end: the next day's reset. */
export function scheduledEnd(
  date: string,
  timeZone: string,
  resetHour: number,
): Date {
  return wallClockToInstant(addDays(date, 1), resetHour, timeZone);
}

/** When day `date` actually stops being current. */
export function effectiveEnd(
  date: string,
  timeZone: string,
  resetHour: number,
  extendedUntil: Date | null,
): Date {
  const scheduled = scheduledEnd(date, timeZone, resetHour);
  return extendedUntil && extendedUntil > scheduled ? extendedUntil : scheduled;
}

/** The latest instant a one-time extension may push day `date` to. */
export function maxExtensionEnd(
  date: string,
  timeZone: string,
  resetHour: number,
): Date {
  const scheduled = scheduledEnd(date, timeZone, resetHour);
  return new Date(scheduled.getTime() + MAX_EXTENSION_HOURS * HOUR_MS);
}

export interface SessionState {
  behavioralDate: string;
  startedAt: Date | null;
  endedAt: Date | null;
  extendedUntil: Date | null;
}

/**
 * The behavioral day that is current at `now`.
 *
 * - `previous` is the session for the day before the natural one: if it was
 *   extended past `now`, that day is still current, ended or not.
 * - `latestStartedDate` is the newest day ever started. The current day
 *   never moves back before it, so changing the reset hour or travelling
 *   west cannot reopen an older day or overlap two days.
 */
export function currentBehavioralDate(input: {
  now: Date;
  timeZone: string;
  resetHour: number;
  previous: SessionState | null;
  latestStartedDate: string | null;
}): string {
  const natural = naturalBehavioralDate(
    input.now,
    input.timeZone,
    input.resetHour,
  );
  let current = natural;
  const { previous } = input;
  if (
    previous?.behavioralDate === addDays(natural, -1) &&
    previous.extendedUntil &&
    input.now < previous.extendedUntil
  ) {
    current = previous.behavioralDate;
  }
  if (input.latestStartedDate && input.latestStartedDate > current) {
    current = input.latestStartedDate;
  }
  return current;
}

/** Status is derived from what was recorded, never stored. A day the user
 * simply never ended stays "active" in history - no shutdown is invented. */
export function dayStatus(
  session: Pick<SessionState, 'startedAt' | 'endedAt'> | null,
): DayStatus {
  if (session?.endedAt) return 'completed';
  if (session?.startedAt) return 'active';
  return 'not_started';
}

/** Why an extension to `until` is not allowed, or null if it is. */
export function extensionError(
  until: Date,
  now: Date,
  scheduled: Date,
  max: Date,
): string | null {
  if (until <= now) return 'The new reset time must be in the future';
  if (until <= scheduled) {
    return 'The new reset time must be after the scheduled reset';
  }
  if (until > max) {
    return `A day can be extended by at most ${MAX_EXTENSION_HOURS} hours`;
  }
  return null;
}
