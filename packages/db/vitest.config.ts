import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Each test file starts an in-memory PGlite database and applies the migrations.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
