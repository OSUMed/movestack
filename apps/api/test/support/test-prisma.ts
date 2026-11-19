import type { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import type { Env } from '../../src/config/env.js';

/**
 * A real PrismaService against the local database (see
 * prisma/local-auth-stub.sql) - these tests exercise the actual ownership
 * logic in each service, not a mock of it.
 */
export function createTestPrisma(): PrismaService {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !/localhost|127\.0\.0\.1/.test(databaseUrl)) {
    throw new Error(
      'These tests require a local DATABASE_URL (see .env.example).',
    );
  }
  const fakeConfig = { get: () => databaseUrl } as unknown as ConfigService<
    Env,
    true
  >;
  return new PrismaService(fakeConfig);
}

/** Creates a fake auth.users row (triggers profiles via handle_new_user) and returns its id. */
export async function createTestUser(
  prisma: PrismaService,
  email: string,
): Promise<string> {
  const [row] = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO auth.users (email, raw_user_meta_data)
    VALUES (${email}, '{}'::jsonb)
    ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
    RETURNING id
  `;
  return row.id;
}

export async function deleteTestUser(
  prisma: PrismaService,
  email: string,
): Promise<void> {
  await prisma.$executeRaw`DELETE FROM auth.users WHERE email = ${email}`;
}
