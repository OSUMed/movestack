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
      data: { ownerId: owner, name: 'C', targetPerWeek: 7 },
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
it('derives cadence from the weekly target; a sleeping exercise has no goal', async () => {
  const d = (
    await prisma.exercise.create({
      data: { ownerId: owner, name: 'D', targetPerWeek: 7 },
    })
  ).id;
  const stats = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === d,
  );
  expect(stats?.dueToday).toBe(true);
  expect(stats?.sleeping).toBe(false);
  await prisma.exercise.update({
    where: { id: d },
    data: { archivedAt: new Date() },
  });
  const asleep = (await service.stats(owner, '2026-11-18', 'UTC')).find(
    (s) => s.exerciseId === d,
  );
  expect(asleep).toMatchObject({
    sleeping: true,
    dueToday: false,
    targetPerWeek: 7,
  });
  await prisma.exercise.delete({ where: { id: d } });
});
it('analytics: nonoverlapping windows, current/previous counts, pace, and collection score', async () => {
  // `a` is daily (expected: 7 over 7 days). 3 qualifying days in the current
  // 7-day window [11-12..11-18], 2 in the immediately preceding window
  // [11-05..11-11] - windows must not touch or overlap.
  await prisma.exercise.update({
    where: { id: a },
    data: { targetPerWeek: 7 },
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
it('collection goals: own weekly target, distinct days, no hidden default, shared progress', async () => {
  const e = (
    await prisma.exercise.create({
      data: { ownerId: owner, name: 'E', targetPerWeek: 0 },
    })
  ).id;
  const goal = await prisma.collection.create({
    data: { ownerId: owner, name: 'With goal', weeklyTarget: 2 },
  });
  const noGoal = await prisma.collection.create({
    data: { ownerId: owner, name: 'No goal' },
  });
  await prisma.collectionExercise.createMany({
    data: [
      { collectionId: goal.id, exerciseId: a, position: 0 },
      { collectionId: goal.id, exerciseId: e, position: 1 },
      { collectionId: noGoal.id, exerciseId: e, position: 0 },
    ],
  });
  // Two exercises on the same day (Tue 11-17) count once; Wed 11-18 again.
  await prisma.practiceLog.createMany({
    data: [
      {
        ownerId: owner,
        exerciseId: e,
        performedAt: new Date('2026-11-17T09:00:00Z'),
      },
      {
        ownerId: owner,
        exerciseId: e,
        performedAt: new Date('2026-11-17T18:00:00Z'),
      },
      {
        ownerId: owner,
        exerciseId: e,
        performedAt: new Date('2026-11-18T09:00:00Z'),
      },
    ],
  });
  const result = await service.analytics(owner, 7, '2026-11-18', 'UTC');
  const withGoal = result.collections.find((c) => c.id === goal.id)!;
  const without = result.collections.find((c) => c.id === noGoal.id)!;
  // Week 7-day expectation for target 2 is 2; distinct days >= 2 -> 100%.
  expect(withGoal).toMatchObject({ weeklyTarget: 2, expected: 2, score: 100 });
  expect(withGoal.activeDays).toBeGreaterThanOrEqual(2);
  // Target 0 is no goal: activity is still reported, score is null.
  expect(without).toMatchObject({ weeklyTarget: 0, expected: 0, score: null });
  expect(without.activeDays).toBe(2);

  // The shared weekly progress agrees: Monday-start week, distinct days.
  const progress = await service.collectionProgress(owner, '2026-11-18', 'UTC');
  const p = progress.find((c) => c.id === noGoal.id)!;
  expect(p.weekDays).toEqual(['2026-11-17', '2026-11-18']);
  expect(p.practicedToday).toBe(true);
  expect(p.weeklyTarget).toBe(0);

  // Sleeping removes the goal (and hides it from default analytics).
  await prisma.collection.update({
    where: { id: goal.id },
    data: { sleeping: true },
  });
  const hidden = await service.analytics(owner, 7, '2026-11-18', 'UTC');
  expect(hidden.collections.find((c) => c.id === goal.id)).toBeUndefined();
  const all = await service.analytics(owner, 7, '2026-11-18', 'UTC', true);
  expect(all.collections.find((c) => c.id === goal.id)).toMatchObject({
    sleeping: true,
    score: null,
  });

  await prisma.collection.deleteMany({
    where: { id: { in: [goal.id, noGoal.id] } },
  });
  await prisma.practiceLog.deleteMany({ where: { exerciseId: e } });
  await prisma.exercise.delete({ where: { id: e } });
});

it('logs a past date idempotently without starting a day or changing assignments', async () => {
  const input = {
    exerciseId: a,
    date: '2020-03-08',
    timezone: 'America/Los_Angeles',
    requestId: randomUUID(),
  };
  const [first, retry] = await Promise.all([
    service.historical(owner, input),
    service.historical(owner, input),
  ]);
  expect(first.log?.id).toBe(retry.log?.id);
  expect(first.log?.behavioralDate?.toISOString().slice(0, 10)).toBe(
    input.date,
  );
  expect(first.log?.performedAt.toISOString()).toBe('2020-03-08T19:00:00.000Z');
  expect(await service.schedule(owner, input.date)).toEqual([]);
  expect(
    await prisma.dailySession.count({
      where: { ownerId: owner, behavioralDate: new Date(input.date) },
    }),
  ).toBe(0);
  await expect(
    service.historical(owner, { ...input, date: '2020-03-09' }),
  ).rejects.toThrow('already used');
  await service.undo(owner, first.log!.id);
  expect((await service.historical(owner, input)).log).toBeNull();
});

it('rejects future dates and other owners, retaining sleeping status and existing logs', async () => {
  const input = {
    exerciseId: a,
    date: '2020-11-01',
    timezone: 'America/Los_Angeles',
    requestId: randomUUID(),
  };
  await expect(
    service.historical(owner, { ...input, date: '9999-01-01' }),
  ).rejects.toThrow('future');
  await expect(service.historical(other, input)).rejects.toThrow(
    'Exercise not found',
  );
  await prisma.exercise.update({
    where: { id: a },
    data: { archivedAt: new Date() },
  });
  try {
    const first = await service.historical(owner, input);
    expect(first.log).not.toBeNull();
    expect(
      (await service.historical(owner, { ...input, requestId: randomUUID() }))
        .log,
    ).toBeNull();
    expect(
      (await prisma.exercise.findUniqueOrThrow({ where: { id: a } }))
        .archivedAt,
    ).not.toBeNull();
    expect(await service.week(other, '2020-10-26', input.timezone)).toEqual([]);
    const rows = (await service.week(owner, '2020-10-26', input.timezone)) as {
      date: string;
      id: string;
    }[];
    expect(rows).toEqual([
      expect.objectContaining({ date: input.date, id: first.log!.id }),
    ]);
  } finally {
    await prisma.exercise.update({
      where: { id: a },
      data: { archivedAt: null },
    });
  }
});

it('batch history groups legacy timestamps locally but preserves fixed behavioral dates and multiple records', async () => {
  await prisma.practiceLog.createMany({
    data: [
      {
        ownerId: owner,
        exerciseId: a,
        performedAt: new Date('2020-03-09T06:30:00Z'),
      },
      {
        ownerId: owner,
        exerciseId: a,
        performedAt: new Date('2020-03-09T06:45:00Z'),
      },
      {
        ownerId: owner,
        exerciseId: b,
        performedAt: new Date('2020-03-10T12:00:00Z'),
        behavioralDate: new Date('2020-03-08'),
      },
      {
        ownerId: owner,
        exerciseId: b,
        performedAt: new Date('2020-03-09T07:00:00Z'),
      },
    ],
  });
  const rows = (await service.week(
    owner,
    '2020-03-02',
    'America/Los_Angeles',
  )) as { date: string }[];
  expect(rows).toHaveLength(3);
  expect(rows.every((r) => r.date === '2020-03-08')).toBe(true);
  expect(
    (
      await service.historical(owner, {
        exerciseId: a,
        date: '2020-03-08',
        timezone: 'America/Los_Angeles',
        requestId: randomUUID(),
      })
    ).log,
  ).toBeNull();
});
