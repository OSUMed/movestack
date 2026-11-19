import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Only the configured frontend origins may call the API from a browser.
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });
  app.enableShutdownHooks();

  // 0.0.0.0 so hosting providers (Render) can route traffic into the container.
  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}
await bootstrap();
