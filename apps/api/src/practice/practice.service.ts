import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  adherenceTargets,
  frequencyFromTargetPerWeek,
  isDueToday,
  practiceStatus,
  type Frequency,
} from './scheduling.util.js';

/** Postgres returns `date` columns as a JS Date at UTC midnight; this reads
 * that back as the plain YYYY-MM-DD the column actually represents. */
function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

@Injectable()
export class PracticeService {
  constructor(private readonly prisma: PrismaService) {}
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
  complete(ownerId: string, exerciseIds: string[], requestId: string) {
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
      const logs = await tx.practiceLog.createManyAndReturn({
        data: ids.map((exerciseId) => ({ ownerId, exerciseId })),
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
  async history(ownerId: string, exerciseId: string) {
    await this.own(this.prisma, ownerId, [exerciseId]);
    return this.prisma.practiceLog.findMany({
      where: { ownerId, exerciseId },
      orderBy: { performedAt: 'desc' },
    });
  }
  schedule(ownerId: string, date: string) {
    return this.prisma.todayItem.findMany({
      where: { ownerId, scheduledFor: new Date(date) },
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
      await tx.todayItem.deleteMany({ where: { ownerId, id } });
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
    count(l.id) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date BETWEEN ${date}::date-13 AND ${date}::date)::int AS "count14",
    count(l.id) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date BETWEEN ${date}::date-27 AND ${date}::date)::int AS "count28",
    count(DISTINCT (l.performed_at AT TIME ZONE ${timezone})::date) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date BETWEEN ${date}::date-13 AND ${date}::date)::int AS "days14",
    count(DISTINCT (l.performed_at AT TIME ZONE ${timezone})::date) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date BETWEEN ${date}::date-27 AND ${date}::date)::int AS "days28",
    count(l.id) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date BETWEEN date_trunc('week',${date}::date)::date AND ${date}::date)::int AS "weekCount",
    max((l.performed_at AT TIME ZONE ${timezone})::date) AS "lastCompletedDate",
    max(l.performed_at) AS "latest",
    coalesce(json_agg(json_build_object('id',l.id,'performedAt',l.performed_at) ORDER BY l.performed_at DESC,l.id) FILTER (WHERE (l.performed_at AT TIME ZONE ${timezone})::date=${date}::date),'[]') AS "todayLogs"
   FROM exercises e LEFT JOIN practice_logs l ON l.exercise_id=e.id AND l.owner_id=e.owner_id
   WHERE e.owner_id=${ownerId}::uuid GROUP BY e.id`;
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
  lastCompletedDate: Date | null;
  latest: Date | null;
  todayLogs: { id: string; performedAt: string }[];
}
