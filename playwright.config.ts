import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 90000,
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3100',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
})
