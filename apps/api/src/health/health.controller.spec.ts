import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('HealthController', () => {
  let controller: HealthController;
  const health = { isDatabaseReachable: vi.fn<() => Promise<boolean>>() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: health }],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('reports ok for /health without checking the database', () => {
    expect(controller.getHealth()).toEqual({ status: 'ok' });
    expect(health.isDatabaseReachable).not.toHaveBeenCalled();
  });

  it('reports ready when the database is reachable', async () => {
    health.isDatabaseReachable.mockResolvedValue(true);

    await expect(controller.getReady()).resolves.toEqual({
      status: 'ready',
      database: 'up',
    });
  });

  it('throws 503 when the database is unreachable', async () => {
    health.isDatabaseReachable.mockResolvedValue(false);

    await expect(controller.getReady()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
