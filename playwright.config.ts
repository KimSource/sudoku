import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4175',
    trace: 'retain-on-failure',
    // English is the default test locale; locale specs override it explicitly.
    locale: 'en-US',
  },
  webServer: {
    command: 'node scripts/update-test-server.mjs',
    url: 'http://127.0.0.1:4175/sudoku/',
    reuseExistingServer: false,
    timeout: 120000,
  },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
})
