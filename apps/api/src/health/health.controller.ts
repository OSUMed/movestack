import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service.js';

@Controller()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Liveness: the process is up. Never touches the database. */
  @Get('health')
  getHealth() {
    return { status: 'ok' };
  }

  /** Readiness: the API can reach its database. 503 when it cannot. */
  @Get('ready')
  async getReady() {
    if (!(await this.health.isDatabaseReachable())) {
      throw new ServiceUnavailableException({
        status: 'unavailable',
        database: 'down',
      });
    }
    return { status: 'ready', database: 'up' };
  }
}
