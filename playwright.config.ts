import { defineConfig, devices } from '@playwright/test';

/*
 * Browser tests: click through the real POS, kitchen and customer website.
 * They run against a throwaway local MongoDB and a production build on port
 * 3100 (started by e2e/server.mts), never against the live database.
 *
 *   npm run test:e2e
 */
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  // One shared database: run the files one after another.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Desktop Chrome'],
    // The Chrome already installed on this machine: no browser download needed.
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'browser', testMatch: /\.spec\.ts/, dependencies: ['setup'] },
  ],
  webServer: {
    command: 'node e2e/server.mts',
    url: `http://localhost:${PORT}/login`,
    timeout: 5 * 60_000,
    reuseExistingServer: false,
    stdout: 'pipe',
  },
});
