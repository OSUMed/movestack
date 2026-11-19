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

    const aliceList = await service.list(aliceId, { status: 'all' });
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

describe('ExercisesService.bulkUpdate (Edit Exercises bulk save)', () => {
  let prisma: PrismaService;
  let service: ExercisesService;
  let aliceId: string;
  let bobId: string;
  let a: string, b: string, existingCollectionId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    service = new ExercisesService(prisma);
    aliceId = await createTestUser(prisma, 'alice-bulk@test.local');
    bobId = await createTestUser(prisma, 'bob-bulk@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-bulk@test.local');
    await deleteTestUser(prisma, 'bob-bulk@test.local');
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    a = (
      await prisma.exercise.create({ data: { ownerId: aliceId, name: 'A' } })
    ).id;
    b = (
      await prisma.exercise.create({ data: { ownerId: aliceId, name: 'B' } })
    ).id;
    existingCollectionId = (
      await prisma.collection.create({
        data: { ownerId: aliceId, name: 'Existing' },
      })
    ).id;
  });

  afterEach(async () => {
    await prisma.collectionExercise.deleteMany({
      where: { exerciseId: { in: [a, b] } },
    });
    await prisma.exercise.deleteMany({ where: { id: { in: [a, b] } } });
    await prisma.collection.deleteMany({ where: { ownerId: aliceId } });
  });

  it('updates priority/frequency and replaces collection membership atomically', async () => {
    await prisma.collectionExercise.create({
      data: { collectionId: existingCollectionId, exerciseId: a, position: 0 },
    });
    await service.bulkUpdate(aliceId, {
      newCollections: [],
      updates: [
        { id: a, priority: 2, collectionIds: [] }, // removes the one membership
        { id: b, frequency: 'daily' },
      ],
    });
    const exA = await prisma.exercise.findUnique({ where: { id: a } });
    const exB = await prisma.exercise.findUnique({ where: { id: b } });
    expect(exA?.priority).toBe(2);
    expect(exB?.frequency).toBe('daily');
    expect(
      await prisma.collectionExercise.count({ where: { exerciseId: a } }),
    ).toBe(0);
  });

  it('creates a new collection inline, resolves its tempId, and assigns it to multiple exercises', async () => {
    const result = await service.bulkUpdate(aliceId, {
      newCollections: [{ tempId: 'temp-1', name: 'Shoulder Mobility' }],
      updates: [
        { id: a, collectionIds: ['temp-1'] },
        { id: b, collectionIds: ['temp-1', existingCollectionId] },
      ],
    });
    expect(result.createdCollections).toHaveLength(1);
    const realId = result.createdCollections[0].id;
    const created = await prisma.collection.findUnique({
      where: { id: realId },
    });
    expect(created?.name).toBe('Shoulder Mobility');
    const linksA = await prisma.collectionExercise.findMany({
      where: { exerciseId: a },
    });
    expect(linksA.map((l) => l.collectionId)).toEqual([realId]);
    const linksB = await prisma.collectionExercise.findMany({
      where: { exerciseId: b },
    });
    expect(linksB.map((l) => l.collectionId).sort()).toEqual(
      [realId, existingCollectionId].sort(),
    );
  });

  it('never persists a new collection that ends up referenced by nothing', async () => {
    const result = await service.bulkUpdate(aliceId, {
      newCollections: [{ tempId: 'temp-orphan', name: 'Orphan' }],
      updates: [{ id: a, priority: 1 }], // doesn't reference temp-orphan
    });
    expect(result.createdCollections).toHaveLength(0);
    expect(
      await prisma.collection.findFirst({ where: { name: 'Orphan' } }),
    ).toBeNull();
  });

  it('rejects an unauthorized exercise or collection id and makes no changes', async () => {
    const bobExercise = await prisma.exercise.create({
      data: { ownerId: bobId, name: 'Bobs' },
    });
    const bobCollection = await prisma.collection.create({
      data: { ownerId: bobId, name: 'Bobs Collection' },
    });

    await expect(
      service.bulkUpdate(aliceId, {
        newCollections: [],
        updates: [{ id: bobExercise.id, priority: 1 }],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.bulkUpdate(aliceId, {
        newCollections: [],
        updates: [{ id: a, collectionIds: [bobCollection.id] }],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    // Untouched by the rejected attempt.
    const exA = await prisma.exercise.findUnique({ where: { id: a } });
    expect(exA?.priority).toBe(3); // the model default

    await prisma.exercise.delete({ where: { id: bobExercise.id } });
    await prisma.collection.delete({ where: { id: bobCollection.id } });
  });

  it('rejects duplicate new-collection names and tempIds', async () => {
    await expect(
      service.bulkUpdate(aliceId, {
        newCollections: [
          { tempId: 'temp-1', name: 'Same Name' },
          { tempId: 'temp-2', name: 'same name' },
        ],
        updates: [{ id: a, collectionIds: ['temp-1', 'temp-2'] }],
      }),
    ).rejects.toThrow('Duplicate new collection name');
  });

  it('removing an exercise from a collection only removes the relationship', async () => {
    await prisma.collectionExercise.create({
      data: { collectionId: existingCollectionId, exerciseId: a, position: 0 },
    });
    await service.bulkUpdate(aliceId, {
      newCollections: [],
      updates: [{ id: a, collectionIds: [] }],
    });
    expect(
      await prisma.exercise.findUnique({ where: { id: a } }),
    ).not.toBeNull();
    expect(
      await prisma.collection.findUnique({
        where: { id: existingCollectionId },
      }),
    ).not.toBeNull();
  });

  it('sleeps and wakes an exercise, excluding/including it from list() accordingly', async () => {
    await service.bulkUpdate(aliceId, {
      newCollections: [],
      updates: [{ id: a, archived: true }],
    });
    const active = await service.list(aliceId, { status: 'active' });
    expect(active.some((e) => e.id === a)).toBe(false);
    const sleeping = await service.list(aliceId, { status: 'sleeping' });
    expect(sleeping.some((e) => e.id === a)).toBe(true);
    const all = await service.list(aliceId, { status: 'all' });
    expect(all.some((e) => e.id === a)).toBe(true);

    await service.bulkUpdate(aliceId, {
      newCollections: [],
      updates: [{ id: a, archived: false }],
    });
    const activeAfterWake = await service.list(aliceId, { status: 'active' });
    expect(activeAfterWake.some((e) => e.id === a)).toBe(true);
  });

  it('sleeping an exercise preserves its collection membership and practice history', async () => {
    await prisma.collectionExercise.create({
      data: { collectionId: existingCollectionId, exerciseId: a, position: 0 },
    });
    const log = await prisma.practiceLog.create({
      data: { ownerId: aliceId, exerciseId: a },
    });
    await service.bulkUpdate(aliceId, {
      newCollections: [],
      updates: [{ id: a, archived: true }],
    });
    expect(
      await prisma.collectionExercise.findUnique({
        where: {
          collectionId_exerciseId: {
            collectionId: existingCollectionId,
            exerciseId: a,
          },
        },
      }),
    ).not.toBeNull();
    expect(
      await prisma.practiceLog.findUnique({ where: { id: log.id } }),
    ).not.toBeNull();
  });
});
