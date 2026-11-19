import { Injectable } from '@nestjs/common';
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

  list(ownerId: string, query: ListExercisesQuery) {
    return this.prisma.exercise.findMany({
      where: {
        ownerId,
        visibility: query.visibility,
        name: query.search
          ? { contains: query.search, mode: 'insensitive' }
          : undefined,
      },
      include: {
        media: true,
        collectionExercises: {
          include: { collection: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(ownerId: string, id: string) {
    const exercise = await this.prisma.exercise.findFirst({
      where: { id, ownerId },
      include: { media: { orderBy: { createdAt: 'asc' } } },
    });
    return assertFound(exercise, 'Exercise not found');
  }

  create(ownerId: string, dto: CreateExerciseDto) {
    return this.prisma.exercise.create({
      data: { ...dto, ownerId, metadata: asJsonInput(dto.metadata) },
    });
  }

  async update(ownerId: string, id: string, dto: UpdateExerciseDto) {
    // updateMany, not update: scopes the WHERE to ownerId so a non-owner's
    // request can't even target someone else's row for the update attempt.
    const { count } = await this.prisma.exercise.updateMany({
      where: { id, ownerId },
      data: {
        ...dto,
        metadata: dto.metadata ? asJsonInput(dto.metadata) : undefined,
      },
    });
    assertFound(count > 0 ? true : null, 'Exercise not found');
    return this.prisma.exercise.findFirst({ where: { id, ownerId } });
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
    return this.prisma.exerciseMedia.create({ data: { ...dto, exerciseId } });
  }

  async removeMedia(ownerId: string, exerciseId: string, mediaId: string) {
    await this.get(ownerId, exerciseId);
    const { count } = await this.prisma.exerciseMedia.deleteMany({
      where: { id: mediaId, exerciseId },
    });
    assertFound(count > 0 ? true : null, 'Media not found');
  }

  async bulkUpdate(ownerId: string, updates: BulkUpdateExercisesDto) {
    // Verify ownership of all exercises first.
    const existing = await this.prisma.exercise.findMany({
      where: {
        id: { in: updates.map((u) => u.id) },
        ownerId,
      },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((e) => e.id));
    const missingIds = updates
      .map((u) => u.id)
      .filter((id) => !existingIds.has(id));
    if (missingIds.length > 0) {
      throw new Error(
        `Exercise(s) not found or not owned: ${missingIds.join(', ')}`,
      );
    }

    // Atomically update all records in a transaction.
    const results = await this.prisma.$transaction(
      updates.map((update) =>
        this.prisma.exercise.update({
          where: { id: update.id },
          data: {
            priority: update.priority,
            frequency: update.frequency,
          },
        }),
      ),
    );
    return results;
  }
}
