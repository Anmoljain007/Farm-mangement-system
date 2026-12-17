import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import pino from 'pino'
import { createApp } from '../src/app.js'
import { parseEnvironment } from '../src/config/env.js'
import { connectDatabase } from '../src/db/mongoose.js'

const configuration = parseEnvironment({
  NODE_ENV: 'test',
  CORS_ORIGINS: 'http://localhost:5173,https://farmer.example.test',
  API_RATE_LIMIT_MAX: '20',
})
let databaseConnected = true
const app = createApp({
  configuration,
  logger: pino({ level: 'silent' }),
  databaseReady: () => databaseConnected,
})
let server
let baseUrl

before(async () => {
  server = await new Promise(resolve => {
    const listener = app.listen(0, () => resolve(listener))
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  server.closeAllConnections()
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
})

test('liveness and readiness report separate process and database state', async () => {
  const live = await fetch(`${baseUrl}/health/live`)
  assert.equal(live.status, 200)
  assert.equal((await live.json()).data.status, 'ok')

  const ready = await fetch(`${baseUrl}/api/v1/health/ready`)
  assert.equal(ready.status, 200)
  assert.equal((await ready.json()).data.database, 'connected')

  databaseConnected = false
  const unavailable = await fetch(`${baseUrl}/api/v1/health/ready`)
  assert.equal(unavailable.status, 503)
  assert.equal((await unavailable.json()).data.status, 'not_ready')
  databaseConnected = true
})

test('API responses include a generated request ID and baseline security headers', async () => {
  const response = await fetch(`${baseUrl}/api/v1/health/live`)
  assert.match(response.headers.get('x-request-id'), /^[0-9a-f-]{36}$/i)
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('x-powered-by'), null)
})

test('CORS allows configured origins and rejects unconfigured origins', async () => {
  const allowed = await fetch(`${baseUrl}/api/v1/health/live`, {
    headers: { Origin: 'https://farmer.example.test' },
  })
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://farmer.example.test')
  assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true')

  const rejected = await fetch(`${baseUrl}/api/v1/health/live`, {
    headers: { Origin: 'https://attacker.example.test' },
  })
  assert.equal(rejected.status, 403)
  assert.equal((await rejected.json()).error.code, 'CORS_ORIGIN_DENIED')
})

test('unknown API routes return a normalized error response', async () => {
  const response = await fetch(`${baseUrl}/api/v1/missing`)
  assert.equal(response.status, 404)
  assert.equal((await response.json()).error.code, 'NOT_FOUND')
})

test('production configuration rejects a missing database URI and invalid CORS origins', () => {
  assert.throws(() => parseEnvironment({
    NODE_ENV: 'production',
    CORS_ORIGINS: 'https://farmer.example.test',
  }), /MONGODB_URI is required/)
  assert.throws(() => parseEnvironment({
    NODE_ENV: 'test',
    CORS_ORIGINS: 'https://farmer.example.test/path',
  }), /must contain only an HTTP\(S\) scheme/)
})

test('database startup fails explicitly when MONGODB_URI is absent', async () => {
  await assert.rejects(connectDatabase(undefined), /MONGODB_URI is required/)
})
