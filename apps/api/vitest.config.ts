import { defineConfig } from 'vitest/config';

// Needed by the service-level ownership tests, which open a real PrismaService
// against the local database (see test/support/test-prisma.ts). No-op if
// .env doesn't exist (CI sets DATABASE_URL directly).
try {
  process.loadEnvFile('.env');
} catch {
  // ignore
}

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
