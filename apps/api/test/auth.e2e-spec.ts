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
