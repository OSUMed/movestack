import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { addDays } from '../practice/scheduling.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  currentBehavioralDate,
  dayStatus,
  effectiveEnd,
  extensionError,
  maxExtensionEnd,
  naturalBehavioralDate,
  scheduledEnd,
  type DayStatus,
} from './day.util.js';

type Db = Prisma.TransactionClient | PrismaService;

export interface DayState {
  behavioralDate: string;
  status: DayStatus;
  startedAt: string | null;
  endedAt: string | null;
  extendedUntil: string | null;
  /** When this day actually stops being current (scheduled or extended). */
  resetsAt: string;
  /** When it would reset without an extension. */
  scheduledResetAt: string;
  /** The latest time an extension may push the reset to. */
  maxExtendUntil: string;
  dayResetHour: number;
  timezone: string;
}

/** Postgres `date` columns come back as UTC-midnight Dates. */
const toDate = (value: string) => new Date(`${value}T00:00:00Z`);
const fromDate = (value: Date) => value.toISOString().slice(0, 10);

@Injectable()
export class DayService {
  constructor(private readonly prisma: PrismaService) {}

  /** Serializes this owner's day and practice changes - the same profile row
   * lock PracticeService uses, so a completion and a shutdown racing from two
   * devices always see one consistent current day. */
  private locked<T>(
    ownerId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  private async resolve(db: Db, ownerId: string, timezone?: string) {
    const now = new Date();
    const profile = await db.profile.findUniqueOrThrow({
      where: { id: ownerId },
      select: { dayResetHour: true, timezone: true },
    });
    const timeZone = timezone ?? profile.timezone ?? 'UTC';
    const resetHour = profile.dayResetHour;

    const latestStarted = await db.dailySession.findFirst({
      where: { ownerId, startedAt: { not: null } },
      orderBy: { behavioralDate: 'desc' },
      select: { behavioralDate: true },
    });
    // The only earlier day that can still be current is the one before the
    // clock's day, kept alive by an extension - see currentBehavioralDate.
    const natural = naturalBehavioralDate(now, timeZone, resetHour);
    const before = await db.dailySession.findUnique({
      where: {
        ownerId_behavioralDate: {
          ownerId,
          behavioralDate: toDate(addDays(natural, -1)),
        },
      },
    });
    const previous = before
      ? { ...before, behavioralDate: fromDate(before.behavioralDate) }
      : null;

    const date = currentBehavioralDate({
      now,
      timeZone,
      resetHour,
      previous,
      latestStartedDate: latestStarted
        ? fromDate(latestStarted.behavioralDate)
        : null,
    });
    const session = await db.dailySession.findUnique({
      where: {
        ownerId_behavioralDate: { ownerId, behavioralDate: toDate(date) },
      },
    });
    return { now, timeZone, resetHour, date, session };
  }

  private toState(r: Awaited<ReturnType<DayService['resolve']>>): DayState {
    const { session, date, timeZone, resetHour } = r;
    return {
      behavioralDate: date,
      status: dayStatus(session),
      startedAt: session?.startedAt?.toISOString() ?? null,
      endedAt: session?.endedAt?.toISOString() ?? null,
      extendedUntil: session?.extendedUntil?.toISOString() ?? null,
      resetsAt: effectiveEnd(
        date,
        timeZone,
        resetHour,
        session?.extendedUntil ?? null,
      ).toISOString(),
      scheduledResetAt: scheduledEnd(date, timeZone, resetHour).toISOString(),
      maxExtendUntil: maxExtensionEnd(date, timeZone, resetHour).toISOString(),
      dayResetHour: resetHour,
      timezone: timeZone,
    };
  }

  private async rememberTimezone(
    tx: Prisma.TransactionClient,
    ownerId: string,
    timezone: string,
  ) {
    // NULL never matches `NOT (timezone = x)` in SQL, so a profile with no
    // timezone yet needs its own branch.
    await tx.profile.updateMany({
      where: {
        id: ownerId,
        OR: [{ timezone: null }, { NOT: { timezone } }],
      },
      data: { timezone },
    });
  }

  /** Rejects changes aimed at a day that has already reset (e.g. a
   * shutdown sent from a phone that slept past the boundary). */
  private assertCurrent(expected: string, actual: string) {
    if (expected !== actual) {
      throw new ConflictException(
        'That day has already reset. Refresh to see the current day.',
      );
    }
  }

  private save(
    tx: Prisma.TransactionClient,
    ownerId: string,
    date: string,
    data: {
      startedAt?: Date | null;
      endedAt?: Date | null;
      extendedUntil?: Date | null;
    },
  ) {
    return tx.dailySession.upsert({
      where: {
        ownerId_behavioralDate: { ownerId, behavioralDate: toDate(date) },
      },
      create: {
        ownerId,
        behavioralDate: toDate(date),
        startedAt: data.startedAt ?? null,
        endedAt: data.endedAt ?? null,
        extendedUntil: data.extendedUntil ?? null,
      },
      update: data,
    });
  }

  async get(ownerId: string, timezone?: string): Promise<DayState> {
    return this.toState(await this.resolve(this.prisma, ownerId, timezone));
  }

  /** Idempotent: starting an already-started day returns it unchanged. */
  start(ownerId: string, timezone: string) {
    return this.locked(ownerId, async (tx) => {
      await this.rememberTimezone(tx, ownerId, timezone);
      const r = await this.resolve(tx, ownerId, timezone);
      if (!r.session?.startedAt) {
        r.session = await this.save(tx, ownerId, r.date, { startedAt: r.now });
      }
      return this.toState(r);
    });
  }

  /** Idempotent. A day can be ended without being started (a rest day). */
  end(ownerId: string, timezone: string, behavioralDate: string) {
    return this.locked(ownerId, async (tx) => {
      await this.rememberTimezone(tx, ownerId, timezone);
      const r = await this.resolve(tx, ownerId, timezone);
      this.assertCurrent(behavioralDate, r.date);
      if (!r.session?.endedAt) {
        r.session = await this.save(tx, ownerId, r.date, { endedAt: r.now });
      }
      return this.toState(r);
    });
  }

  /** Back to active. Idempotent; a day that was never started starts now. */
  reopen(ownerId: string, timezone: string, behavioralDate: string) {
    return this.locked(ownerId, async (tx) => {
      await this.rememberTimezone(tx, ownerId, timezone);
      const r = await this.resolve(tx, ownerId, timezone);
      this.assertCurrent(behavioralDate, r.date);
      if (r.session?.endedAt || !r.session?.startedAt) {
        r.session = await this.save(tx, ownerId, r.date, {
          endedAt: null,
          startedAt: r.session?.startedAt ?? r.now,
        });
      }
      return this.toState(r);
    });
  }

  /** Back to not started, so the start slider shows again. Only this day's
   * own start/end timestamps clear - practice already logged today is a
   * separate record and is never touched. */
  restart(ownerId: string, timezone: string, behavioralDate: string) {
    return this.locked(ownerId, async (tx) => {
      await this.rememberTimezone(tx, ownerId, timezone);
      const r = await this.resolve(tx, ownerId, timezone);
      this.assertCurrent(behavioralDate, r.date);
      if (r.session?.startedAt || r.session?.endedAt) {
        r.session = await this.save(tx, ownerId, r.date, {
          startedAt: null,
          endedAt: null,
        });
      }
      return this.toState(r);
    });
  }

  /** One-time extension of the current day, without touching the recurring
   * reset hour. Setting the same `until` twice is a no-op. */
  extend(
    ownerId: string,
    timezone: string,
    behavioralDate: string,
    until: Date,
  ) {
    return this.locked(ownerId, async (tx) => {
      await this.rememberTimezone(tx, ownerId, timezone);
      const r = await this.resolve(tx, ownerId, timezone);
      this.assertCurrent(behavioralDate, r.date);
      const error = extensionError(
        until,
        r.now,
        scheduledEnd(r.date, r.timeZone, r.resetHour),
        maxExtensionEnd(r.date, r.timeZone, r.resetHour),
      );
      if (error) throw new BadRequestException(error);
      r.session = await this.save(tx, ownerId, r.date, {
        extendedUntil: until,
      });
      return this.toState(r);
    });
  }

  /** Changes the recurring reset hour. Past completions keep the behavioral
   * day they were recorded with, so history never moves. */
  updateSettings(
    ownerId: string,
    settings: { dayResetHour?: number; timezone?: string },
  ) {
    return this.locked(ownerId, async (tx) => {
      await tx.profile.update({ where: { id: ownerId }, data: settings });
      return this.toState(await this.resolve(tx, ownerId));
    });
  }

  /** The behavioral day a completion logged right now should count for, or
   * null when the owner's timezone isn't known yet (older clients), in which
   * case the log keeps the legacy calendar-day behavior. Call inside the
   * caller's locked transaction. */
  async recordingDate(
    tx: Prisma.TransactionClient,
    ownerId: string,
    timezone?: string,
  ): Promise<Date | null> {
    if (timezone)
      return toDate((await this.resolve(tx, ownerId, timezone)).date);
    const profile = await tx.profile.findUniqueOrThrow({
      where: { id: ownerId },
      select: { timezone: true },
    });
    if (!profile.timezone) return null;
    return toDate((await this.resolve(tx, ownerId)).date);
  }
}
