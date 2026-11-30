import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { PlanItem, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { CollectionsService } from '../collections/collections.service.js';
import { WorkoutsService } from '../workouts/workouts.service.js';
import { wallClock } from '../day/day.util.js';
import { addDays } from '../practice/scheduling.util.js';
import { assertFound } from '../common/assert-found.js';
import type {
  ClearPlanDto,
  CopyPlanDayDto,
  CreatePlanItemDto,
  MovePlanItemDto,
  PlanTargetType,
  ReorderPlanDayDto,
} from './plan.schemas.js';

@Injectable()
export class PlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exercises: ExercisesService,
    private readonly collections: CollectionsService,
    private readonly workouts: WorkoutsService,
  ) {}

  // Serialize this owner's plan mutations, including concurrent tabs and
  // double-fired drop events - same pattern as practice.service.ts.
  private async locked<T>(
    ownerId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  /** Validates a plan target exists and is owned by this user, dispatching
   * to the right service's own 404 - the "id belongs to one of several
   * tables" check nothing else in the app needed until now. */
  private async resolveTarget(
    ownerId: string,
    targetType: PlanTargetType,
    targetId: string,
  ) {
    if (targetType === 'exercise') return this.exercises.get(ownerId, targetId);
    if (targetType === 'collection')
      return this.collections.get(ownerId, targetId);
    return this.workouts.get(ownerId, targetId);
  }

  /** Batch-resolves every target referenced in `items` (one query per type,
   * not N+1), attaching the live exercise/collection/workout object - or
   * `missing: true` if it's been deleted since. Collections/workouts carry
   * their *current* constituent exercises, never a snapshot. */
  private async hydrate(
    items: { targetType: string; targetId: string }[],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const idsByType = {
      exercise: [] as string[],
      collection: [] as string[],
      workout: [] as string[],
    };
    for (const item of items) {
      idsByType[item.targetType as PlanTargetType]?.push(item.targetId);
    }

    const [exerciseRows, collectionRows, workoutRows] = await Promise.all([
      idsByType.exercise.length
        ? db.exercise.findMany({
            where: { id: { in: idsByType.exercise } },
            include: { media: true },
          })
        : [],
      idsByType.collection.length
        ? db.collection.findMany({
            where: { id: { in: idsByType.collection } },
            include: {
              exercises: {
                orderBy: { position: 'asc' },
                include: { exercise: true },
              },
            },
          })
        : [],
      idsByType.workout.length
        ? db.workout.findMany({
            where: { id: { in: idsByType.workout } },
            include: {
              exercises: {
                orderBy: { position: 'asc' },
                include: { exercise: true },
              },
            },
          })
        : [],
    ]);

    const exerciseById = new Map(exerciseRows.map((e) => [e.id, e]));
    const collectionById = new Map(collectionRows.map((c) => [c.id, c]));
    const workoutById = new Map(workoutRows.map((w) => [w.id, w]));

    return (item: { targetType: string; targetId: string }) => {
      if (item.targetType === 'exercise') {
        const exercise = exerciseById.get(item.targetId);
        return exercise ? { exercise } : { missing: true as const };
      }
      if (item.targetType === 'collection') {
        const collection = collectionById.get(item.targetId);
        return collection ? { collection } : { missing: true as const };
      }
      const workout = workoutById.get(item.targetId);
      return workout ? { workout } : { missing: true as const };
    };
  }

  async list(ownerId: string, start: string, end: string) {
    const rows = await this.prisma.planItem.findMany({
      where: { ownerId, date: { gte: new Date(start), lte: new Date(end) } },
      orderBy: [{ date: 'asc' }, { position: 'asc' }, { id: 'asc' }],
    });
    const resolve = await this.hydrate(rows);
    return rows.map((row) => ({
      ...row,
      date: row.date.toISOString().slice(0, 10),
      ...resolve(row),
    }));
  }

  async create(ownerId: string, dto: CreatePlanItemDto) {
    await this.resolveTarget(ownerId, dto.targetType, dto.targetId);

    return this.locked(ownerId, async (tx) => {
      const date = new Date(dto.date);
      const existing = await tx.planItem.findFirst({
        where: {
          ownerId,
          date,
          targetType: dto.targetType,
          targetId: dto.targetId,
        },
      });
      // Idempotent: a double-fired drop event returns the existing
      // assignment unchanged rather than erroring.
      if (dto.targetType === 'exercise')
        await this.scheduleExercises(tx, ownerId, date, [dto.targetId]);
      if (existing) return existing;

      const siblings = await tx.planItem.findMany({ where: { ownerId, date } });
      const position = Math.max(-1, ...siblings.map((s) => s.position)) + 1;

      return tx.planItem.create({
        data: {
          ownerId,
          date,
          targetType: dto.targetType,
          targetId: dto.targetId,
          position,
        },
      });
    });
  }

  /** Cross-day move only, appended to the end of the destination day -
   * same-day reordering is reorderDay(). */
  async move(ownerId: string, id: string, dto: MovePlanItemDto) {
    return this.locked(ownerId, async (tx) => {
      const item = assertFound(
        await tx.planItem.findFirst({ where: { id, ownerId } }),
        'Plan item not found',
      );

      return this.moveWithinTransaction(tx, ownerId, item, new Date(dto.date));
    });
  }

  /** Transfers an exercise assignment out of the Today queue in the same
   * transaction that moves it to the destination day. Practice logs stay put. */
  moveTodayItem(ownerId: string, id: string, dto: MovePlanItemDto) {
    return this.locked(ownerId, async (tx) => {
      const source = assertFound(
        await tx.todayItem.findFirst({
          where: { id, ownerId, exercise: { ownerId, archivedAt: null } },
        }),
        'Today assignment not found',
      );
      const date = new Date(dto.date);
      if (source.scheduledFor.getTime() === date.getTime()) {
        throw new BadRequestException('Choose a different date');
      }
      const planItem = await tx.planItem.findFirst({
        where: {
          ownerId,
          date: source.scheduledFor,
          targetType: 'exercise',
          targetId: source.exerciseId,
        },
      });
      const target = {
        targetType: 'exercise' as const,
        targetId: source.exerciseId,
      };
      const moved = planItem
        ? await this.moveWithinTransaction(tx, ownerId, planItem, date)
        : await tx.planItem.create({
            data: {
              ownerId,
              date,
              ...target,
              position: await this.destinationPosition(
                tx,
                ownerId,
                date,
                target,
              ),
            },
          });
      if (!planItem)
        await this.movePracticeAssignment(
          tx,
          ownerId,
          source.exerciseId,
          source.scheduledFor,
          date,
        );
      return moved;
    });
  }

  private async destinationPosition(
    tx: Prisma.TransactionClient,
    ownerId: string,
    date: Date,
    target: { targetType: string; targetId: string },
  ) {
    const { targetType, targetId } = target;
    const duplicate = await tx.planItem.findFirst({
      where: { ownerId, date, targetType, targetId },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('Already scheduled on the destination date');
    }
    const { _max } = await tx.planItem.aggregate({
      where: { ownerId, date },
      _max: { position: true },
    });
    return (_max.position ?? -1) + 1;
  }

  private async moveWithinTransaction(
    tx: Prisma.TransactionClient,
    ownerId: string,
    item: PlanItem,
    date: Date,
  ) {
    if (item.date.getTime() === date.getTime()) return item;
    const position = await this.destinationPosition(tx, ownerId, date, item);
    const moved = await tx.planItem.update({
      where: { id: item.id },
      data: { date, position },
    });
    if (item.targetType === 'exercise') {
      const exercise = await tx.exercise.findFirst({
        where: { id: item.targetId, ownerId },
        select: { id: true },
      });
      if (exercise)
        await this.movePracticeAssignment(
          tx,
          ownerId,
          exercise.id,
          item.date,
          date,
        );
    }
    return moved;
  }

  private async scheduleExercises(
    tx: Prisma.TransactionClient,
    ownerId: string,
    date: Date,
    exerciseIds: string[],
  ) {
    if (!exerciseIds.length) return;
    const { _max } = await tx.todayItem.aggregate({
      where: { ownerId, scheduledFor: date },
      _max: { position: true },
    });
    const start = (_max.position ?? -1) + 1;
    await tx.todayItem.createMany({
      data: exerciseIds.map((exerciseId, index) => ({
        ownerId,
        exerciseId,
        scheduledFor: date,
        position: start + index,
      })),
      skipDuplicates: true,
    });
  }

  private async movePracticeAssignment(
    tx: Prisma.TransactionClient,
    ownerId: string,
    exerciseId: string,
    from: Date,
    to: Date,
  ) {
    await this.scheduleExercises(tx, ownerId, to, [exerciseId]);
    await tx.todayItem.deleteMany({
      where: { ownerId, exerciseId, scheduledFor: from },
    });
  }

  reorderDay(ownerId: string, dto: ReorderPlanDayDto) {
    return this.locked(ownerId, async (tx) => {
      const date = new Date(dto.date);
      const rows = await tx.planItem.findMany({ where: { ownerId, date } });
      if (
        rows.length !== dto.itemIds.length ||
        rows.some((r) => !dto.itemIds.includes(r.id))
      ) {
        throw new ConflictException('Schedule changed; refresh and retry');
      }
      for (const [position, id] of dto.itemIds.entries()) {
        await tx.planItem.updateMany({
          where: { id, ownerId },
          data: { position },
        });
      }
    });
  }

  clear(ownerId: string, dto: ClearPlanDto) {
    return this.locked(ownerId, async (tx) => {
      // Plan uses calendar dates. The behavioral Today session and its
      // practice logs live in separate tables.
      const date =
        dto.scope === 'day'
          ? dto.date
          : addDays(wallClock(new Date(Date.now()), dto.timezone).date, 1);
      const where = {
        ownerId,
        date: dto.scope === 'day' ? new Date(date) : { gte: new Date(date) },
      };
      await tx.todayItem.deleteMany({
        where: {
          ownerId,
          OR: (
            await tx.planItem.findMany({
              where: { ...where, targetType: 'exercise' },
              select: { date: true, targetId: true },
            })
          ).map(({ date, targetId }) => ({
            scheduledFor: date,
            exerciseId: targetId,
          })),
        },
      });
      const { count } = await tx.planItem.deleteMany({ where });
      return { count, date };
    });
  }

  copyDay(ownerId: string, { from, to }: CopyPlanDayDto) {
    return this.locked(ownerId, async (tx) => {
      const source = await tx.planItem.findMany({
        where: { ownerId, date: new Date(from) },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      if (!source.length) return { count: 0 };
      const date = new Date(to);
      const destination = await tx.planItem.findMany({
        where: { ownerId, date },
        select: { targetType: true, targetId: true, position: true },
      });
      const occupied = new Set(
        destination.map((row) => row.targetType + ':' + row.targetId),
      );
      const available = source.filter(
        (row) => !occupied.has(row.targetType + ':' + row.targetId),
      );
      if (!available.length) return { count: 0 };

      const resolve = await this.hydrate(available, tx);
      const eligible = available.filter((row) => !resolve(row).missing);
      if (!eligible.length) return { count: 0 };
      const start =
        destination.reduce((last, row) => Math.max(last, row.position), -1) + 1;
      await this.scheduleExercises(
        tx,
        ownerId,
        date,
        eligible
          .filter((row) => row.targetType === 'exercise')
          .map((row) => row.targetId),
      );
      return tx.planItem.createMany({
        data: eligible.map(({ targetType, targetId }, index) => ({
          ownerId,
          date,
          targetType,
          targetId,
          position: start + index,
        })),
      });
    });
  }

  remove(ownerId: string, id: string) {
    return this.locked(ownerId, async (tx) => {
      const item = assertFound(
        await tx.planItem.findFirst({ where: { id, ownerId } }),
        'Plan item not found',
      );
      if (item.targetType === 'exercise')
        await tx.todayItem.deleteMany({
          where: {
            ownerId,
            exerciseId: item.targetId,
            scheduledFor: item.date,
          },
        });
      await tx.planItem.delete({ where: { id } });
    });
  }
}
