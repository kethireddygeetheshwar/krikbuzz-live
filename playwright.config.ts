import { defineConfig } from '@playwright/test'
import { randomUUID } from 'node:crypto'
const baseURL = 'http://127.0.0.1:3481'
const password = process.env.E2E_ADMIN_PASSWORD || randomUUID()
process.env.E2E_ADMIN_PASSWORD = password
export default defineConfig({
  testDir: 'tests',
  testMatch: 'ui.spec.ts',
  workers: 1,
  timeout: 90000,
  use: { baseURL, channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'node src/server.ts',
    env: {
      PORT: '3481',
      HOST: '127.0.0.1',
      NODE_ENV: 'test',
      DATA_DIR: 'tmp/e2e-' + randomUUID(),
      DATABASE_URL: '',
      APP_ORIGIN: '',
      OPENROUTER_API_KEY: '',
      REDIS_URL: '',
      ADMIN_EMAIL: 'admin@example.test',
      ADMIN_PASSWORD: password,
    },
    url: baseURL + '/api/health',
    timeout: 40000,
  },
})
