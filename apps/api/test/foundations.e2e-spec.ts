import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { SupabaseAuth } from '../src/auth/supabase-auth.provider.js';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from './support/test-prisma.js';
import { FakeJwtAuth, signTestToken } from './support/fake-jwt-auth.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

// Full stack over HTTP: real guard, validation pipe, controller, service and
// local database. Only JWT verification is swapped (see auth.e2e-spec.ts).
describe('Foundations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceId: string;
  let bobId: string;
  const alice = () => ({ Authorization: `Bearer ${signTestToken(aliceId)}` });
  const bob = () => ({ Authorization: `Bearer ${signTestToken(bobId)}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SupabaseAuth)
      .useClass(FakeJwtAuth)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    prisma = createTestPrisma();
    aliceId = await createTestUser(prisma, 'alice-fdn-e2e@test.local');
    bobId = await createTestUser(prisma, 'bob-fdn-e2e@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-fdn-e2e@test.local');
    await deleteTestUser(prisma, 'bob-fdn-e2e@test.local');
    await prisma.$disconnect();
    await app.close();
  });

  it('requires auth on every route', async () => {
    const server = app.getHttpServer();
    await request(server).get('/foundations/status').expect(401);
    await request(server).get('/foundations/overview').expect(401);
    await request(server).post('/foundations/install').send({}).expect(401);
  });

  it('validates input', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/foundations/install')
      .set(alice())
      .send({ dryRun: 'yes' })
      .expect(400);
    await request(server)
      .post('/foundations/install')
      .set(alice())
      .send({ resolutions: { dead_bug: 'not-a-uuid' } })
      .expect(400);
    await request(server)
      .get('/foundations/overview')
      .query({ timezone: 'Not/AZone' })
      .set(alice())
      .expect(400);
  });

  it('dry-runs, installs, and stays scoped to its owner', async () => {
    const server = app.getHttpServer();
    const dry = await request(server)
      .post('/foundations/install')
      .set(alice())
      .send({ dryRun: true })
      .expect(200);
    expect(dry.body).toMatchObject({
      dryRun: true,
      summary: { createCollections: 14, createWorkouts: 16 },
    });
    await request(server)
      .get('/foundations/status')
      .set(alice())
      .expect(200)
      .expect((res) =>
        expect((res.body as { installed: boolean }).installed).toBe(false),
      );

    // Someone else's exercise can't be chosen as a resolution.
    const bobs = await prisma.exercise.create({
      data: { ownerId: bobId, name: 'Bob only' },
    });
    await request(server)
      .post('/foundations/install')
      .set(alice())
      .send({ resolutions: { dead_bug: bobs.id } })
      .expect(400);

    await request(server)
      .post('/foundations/install')
      .set(alice())
      .send({})
      .expect(200);
    const status = await request(server)
      .get('/foundations/status')
      .set(alice())
      .expect(200);
    expect(status.body).toMatchObject({
      installed: true,
      installedVersion: '1.0',
      collectionCount: 14,
    });
    const overview = await request(server)
      .get('/foundations/overview')
      .query({ timezone: 'America/Los_Angeles' })
      .set(alice())
      .expect(200);
    expect(overview.body).toMatchObject({
      installed: true,
      total: 14,
      covered: 0,
    });
    expect(
      (overview.body as { recommendations: unknown[] }).recommendations.length,
    ).toBeGreaterThan(0);
    expect(
      (overview.body as { recommendations: unknown[] }).recommendations.length,
    ).toBeLessThanOrEqual(3);

    await request(server)
      .get('/foundations/status')
      .set(bob())
      .expect(200)
      .expect((res) =>
        expect((res.body as { installed: boolean }).installed).toBe(false),
      );
    expect(await prisma.collection.count({ where: { ownerId: bobId } })).toBe(
      0,
    );
  });
});
