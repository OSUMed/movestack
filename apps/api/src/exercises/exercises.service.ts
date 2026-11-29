import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertFound } from '../common/assert-found.js';
import type {
  AddExerciseMediaDto,
  BulkUpdateExercisesDto,
  CreateExerciseDto,
  ListExercisesQuery,
  UpdateExerciseDto,
} from './exercises.schemas.js';

/** Zod's `z.record()` output isn't structurally identical to Prisma's JSON
 * input type (which also allows arrays/primitives) - the metadata CHECK
 * constraint, not this cast, is what actually keeps it an object. */
function asJsonInput(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

@Injectable()
export class ExercisesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(ownerId: string, query: ListExercisesQuery) {
    const rows = await this.prisma.exercise.findMany({
      where: {
        ownerId,
        visibility: query.visibility,
        name: query.search
          ? { contains: query.search, mode: 'insensitive' }
          : undefined,
        OR:
          query.status === 'sleeping'
            ? [{ archivedAt: { not: null } }, { collectionSleeping: true }]
            : undefined,
        collectionSleeping: query.status === 'active' ? false : undefined,
        archivedAt: query.status === 'active' ? null : undefined,
      },
      include: {
        media: true,
        collectionExercises: {
          include: { collection: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((e) => ({
      ...e,
      independentlySleeping: e.archivedAt != null,
      archivedAt: e.archivedAt ?? (e.collectionSleeping ? e.updatedAt : null),
    }));
  }

  async get(ownerId: string, id: string) {
    const exercise = await this.prisma.exercise.findFirst({
      where: { id, ownerId },
      include: {
        media: { orderBy: { createdAt: 'asc' } },
        collectionExercises: {
          include: { collection: { select: { id: true, name: true } } },
        },
      },
    });
    const found = assertFound(exercise, 'Exercise not found');
    return {
      ...found,
      independentlySleeping: found.archivedAt != null,
      archivedAt:
        found.archivedAt ?? (found.collectionSleeping ? found.updatedAt : null),
    };
  }

  create(
    ownerId: string,
    dto: CreateExerciseDto,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    return db.exercise.create({
      data: { ...dto, ownerId, metadata: asJsonInput(dto.metadata) },
    });
  }

  /** Explicit same-name candidates avoid silently merging existing variants.
   * Lock the owner so concurrent retries of this operation keep one record. */
  createOrReuse(ownerId: string, dto: CreateExerciseDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
      const matches = await tx.exercise.findMany({
        where: { ownerId, name: { equals: dto.name, mode: 'insensitive' } },
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
        take: 10,
      });
      if (matches.length === 1)
        return { status: 'reused' as const, exercise: matches[0] };
      if (matches.length > 1)
        return { status: 'ambiguous' as const, candidates: matches };
      return {
        status: 'created' as const,
        exercise: await this.create(ownerId, dto, tx),
      };
    });
  }

  async patchMetadata(ownerId: string, id: string, dto: UpdateExerciseDto) {
    if (dto.metadata === undefined) return this.update(ownerId, id, dto);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM exercises WHERE id=${id}::uuid AND owner_id=${ownerId}::uuid FOR UPDATE`;
      const row = await tx.exercise.findFirst({
        where: { id, ownerId },
        select: { metadata: true },
      });
      const existing = assertFound(row, 'Exercise not found').metadata;
      const previous =
        existing && typeof existing === 'object' && !Array.isArray(existing)
          ? existing
          : {};
      return this.update(
        ownerId,
        id,
        { ...dto, metadata: { ...previous, ...dto.metadata } },
        tx,
      );
    });
  }

  async update(
    ownerId: string,
    id: string,
    dto: UpdateExerciseDto,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    // updateMany, not update: scopes the WHERE to ownerId so a non-owner's
    // request can't even target someone else's row for the update attempt.
    const { count } = await db.exercise.updateMany({
      where: { id, ownerId },
      data: {
        ...dto,
        metadata: dto.metadata ? asJsonInput(dto.metadata) : undefined,
      },
    });
    assertFound(count > 0 ? true : null, 'Exercise not found');
    return db.exercise.findFirst({ where: { id, ownerId } });
  }

  async remove(ownerId: string, id: string) {
    const { count } = await this.prisma.exercise.deleteMany({
      where: { id, ownerId },
    });
    assertFound(count > 0 ? true : null, 'Exercise not found');
  }

  async listMedia(ownerId: string, exerciseId: string) {
    await this.get(ownerId, exerciseId); // 404s if not found/not owned
    return this.prisma.exerciseMedia.findMany({
      where: { exerciseId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addMedia(
    ownerId: string,
    exerciseId: string,
    dto: AddExerciseMediaDto,
  ) {
    await this.get(ownerId, exerciseId);
    return this.insertMedia(this.prisma, exerciseId, dto);
  }

  attachMediaOnce(
    ownerId: string,
    exerciseId: string,
    dto: AddExerciseMediaDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const owned = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM exercises WHERE id=${exerciseId}::uuid AND owner_id=${ownerId}::uuid FOR UPDATE`;
      assertFound(owned[0], 'Exercise not found');
      const existing = await tx.exerciseMedia.findFirst({
        where: { exerciseId, url: dto.url },
      });
      return {
        created: !existing,
        media: existing ?? (await this.insertMedia(tx, exerciseId, dto)),
      };
    });
  }

  private insertMedia(
    db: Prisma.TransactionClient,
    exerciseId: string,
    dto: AddExerciseMediaDto,
  ) {
    return db.exerciseMedia.create({ data: { ...dto, exerciseId } });
  }

  async removeMedia(ownerId: string, exerciseId: string, mediaId: string) {
    await this.get(ownerId, exerciseId);
    const { count } = await this.prisma.exerciseMedia.deleteMany({
      where: { id: mediaId, exerciseId },
    });
    assertFound(count > 0 ? true : null, 'Media not found');
  }

  /**
   * One atomic bulk save from Edit Exercises: priority/frequency changes,
   * collection membership changes (a per-exercise *complete* desired set,
   * not a diff), and brand-new collections created inline and referenced by
   * a client-side `tempId` - all in a single transaction so a partial save
   * can never happen.
   */
  async bulkUpdate(ownerId: string, dto: BulkUpdateExercisesDto) {
    const { newCollections, updates } = dto;

    // Exercise ownership.
    const exerciseIds = updates.map((u) => u.id);
    const ownedExercises = await this.prisma.exercise.findMany({
      where: { id: { in: exerciseIds }, ownerId },
      select: { id: true },
    });
    const ownedExerciseIds = new Set(ownedExercises.map((e) => e.id));
    const missingExercises = exerciseIds.filter(
      (id) => !ownedExerciseIds.has(id),
    );
    if (missingExercises.length > 0) {
      throw new NotFoundException(
        `Exercise(s) not found or not owned: ${missingExercises.join(', ')}`,
      );
    }

    // New-collection definitions: no blank names, no duplicate tempIds, no
    // duplicate names (case-insensitive) within this same request.
    const tempIds = new Set(newCollections.map((c) => c.tempId));
    if (tempIds.size !== newCollections.length) {
      throw new BadRequestException('Duplicate tempId in newCollections');
    }
    const seenNames = new Set<string>();
    for (const c of newCollections) {
      const key = c.name.trim().toLowerCase();
      if (!key)
        throw new BadRequestException('Collection name cannot be blank');
      if (seenNames.has(key)) {
        throw new BadRequestException(
          `Duplicate new collection name: ${c.name}`,
        );
      }
      seenNames.add(key);
    }

    // Existing collectionIds referenced in any membership list (everything
    // that isn't a tempId) must be owned by this user.
    const referencedRealIds = new Set<string>();
    for (const u of updates) {
      for (const cid of u.collectionIds ?? []) {
        if (!tempIds.has(cid)) referencedRealIds.add(cid);
      }
    }
    if (referencedRealIds.size > 0) {
      const ownedCollections = await this.prisma.collection.findMany({
        where: { id: { in: [...referencedRealIds] }, ownerId },
        select: { id: true },
      });
      const ownedCollectionIds = new Set(ownedCollections.map((c) => c.id));
      const missingCollections = [...referencedRealIds].filter(
        (id) => !ownedCollectionIds.has(id),
      );
      if (missingCollections.length > 0) {
        throw new NotFoundException(
          `Collection(s) not found or not owned: ${missingCollections.join(', ')}`,
        );
      }
    }

    // Only create new collections that end up referenced by at least one
    // update - never persist an orphaned draft the client discarded.
    const usedTempIds = new Set<string>();
    for (const u of updates) {
      for (const cid of u.collectionIds ?? []) {
        if (tempIds.has(cid)) usedTempIds.add(cid);
      }
    }
    const collectionsToCreate = newCollections.filter((c) =>
      usedTempIds.has(c.tempId),
    );

    return this.prisma.$transaction(async (tx) => {
      const tempToReal = new Map<string, string>();
      for (const c of collectionsToCreate) {
        const created = await tx.collection.create({
          data: { ownerId, name: c.name.trim() },
        });
        tempToReal.set(c.tempId, created.id);
      }

      const exercises = [];
      for (const u of updates) {
        const data: Prisma.ExerciseUpdateInput = {};
        if (u.priority !== undefined) data.priority = u.priority;
        if (u.frequency !== undefined) data.frequency = u.frequency;
        if (u.archived !== undefined) {
          data.archivedAt = u.archived ? new Date() : null;
        }
        exercises.push(await tx.exercise.update({ where: { id: u.id }, data }));

        if (u.collectionIds === undefined) continue;
        const resolvedIds = [
          ...new Set(u.collectionIds.map((cid) => tempToReal.get(cid) ?? cid)),
        ];

        if (resolvedIds.length === 0) {
          await tx.collectionExercise.deleteMany({
            where: { exerciseId: u.id },
          });
          continue;
        }
        await tx.collectionExercise.deleteMany({
          where: { exerciseId: u.id, collectionId: { notIn: resolvedIds } },
        });
        const existingLinks = await tx.collectionExercise.findMany({
          where: { exerciseId: u.id, collectionId: { in: resolvedIds } },
          select: { collectionId: true },
        });
        const existingLinkIds = new Set(
          existingLinks.map((l) => l.collectionId),
        );
        const toAdd = resolvedIds.filter((id) => !existingLinkIds.has(id));
        if (toAdd.length > 0) {
          await tx.collectionExercise.createMany({
            data: toAdd.map((collectionId) => ({
              collectionId,
              exerciseId: u.id,
              position: 0,
            })),
            skipDuplicates: true,
          });
        }
      }

      return {
        exercises,
        createdCollections: [...tempToReal.entries()].map(([tempId, id]) => ({
          tempId,
          id,
        })),
      };
    });
  }
}
