import { NotFoundException } from '@nestjs/common';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { ExercisesService } from './exercises.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

// Real queries against the local database (see test-prisma.ts) - this tests
// the service's own ownership scoping, not a mock of it.
describe('ExercisesService (ownership)', () => {
  let prisma: PrismaService;
  let service: ExercisesService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    service = new ExercisesService(prisma);
    aliceId = await createTestUser(prisma, 'alice-exercises@test.local');
    bobId = await createTestUser(prisma, 'bob-exercises@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-exercises@test.local');
    await deleteTestUser(prisma, 'bob-exercises@test.local');
    await prisma.$disconnect();
  });

  it("creates an exercise under the caller's id, ignoring any owner the caller didn't set", async () => {
    const exercise = await service.create(aliceId, {
      name: 'Alice Lunge',
      visibility: 'private',
      metadata: {},
    });
    expect(exercise.ownerId).toBe(aliceId);
  });

  it('404s when user B requests an exercise owned by user A', async () => {
    const exercise = await service.create(aliceId, {
      name: 'Private to Alice',
      visibility: 'private',
      metadata: {},
    });

    await expect(service.get(bobId, exercise.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.get(aliceId, exercise.id)).resolves.toMatchObject({
      name: 'Private to Alice',
    });
  });

  it("404s when user B tries to update or delete user A's exercise", async () => {
    const exercise = await service.create(aliceId, {
      name: 'Alice Only',
      visibility: 'private',
      metadata: {},
    });

    await expect(
      service.update(bobId, exercise.id, { name: 'Hijacked' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(bobId, exercise.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    // Untouched: confirms the rejected update/delete had no side effect.
    const stillAlices = await service.get(aliceId, exercise.id);
    expect(stillAlices.name).toBe('Alice Only');
  });

  it('round-trips JSONB metadata', async () => {
    const metadata = {
      equipment: ['kettlebell'],
      default_prescription: { sets: 3, reps: 10 },
    };
    const exercise = await service.create(aliceId, {
      name: 'Metadata Check',
      visibility: 'private',
      metadata,
    });

    const fetched = await service.get(aliceId, exercise.id);
    expect(fetched.metadata).toEqual(metadata);
  });

  it('list() only returns the caller’s own exercises', async () => {
    await service.create(aliceId, {
      name: 'Alice A',
      visibility: 'private',
      metadata: {},
    });
    await service.create(bobId, {
      name: 'Bob A',
      visibility: 'private',
      metadata: {},
    });

    const aliceList = await service.list(aliceId, {});
    expect(aliceList.every((e) => e.ownerId === aliceId)).toBe(true);
    expect(aliceList.some((e) => e.name === 'Bob A')).toBe(false);
  });

  it('media: 404s for user B, and removing media never removes the exercise', async () => {
    const exercise = await service.create(aliceId, {
      name: 'Has Media',
      visibility: 'private',
      metadata: {},
    });
    const media = await service.addMedia(aliceId, exercise.id, {
      provider: 'youtube',
      url: 'https://www.youtube.com/watch?v=test',
    });

    await expect(
      service.addMedia(bobId, exercise.id, {
        provider: 'youtube',
        url: 'https://x',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.removeMedia(bobId, exercise.id, media.id),
    ).rejects.toBeInstanceOf(NotFoundException);

    await service.removeMedia(aliceId, exercise.id, media.id);
    await expect(service.get(aliceId, exercise.id)).resolves.toMatchObject({
      name: 'Has Media',
    });
  });
});
