import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { vi } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { FoundationsService } from '../src/foundations/foundations.service.js';
import { SupabaseAuth } from '../src/auth/supabase-auth.provider.js';
import { FakeJwtAuth, signTestToken } from './support/fake-jwt-auth.js';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from './support/test-prisma.js';

describe('MoveStack MCP over Streamable HTTP', () => {
  const email = 'mcp-owner@test.local';
  const otherEmail = 'mcp-other@test.local';
  const token = randomBytes(32).toString('hex');
  const otherToken = randomBytes(32).toString('hex');
  let app: INestApplication;
  let prisma: PrismaService;
  let ownerId: string;
  let otherId: string;
  let base: string;
  let client: Client;

  beforeAll(async () => {
    prisma = createTestPrisma();
    ownerId = await createTestUser(prisma, email);
    otherId = await createTestUser(prisma, otherEmail);
    vi.stubEnv('MCP_OWNER_ID', ownerId);
    vi.stubEnv(
      'MCP_PAT_SHA256',
      createHash('sha256').update(token).digest('hex'),
    );
    vi.stubEnv(
      'MCP_USERS',
      JSON.stringify([
        {
          userId: otherId,
          tokenSha256: createHash('sha256').update(otherToken).digest('hex'),
        },
        null,
      ]),
    );
    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SupabaseAuth)
      .useClass(FakeJwtAuth)
      .compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
    client = new Client({ name: 'movestack-mcp-test', version: '1.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL('/mcp', base), {
        requestInit: { headers: { Authorization: 'Bearer ' + token } },
      }),
    );
  });

  afterAll(async () => {
    await client?.close();
    await app?.close();
    if (prisma) {
      await deleteTestUser(prisma, email);
      await deleteTestUser(prisma, otherEmail);
      await prisma.$disconnect();
    }
    vi.unstubAllEnvs();
  });

  async function call<T>(name: string, args: Record<string, unknown>) {
    const result = await client.callTool({ name, arguments: args });
    expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
    return result.structuredContent as T;
  }

  it('requires its own credential even for discovery and keeps REST JWT auth intact', async () => {
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
    for (const authorization of [
      undefined,
      'Bearer ' + '1'.repeat(64),
      'Bearer ' + signTestToken(otherId),
    ]) {
      const headers = new Headers({
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      });
      if (authorization) headers.set('Authorization', authorization);
      const response = await fetch(base + '/mcp', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toContain('Bearer');
      expect(await response.text()).not.toContain(token);
    }
    const crossOrigin = await fetch(base + '/mcp', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        Origin: 'https://untrusted.example',
      },
    });
    expect(crossOrigin.status).toBe(403);

    expect(
      (
        await fetch(base + '/exercises', {
          headers: { Authorization: 'Bearer ' + token },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await fetch(base + '/exercises', {
          headers: { Authorization: 'Bearer ' + signTestToken(otherId) },
        })
      ).status,
    ).toBe(200);
    const { tools } = await client.listTools();
    expect(
      tools.find((tool) => tool.name === 'search_exercises')?.annotations
        ?.readOnlyHint,
    ).toBe(true);
    expect(
      tools.find((tool) => tool.name === 'create_exercise')?.annotations
        ?.readOnlyHint,
    ).toBe(false);
    expect(tools.map((tool) => tool.name)).not.toContain('delete_exercise');
  });

  it('keeps configured MCP users in separate accounts', async () => {
    const ownName = 'Multi-user MCP collection A';
    const otherName = 'Multi-user MCP collection B';
    await prisma.collection.createMany({
      data: [
        { ownerId, name: ownName },
        { ownerId: otherId, name: otherName },
      ],
    });
    const secondClient = new Client({
      name: 'movestack-mcp-second',
      version: '1.0.0',
    });
    await secondClient.connect(
      new StreamableHTTPClientTransport(new URL('/mcp', base), {
        requestInit: { headers: { Authorization: 'Bearer ' + otherToken } },
      }),
    );
    try {
      const [first, second] = await Promise.all([
        client.callTool({ name: 'list_collections', arguments: {} }),
        secondClient.callTool({ name: 'list_collections', arguments: {} }),
      ]);
      expect(first.isError).not.toBe(true);
      expect(second.isError).not.toBe(true);
      expect(JSON.stringify(first.structuredContent)).toContain(ownName);
      expect(JSON.stringify(first.structuredContent)).not.toContain(otherName);
      expect(JSON.stringify(second.structuredContent)).toContain(otherName);
      expect(JSON.stringify(second.structuredContent)).not.toContain(ownName);
    } finally {
      await secondClient.close();
      await prisma.collection.deleteMany({
        where: {
          name: { in: [ownName, otherName] },
          ownerId: { in: [ownerId, otherId] },
        },
      });
    }
  });

  it('ingests class exercises, handles repeated requests and preserves memberships and metadata', async () => {
    const shoulder = await prisma.collection.create({
      data: { ownerId, name: 'Shoulders' },
    });
    const rotation = await prisma.collection.create({
      data: { ownerId, name: 'Rotation' },
    });
    const baseExercise = {
      name: 'Prone snow angel',
      description: 'Sweep the arms overhead',
      notes: 'Keep the neck relaxed',
      metadata: { equipment: ['mat'], tags: ['shoulder'] },
    };
    const results = await Promise.all([
      call<{ status: string; exercise: { id: string } }>(
        'create_exercise',
        baseExercise,
      ),
      call<{ status: string; exercise: { id: string } }>('create_exercise', {
        ...baseExercise,
        name: 'PRONE SNOW ANGEL',
      }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([
      'created',
      'reused',
    ]);
    const exerciseId = results[0].exercise.id;
    expect(results[1].exercise.id).toBe(exerciseId);

    await call('add_exercise_to_collection', {
      collectionId: shoulder.id,
      exerciseId,
      position: 4,
    });
    await call('add_exercise_to_collection', {
      collectionId: rotation.id,
      exerciseId,
    });
    expect(
      await call('add_exercise_to_collection', {
        collectionId: shoulder.id,
        exerciseId,
        position: 7,
      }),
    ).toMatchObject({ added: false });
    expect(
      await prisma.collectionExercise.findUnique({
        where: {
          collectionId_exerciseId: { collectionId: shoulder.id, exerciseId },
        },
      }),
    ).toMatchObject({ position: 4 });

    const media = {
      exerciseId,
      provider: 'youtube',
      url: 'https://www.youtube.com/watch?v=sample-video',
    };
    expect(await call('attach_exercise_video', media)).toMatchObject({
      created: true,
    });
    expect(await call('attach_exercise_video', media)).toMatchObject({
      created: false,
    });
    await call('update_exercise', {
      exerciseId,
      changes: {
        notes: 'Keep ribs supported',
        metadata: { tags: ['rotation'] },
      },
    });
    const detail = await call<{
      exercise: { collectionExercises: { collectionId: string }[] };
    }>('get_exercise', { exerciseId });
    expect(detail).toMatchObject({
      exercise: {
        id: exerciseId,
        notes: 'Keep ribs supported',
        description: baseExercise.description,
        metadata: { equipment: ['mat'], tags: ['rotation'] },
        media: [{ url: media.url }],
      },
    });
    expect(
      detail.exercise.collectionExercises
        .map(({ collectionId }) => collectionId)
        .sort(),
    ).toEqual([shoulder.id, rotation.id].sort());
    expect(
      await call('search_exercises', { search: 'snow angel' }),
    ).toMatchObject({
      items: [expect.objectContaining({ id: exerciseId })],
    });

    expect(
      await call('get_collection', { collectionId: shoulder.id }),
    ).toMatchObject({
      exercises: { items: [{ exerciseId, position: 4 }] },
    });
    await prisma.exercise.create({
      data: { ownerId, name: baseExercise.name },
    });
    const ambiguous = await call<{
      status: string;
      candidates: { id: string }[];
    }>('create_exercise', baseExercise);
    expect(ambiguous.status).toBe('ambiguous');
    expect(ambiguous.candidates.map(({ id }) => id)).toContain(exerciseId);
    expect(
      await prisma.exercise.count({
        where: {
          ownerId,
          name: { equals: baseExercise.name, mode: 'insensitive' },
        },
      }),
    ).toBe(2);

    const invalid = await client.callTool({
      name: 'update_exercise',
      arguments: { exerciseId, changes: { targetPerWeek: 99 } },
    });
    expect(invalid.isError).toBe(true);
    expect(
      (await prisma.exercise.findUnique({ where: { id: exerciseId } }))
        ?.targetPerWeek,
    ).toBe(0);
  });

  it('scopes discovery and every exercise or collection ID to the configured owner', async () => {
    const otherExercise = await prisma.exercise.create({
      data: { ownerId: otherId, name: 'Private foreign row' },
    });
    const otherCollection = await prisma.collection.create({
      data: { ownerId: otherId, name: 'Private foreign collection' },
    });
    const exercise = await prisma.exercise.create({
      data: { ownerId, name: 'My fixture exercise' },
    });
    expect(
      await call('search_exercises', { search: 'Private foreign row' }),
    ).toMatchObject({ items: [] });
    for (const [name, arguments_] of [
      ['get_exercise', { exerciseId: otherExercise.id }],
      [
        'update_exercise',
        { exerciseId: otherExercise.id, changes: { notes: 'No' } },
      ],
      ['get_collection', { collectionId: otherCollection.id }],
      [
        'add_exercise_to_collection',
        { collectionId: otherCollection.id, exerciseId: exercise.id },
      ],
      ['search_exercises', { ownerId: otherId }],
    ] as const) {
      expect(
        (await client.callTool({ name, arguments: arguments_ })).isError,
      ).toBe(true);
    }
    expect(
      (await prisma.exercise.findUnique({ where: { id: otherExercise.id } }))
        ?.notes,
    ).toBeNull();
  });

  it('schedules all Plan target types, handles move retries and removes only assignments', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId, name: 'Plan fixture' },
    });
    const collection = await prisma.collection.create({
      data: { ownerId, name: 'Scheduled collection' },
    });
    const workout = await prisma.workout.create({
      data: { ownerId, name: 'Scheduled workout' },
    });
    const other = await prisma.exercise.create({
      data: { ownerId: otherId, name: 'Foreign Plan fixture' },
    });
    const from = '2040-05-01';
    const to = '2040-05-02';
    const input = { date: from, targetType: 'exercise', targetId: exercise.id };
    const { assignment } = await call<{ assignment: { id: string } }>(
      'schedule_plan_item',
      input,
    );
    expect(await call('schedule_plan_item', input)).toMatchObject({
      assignment: { id: assignment.id },
    });
    await call('schedule_plan_item', {
      date: to,
      targetType: 'collection',
      targetId: collection.id,
    });
    await call('modify_plan_item', {
      assignmentId: assignment.id,
      action: 'move',
      date: to,
    });
    await call('schedule_plan_item', {
      date: to,
      targetType: 'workout',
      targetId: workout.id,
    });
    await call('modify_plan_item', {
      assignmentId: assignment.id,
      action: 'move',
      date: to,
    });
    expect(await call('get_plan', { start: from, end: to })).toMatchObject({
      items: [
        {
          date: to,
          targetType: 'collection',
          name: collection.name,
          position: 0,
        },
        {
          assignmentId: assignment.id,
          date: to,
          targetType: 'exercise',
          name: exercise.name,
          position: 1,
        },
        { date: to, targetType: 'workout', name: workout.name, position: 2 },
      ],
    });
    const cross = await client.callTool({
      name: 'schedule_plan_item',
      arguments: { ...input, targetId: other.id },
    });
    expect(cross.isError).toBe(true);
    const tooLong = await client.callTool({
      name: 'get_plan',
      arguments: { start: from, end: '2041-01-01' },
    });
    expect(tooLong.isError).toBe(true);
    await call('modify_plan_item', {
      assignmentId: assignment.id,
      action: 'remove',
    });
    expect(
      await prisma.exercise.findUnique({ where: { id: exercise.id } }),
    ).not.toBeNull();
  });

  it('adds to Today, logs once per request ID, and keeps completed logs after removing the assignment', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId, name: 'Today fixture' },
    });
    const input = { exerciseIds: [exercise.id] };
    const queue = await call<{ date: string }>('add_exercises_to_today', input);
    expect(await call('add_exercises_to_today', input)).toMatchObject({
      date: queue.date,
      added: 0,
    });
    const { items } = await call<{
      items: { assignmentId: string; exerciseId: string; completed: boolean }[];
    }>('get_today', {});
    const item = items.find((entry) => entry.exerciseId === exercise.id);
    expect(item?.completed).toBe(false);
    const requestId = randomUUID();
    const first = await call<{ logs: { id: string; date: string }[] }>(
      'log_practice',
      { ...input, requestId },
    );
    expect(first.logs[0].date).toBe(queue.date);
    expect(await call('log_practice', { ...input, requestId })).toEqual(first);
    await call('log_practice', { ...input, requestId: randomUUID() });
    const completedQueue = await call<{
      items: { exerciseId: string; completed: boolean }[];
    }>('get_today', {});
    expect(
      completedQueue.items.find(({ exerciseId }) => exerciseId === exercise.id)
        ?.completed,
    ).toBe(true);
    expect(
      await call('remove_today_assignment', {
        assignmentId: item?.assignmentId,
      }),
    ).toMatchObject({ removed: true });
    expect(
      await prisma.practiceLog.count({
        where: { ownerId, exerciseId: exercise.id },
      }),
    ).toBe(2);
  });

  it('filters dated history, pages logs, and returns existing analytics and Foundation recommendations', async () => {
    const exercise = await prisma.exercise.create({
      data: { ownerId, name: 'History fixture', targetPerWeek: 7 },
    });
    const collection = await prisma.collection.create({
      data: { ownerId, name: 'History collection' },
    });
    const foreign = await prisma.collection.create({
      data: { ownerId: otherId, name: 'Foreign history collection' },
    });
    await call('add_exercise_to_collection', {
      collectionId: collection.id,
      exerciseId: exercise.id,
    });
    for (const date of ['2026-06-01', '2026-06-02']) {
      await call('log_practice', {
        exerciseIds: [exercise.id],
        requestId: randomUUID(),
        date,
        timezone: 'America/Los_Angeles',
      });
    }
    const range = {
      start: '2026-06-01',
      end: '2026-06-30',
      timezone: 'America/Los_Angeles',
    };
    expect(
      await call('get_practice_history', {
        ...range,
        collectionId: collection.id,
        limit: 1,
      }),
    ).toMatchObject({
      items: [{ exerciseId: exercise.id, date: '2026-06-01' }],
      nextOffset: 1,
    });
    expect(
      await call('get_practice_history', {
        ...range,
        exerciseId: exercise.id,
        limit: 1,
        offset: 1,
      }),
    ).toMatchObject({
      items: [{ exerciseId: exercise.id, date: '2026-06-02' }],
      nextOffset: null,
    });
    expect(
      (
        await client.callTool({
          name: 'get_practice_history',
          arguments: { ...range, collectionId: foreign.id },
        })
      ).isError,
    ).toBe(true);
    expect(
      await call('get_practice_analytics', {
        date: '2026-06-03',
        days: 7,
        timezone: range.timezone,
        collectionId: collection.id,
      }),
    ).toMatchObject({
      exercises: {
        items: [
          {
            exerciseId: exercise.id,
            targetPerWeek: 7,
            lastPracticedDate: '2026-06-02',
          },
        ],
      },
      collections: { items: [{ id: collection.id }] },
    });
    await app
      .get(FoundationsService)
      .install(ownerId, { dryRun: false, resolutions: {} });
    const overview = await call<{
      installed: boolean;
      recommendations: { workoutId: string; reason: string }[];
    }>('get_foundation_overview', {
      timezone: 'America/Los_Angeles',
    });
    expect(overview.installed).toBe(true);
    expect(overview.recommendations[0]?.workoutId).toEqual(expect.any(String));
    expect(overview.recommendations[0]?.reason).toEqual(expect.any(String));
  });
});
