// Runs the backend tests with the secrets from .env, in any shell.
// Usage: node scripts/test-backend.mjs <test|test:coverage> [vitest args...]
// DATABASE_URL defaults to the meshgit_test database on the local Compose
// Postgres; set it yourself to use another throwaway database whose name
// ends in _test.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SCRIPTS = new Set(['test', 'test:coverage'])
const TEST_DATABASE = 'meshgit_test'
const TEST_DATABASE_SUFFIX = '_test'
const root = fileURLToPath(new URL('..', import.meta.url))
const envFile = `${root}.env`

const [script = 'test', ...vitestArgs] = process.argv.slice(2)
if (!SCRIPTS.has(script)) {
  console.error(`Unknown script "${script}". Use one of: ${[...SCRIPTS].join(', ')}`)
  process.exit(1)
}

// Values already in the environment win over .env.
if (existsSync(envFile)) process.loadEnvFile(envFile)

if (!process.env.DATABASE_URL) {
  const { POSTGRES_USER = 'meshgit', POSTGRES_PASSWORD, POSTGRES_PORT = '5432' } = process.env
  if (!POSTGRES_PASSWORD) {
    console.error('Set POSTGRES_PASSWORD in .env, or set DATABASE_URL to a throwaway database.')
    process.exit(1)
  }
  const user = encodeURIComponent(POSTGRES_USER)
  const password = encodeURIComponent(POSTGRES_PASSWORD)
  process.env.DATABASE_URL = `postgres://${user}:${password}@127.0.0.1:${POSTGRES_PORT}/${TEST_DATABASE}`
}

// Test setup runs migrations and tests write rows, so only a database named
// *_test is accepted, wherever DATABASE_URL came from. Errors never print the
// URL, because it holds a password.
function testDatabaseName(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.slice(1))
  } catch {
    return null
  }
}
const database = testDatabaseName(process.env.DATABASE_URL)
if (database === null) {
  console.error('DATABASE_URL is not a valid postgres:// URL.')
  process.exit(1)
}
if (!database.endsWith(TEST_DATABASE_SUFFIX)) {
  console.error(
    `Refusing to run tests against "${database}": the database name must end in ${TEST_DATABASE_SUFFIX}.`,
  )
  process.exit(1)
}

// pnpm is a .cmd shim on Windows, which only starts through a shell.
const result = spawnSync('pnpm', ['--filter', 'backend', script, ...vitestArgs], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
if (result.error) {
  console.error(`Could not start pnpm: ${result.error.message}`)
  process.exit(1)
}
process.exit(result.status ?? 1)
