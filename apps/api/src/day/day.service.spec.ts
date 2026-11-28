import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { PracticeService } from '../practice/practice.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DayService } from './day.service.js';

// Real queries against the local database (see test-prisma.ts): exercises
// the unique constraint, row locking, and stats SQL, not mocks of them.
const TZ = 'America/New_York';
const ALICE = 'alice-day@test.local';
const BOB = 'bob-day@test.local';

describe('DayService', () => {
  let prisma: PrismaService;
  let day: DayService;
  let practice: PracticeService;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    day = new DayService(prisma);
    practice = new PracticeService(prisma, day);
    alice = await createTestUser(prisma, ALICE);
    bob = await createTestUser(prisma, BOB);
  });

  beforeEach(async () => {
    await prisma.dailySession.deleteMany({
      where: { ownerId: { in: [alice, bob] } },
    });
    await prisma.profile.updateMany({
      where: { id: { in: [alice, bob] } },
      data: { dayResetHour: 0, timezone: null },
    });
  });

  afterAll(async () => {
    await deleteTestUser(prisma, ALICE);
    await deleteTestUser(prisma, BOB);
    await prisma.$disconnect();
  });

  it('starts as not_started without creating a row', async () => {
    const state = await day.get(alice, TZ);
    expect(state.status).toBe('not_started');
    expect(await prisma.dailySession.count({ where: { ownerId: alice } })).toBe(
      0,
    );
  });

  it('start, end, and reopen move through the lifecycle', async () => {
    const started = await day.start(alice, TZ);
    expect(started.status).toBe('active');
    expect(started.startedAt).not.toBeNull();

    const ended = await day.end(alice, TZ, started.behavioralDate);
    expect(ended.status).toBe('completed');
    expect(ended.endedAt).not.toBeNull();

    const reopened = await day.reopen(alice, TZ, started.behavioralDate);
    expect(reopened.status).toBe('active');
    expect(reopened.endedAt).toBeNull();
    expect(reopened.startedAt).toBe(started.startedAt);
  });

  it('restart clears start and end so the day looks not started again', async () => {
    const started = await day.start(alice, TZ);
    await day.end(alice, TZ, started.behavioralDate);

    const restarted = await day.restart(alice, TZ, started.behavioralDate);
    expect(restarted.status).toBe('not_started');
    expect(restarted.startedAt).toBeNull();
    expect(restarted.endedAt).toBeNull();
  });

  it('restart never touches practice already logged today', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId: alice, name: 'Restart Squat', metadata: {} },
    });
    const state = await day.start(alice, TZ);
    await practice.complete(alice, [exercise.id], randomUUID());

    await day.restart(alice, TZ, state.behavioralDate);
    const stats = await practice.stats(alice, state.behavioralDate, TZ);
    expect(
      stats.find((r) => r.exerciseId === exercise.id)?.todayLogs,
    ).toHaveLength(1);
    await prisma.exercise.delete({ where: { id: exercise.id } });
  });

  it('restart is idempotent and a no-op on a day never started', async () => {
    const { behavioralDate } = await day.get(alice, TZ);
    const restarted = await day.restart(alice, TZ, behavioralDate);
    expect(restarted.status).toBe('not_started');
    expect(await prisma.dailySession.count({ where: { ownerId: alice } })).toBe(
      0,
    );
  });

  it('remembers the timezone the client reported', async () => {
    await day.start(alice, TZ);
    const profile = await prisma.profile.findUniqueOrThrow({
      where: { id: alice },
    });
    expect(profile.timezone).toBe(TZ);
  });

  it('is idempotent: repeated start and end keep the first timestamps', async () => {
    const first = await day.start(alice, TZ);
    const again = await day.start(alice, TZ);
    expect(again.startedAt).toBe(first.startedAt);

    const ended = await day.end(alice, TZ, first.behavioralDate);
    const endedAgain = await day.end(alice, TZ, first.behavioralDate);
    expect(endedAgain.endedAt).toBe(ended.endedAt);
  });

  it('handles simultaneous starts from two devices as one session', async () => {
    const results = await Promise.all([
      day.start(alice, TZ),
      day.start(alice, TZ),
      day.start(alice, TZ),
    ]);
    expect(new Set(results.map((r) => r.startedAt)).size).toBe(1);
    expect(await prisma.dailySession.count({ where: { ownerId: alice } })).toBe(
      1,
    );
  });

  it('allows ending a day that was never started (a rest day)', async () => {
    const { behavioralDate } = await day.get(alice, TZ);
    const ended = await day.end(alice, TZ, behavioralDate);
    expect(ended.status).toBe('completed');
    expect(ended.startedAt).toBeNull();
  });

  it('rejects a transition aimed at a day that has already reset', async () => {
    await day.start(alice, TZ);
    await expect(day.end(alice, TZ, '2000-01-01')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('extends the current day and validates the window', async () => {
    const state = await day.start(alice, TZ);
    const scheduled = new Date(state.scheduledResetAt).getTime();

    const extended = await day.extend(
      alice,
      TZ,
      state.behavioralDate,
      new Date(scheduled + 2 * 3_600_000),
    );
    expect(extended.resetsAt).toBe(
      new Date(scheduled + 2 * 3_600_000).toISOString(),
    );
    expect(extended.scheduledResetAt).toBe(state.scheduledResetAt);

    await expect(
      day.extend(
        alice,
        TZ,
        state.behavioralDate,
        new Date(scheduled + 13 * 3_600_000),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps each user isolated', async () => {
    await day.start(alice, TZ);
    expect((await day.get(bob, TZ)).status).toBe('not_started');
  });

  it('records the behavioral day on new completions only once the timezone is known', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId: alice, name: 'Day Test Squat', metadata: {} },
    });
    // No timezone yet (an older client): legacy calendar-day behavior.
    const [legacy] = await practice.complete(
      alice,
      [exercise.id],
      randomUUID(),
    );
    expect(legacy.behavioralDate).toBeNull();

    const state = await day.start(alice, TZ);
    const [recorded] = await practice.complete(
      alice,
      [exercise.id],
      randomUUID(),
    );
    expect(recorded.behavioralDate?.toISOString().slice(0, 10)).toBe(
      state.behavioralDate,
    );
    await prisma.exercise.delete({ where: { id: exercise.id } });
  });

  it('never moves recorded progress when the reset hour changes', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId: alice, name: 'History Squat', metadata: {} },
    });
    const state = await day.start(alice, TZ);
    await practice.complete(alice, [exercise.id], randomUUID());
    const before = await practice.stats(alice, state.behavioralDate, TZ);

    await day.updateSettings(alice, { dayResetHour: 5 });
    const after = await practice.stats(alice, state.behavioralDate, TZ);

    const pick = (rows: typeof before) =>
      rows.find((r) => r.exerciseId === exercise.id);
    expect(pick(after)?.todayLogs).toHaveLength(1);
    expect(pick(after)?.weekCount).toBe(pick(before)?.weekCount);
    await prisma.exercise.delete({ where: { id: exercise.id } });
  });

  it('does not move back to an older day after the reset hour changes', async () => {
    const started = await day.start(alice, TZ);
    const later = await day.updateSettings(alice, { dayResetHour: 23 });
    expect(later.behavioralDate >= started.behavioralDate).toBe(true);
  });
});
