import { execFileSync } from 'node:child_process'
import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export default async function globalSetup() {
  const frontendDir = process.cwd()
  const backendDir = path.resolve(frontendDir, '..', 'backend')
  const databaseFile = path.join(backendDir, 'database', 'e2e.sqlite')

  if (existsSync(databaseFile)) {
    unlinkSync(databaseFile)
  }

  writeFileSync(databaseFile, '')

  const env = {
    ...process.env,
    APP_ENV: 'testing',
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: databaseFile,
    CACHE_STORE: 'array',
    SESSION_DRIVER: 'array',
    QUEUE_CONNECTION: 'sync',
  }

  execFileSync('php', ['artisan', 'migrate:fresh', '--seed', '--force'], {
    cwd: backendDir,
    env,
    stdio: 'inherit',
  })

  if (!existsSync(databaseFile)) {
    throw new Error('The E2E SQLite database was not created.')
  }
}
