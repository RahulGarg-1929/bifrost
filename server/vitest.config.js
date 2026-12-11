import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Starts one in-memory MongoDB for the whole run.
    globalSetup: ['./tests/globalSetup.js'],
    // Runs before every test file: connects to a fresh database, cleans up after each test.
    setupFiles: ['./tests/setup.js'],
    // Read by src/config/env.js. MONGODB_URI is added by tests/setup.js.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters',
      LOG_LEVEL: 'silent',
    },
    // The first run downloads a MongoDB binary, which can take a while.
    hookTimeout: 120_000,
  },
});
