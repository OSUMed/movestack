import { createHash, randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { vi } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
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
    expect(await call('get_exercise', { exerciseId })).toMatchObject({
      exercise: {
        id: exerciseId,
        notes: 'Keep ribs supported',
        description: baseExercise.description,
        metadata: { equipment: ['mat'], tags: ['rotation'] },
        media: [{ url: media.url }],
        collectionExercises: expect.arrayContaining([
          expect.objectContaining({ collectionId: shoulder.id }),
          expect.objectContaining({ collectionId: rotation.id }),
        ]),
      },
    });
    expect(
      await call('search_exercises', { search: 'snow angel' }),
    ).toMatchObject({
      items: [expect.objectContaining({ id: exerciseId })],
    });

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
});
