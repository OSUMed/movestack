import { defineConfig } from 'prisma/config';

// Prisma 7 no longer loads .env automatically. Use Node's built-in loader for
// local development; hosted environments provide real environment variables.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file (CI, Render, Vercel): rely on the process environment.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Migrations may need a different connection than the runtime pool
    // (see docs/deployment.md). Falls back to the runtime URL.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
