import {
  currentBehavioralDate,
  dayStatus,
  effectiveEnd,
  extensionError,
  maxExtensionEnd,
  naturalBehavioralDate,
  scheduledEnd,
  wallClock,
  wallClockToInstant,
  type SessionState,
} from './day.util.js';

const NY = 'America/New_York';
const at = (iso: string) => new Date(iso);

describe('wallClock', () => {
  it('reads the local date and time in the given zone', () => {
    expect(wallClock(at('2026-07-01T12:00:00Z'), NY)).toEqual({
      date: '2026-07-01',
      hour: 8,
      minute: 0,
    });
  });

  it('rolls the date back when UTC has already passed midnight', () => {
    expect(wallClock(at('2026-11-28T03:00:00Z'), NY).date).toBe('2026-11-27');
  });
});

describe('wallClockToInstant', () => {
  it('converts local summer and winter times', () => {
    expect(wallClockToInstant('2026-07-01', 5, NY).toISOString()).toBe(
      '2026-07-01T09:00:00.000Z',
    );
    expect(wallClockToInstant('2026-01-15', 0, NY).toISOString()).toBe(
      '2026-01-15T05:00:00.000Z',
    );
  });

  it('uses the first instant after a spring-forward gap', () => {
    // 2:00 does not exist in New York on 2026-03-08; clocks jump to 3:00.
    expect(wallClockToInstant('2026-03-08', 2, NY).toISOString()).toBe(
      '2026-03-08T07:00:00.000Z',
    );
  });

  it('uses the first occurrence of a repeated fall-back hour', () => {
    // 1:00 happens twice in New York on 2026-11-01 (EDT, then EST).
    expect(wallClockToInstant('2026-11-01', 1, NY).toISOString()).toBe(
      '2026-11-01T05:00:00.000Z',
    );
  });

  it('handles half-hour offsets and half-hour DST shifts', () => {
    expect(
      wallClockToInstant('2026-01-01', 5, 'Asia/Kolkata').toISOString(),
    ).toBe('2025-12-31T23:30:00.000Z');
    // Lord Howe Island jumps 2:00 -> 2:30 on 2026-10-04.
    expect(
      wallClockToInstant('2026-10-04', 2, 'Australia/Lord_Howe').toISOString(),
    ).toBe('2026-10-03T15:30:00.000Z');
  });
});

describe('naturalBehavioralDate', () => {
  it('with a midnight reset, matches the calendar date', () => {
    expect(naturalBehavioralDate(at('2026-11-27T05:30:00Z'), NY, 0)).toBe(
      '2026-11-27',
    );
  });

  it('counts 2 AM Saturday as Friday with a 5 AM reset', () => {
    // 07:00Z = 2:00 EST on Saturday 2026-11-28.
    expect(naturalBehavioralDate(at('2026-11-28T07:00:00Z'), NY, 5)).toBe(
      '2026-11-27',
    );
    expect(naturalBehavioralDate(at('2026-11-28T10:00:00Z'), NY, 5)).toBe(
      '2026-11-28',
    );
  });

  it('keeps a late-night Sunday session in the week it started', () => {
    // 2:00 Monday 2026-11-30 with a 5 AM reset still belongs to Sunday.
    expect(naturalBehavioralDate(at('2026-11-30T07:00:00Z'), NY, 5)).toBe(
      '2026-11-29',
    );
  });

  it('starts the new day correctly when the reset hour is skipped by DST', () => {
    // Reset at 2 AM on 2026-03-08: 1:59 EST is still the 7th, 3:00 EDT is the 8th.
    expect(naturalBehavioralDate(at('2026-03-08T06:59:00Z'), NY, 2)).toBe(
      '2026-03-07',
    );
    expect(naturalBehavioralDate(at('2026-03-08T07:00:00Z'), NY, 2)).toBe(
      '2026-03-08',
    );
  });
});

describe('scheduledEnd and effectiveEnd', () => {
  it('ends a day at the next local reset', () => {
    expect(scheduledEnd('2026-11-27', NY, 5).toISOString()).toBe(
      '2026-11-28T10:00:00.000Z',
    );
  });

  it('makes the spring-forward day one hour shorter', () => {
    const start = scheduledEnd('2026-03-07', NY, 0).getTime();
    const end = scheduledEnd('2026-03-08', NY, 0).getTime();
    expect((end - start) / 3_600_000).toBe(23);
  });

  it('uses an extension only when it is later than the scheduled reset', () => {
    const scheduled = scheduledEnd('2026-11-27', NY, 0);
    const later = new Date(scheduled.getTime() + 2 * 3_600_000);
    const earlier = new Date(scheduled.getTime() - 3_600_000);
    expect(effectiveEnd('2026-11-27', NY, 0, later)).toEqual(later);
    expect(effectiveEnd('2026-11-27', NY, 0, earlier)).toEqual(scheduled);
    expect(effectiveEnd('2026-11-27', NY, 0, null)).toEqual(scheduled);
  });
});

