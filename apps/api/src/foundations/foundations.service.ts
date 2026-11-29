import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { DayService } from '../day/day.service.js';
import { addDays } from '../practice/scheduling.util.js';
import { logDay } from '../practice/practice.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  FOUNDATIONS_PACK,
  FOUNDATIONS_VERSION,
  FOUNDATION_COLLECTIONS,
  FOUNDATION_EXERCISES,
  FOUNDATION_WORKOUTS,
  type FoundationExerciseDef,
} from './foundations.data.js';
import type { InstallFoundationsDto } from './foundations.schemas.js';
import {
  matchExercise,
  recommendWorkouts,
  weekStart,
  type CollectionCoverage,
  type WorkoutRecommendation,
} from './foundations.util.js';

type Db = Prisma.TransactionClient | PrismaService;
type Json = Prisma.JsonValue;

/** What the pack writes into collection metadata. */
interface CollectionFoundation {
  pack: string;
  key: string;
  priority: number;
  weeklyTarget: number;
  version: string;
  /** Every exercise key this pack has ever added - a rerun never re-adds
   * one the user removed. */
  installedExerciseKeys: string[];
}

/** What the pack writes into workout metadata. */
interface WorkoutFoundation {
  pack: string;
  key: string;
  collections: string[];
  version: string;
}

const asObject = (value: Json | undefined): Record<string, Json> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Json>)
    : {};

function collectionFoundation(metadata: Json): CollectionFoundation | null {
  const f = asObject(asObject(metadata).foundation);
  return f.pack === FOUNDATIONS_PACK && typeof f.key === 'string'
    ? {
        pack: FOUNDATIONS_PACK,
        key: f.key,
        priority: typeof f.priority === 'number' ? f.priority : 3,
        weeklyTarget: typeof f.weeklyTarget === 'number' ? f.weeklyTarget : 1,
        version: typeof f.version === 'string' ? f.version : '',
        installedExerciseKeys: Array.isArray(f.installedExerciseKeys)
          ? f.installedExerciseKeys.filter(
              (k): k is string => typeof k === 'string',
            )
          : [],
      }
    : null;
}

function workoutFoundation(metadata: Json): WorkoutFoundation | null {
  const f = asObject(asObject(metadata).foundation);
  return f.pack === FOUNDATIONS_PACK && typeof f.key === 'string'
    ? {
        pack: FOUNDATIONS_PACK,
        key: f.key,
        collections: Array.isArray(f.collections)
          ? f.collections.filter((k): k is string => typeof k === 'string')
          : [],
        version: typeof f.version === 'string' ? f.version : '',
      }
    : null;
}

const exerciseFoundationKey = (metadata: Json) => {
  const key = asObject(metadata).foundationKey;
  return typeof key === 'string' ? key : undefined;
};

const membersOf = (collectionKey: string) =>
  FOUNDATION_EXERCISES.filter((e) => e.collections.includes(collectionKey));

export interface ExercisePlan {
  key: string;
  name: string;
  /** installed: already linked by stable key. reuse: an existing exercise
   * gets linked. create: a new exercise. */
  action: 'installed' | 'reuse' | 'create';
  exerciseId?: string;
  matchedName?: string;
  /** Near-matches a person should look at; the default is to create. */
  flagged?: { id: string; name: string }[];
}

export interface InstallReport {
  dryRun: boolean;
  version: string;
  exercises: ExercisePlan[];
  collections: {
    key: string;
    name: string;
    action: 'installed' | 'create';
    addExercises: number;
  }[];
  workouts: { key: string; name: string; action: 'installed' | 'create' }[];
  summary: {
    reuseExercises: number;
    createExercises: number;
    flaggedExercises: number;
    createCollections: number;
    createWorkouts: number;
    addMemberships: number;
  };
}

export interface FoundationsOverview {
  installed: boolean;
  today: string;
  weekStart: string;
  covered: number;
  total: number;
  collections: CollectionCoverage[];
  recommendations: (WorkoutRecommendation & { exerciseIds: string[] })[];
}

/**
 * MoveStack Foundations: installs the optional starter pack into a user's
 * own library and reports weekly Foundation coverage with workout
 * recommendations. Installed content is ordinary collections, exercises and
 * workouts; the pack only tags them in metadata so it can recognise them.
 */
