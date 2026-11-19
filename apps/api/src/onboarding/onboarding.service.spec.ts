import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { OnboardingService } from './onboarding.service.js';
import {
  STARTER_LIBRARY_COLLECTIONS,
  STARTER_LIBRARY_EXERCISES,
} from './starter-library.data.js';
import type { PrismaService } from '../prisma/prisma.service.js';

// Real queries against the local database (see test-prisma.ts) - exercises
// the actual idempotency guard and transaction, not a mock of it.
describe('OnboardingService', () => {
  let prisma: PrismaService;
  let service: OnboardingService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    service = new OnboardingService(prisma);
    aliceId = await createTestUser(prisma, 'alice-onboarding@test.local');
    bobId = await createTestUser(prisma, 'bob-onboarding@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-onboarding@test.local');
    await deleteTestUser(prisma, 'bob-onboarding@test.local');
    await prisma.$disconnect();
  });

  it('starts incomplete, and visible by default, for a freshly created user', async () => {
    await expect(service.getStatus(bobId)).resolves.toEqual({
      onboardingCompleted: false,
      starterLibrarySeeded: false,
      onboardingVisible: true,
    });
  });

  it('skip marks onboarding complete without creating anything', async () => {
    const before = await prisma.exercise.count({ where: { ownerId: bobId } });
    const status = await service.skip(bobId);
    expect(status).toEqual({
      onboardingCompleted: true,
      starterLibrarySeeded: false,
      onboardingVisible: true,
    });
    const after = await prisma.exercise.count({ where: { ownerId: bobId } });
    expect(after).toBe(before);

    // Repeated skip is idempotent.
    await expect(service.skip(bobId)).resolves.toEqual(status);
  });

  it('setVisible toggles the Settings-page flag independently of completion', async () => {
    await expect(service.setVisible(bobId, false)).resolves.toMatchObject({
      onboardingCompleted: true,
      onboardingVisible: false,
    });
    await expect(service.setVisible(bobId, true)).resolves.toMatchObject({
      onboardingCompleted: true,
      onboardingVisible: true,
    });
  });

  it('imports exactly 20 exercises into two collections, scoped to the caller', async () => {
    const status = await service.importStarterLibrary(aliceId);
    expect(status).toEqual({
      onboardingCompleted: true,
      starterLibrarySeeded: true,
      onboardingVisible: true,
    });

    const exercises = await prisma.exercise.findMany({
      where: { ownerId: aliceId },
    });
    expect(exercises).toHaveLength(STARTER_LIBRARY_EXERCISES.length);
    expect(exercises.every((e) => e.priority === 3)).toBe(true);
    expect(exercises.every((e) => e.targetPerWeek === 0)).toBe(true);
    expect(exercises.every((e) => e.frequency === 'as_needed')).toBe(true);
    expect(exercises.every((e) => e.archivedAt === null)).toBe(true);

    const collections = await prisma.collection.findMany({
      where: { ownerId: aliceId },
      include: { exercises: true },
    });
    expect(collections).toHaveLength(STARTER_LIBRARY_COLLECTIONS.length);
    const starterSet = collections.find((c) => c.name === 'Starter Set');
    const workoutSet = collections.find((c) => c.name === 'Workout Set');
    expect(starterSet?.exercises).toHaveLength(10);
    expect(workoutSet?.exercises).toHaveLength(10);

    const logCount = await prisma.practiceLog.count({
      where: { ownerId: aliceId },
    });
    expect(logCount).toBe(0);
    const todayCount = await prisma.todayItem.count({
      where: { ownerId: aliceId },
    });
    expect(todayCount).toBe(0);
  });

  it('is idempotent: a repeated import creates nothing new', async () => {
    const before = await prisma.exercise.count({ where: { ownerId: aliceId } });
    await service.importStarterLibrary(aliceId);
    const after = await prisma.exercise.count({ where: { ownerId: aliceId } });
    expect(after).toBe(before);
  });

  it('two concurrent imports for the same user only seed once', async () => {
    const carolId = await createTestUser(prisma, 'carol-onboarding@test.local');
    try {
      await Promise.all([
        service.importStarterLibrary(carolId),
        service.importStarterLibrary(carolId),
      ]);
      const count = await prisma.exercise.count({
        where: { ownerId: carolId },
      });
      expect(count).toBe(STARTER_LIBRARY_EXERCISES.length);
    } finally {
      await deleteTestUser(prisma, 'carol-onboarding@test.local');
    }
  });
});
