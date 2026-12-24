import { defineConfig, devices } from '@playwright/test';

const adres = 'http://localhost:4173';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  use: { baseURL: adres, locale: 'pl-PL' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: adres, reuseExistingServer: false },
  projects: [
    { name: 'macbook-air', use: { ...devices['Desktop Chrome'], viewport: { width: 1470, height: 840 } }, testIgnore: /telefon/ },
    { name: 'telefon', use: { ...devices['Pixel 7'] }, testMatch: /telefon/ },
  ],
});