describe('currentBehavioralDate', () => {
  const session = (
    behavioralDate: string,
    patch: Partial<SessionState> = {},
  ): SessionState => ({
    behavioralDate,
    startedAt: at('2026-11-27T13:00:00Z'),
    endedAt: null,
    extendedUntil: null,
    ...patch,
  });
  // 2026-11-28 01:00 EST.
  const justAfterMidnight = at('2026-11-28T06:00:00Z');

  it('moves to the new day at midnight when nothing is extended', () => {
    expect(
      currentBehavioralDate({
        now: justAfterMidnight,
        timeZone: NY,
        resetHour: 0,
        previous: session('2026-11-27'),
        latestStartedDate: '2026-11-27',
      }),
    ).toBe('2026-11-28');
  });

  it('does not end a missed day artificially - the next day just begins', () => {
    const previous = session('2026-11-27');
    expect(
      currentBehavioralDate({
        now: justAfterMidnight,
        timeZone: NY,
        resetHour: 0,
        previous,
        latestStartedDate: '2026-11-27',
      }),
    ).toBe('2026-11-28');
    expect(dayStatus(previous)).toBe('active');
  });

  it('keeps an extended day current until the extension passes', () => {
    const previous = session('2026-11-27', {
      extendedUntil: at('2026-11-28T07:00:00Z'), // 2:00 EST
    });
    const input = {
      timeZone: NY,
      resetHour: 0,
      previous,
      latestStartedDate: '2026-11-27',
    };
    expect(currentBehavioralDate({ ...input, now: justAfterMidnight })).toBe(
      '2026-11-27',
    );
    expect(
      currentBehavioralDate({ ...input, now: at('2026-11-28T07:00:00Z') }),
    ).toBe('2026-11-28');
  });

  it('keeps an extended day current even after it was ended', () => {
    const previous = session('2026-11-27', {
      endedAt: at('2026-11-28T05:30:00Z'),
      extendedUntil: at('2026-11-28T07:00:00Z'),
    });
    expect(
      currentBehavioralDate({
        now: justAfterMidnight,
        timeZone: NY,
        resetHour: 0,
        previous,
        latestStartedDate: '2026-11-27',
      }),
    ).toBe('2026-11-27');
  });

  it('ignores an extension on a day other than the previous one', () => {
    expect(
      currentBehavioralDate({
        now: justAfterMidnight,
        timeZone: NY,
        resetHour: 0,
        previous: session('2026-11-26', {
          extendedUntil: at('2026-11-28T07:00:00Z'),
        }),
        latestStartedDate: '2026-11-26',
      }),
    ).toBe('2026-11-28');
  });

  it('never moves back before the latest started day', () => {
    // Started the 28th at 0:30 with a midnight reset, then moved the reset
    // to 3 AM: the clock says the 27th, but the day must not go backwards.
    expect(
      currentBehavioralDate({
        now: justAfterMidnight,
        timeZone: NY,
        resetHour: 3,
        previous: null,
        latestStartedDate: '2026-11-28',
      }),
    ).toBe('2026-11-28');
  });
});

describe('dayStatus', () => {
  it('derives status from what was recorded', () => {
    expect(dayStatus(null)).toBe('not_started');
    expect(dayStatus({ startedAt: null, endedAt: null })).toBe('not_started');
    expect(
      dayStatus({ startedAt: at('2026-11-27T13:00:00Z'), endedAt: null }),
    ).toBe('active');
    expect(
      dayStatus({
        startedAt: at('2026-11-27T13:00:00Z'),
        endedAt: at('2026-11-28T03:00:00Z'),
      }),
    ).toBe('completed');
  });

  it('treats a day ended without starting (a rest day) as completed', () => {
    expect(
      dayStatus({ startedAt: null, endedAt: at('2026-11-28T03:00:00Z') }),
    ).toBe('completed');
  });
});

describe('extensions', () => {
  const scheduled = scheduledEnd('2026-11-27', NY, 0);
  const max = maxExtensionEnd('2026-11-27', NY, 0);
  const now = at('2026-11-28T03:00:00Z');
  const hours = (n: number) => new Date(scheduled.getTime() + n * 3_600_000);

  it('allows up to 12 hours past the scheduled reset', () => {
    expect(max).toEqual(hours(12));
    expect(extensionError(hours(1), now, scheduled, max)).toBeNull();
    expect(extensionError(hours(12), now, scheduled, max)).toBeNull();
  });

  it('rejects extensions that are too long, too early, or in the past', () => {
    expect(extensionError(hours(13), now, scheduled, max)).toMatch(/12 hours/);
    expect(extensionError(scheduled, now, scheduled, max)).toMatch(/after/);
    expect(extensionError(hours(1), hours(2), scheduled, max)).toMatch(
      /future/,
    );
  });
});
