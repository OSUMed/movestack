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
  goalFulfillmentPercent,
  isDueToday,
  paceFor,
  practiceStatus,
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
        exercise: { archivedAt: null },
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
      if (ids.length) {
        const { _max } = await tx.planItem.aggregate({
          where: { ownerId, date: scheduledFor },
          _max: { position: true },
        });
        const first = (_max.position ?? -1) + 1;
        await tx.planItem.createMany({
          data: ids.map((exerciseId, index) => ({
            ownerId,
            date: scheduledFor,
            targetType: 'exercise',
            targetId: exerciseId,
            position: first + index,
          })),
          skipDuplicates: true,
        });
      }
      return { added: ids.length };
    });
  }
  remove(ownerId: string, id: string) {
    return this.locked(ownerId, async (tx) => {
      const item = await tx.todayItem.findFirst({ where: { ownerId, id } });
      if (!item) return { removed: false };
      await tx.planItem.deleteMany({
        where: {
          ownerId,
          date: item.scheduledFor,
          targetType: 'exercise',
          targetId: item.exerciseId,
        },
      });
      await tx.todayItem.delete({ where: { id } });
      return { removed: true };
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
      // Cadence comes from the weekly target alone; a sleeping exercise has
      // no goal while it sleeps (its target is kept for when it wakes).
      const target = row.sleeping ? 0 : row.targetPerWeek;
      const trackingStartedDate = toDateString(row.trackingStartedDate);
      const lastCompletedDate = toDateString(row.lastCompletedDate);
      const { expected14, expected28 } = adherenceTargets(
        target,
        trackingStartedDate,
        date,
      );
      return {
        ...row,
        trackingStartedDate,
        lastCompletedDate,
        dueToday: isDueToday(target, lastCompletedDate, date),
        expected14,
        expected28,
        status14: practiceStatus(
          target,
          trackingStartedDate,
          row.days14,
          expected14,
        ),
        status28: practiceStatus(
          target,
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
    e.name AS "name",
    e.priority AS "priority",
    e.target_per_week AS "targetPerWeek",
    (e.archived_at IS NOT NULL) AS "sleeping",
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
   * Target history isn't stored, so both windows are measured against the
   * *current* weekly target - exercises are flagged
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
    const previousWindowStart = addDays(date, -(2 * days - 1));
    const [rows, collections, collectionDays] = await Promise.all([
      this.rawAnalytics(ownerId, days, date, timezone, includeArchived),
      this.prisma.collection.findMany({
        where: { ownerId, ...(includeArchived ? {} : { sleeping: false }) },
        orderBy: { name: 'asc' },
        include: { exercises: { select: { exerciseId: true } } },
      }),
      this.rawCollectionWindows(ownerId, days, date, timezone),
    ]);

    const exercises = rows.map((row) => {
      const sleeping = row.archivedAt != null;
      // Goal achievement uses the configured weekly target only; target 0
      // (or sleeping) means no goal - activity is still reported.
      const expected = sleeping
        ? 0
        : expectedForWindow(row.targetPerWeek, days);
      const createdDate = toDateString(row.createdAt);
      const insufficientHistory =
        createdDate != null && createdDate > previousWindowStart;
      return {
        exerciseId: row.exerciseId,
        name: row.name,
        priority: row.priority,
        targetPerWeek: row.targetPerWeek,
        sleeping,
        expected,
        current: row.currentCount,
        previous: row.previousCount,
        delta: row.currentCount - row.previousCount,
        pace: paceFor(row.currentCount, expected),
        goalFulfillment: goalFulfillmentPercent(row.currentCount, expected),
        previousGoalFulfillment: goalFulfillmentPercent(
          row.previousCount,
          expected,
        ),
        insufficientHistory,
      };
    });

    const windows = new Map(collectionDays.map((w) => [w.collectionId, w]));
    // A collection's goal is its own weekly target, met by distinct practice
    // days of its current exercises - the same rule as weekly progress.
    const collectionCards = collections.map((c) => {
      const w = windows.get(c.id);
      const current = w?.currentDays ?? 0;
      const previous = w?.previousDays ?? 0;
      const expected = c.sleeping ? 0 : expectedForWindow(c.weeklyTarget, days);
      const score = goalFulfillmentPercent(current, expected);
      const previousScore = goalFulfillmentPercent(previous, expected);
      return {
        id: c.id,
        name: c.name,
        exerciseCount: c.exercises.length,
        weeklyTarget: c.weeklyTarget,
        priority: c.priority,
        sleeping: c.sleeping,
        expected,
        activeDays: current,
        previousActiveDays: previous,
        score,
        previousScore,
        deltaPp:
          score != null && previousScore != null ? score - previousScore : null,
      };
    });

    return { days, exercises, collections: collectionCards };
  }

  /**
   * Every collection with its goal attributes and this week's distinct
   * practice days (Monday-start, behavioral day, completed logs only) from
   * its *current* exercises - the one collection progress calculation that
   * weekly progress, Foundation Coverage, collection details and suggestions
   * all read. Two exercises on one day are one day; scheduling never counts.
   */
  async collectionProgress(ownerId: string, date: string, timezone: string) {
    const [collections, practice] = await Promise.all([
      this.prisma.collection.findMany({
        where: { ownerId },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          weeklyTarget: true,
          priority: true,
          sleeping: true,
          metadata: true,
          exercises: { select: { exerciseId: true } },
        },
      }),
      this.prisma.$queryRaw<
        {
          collectionId: string;
          weekDays: string[];
          lastPracticed: string | null;
        }[]
      >`
        SELECT ce.collection_id AS "collectionId",
          coalesce(array_agg(DISTINCT to_char(${logDay(timezone)}, 'YYYY-MM-DD'))
            FILTER (WHERE ${logDay(timezone)} BETWEEN date_trunc('week', ${date}::date)::date AND ${date}::date), '{}') AS "weekDays",
          to_char(max(${logDay(timezone)}) FILTER (WHERE ${logDay(timezone)} <= ${date}::date), 'YYYY-MM-DD') AS "lastPracticed"
        FROM collection_exercises ce
        JOIN collections c ON c.id = ce.collection_id AND c.owner_id = ${ownerId}::uuid
        JOIN practice_logs l ON l.exercise_id = ce.exercise_id AND l.owner_id = c.owner_id
        GROUP BY ce.collection_id`,
    ]);
    const byId = new Map(practice.map((p) => [p.collectionId, p]));
    return collections.map((c) => {
      const p = byId.get(c.id);
      const weekDays = [...(p?.weekDays ?? [])].sort();
      const foundation = (c.metadata as { foundation?: { key?: unknown } })
        ?.foundation;
      return {
        id: c.id,
        name: c.name,
        weeklyTarget: c.weeklyTarget,
        priority: c.priority,
        sleeping: c.sleeping,
        foundationKey:
          typeof foundation?.key === 'string' ? foundation.key : null,
        exerciseIds: c.exercises.map((e) => e.exerciseId),
        weekDays,
        practicedToday: weekDays.includes(date),
        lastPracticed: p?.lastPracticed ?? null,
      };
    });
  }

  /** Distinct practice days per collection in the current and previous
   * analytics windows, from its current exercises. */
  private rawCollectionWindows(
    ownerId: string,
    days: number,
    date: string,
    timezone: string,
  ) {
    return this.prisma.$queryRaw<
      { collectionId: string; currentDays: number; previousDays: number }[]
    >`
      SELECT ce.collection_id AS "collectionId",
        count(DISTINCT ${logDay(timezone)}) FILTER (WHERE ${logDay(timezone)}
          BETWEEN ${date}::date - (${days}::int - 1) AND ${date}::date)::int AS "currentDays",
        count(DISTINCT ${logDay(timezone)}) FILTER (WHERE ${logDay(timezone)}
          BETWEEN ${date}::date - (2 * ${days}::int - 1) AND ${date}::date - ${days}::int)::int AS "previousDays"
      FROM collection_exercises ce
      JOIN collections c ON c.id = ce.collection_id AND c.owner_id = ${ownerId}::uuid
      JOIN practice_logs l ON l.exercise_id = ce.exercise_id AND l.owner_id = c.owner_id
      GROUP BY ce.collection_id`;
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
    e.archived_at AS "archivedAt",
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
    AND (${includeArchived} OR e.archived_at IS NULL)
   GROUP BY e.id`;
  }
}

interface RawStatsRow {
  exerciseId: string;
  name: string;
  priority: number;
  targetPerWeek: number;
  sleeping: boolean;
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
  archivedAt: Date | null;
  createdAt: Date | null;
  currentCount: number;
  previousCount: number;
}
