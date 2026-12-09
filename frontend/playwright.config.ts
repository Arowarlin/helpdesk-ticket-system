import { defineConfig, devices } from '@playwright/test'
import path from 'node:path'

const frontendDir = process.cwd()
const backendDir = path.resolve(frontendDir, '..', 'backend')
const databaseFile = path.join(backendDir, 'database', 'e2e.sqlite')

const backendEnv = {
  ...process.env,
  APP_ENV: 'testing',
  DB_CONNECTION: 'sqlite',
  DB_DATABASE: databaseFile,
  CACHE_STORE: 'array',
  SESSION_DRIVER: 'array',
  QUEUE_CONNECTION: 'sync',
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'php artisan serve --host=127.0.0.1 --port=8000',
      cwd: backendDir,
      env: backendEnv,
      url: 'http://127.0.0.1:8000/up',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --host localhost --port 5173',
      cwd: frontendDir,
      env: {
        ...process.env,
        VITE_API_URL: 'http://localhost:8000/api/v1',
        VITE_DEMO_ALLOW_ADMIN: 'true',
      },
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
