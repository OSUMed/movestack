import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { assertFound } from '../common/assert-found.js';
import type {
  AddCollectionExerciseDto,
  CreateCollectionDto,
  ReorderCollectionExerciseDto,
  UpdateCollectionDto,
} from './collections.schemas.js';

@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exercises: ExercisesService,
  ) {}

  list(ownerId: string) {
    return this.prisma.collection.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(ownerId: string, id: string) {
    const collection = await this.prisma.collection.findFirst({
      where: { id, ownerId },
      include: {
        exercises: {
          orderBy: { position: 'asc' },
          include: { exercise: true },
        },
      },
    });
    return assertFound(collection, 'Collection not found');
  }

  create(ownerId: string, dto: CreateCollectionDto) {
    return this.prisma.collection.create({ data: { ...dto, ownerId } });
  }

  async update(ownerId: string, id: string, dto: UpdateCollectionDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${ownerId}::uuid FOR UPDATE`;
      const found = await tx.collection.findFirst({ where: { id, ownerId } });
      assertFound(found, 'Collection not found');
      const result = await tx.collection.update({ where: { id }, data: dto });
      return result;
    });
  }

  /**
   * Deletes the collection and its memberships (cascade) and the plan items
   * that schedule it. Its exercises, their history, their own targets and
   * their other memberships are untouched - collections reference exercises,
   * they don't own them.
   */
  async remove(ownerId: string, id: string) {
    const count = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.collection.deleteMany({
        where: { id, ownerId },
      });
      if (count > 0)
        await tx.planItem.deleteMany({
          where: { ownerId, targetType: 'collection', targetId: id },
        });
      return count;
    });
    assertFound(count > 0 ? true : null, 'Collection not found');
  }

  /**
   * Links an exercise into a collection. Both resources are looked up
   * scoped to `ownerId` first, so trying to link someone else's exercise
   * (or into someone else's collection) 404s cleanly here - the
   * collection_exercises ownership trigger is the backstop, not the first
   * line of defense (see docs/schema.md).
   */
  async addExercise(
    ownerId: string,
    collectionId: string,
    dto: AddCollectionExerciseDto,
  ) {
    await this.get(ownerId, collectionId);
    await this.exercises.get(ownerId, dto.exerciseId);

    return this.prisma.collectionExercise.create({
      data: {
        collectionId,
        exerciseId: dto.exerciseId,
        position: dto.position,
      },
    });
  }

  /** Additive assignment suitable for callers that might retry the request. */
  async ensureExercise(
    ownerId: string,
    collectionId: string,
    dto: AddCollectionExerciseDto,
  ) {
    await this.get(ownerId, collectionId);
    await this.exercises.get(ownerId, dto.exerciseId);
    const data = { collectionId, ...dto };
    const { count } = await this.prisma.collectionExercise.createMany({
      data,
      skipDuplicates: true,
    });
    return { collectionId, exerciseId: dto.exerciseId, added: count > 0 };
  }

  async reorderExercise(
    ownerId: string,
    collectionId: string,
    exerciseId: string,
    dto: ReorderCollectionExerciseDto,
  ) {
    await this.get(ownerId, collectionId);
    const { count } = await this.prisma.collectionExercise.updateMany({
      where: { collectionId, exerciseId },
      data: { position: dto.position },
    });
    assertFound(count > 0 ? true : null, 'Exercise is not in this collection');
  }

  /** Removes the link only. The exercise itself stays in the library. */
  async removeExercise(
    ownerId: string,
    collectionId: string,
    exerciseId: string,
  ) {
    await this.get(ownerId, collectionId);
    const { count } = await this.prisma.collectionExercise.deleteMany({
      where: { collectionId, exerciseId },
    });
    assertFound(count > 0 ? true : null, 'Exercise is not in this collection');
  }
}
