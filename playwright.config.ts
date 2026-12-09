import { defineConfig, devices } from '@playwright/test';

// Tests de bout en bout sur la démo construite (npm run demo) : exactement ce qui est publié.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://localhost:4173/', locale: 'fr-FR', timezoneId: 'Europe/Paris', trace: 'off' },
  webServer: { command: 'node tests/e2e/serve.mjs', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
  ],
});
