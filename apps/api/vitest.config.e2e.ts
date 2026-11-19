import { defineConfig } from 'vitest/config';

// Needed by auth.e2e-spec.ts, which uses a real local database (unlike
// app.e2e-spec.ts, which stubs PrismaService and never touches it).
try {
  process.loadEnvFile('.env');
} catch {
  // ignore
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: { NODE_ENV: 'test' },
  },
});
