import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { DayService } from '../day/day.service.js';
import { wallClock, wallClockToInstant } from '../day/day.util.js';
import {
  addDays,
  adherenceTargets,
  expectedForWindow,
  frequencyFromTargetPerWeek,
  goalFulfillmentPercent,
  isDueToday,
  paceFor,
  practiceStatus,
  type Frequency,
} from './scheduling.util.js';

/** Postgres returns `date` columns as a JS Date at UTC midnight; this reads
 * that back as the plain YYYY-MM-DD the column actually represents. */
function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** The day a log counts for: the behavioral day recorded when it was logged,
 * or - for logs from before daily lifecycle - its calendar day in
 * `timezone`, exactly as before. */
export function logDay(timezone: string) {
  return Prisma.sql`coalesce(l.behavioral_date, (l.performed_at AT TIME ZONE ${timezone})::date)`;
}

@Injectable()
export class PracticeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly day: DayService,
  ) {}
  // Serialize this owner's mutations, including concurrent tabs and retrying requests.
  private async locked<T>(
    ownerId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }
  private async own(
    tx: Prisma.TransactionClient,
    ownerId: string,
    ids: string[],
  ) {
    if (
      (await tx.exercise.count({ where: { ownerId, id: { in: ids } } })) !==
      ids.length
    )
      throw new NotFoundException('Exercise not found');
  }
  complete(
    ownerId: string,
    exerciseIds: string[],
    requestId: string,
    timezone?: string,
  ) {
    return this.locked(ownerId, async (tx) => {
      const ids = [...exerciseIds].sort();
      const previous = await tx.practiceRequest.findUnique({
        where: { ownerId_id: { ownerId, id: requestId } },
      });
      if (previous) {
        if (JSON.stringify(previous.exerciseIds) !== JSON.stringify(ids))
          throw new ConflictException(
            'Request ID already used for other exercises',
          );
        return tx.practiceLog.findMany({
          where: { ownerId, id: { in: previous.logIds as string[] } },
        });
      }
      await this.own(tx, ownerId, ids);
      const behavioralDate = await this.day.recordingDate(
        tx,
        ownerId,
        timezone,
      );
      const logs = await tx.practiceLog.createManyAndReturn({
        data: ids.map((exerciseId) => ({
          ownerId,
          exerciseId,
          behavioralDate,
        })),
      });
      await tx.practiceRequest.create({
        data: {
          ownerId,
          id: requestId,
          exerciseIds: ids,
          logIds: logs.map((l) => l.id),
        },
      });
      return logs;
    });
  }
  undo(ownerId: string, id: string) {
    return this.locked(ownerId, async (tx) => {
      await tx.practiceLog.deleteMany({ where: { ownerId, id } });
    });
  }
  /** A bounded batch, including sleeping exercises. Behavioral dates win
   * over timestamps, matching stats and analytics for legacy logs too. */
  week(ownerId: string, date: string, timezone: string) {
    return this.historyRange(ownerId, {
      start: date,
      end: addDays(date, 6),
      timezone,
    });
  }

  historyRange(
    ownerId: string,
    query: {
      start: string;
      end: string;
      timezone: string;
      exerciseIds?: string[];
      limit?: number;
      offset?: number;
    },
  ) {
    const { start, end, timezone, exerciseIds, limit, offset = 0 } = query;
    if (exerciseIds?.length === 0) return Promise.resolve([]);
    const filter = exerciseIds
      ? Prisma.sql`AND l.exercise_id IN (${Prisma.join(exerciseIds.map((id) => Prisma.sql`${id}::uuid`))})`
      : Prisma.empty;
    const pagination =
      limit === undefined
        ? Prisma.empty
        : Prisma.sql`LIMIT ${limit} OFFSET ${offset}`;
    return this.prisma.$queryRaw<
      { id: string; exerciseId: string; performedAt: Date; date: string }[]
    >`
      SELECT l.id, l.exercise_id AS "exerciseId", l.performed_at AS "performedAt",
        to_char(${logDay(timezone)}, 'YYYY-MM-DD') AS "date"
      FROM practice_logs l
      WHERE l.owner_id=${ownerId}::uuid
        AND ${logDay(timezone)} BETWEEN ${start}::date AND ${end}::date
      ${filter}
      ORDER BY l.performed_at, l.id
      ${pagination}`;
  }

  /** Date-only corrections never start/end a day or change its plan. The
   * request ledger survives Undo, so a delayed retry cannot recreate a log.
   * Historical requests use a tagged JSON signature; normal completions
   * retain their existing array signature and reject cross-route reuse. */
  async historical(
    ownerId: string,
    input: {
      exerciseId: string;
      date: string;
      timezone: string;
      requestId: string;
    },
  ) {
    const { exerciseId, date, timezone, requestId } = input;
    if (date > wallClock(new Date(), timezone).date)
      throw new BadRequestException('Cannot log a future date');
    return this.locked(ownerId, async (tx) => {
      await this.own(tx, ownerId, [exerciseId]);
      const signature = { kind: 'historical', exerciseId, date, timezone };
      const previous = await tx.practiceRequest.findUnique({
        where: { ownerId_id: { ownerId, id: requestId } },
      });
      if (previous) {
        const saved = previous.exerciseIds as typeof signature;
        if (
          saved.kind !== signature.kind ||
          saved.exerciseId !== exerciseId ||
          saved.date !== date ||
          saved.timezone !== timezone
        )
          throw new ConflictException(
            'Request ID already used for another completion',
          );
        const logs = await tx.practiceLog.findMany({
          where: { ownerId, id: { in: previous.logIds as string[] } },
        });
        return { log: logs[0] ? { ...logs[0], date } : null };
      }
      const existing = await tx.$queryRaw<{ id: string }[]>`
        SELECT l.id FROM practice_logs l WHERE l.owner_id=${ownerId}::uuid
          AND l.exercise_id=${exerciseId}::uuid AND ${logDay(timezone)}=${date}::date
        LIMIT 1`;
      // A stale client may think this square is empty. Never add a second
      // log in that case, and never replace or delete an existing record.
      const log = existing.length
        ? null
        : await tx.practiceLog.create({
            data: {
              ownerId,
              exerciseId,
              behavioralDate: new Date(date),
              performedAt: wallClockToInstant(date, 12, timezone),
            },
          });
      await tx.practiceRequest.create({
        data: {
          ownerId,
          id: requestId,
          exerciseIds: signature,
          logIds: log ? [log.id] : [],
        },
      });
      return { log: log ? { ...log, date } : null };
    });
  }
  async history(ownerId: string, exerciseId: string) {
    await this.own(this.prisma, ownerId, [exerciseId]);
    return this.prisma.practiceLog.findMany({
      where: { ownerId, exerciseId },
      orderBy: { performedAt: 'desc' },
    });
  }
  schedule(ownerId: string, date: string) {
    return this.prisma.todayItem.findMany({
      where: {
        ownerId,
        scheduledFor: new Date(date),
        exercise: { archivedAt: null, collectionSleeping: false },
      },
      include: { exercise: true },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    });
  }
  add(ownerId: string, date: string, exerciseIds: string[]) {
    return this.locked(ownerId, async (tx) => {
      await this.own(tx, ownerId, exerciseIds);
      const scheduledFor = new Date(date);
      const rows = await tx.todayItem.findMany({
        where: { ownerId, scheduledFor },
      });
      const ids = exerciseIds.filter(
        (id) => !rows.some((r) => r.exerciseId === id),
      );
      const start = Math.max(-1, ...rows.map((r) => r.position)) + 1;
      await tx.todayItem.createMany({
        data: ids.map((exerciseId, i) => ({
          ownerId,
          exerciseId,
          scheduledFor,
          position: start + i,
        })),
        skipDuplicates: true,
      });
      return { added: ids.length };
    });
  }
  remove(ownerId: string, id: string) {
    return this.locked(ownerId, async (tx) => {
      const { count } = await tx.todayItem.deleteMany({
        where: { ownerId, id },
      });
      return { removed: count > 0 };
    });
  }
  reorder(ownerId: string, date: string, exerciseIds: string[]) {
    return this.locked(ownerId, async (tx) => {
      const scheduledFor = new Date(date);
      const rows = await tx.todayItem.findMany({
        where: { ownerId, scheduledFor },
      });
      if (
        rows.length !== exerciseIds.length ||
        rows.some((r) => !exerciseIds.includes(r.exerciseId))
      )
        throw new ConflictException('Schedule changed; refresh and retry');
      for (const [position, exerciseId] of exerciseIds.entries())
        await tx.todayItem.updateMany({
          where: { ownerId, scheduledFor, exerciseId },
          data: { position },
        });
    });
  }
  async stats(ownerId: string, date: string, timezone: string) {
    const rows = await this.rawStats(ownerId, date, timezone);
    return rows.map((row) => {
      const frequency: Frequency =
        (row.frequency as Frequency | null) ??
        frequencyFromTargetPerWeek(row.targetPerWeek);
      const trackingStartedDate = toDateString(row.trackingStartedDate);
      const lastCompletedDate = toDateString(row.lastCompletedDate);
      const { expected14, expected28 } = adherenceTargets(
        frequency,
        trackingStartedDate,
        date,
      );
      return {
        ...row,
        frequency,
        trackingStartedDate,
        lastCompletedDate,
        dueToday: isDueToday(frequency, lastCompletedDate, date),
        expected14,
        expected28,
        status14: practiceStatus(
          frequency,
          trackingStartedDate,
          row.days14,
          expected14,
        ),
        status28: practiceStatus(
          frequency,
          trackingStartedDate,
          row.days28,
          expected28,
        ),
      };
    });
  }

  private async rawStats(
    ownerId: string,
    date: string,
    timezone: string,
  ): Promise<RawStatsRow[]> {
    return this.prisma.$queryRaw<RawStatsRow[]>`
   SELECT e.id AS "exerciseId",
    e.priority AS "priority",
    e.target_per_week AS "targetPerWeek",
    e.frequency AS "frequency",
    (e.tracking_started_at AT TIME ZONE ${timezone})::date AS "trackingStartedDate",
    count(l.id) FILTER (WHERE ${logDay(timezone)} BETWEEN ${date}::date-13 AND ${date}::date)::int AS "count14",
    count(l.id) FILTER (WHERE ${logDay(timezone)} BETWEEN ${date}::date-27 AND ${date}::date)::int AS "count28",
    count(DISTINCT ${logDay(timezone)}) FILTER (WHERE ${logDay(timezone)} BETWEEN ${date}::date-13 AND ${date}::date)::int AS "days14",
    count(DISTINCT ${logDay(timezone)}) FILTER (WHERE ${logDay(timezone)} BETWEEN ${date}::date-27 AND ${date}::date)::int AS "days28",
    count(l.id) FILTER (WHERE ${logDay(timezone)} BETWEEN date_trunc('week',${date}::date)::date AND ${date}::date)::int AS "weekCount",
    coalesce(array_agg(DISTINCT to_char(${logDay(timezone)}, 'YYYY-MM-DD')) FILTER (WHERE ${logDay(timezone)} BETWEEN date_trunc('week',${date}::date)::date AND ${date}::date), '{}') AS "weekDays",
    max(${logDay(timezone)}) AS "lastCompletedDate",
    max(l.performed_at) AS "latest",
    coalesce(json_agg(json_build_object('id',l.id,'performedAt',l.performed_at) ORDER BY l.performed_at DESC,l.id) FILTER (WHERE ${logDay(timezone)}=${date}::date),'[]') AS "todayLogs"
   FROM exercises e LEFT JOIN practice_logs l ON l.exercise_id=e.id AND l.owner_id=e.owner_id
   WHERE e.owner_id=${ownerId}::uuid GROUP BY e.id`;
  }

  /**
   * Per-exercise and per-collection practice analytics for a rolling
   * `days`-length window versus the immediately preceding, equal-length,
   * non-overlapping window. "Qualifying practice session" follows the same
   * definition already used for adherence elsewhere in this file: distinct
   * calendar days with at least one log, not a raw log count - multiple
   * logs on one day aren't double-counted, matching days14/days28 above.
   *
   * Frequency history isn't stored, so both windows are measured against
   * the exercise's *current* configured frequency - exercises are flagged
   * `insufficientHistory` when they didn't exist for the full previous
   * window, so the frontend can show "New" there instead of a misleading
   * comparison, rather than silently comparing against a period before the
   * exercise existed.
   */
  async analytics(
    ownerId: string,
    days: 7 | 14 | 28,
    date: string,
    timezone: string,
    includeArchived = false,
  ) {
    const [rows, collections] = await Promise.all([
      this.rawAnalytics(ownerId, days, date, timezone, includeArchived),
      this.prisma.collection.findMany({
        where: { ownerId },
        orderBy: { name: 'asc' },
        include: { exercises: { select: { exerciseId: true } } },
      }),
    ]);

    const previousWindowStart = addDays(date, -(2 * days - 1));

    const exercises = rows.map((row) => {
      const frequency: Frequency =
        (row.frequency as Frequency | null) ??
        frequencyFromTargetPerWeek(row.targetPerWeek);
      const expected = expectedForWindow(frequency, days);
      const createdDate = toDateString(row.createdAt);
      const insufficientHistory =
        createdDate != null && createdDate > previousWindowStart;
      return {
        exerciseId: row.exerciseId,
        name: row.name,
        priority: row.priority,
        frequency,
        sleeping: row.archivedAt != null,
        expected,
        current: row.currentCount,
        previous: row.previousCount,
        delta: row.currentCount - row.previousCount,
        pace: paceFor(frequency, row.currentCount, expected),
        goalFulfillment: goalFulfillmentPercent(
          frequency,
          row.currentCount,
          expected,
        ),
        previousGoalFulfillment: goalFulfillmentPercent(
          frequency,
          row.previousCount,
          expected,
        ),
        insufficientHistory,
      };
    });

    const exerciseById = new Map(exercises.map((e) => [e.exerciseId, e]));
    const average = (values: number[]) =>
      values.length === 0
        ? null
        : values.reduce((a, b) => a + b, 0) / values.length;

    const collectionCards = collections.map((c) => {
      const members = c.exercises
        .map((ce) => exerciseById.get(ce.exerciseId))
        .filter((e): e is (typeof exercises)[number] => e != null);
      const currentScore = average(
        members
          .map((e) => e.goalFulfillment)
          .filter((v): v is number => v != null),
      );
      const previousScore = average(
        members
          .filter((e) => !e.insufficientHistory)
          .map((e) => e.previousGoalFulfillment)
          .filter((v): v is number => v != null),
      );
      return {
        id: c.id,
        name: c.name,
        exerciseCount: members.length,
        score: currentScore,
        previousScore,
        deltaPp:
          currentScore != null && previousScore != null
            ? currentScore - previousScore
            : null,
      };
    });

    return { days, exercises, collections: collectionCards };
  }

  private async rawAnalytics(
    ownerId: string,
    days: number,
    date: string,
    timezone: string,
    includeArchived: boolean,
  ): Promise<RawAnalyticsRow[]> {
    return this.prisma.$queryRaw<RawAnalyticsRow[]>`
   SELECT e.id AS "exerciseId",
    e.name AS "name",
    e.priority AS "priority",
    e.target_per_week AS "targetPerWeek",
    e.frequency AS "frequency",
    CASE WHEN e.collection_sleeping THEN coalesce(e.archived_at, e.updated_at) ELSE e.archived_at END AS "archivedAt",
    (e.created_at AT TIME ZONE ${timezone})::date AS "createdAt",
    count(DISTINCT ${logDay(timezone)})
      FILTER (WHERE ${logDay(timezone)}
        BETWEEN ${date}::date - (${days}::int - 1) AND ${date}::date)::int
      AS "currentCount",
    count(DISTINCT ${logDay(timezone)})
      FILTER (WHERE ${logDay(timezone)}
        BETWEEN ${date}::date - (2 * ${days}::int - 1)
        AND ${date}::date - ${days}::int)::int
      AS "previousCount"
   FROM exercises e LEFT JOIN practice_logs l ON l.exercise_id=e.id AND l.owner_id=e.owner_id
   WHERE e.owner_id=${ownerId}::uuid
    AND (${includeArchived} OR (e.archived_at IS NULL AND NOT e.collection_sleeping))
   GROUP BY e.id`;
  }
}

interface RawStatsRow {
  exerciseId: string;
  priority: number;
  targetPerWeek: number;
  frequency: string | null;
  trackingStartedDate: Date | null;
  count14: number;
  count28: number;
  days14: number;
  days28: number;
  weekCount: number;
  /** Distinct local dates (YYYY-MM-DD) practiced since the start of the week. */
  weekDays: string[];
  lastCompletedDate: Date | null;
  latest: Date | null;
  todayLogs: { id: string; performedAt: string }[];
}

interface RawAnalyticsRow {
  exerciseId: string;
  name: string;
  priority: number;
  targetPerWeek: number;
  frequency: string | null;
  archivedAt: Date | null;
  createdAt: Date | null;
  currentCount: number;
  previousCount: number;
}