@Injectable()
export class FoundationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly day: DayService,
  ) {}

  /** Same per-owner row lock Plan and Day use, so a double-tapped install
   * runs once. */
  private locked<T>(
    ownerId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
        return work(tx);
      },
      // ~60 exercises, 14 collections and 16 workouts in one go.
      { timeout: 30_000 },
    );
  }

  async status(ownerId: string) {
    const collections = await this.prisma.collection.findMany({
      where: { ownerId },
      select: { metadata: true },
    });
    const installed = collections
      .map((c) => collectionFoundation(c.metadata))
      .filter((f): f is CollectionFoundation => !!f);
    const versions = [...new Set(installed.map((f) => f.version))].sort();
    return {
      installed: installed.length > 0,
      installedVersion: versions[versions.length - 1] ?? null,
      availableVersion: FOUNDATIONS_VERSION,
      collectionCount: installed.length,
      totalCollections: FOUNDATION_COLLECTIONS.length,
    };
  }

  async install(
    ownerId: string,
    dto: InstallFoundationsDto,
  ): Promise<InstallReport> {
    if (dto.dryRun) return this.plan(this.prisma, ownerId, dto, true);
    return this.locked(ownerId, async (tx) => {
      const report = await this.plan(tx, ownerId, dto, false);
      await this.apply(tx, ownerId, report);
      return report;
    });
  }

  /** Works out every action without writing, so a dry run and the real
   * install agree exactly. */
  private async plan(
    db: Db,
    ownerId: string,
    dto: InstallFoundationsDto,
    dryRun: boolean,
  ): Promise<InstallReport> {
    const [library, collections, workouts] = await Promise.all([
      db.exercise.findMany({
        where: { ownerId },
        select: { id: true, name: true, metadata: true },
      }),
      db.collection.findMany({
        where: { ownerId },
        select: { id: true, metadata: true },
      }),
      db.workout.findMany({
        where: { ownerId },
        select: { id: true, metadata: true },
      }),
    ]);
    const lib = library.map((e) => ({
      id: e.id,
      name: e.name,
      foundationKey: exerciseFoundationKey(e.metadata),
    }));

    // Certain matches first, so a near-miss never steals an exercise that
    // is an exact match for a later pack entry.
    const claimed = new Set<string>();
    const plans = new Map<string, ExercisePlan>();
    const certain = (def: FoundationExerciseDef) => {
      const m = matchExercise(def, lib);
      if (m.kind === 'key') {
        claimed.add(m.id);
        plans.set(def.key, {
          key: def.key,
          name: def.name,
          action: 'installed',
          exerciseId: m.id,
          matchedName: m.name,
        });
      }
    };
    FOUNDATION_EXERCISES.forEach(certain);
    for (const def of FOUNDATION_EXERCISES) {
      if (plans.has(def.key)) continue;
      const m = matchExercise(
        def,
        lib.filter((e) => !claimed.has(e.id)),
      );
      if (m.kind === 'alias') {
        claimed.add(m.id);
        plans.set(def.key, {
          key: def.key,
          name: def.name,
          action: 'reuse',
          exerciseId: m.id,
          matchedName: m.name,
        });
      }
    }
    for (const def of FOUNDATION_EXERCISES) {
      if (plans.has(def.key)) continue;
      const decision = dto.resolutions[def.key];
      if (decision && decision !== 'create') {
        const chosen = lib.find((e) => e.id === decision);
        if (!chosen || claimed.has(chosen.id) || chosen.foundationKey)
          throw new BadRequestException(
            `Resolution for ${def.key} is not an available exercise`,
          );
        claimed.add(chosen.id);
        plans.set(def.key, {
          key: def.key,
          name: def.name,
          action: 'reuse',
          exerciseId: chosen.id,
          matchedName: chosen.name,
        });
        continue;
      }
      const m = matchExercise(
        def,
        lib.filter((e) => !claimed.has(e.id)),
      );
      plans.set(def.key, {
        key: def.key,
        name: def.name,
        action: 'create',
        ...(m.kind === 'ambiguous' && !decision
          ? { flagged: m.candidates }
          : {}),
      });
    }
    const exercises = FOUNDATION_EXERCISES.map((d) => plans.get(d.key)!);

    const installedCollections = new Map(
      collections
        .map((c) => [collectionFoundation(c.metadata)?.key, c] as const)
        .filter(([key]) => !!key),
    );
    const collectionPlans = FOUNDATION_COLLECTIONS.map((def) => {
      const existing = installedCollections.get(def.key);
      const installedKeys = existing
        ? collectionFoundation(existing.metadata)!.installedExerciseKeys
        : [];
      return {
        key: def.key,
        name: def.name,
        action: existing ? ('installed' as const) : ('create' as const),
        addExercises: membersOf(def.key).filter(
          (e) => !installedKeys.includes(e.key),
        ).length,
      };
    });

    const installedWorkouts = new Set(
      workouts
        .map((w) => workoutFoundation(w.metadata)?.key)
        .filter((k): k is string => !!k),
    );
    const workoutPlans = FOUNDATION_WORKOUTS.map((def) => ({
      key: def.key,
      name: def.name,
      action: installedWorkouts.has(def.key)
        ? ('installed' as const)
        : ('create' as const),
    }));

    return {
      dryRun,
      version: FOUNDATIONS_VERSION,
      exercises,
      collections: collectionPlans,
      workouts: workoutPlans,
      summary: {
        reuseExercises: exercises.filter((e) => e.action === 'reuse').length,
        createExercises: exercises.filter((e) => e.action === 'create').length,
        flaggedExercises: exercises.filter((e) => e.flagged).length,
        createCollections: collectionPlans.filter((c) => c.action === 'create')
          .length,
        createWorkouts: workoutPlans.filter((w) => w.action === 'create')
          .length,
        addMemberships: collectionPlans.reduce(
          (sum, c) => sum + c.addExercises,
          0,
        ),
      },
    };
  }

  private async apply(
    tx: Prisma.TransactionClient,
    ownerId: string,
    report: InstallReport,
  ) {
    const defs = new Map(FOUNDATION_EXERCISES.map((d) => [d.key, d]));
    const idByKey = new Map<string, string>();

    for (const plan of report.exercises) {
      const def = defs.get(plan.key)!;
      if (plan.action === 'installed') {
        idByKey.set(plan.key, plan.exerciseId!);
      } else if (plan.action === 'reuse') {
        // Only the stable key is added; the user's name, notes, history,
        // media and memberships are left exactly as they are.
        const current = await tx.exercise.findUniqueOrThrow({
          where: { id: plan.exerciseId! },
          select: { metadata: true },
        });
        await tx.exercise.update({
          where: { id: plan.exerciseId! },
          data: {
            metadata: { ...asObject(current.metadata), foundationKey: def.key },
          },
        });
        idByKey.set(plan.key, plan.exerciseId!);
      } else {
        const created = await tx.exercise.create({
          data: {
            ownerId,
            name: def.name,
            description: def.description,
            notes: def.notes,
            priority: 3,
            targetPerWeek: 0,
            frequency: 'as_needed',
            metadata: {
              foundationKey: def.key,
              source: `MoveStack Foundations v${FOUNDATIONS_VERSION}`,
              tags: ['foundations'],
              ...(def.equipment ? { equipment: def.equipment } : {}),
            },
          },
        });
        idByKey.set(plan.key, created.id);
      }
    }

    const existing = await tx.collection.findMany({
      where: { ownerId },
      select: {
        id: true,
        metadata: true,
        exercises: { select: { exerciseId: true, position: true } },
      },
    });
    const byKey = new Map(
      existing
        .map((c) => [collectionFoundation(c.metadata)?.key, c] as const)
        .filter(([key]) => !!key),
    );

    for (const def of FOUNDATION_COLLECTIONS) {
      const current = byKey.get(def.key);
      const before = current
        ? collectionFoundation(current.metadata)!.installedExerciseKeys
        : [];
      const toAdd = membersOf(def.key).filter((e) => !before.includes(e.key));
      const foundation: CollectionFoundation = {
        pack: FOUNDATIONS_PACK,
        key: def.key,
        // A user's own priority/target edits survive a rerun.
        priority: current
          ? collectionFoundation(current.metadata)!.priority
          : def.priority,
        weeklyTarget: current
          ? collectionFoundation(current.metadata)!.weeklyTarget
          : def.weeklyTarget,
        version: FOUNDATIONS_VERSION,
        installedExerciseKeys: [...before, ...toAdd.map((e) => e.key)],
      };

      let collectionId: string;
      let nextPosition: number;
      let present = new Set<string>();
      if (current) {
        if (toAdd.length === 0) continue;
        collectionId = current.id;
        present = new Set(current.exercises.map((m) => m.exerciseId));
        nextPosition =
          Math.max(-1, ...current.exercises.map((m) => m.position)) + 1;
        await tx.collection.update({
          where: { id: collectionId },
          data: {
            metadata: {
              ...asObject(current.metadata),
              foundation: { ...foundation },
            },
          },
        });
      } else {
        const created = await tx.collection.create({
          data: {
            ownerId,
            name: def.name,
            description: def.description,
            metadata: { foundation: { ...foundation } },
          },
        });
        collectionId = created.id;
        nextPosition = 0;
      }

      const rows = toAdd
        .map((e) => idByKey.get(e.key)!)
        .filter((id) => !present.has(id))
        .map((exerciseId, i) => ({
          collectionId,
          exerciseId,
          position: nextPosition + i,
        }));
      if (rows.length > 0)
        await tx.collectionExercise.createMany({
          data: rows,
          skipDuplicates: true,
        });
    }

    const installedWorkouts = new Set(
      (
        await tx.workout.findMany({
          where: { ownerId },
          select: { metadata: true },
        })
      )
        .map((w) => workoutFoundation(w.metadata)?.key)
        .filter((k): k is string => !!k),
    );
    for (const def of FOUNDATION_WORKOUTS) {
      // Never rewritten once installed - it's the user's workout now.
      if (installedWorkouts.has(def.key)) continue;
      const foundation: WorkoutFoundation = {
        pack: FOUNDATIONS_PACK,
        key: def.key,
        collections: def.collections,
        version: FOUNDATIONS_VERSION,
      };
      await tx.workout.create({
        data: {
          ownerId,
          name: def.name,
          description: def.description,
          metadata: { foundation: { ...foundation } },
          exercises: {
            create: def.exercises.map((item, position) => ({
              exerciseId: idByKey.get(item.exercise)!,
              position,
              sets: item.sets ?? null,
              reps: item.reps ?? null,
              durationSeconds: item.durationSeconds ?? null,
              restSeconds: item.restSeconds ?? null,
            })),
          },
        },
      });
    }
  }

  /**
   * This week's Foundation coverage (Monday-start, on the behavioral day -
   * the same week as practice stats) plus up to three workouts for what's
   * uncovered. Coverage counts completed logs only; a log from an exercise
   * done alone or inside a workout counts the same, and one exercise can
   * cover every Foundation collection it belongs to.
   */
  async overview(
    ownerId: string,
    timezone?: string,
  ): Promise<FoundationsOverview> {
    const state = await this.day.get(ownerId, timezone);
    const zone = timezone ?? state.timezone;
    const today = state.behavioralDate;
    const start = weekStart(today);
    const end = addDays(start, 6);

    const [collections, workouts] = await Promise.all([
      this.prisma.collection.findMany({
        where: { ownerId },
        select: {
          id: true,
          name: true,
          metadata: true,
          exercises: { select: { exerciseId: true } },
        },
      }),
      this.prisma.workout.findMany({
        where: { ownerId },
        select: {
          id: true,
          name: true,
          metadata: true,
          exercises: {
            select: { exerciseId: true },
            orderBy: { position: 'asc' },
          },
        },
      }),
    ]);
    const foundations = collections
      .map((c) => ({ c, f: collectionFoundation(c.metadata) }))
      .filter(
        (
          x,
        ): x is { c: (typeof collections)[number]; f: CollectionFoundation } =>
          !!x.f,
      );
    if (foundations.length === 0)
      return {
        installed: false,
        today,
        weekStart: start,
        covered: 0,
        total: 0,
        collections: [],
        recommendations: [],
      };

    const exerciseIds = [
      ...new Set(
        foundations.flatMap(({ c }) => c.exercises.map((e) => e.exerciseId)),
      ),
    ];
    const practice = exerciseIds.length
      ? await this.prisma.$queryRaw<
          { exerciseId: string; last: string | null; weekDays: string[] }[]
        >`
          SELECT l.exercise_id AS "exerciseId",
            to_char(max(${logDay(zone)}), 'YYYY-MM-DD') AS "last",
            coalesce(array_agg(DISTINCT to_char(${logDay(zone)}, 'YYYY-MM-DD'))
              FILTER (WHERE ${logDay(zone)} BETWEEN ${start}::date AND ${today}::date), '{}') AS "weekDays"
          FROM practice_logs l
          WHERE l.owner_id = ${ownerId}::uuid
            AND l.exercise_id = ANY(${exerciseIds}::uuid[])
            AND ${logDay(zone)} <= ${today}::date
          GROUP BY l.exercise_id`
      : [];
    const byExercise = new Map(practice.map((p) => [p.exerciseId, p]));

    const plan = await this.prisma.planItem.findMany({
      where: {
        ownerId,
        date: { gte: new Date(start), lte: new Date(end) },
      },
      select: { date: true, targetType: true, targetId: true },
    });
    const restOfWeek = plan.filter(
      (p) => p.date.toISOString().slice(0, 10) >= today,
    );
    // Which Foundation collections each exercise currently belongs to, so a
    // workout covers what its exercises cover *now* - edits to the workout or
    // the collections are reflected, not the pack's original intent.
    const keysByExercise = new Map<string, Set<string>>();
    for (const { c, f } of foundations)
      for (const { exerciseId } of c.exercises) {
        const keys = keysByExercise.get(exerciseId) ?? new Set<string>();
        keys.add(f.key);
        keysByExercise.set(exerciseId, keys);
      }
    const foundationWorkouts = workouts
      .filter((w) => workoutFoundation(w.metadata))
      .map((w) => {
        const exerciseIds = w.exercises.map((e) => e.exerciseId);
        const keys = new Set(
          exerciseIds.flatMap((id) => [...(keysByExercise.get(id) ?? [])]),
        );
        return {
          workoutId: w.id,
          name: w.name,
          exerciseIds,
          collectionKeys: [...keys],
        };
      });
    const workoutById = new Map(
      foundationWorkouts.map((w) => [w.workoutId, w]),
    );

    const order = new Map(FOUNDATION_COLLECTIONS.map((d, i) => [d.key, i]));
    const coverage: CollectionCoverage[] = foundations
      .map(({ c, f }) => {
        const members = new Set(c.exercises.map((e) => e.exerciseId));
        const days = new Set<string>();
        let last: string | null = null;
        for (const id of members) {
          const p = byExercise.get(id);
          if (!p) continue;
          p.weekDays.forEach((d) => days.add(d));
          if (p.last && (!last || p.last > last)) last = p.last;
        }
        const scheduled = restOfWeek.some(
          (p) =>
            (p.targetType === 'exercise' && members.has(p.targetId)) ||
            (p.targetType === 'collection' && p.targetId === c.id) ||
            (p.targetType === 'workout' &&
              !!workoutById.get(p.targetId)?.collectionKeys.includes(f.key)),
        );
        return {
          key: f.key,
          collectionId: c.id,
          name: c.name,
          priority: f.priority,
          weeklyTarget: f.weeklyTarget,
          practiceDays: days.size,
          covered: days.size >= f.weeklyTarget,
          lastPracticed: last,
          scheduled,
        };
      })
      .sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));

    const scheduledWorkoutIds = new Set(
      plan.filter((p) => p.targetType === 'workout').map((p) => p.targetId),
    );
    const recommendations = recommendWorkouts({
      coverage,
      workouts: foundationWorkouts.map((w) => ({
        workoutId: w.workoutId,
        name: w.name,
        collectionKeys: w.collectionKeys,
        exerciseCount: w.exerciseIds.length,
      })),
      scheduledWorkoutIds,
      today,
    }).map((r) => ({
      ...r,
      exerciseIds: workoutById.get(r.workoutId)!.exerciseIds,
    }));

    return {
      installed: true,
      today,
      weekStart: start,
      covered: coverage.filter((c) => c.covered).length,
      total: coverage.length,
      collections: coverage,
      recommendations,
    };
  }
}
