import { defineConfig, devices } from '@playwright/test';
import { createTestAccount } from './tests/support/demo-account.mjs';

if (!process.env.SIGES_TEST_EMAIL || !process.env.SIGES_TEST_PASSWORD) {
  Object.assign(process.env, createTestAccount());
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:17337', trace: 'retain-on-failure' },
  webServer: {
    command: 'node tests/support/run-server.mjs',
    url: 'http://127.0.0.1:17337/login',
    timeout: 45000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'móvil', use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } },
  ],
});
