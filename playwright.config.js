import { defineConfig, devices } from '@playwright/test';

// Browser tests against the real production build: Express serves the built React app and
// the API from one origin, backed by a real MongoDB seeded with the demo data. Run with
// `npm run test:e2e` after `npm run build` (CI does both; see docs/TESTING.md).

const PORT = 4100;
const MONGODB_URI = process.env.E2E_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/bifrost-e2e';

export default defineConfig({
  testDir: './e2e',
  // Tests share one server and its auth rate limit (20 sign-ins per 15 minutes per IP), so
  // they run one file at a time and each file signs in once.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Same clock as the server, so "today" in the UI matches the metrics window.
    timezoneId: 'UTC',
    // The sandbox and some dev machines have Chromium in a fixed place.
    launchOptions: process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.js/ },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.js/,
    },
  ],
  webServer: {
    // Seeding rebuilds the demo account's data and leaves every other account alone.
    command: 'npm run seed && npm start',
    url: `http://localhost:${PORT}/readyz`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
    env: {
      NODE_ENV: 'production',
      PORT: String(PORT),
      MONGODB_URI,
      JWT_SECRET: 'e2e-only-secret-0123456789abcdefghijklmnop',
      COOKIE_SECURE: 'false',
      LOG_LEVEL: 'warn',
    },
  },
});
