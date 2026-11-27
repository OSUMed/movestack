import { defineConfig } from 'vitest/config';

// Pure-logic tests only (no React Native runtime): colors, dates, ids.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { environment: 'node' },
});
