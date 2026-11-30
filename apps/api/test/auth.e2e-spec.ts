import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { SupabaseAuth } from '../src/auth/supabase-auth.provider.js';
import {
  createTestUser,
  deleteTestUser,
  createTestPrisma,
} from './support/test-prisma.js';
import {
  FakeJwtAuth,
  signTestToken,
  signTokenWithWrongSecret,
} from './support/fake-jwt-auth.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { randomUUID } from 'node:crypto';

// Full stack: real guard, real controller, real service, real local database.
// Only the JWT verification key source is swapped (FakeJwtAuth), so the
// guard wiring itself - not Supabase's JWKS endpoint - is what's exercised.
describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SupabaseAuth)
      .useClass(FakeJwtAuth)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();

    prisma = createTestPrisma();
    aliceId = await createTestUser(prisma, 'alice-auth-e2e@test.local');
    bobId = await createTestUser(prisma, 'bob-auth-e2e@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-auth-e2e@test.local');
    await deleteTestUser(prisma, 'bob-auth-e2e@test.local');
    await prisma.$disconnect();
    await app.close();
  });

  it('rejects a request with no Authorization header', async () => {
    await request(app.getHttpServer()).get('/exercises').expect(401);
  });

  it('validates and scopes batch history and date-specific logging', async () => {
    const headers = { Authorization: `Bearer ${signTestToken(aliceId)}` };
    const exercise = await prisma.exercise.create({
      data: { ownerId: aliceId, name: 'Historical API test' },
    });
    const input = {
      exerciseId: exercise.id,
      date: '2020-03-08',
      timezone: 'America/Los_Angeles',
      requestId: randomUUID(),
    };
    await request(app.getHttpServer())
      .post('/practice/historical')
      .send(input)
      .expect(401);
    await request(app.getHttpServer())
      .post('/practice/historical')
      .set(headers)
      .send({ ...input, date: '2020-02-30' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/practice/historical')
      .set(headers)
      .send({ ...input, timezone: 'invalid' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/practice/historical')
      .set(headers)
      .send({ ...input, date: '9999-01-01' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/practice/historical')
      .set('Authorization', `Bearer ${signTestToken(bobId)}`)
      .send(input)
      .expect(404);
    const first = await request(app.getHttpServer())
      .post('/practice/historical')
      .set(headers)
      .send(input)
      .expect(201);
    const retry = await request(app.getHttpServer())
      .post('/practice/historical')
      .set(headers)
      .send(input)
      .expect(201);
    const firstLog = (first.body as { log: { id: string } }).log;
    expect((retry.body as { log: { id: string } }).log.id).toBe(firstLog.id);
    const history = await request(app.getHttpServer())
      .get('/practice/week')
      .query({ date: '2020-03-02', timezone: input.timezone })
      .set(headers)
      .expect(200);
    expect(history.body).toEqual([
      expect.objectContaining({
        id: firstLog.id,
        date: input.date,
        exerciseId: exercise.id,
      }),
    ]);
    const other = await request(app.getHttpServer())
      .get('/practice/week')
      .query({ date: '2020-03-02', timezone: input.timezone })
      .set('Authorization', `Bearer ${signTestToken(bobId)}`)
      .expect(200);
    expect(other.body).toEqual([]);
  });

  it('rejects a syntactically-invalid token', async () => {
    await request(app.getHttpServer())
      .get('/exercises')
      .set('Authorization', 'Bearer not-a-real-jwt')
      .expect(401);
  });

  it('rejects a token signed with the wrong key', async () => {
    const forged = signTokenWithWrongSecret(aliceId);
    await request(app.getHttpServer())
      .get('/exercises')
      .set('Authorization', `Bearer ${forged}`)
      .expect(401);
  });

  it('rejects an expired token', async () => {
    const expired = signTestToken(aliceId, {
      now: () => Date.now() - 60 * 60 * 1000,
    });
    await request(app.getHttpServer())
      .get('/exercises')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
  });

  it('/health stays public even with no token', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, { status: 'ok' });
  });

  it('accepts stored seed-style IDs in detail routes and membership inputs', async () => {
    const headers = { Authorization: `Bearer ${signTestToken(aliceId)}` };
    const exerciseId = '99000000-0000-0000-0000-000000000001';
    const collectionId = '99000000-0000-0000-0000-000000000002';
    const workoutId = '99000000-0000-0000-0000-000000000003';
    await prisma.exercise.create({
      data: { id: exerciseId, ownerId: aliceId, name: 'Seed ID regression' },
    });
    await prisma.collection.create({
      data: { id: collectionId, ownerId: aliceId, name: 'Seed collection' },
    });
    await prisma.workout.create({
      data: { id: workoutId, ownerId: aliceId, name: 'Seed workout' },
    });
    for (const path of [
      `/exercises/${exerciseId}`,
      `/collections/${collectionId}`,
      `/workouts/${workoutId}`,
    ]) {
      await request(app.getHttpServer()).get(path).set(headers).expect(200);
      await request(app.getHttpServer())
        .get(path)
        .set('Authorization', `Bearer ${signTestToken(bobId)}`)
        .expect(404);
    }
    await request(app.getHttpServer())
      .post(`/collections/${collectionId}/exercises`)
      .set(headers)
      .send({ exerciseId, position: 0 })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/workouts/${workoutId}/exercises`)
      .set(headers)
      .send({ exerciseId, position: 0 })
      .expect(201);
    await request(app.getHttpServer())
      .get('/exercises/not-a-uuid')
      .set(headers)
      .expect(400);
  });

  it('validates and authorizes the bulk Plan routes', async () => {
    const api = request(app.getHttpServer());
    const alice = { Authorization: 'Bearer ' + signTestToken(aliceId) };
    const bob = { Authorization: 'Bearer ' + signTestToken(bobId) };
    const from = '2030-01-01';
    const to = '2030-01-02';
    const exercise = await prisma.exercise.create({
      data: { ownerId: aliceId, name: 'Bulk Plan fixture' },
    });
    await api
      .post('/plan')
      .set(alice)
      .send({ date: from, targetType: 'exercise', targetId: exercise.id })
      .expect(201);

    await api
      .post('/plan/clear')
      .send({ scope: 'day', date: from })
      .expect(401);
    await api.post('/plan/copy-day').send({ from, to }).expect(401);
    await api
      .post('/plan/copy-day')
      .set(alice)
      .send({ from, to: from })
      .expect(400);
    await api
      .post('/plan/clear')
      .set(alice)
      .send({ scope: 'future', timezone: 'invalid-timezone' })
      .expect(400);
    await api
      .post('/plan/clear')
      .set(alice)
      .send({ scope: 'future', timezone: 'UTC', date: from })
      .expect(400);

    await api
      .post('/plan/copy-day')
      .set(bob)
      .send({ from, to })
      .expect(200, { count: 0 });
    await api
      .post('/plan/clear')
      .set(bob)
      .send({ scope: 'day', date: from })
      .expect(200, { count: 0, date: from });
    await api
      .post('/plan/copy-day')
      .set(alice)
      .send({ from, to })
      .expect(200, { count: 1 });
    await api
      .post('/plan/clear')
      .set(alice)
      .send({ scope: 'day', date: from })
      .expect(200, { count: 1, date: from });
    expect(
      await prisma.planItem.count({
        where: { ownerId: aliceId, targetId: exercise.id, date: new Date(to) },
      }),
    ).toBe(1);
  });

  it('moves exercises between Plan and Today as one assignment without moving practice logs', async () => {
    const api = request(app.getHttpServer());
    const alice = { Authorization: 'Bearer ' + signTestToken(aliceId) };
    const bob = { Authorization: 'Bearer ' + signTestToken(bobId) };
    const from = '2031-06-03';
    const to = '2031-06-04';
    const exercise = await prisma.exercise.create({
      data: { ownerId: aliceId, name: 'Hip CARs scheduling fixture' },
    });
    const source = await prisma.todayItem.create({
      data: {
        ownerId: aliceId,
        exerciseId: exercise.id,
        scheduledFor: new Date(from),
        position: 0,
      },
    });
    const log = await prisma.practiceLog.create({
      data: {
        ownerId: aliceId,
        exerciseId: exercise.id,
        behavioralDate: new Date(from),
      },
    });
    const path = '/plan/today/' + source.id;
    const target = { targetType: 'exercise', targetId: exercise.id };
    await api.patch(path).send({ date: to }).expect(401);
    await api.patch(path).set(bob).send({ date: to }).expect(404);
    await api.patch(path).set(alice).send({ date: from }).expect(400);

    const duplicate = await api
      .post('/plan')
      .set(alice)
      .send({ ...target, date: to })
      .expect(201);
    await api.patch(path).set(alice).send({ date: to }).expect(409);
    expect(
      await prisma.todayItem.findUnique({ where: { id: source.id } }),
    ).not.toBeNull();
    await api
      .delete('/plan/' + (duplicate.body as { id: string }).id)
      .set(alice)
      .expect(204);

    const moved = await api
      .patch(path)
      .set(alice)
      .send({ date: to })
      .expect(200);
    const movedId = (moved.body as { id: string }).id;
    const planPath = '/plan/' + movedId;
    expect(
      await prisma.todayItem.findUnique({ where: { id: source.id } }),
    ).toBeNull();
    const tomorrow = await api
      .get('/practice/today')
      .query({ date: to })
      .set(alice)
      .expect(200);
    expect(tomorrow.body).toContainEqual(
      expect.objectContaining({ exerciseId: exercise.id }),
    );

    await api.patch(planPath).set(alice).send({ date: from }).expect(200);
    const today = await api
      .get('/practice/today')
      .query({ date: from })
      .set(alice)
      .expect(200);
    const restored = (today.body as { id: string; exerciseId: string }[]).find(
      (item) => item.exerciseId === exercise.id,
    );
    expect(restored).toBeDefined();
    await api
      .delete('/practice/today/' + restored!.id)
      .set(alice)
      .expect(204);
    expect(
      await prisma.planItem.findUnique({ where: { id: movedId } }),
    ).toBeNull();

    await api
      .post('/practice/today')
      .set(alice)
      .send({ date: from, exerciseIds: [exercise.id] })
      .expect(201);
    const plan = await api
      .get('/plan')
      .query({ start: from, end: to })
      .set(alice)
      .expect(200);
    expect(plan.body).toContainEqual(
      expect.objectContaining({ ...target, date: from }),
    );
    expect(
      await prisma.practiceLog.findUnique({ where: { id: log.id } }),
    ).toMatchObject({
      behavioralDate: new Date(from),
    });
  });

  it('accepts a valid token and scopes data to that user (two-user isolation)', async () => {
    const aliceToken = signTestToken(aliceId);
    const bobToken = signTestToken(bobId);

    const createRes = await request(app.getHttpServer())
      .post('/exercises')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Alice E2E Exercise', visibility: 'private', metadata: {} })
      .expect(201);
    const exerciseId = (createRes.body as { id: string }).id;

    // Alice can read it back.
    await request(app.getHttpServer())
      .get(`/exercises/${exerciseId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Bob gets 404, not 403 - existence isn't leaked (see assertFound.ts).
    await request(app.getHttpServer())
      .get(`/exercises/${exerciseId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(404);

    // Bob's own list never includes Alice's exercise.
    const bobList = await request(app.getHttpServer())
      .get('/exercises')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);
    expect(
      (bobList.body as { id: string }[]).some((e) => e.id === exerciseId),
    ).toBe(false);
  });
});
