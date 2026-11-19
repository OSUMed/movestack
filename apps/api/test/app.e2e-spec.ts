import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Boots the real AppModule (config validation, routing, HTTP status mapping)
// with the database swapped for a stub, so it runs without Postgres.
describe('Health endpoints (e2e)', () => {
  let app: INestApplication<App>;
  const prisma = { $queryRaw: vi.fn(), $disconnect: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns 200 regardless of the database', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('db down'));

    await request(app.getHttpServer())
      .get('/health')
      .expect(200, { status: 'ok' });
  });

  it('GET /ready returns 200 when the database responds', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    await request(app.getHttpServer())
      .get('/ready')
      .expect(200, { status: 'ready', database: 'up' });
  });

  it('GET /ready returns 503 when the database is down', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('db down'));

    await request(app.getHttpServer())
      .get('/ready')
      .expect(503, { status: 'unavailable', database: 'down' });
  });
});
