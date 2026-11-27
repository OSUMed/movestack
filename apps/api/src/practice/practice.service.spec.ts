import { randomUUID } from 'node:crypto';
import { PracticeService } from './practice.service.js';
import { DayService } from '../day/day.service.js';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { contextSchema, dateSchema } from './practice.schemas.js';
const prisma = createTestPrisma();
const service = new PracticeService(prisma, new DayService(prisma));
let owner: string, other: string, a: string, b: string;
beforeAll(async () => {
  owner = await createTestUser(prisma, 'practice-test@test.local');
  other = await createTestUser(prisma, 'practice-other@test.local');
  a = (await prisma.exercise.create({ data: { ownerId: owner, name: 'A' } }))
    .id;
  b = (await prisma.exercise.create({ data: { ownerId: owner, name: 'B' } }))
    .id;
});
afterAll(async () => {
  await deleteTestUser(prisma, 'practice-test@test.local');
  await deleteTestUser(prisma, 'practice-other@test.local');
  await prisma.$disconnect();
});
beforeEach(async () => {
  await prisma.practiceLog.deleteMany({ where: { ownerId: owner } });
  await prisma.todayItem.deleteMany({ where: { ownerId: owner } });
});
it('records repeated intentional completions and undoes only the specified log', async () => {
  const first = await service.complete(owner, [a], randomUUID());
  const second = await service.complete(owner, [a], randomUUID());
  await service.undo(owner, first[0].id);
  expect((await service.history(owner, a)).map((l) => l.id)).toEqual([
    second[0].id,
  ]);
});
it('deduplicates concurrent retries and does not resurrect an undone log', async () => {
  const key = randomUUID();
  const [x, y] = await Promise.all([
    service.complete(owner, [a, b], key),
    service.complete(owner, [b, a], key),
  ]);
  expect(x.map((l) => l.id).sort()).toEqual(y.map((l) => l.id).sort());
  await service.undo(owner, x[0].id);
  expect(await service.complete(owner, [a, b], key)).toHaveLength(1);
  await expect(service.complete(owner, [a], key)).rejects.toThrow(
    'already used',
  );
});
it('prevents duplicate schedules and persists a complete reordered list', async () => {
  await Promise.all([
    service.add(owner, '2026-11-18', [a, b]),
    service.add(owner, '2026-11-18', [a]),
  ]);
  expect(await service.schedule(owner, '2026-11-18')).toHaveLength(2);
  await service.reorder(owner, '2026-11-18', [b, a]);
  expect(
    (await service.schedule(owner, '2026-11-18')).map((i) => i.exerciseId),
  ).toEqual([b, a]);
  await expect(service.reorder(owner, '2026-11-18', [a])).rejects.toThrow(
    'Schedule changed',
  );
});
it('isolates owners and rejects mixed-owner bulk requests atomically', async () => {
  await expect(service.complete(other, [a], randomUUID())).rejects.toThrow(
    'Exercise not found',
  );
  await expect(service.add(other, '2026-11-18', [a])).rejects.toThrow();
  const log = (await service.complete(owner, [a], randomUUID()))[0];
  await service.undo(other, log.id);
  expect(await service.history(owner, a)).toHaveLength(1);
  expect(
    await service.stats(other, '2026-11-18', 'America/Los_Angeles'),
  ).toEqual([]);
  await expect(
    prisma.practiceLog.create({ data: { ownerId: other, exerciseId: a } }),
  ).rejects.toThrow();
});
it('aggregates calendar-day windows and local week boundaries', async () => {
  await prisma.practiceLog.createMany({
    data: [
      '2026-11-19T07:59:00Z',
      '2026-11-19T08:00:00Z',
      '2026-11-05T08:00:00Z',
      '2026-10-22T07:00:00Z',
      '2026-10-21T07:00:00Z',
    ].map((performedAt) => ({
      ownerId: owner,
      exerciseId: a,
      performedAt: new Date(performedAt),
    })),
  });
  const stats = (await service.stats(
    owner,
    '2026-11-18',
    'America/Los_Angeles',
  )) as {
    exerciseId: string;
    count14: number;
    count28: number;
    weekCount: number;
    todayLogs: unknown[];
  }[];
  expect(stats.find((s) => s.exerciseId === a)).toMatchObject({
    count14: 2,
    count28: 3,
    weekCount: 1,
    todayLogs: [expect.anything()],
  });
});
it('validates dates without rollover and rejects invalid timezones', () => {
  expect(dateSchema.safeParse('2026-02-30').success).toBe(false);
  expect(dateSchema.parse('2026-11-18')).toBe('2026-11-18');
  expect(
    contextSchema.safeParse({ date: '2026-11-18', timezone: 'invalid' })
      .success,
  ).toBe(false);
});
it('sets tracking_started_at on first completion and never resets it, even after undo', async () => {
  const c = (
    await prisma.exercise.create({
      data: { ownerId: owner, name: 'C', frequency: 'daily' },
    })
  ).id;

  const before = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === c,
  );
  expect(before).toMatchObject({ status14: 'not_started', dueToday: true });

  const [log] = await service.complete(owner, [c], randomUUID());
  const afterComplete = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === c,
  );
  expect(afterComplete?.trackingStartedDate).not.toBeNull();
  expect(afterComplete?.status14).not.toBe('not_started');

  await service.undo(owner, log.id);
  const afterUndo = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === c,
  );
  // Tracking start persists even though the only log that established it is gone.
  expect(afterUndo?.trackingStartedDate).toEqual(
    afterComplete?.trackingStartedDate,
  );

  await prisma.exercise.delete({ where: { id: c } });
});
it('derives a frequency from targetPerWeek when none is set explicitly', async () => {
  const d = (
    await prisma.exercise.create({
      data: { ownerId: owner, name: 'D', targetPerWeek: 7, frequency: null },
    })
  ).id;
  const stats = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === d,
  );
  expect(stats?.frequency).toBe('daily');
  await prisma.exercise.delete({ where: { id: d } });
});
it('analytics: nonoverlapping windows, current/previous counts, pace, and collection score', async () => {
  // `a` is daily (expected: 7 over 7 days). 3 qualifying days in the current
  // 7-day window [11-12..11-18], 2 in the immediately preceding window
  // [11-05..11-11] - windows must not touch or overlap.
  await prisma.exercise.update({
    where: { id: a },
    data: { frequency: 'daily' },
  });
  await prisma.practiceLog.createMany({
    data: [
      '2026-11-18T12:00:00Z',
      '2026-11-17T12:00:00Z',
      '2026-11-17T18:00:00Z', // same day as above - must not double-count
      '2026-11-16T12:00:00Z',
      '2026-11-11T12:00:00Z', // just inside the previous window
      '2026-11-05T12:00:00Z', // edge of the previous window
      '2026-11-04T12:00:00Z', // just outside - excluded
    ].map((performedAt) => ({
      ownerId: owner,
      exerciseId: a,
      performedAt: new Date(performedAt),
    })),
  });
  const result = await service.analytics(owner, 7, '2026-11-18', 'UTC');
  const exerciseA = result.exercises.find((e) => e.exerciseId === a);
  expect(exerciseA).toMatchObject({
    expected: 7,
    current: 3,
    previous: 2,
    delta: 1,
    pace: 'behind',
  });
  expect(exerciseA?.goalFulfillment).toBeCloseTo((3 / 7) * 100);
});
it('analytics: collection score averages capped per-exercise fulfillment and excludes as_needed', async () => {
  const asNeeded = (
    await prisma.exercise.create({
      data: { ownerId: owner, name: 'E', frequency: 'as_needed' },
    })
  ).id;
  const collection = await prisma.collection.create({
    data: { ownerId: owner, name: 'Test Collection' },
  });
  await prisma.collectionExercise.createMany({
    data: [
      { collectionId: collection.id, exerciseId: a, position: 0 },
      { collectionId: collection.id, exerciseId: asNeeded, position: 1 },
    ],
  });
  await prisma.practiceLog.createMany({
    data: Array.from({ length: 10 }, (_, i) => ({
      ownerId: owner,
      exerciseId: a,
      performedAt: new Date(
        `2026-11-${String(18 - i).padStart(2, '0')}T12:00:00Z`,
      ),
    })),
  });
  const result = await service.analytics(owner, 7, '2026-11-18', 'UTC');
  const card = result.collections.find((c) => c.id === collection.id);
  // `a` alone determines the score (capped at 100%) - the as_needed exercise
  // is excluded rather than dragging the average down or counting as 0%.
  expect(card?.score).toBe(100);
  await prisma.collection.delete({ where: { id: collection.id } });
  await prisma.exercise.delete({ where: { id: asNeeded } });
});
