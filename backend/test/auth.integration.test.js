import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import pino from 'pino'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { createApp } from '../src/app.js'
import { parseEnvironment } from '../src/config/env.js'
import { User } from '../src/models/user.js'
import { UserSession } from '../src/models/user-session.js'
import { digestToken } from '../src/security/tokens.js'

const configuration = parseEnvironment({
  NODE_ENV: 'test',
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_RATE_LIMIT_MAX: '100',
  SMTP_HOST: 'smtp.example.test',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_USERNAME: 'test-user',
  SMTP_PASSWORD: 'test-password',
  SMTP_FROM: 'SmartFarm Test <noreply@example.test>',
  PUBLIC_APP_URL: 'http://localhost:5173',
})
const sentResetEmails = []
const app = createApp({
  configuration,
  logger: pino({ level: 'silent' }),
  mailer: {
    async sendPasswordReset(message) {
      sentResetEmails.push(message)
    },
  },
})
let replicaSet
let server
let baseUrl

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' },
  })
  await mongoose.connect(replicaSet.getUri('smartfarm-auth-test'))
  await Promise.all([User.init(), UserSession.init()])
  server = await new Promise(resolve => {
    const listener = app.listen(0, () => resolve(listener))
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
}, { timeout: 180000 })

after(async () => {
  if (server) {
    server.closeAllConnections()
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
  if (mongoose.connection.readyState) await mongoose.disconnect()
  if (replicaSet) await replicaSet.stop()
}, { timeout: 30000 })

beforeEach(async () => {
  sentResetEmails.length = 0
  await Promise.all([User.deleteMany({}), UserSession.deleteMany({})])
})

async function call(path, { method = 'GET', body, cookie, csrfToken, origin = 'http://localhost:5173' } = {}) {
  const headers = {}
  if (origin) headers.Origin = origin
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function sessionFrom(response, payload) {
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0]
  assert.ok(cookie, 'authentication response should issue a session cookie')
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(response.headers.get('set-cookie'), /SameSite=Lax/i)
  assert.ok(payload.data.csrfToken)
  return { cookie, csrfToken: payload.data.csrfToken }
}

async function register(email = 'farmer@example.test') {
  const response = await call('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Test Farmer', email, password: 'a-secure-test-password-2026' },
  })
  const payload = await response.json()
  assert.equal(response.status, 201)
  return { payload, session: sessionFrom(response, payload) }
}

test('registration normalizes email, hashes password, and issues a revocable cookie session', async () => {
  const { payload, session } = await register(' Farmer@Example.Test ')
  assert.equal(payload.data.user.email, 'farmer@example.test')
  assert.equal('passwordHash' in payload.data.user, false)
  assert.equal('token' in payload.data, false)

  const storedUser = await User.findOne({ email: 'farmer@example.test' }).select('+passwordHash')
  assert.notEqual(storedUser.passwordHash, 'a-secure-test-password-2026')

  const me = await call('/api/v1/auth/me', { cookie: session.cookie })
  const mePayload = await me.json()
  assert.equal(me.status, 200, JSON.stringify(mePayload))
  assert.equal(mePayload.data.user.id, payload.data.user.id)

  const logout = await call('/api/v1/auth/logout', {
    method: 'POST',
    cookie: session.cookie,
    csrfToken: mePayload.data.csrfToken,
  })
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970 00:00:00 GMT/i)
  assert.equal((await call('/api/v1/auth/me', { cookie: session.cookie })).status, 401)
})

test('registration rejects duplicate accounts and mass-assigned fields', async () => {
  await register()
  const duplicate = await call('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Another Farmer', email: 'FARMER@example.test', password: 'a-secure-test-password-2026' },
  })

  assert.equal(duplicate.status, 409)

  const massAssignment = await call('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Another Farmer', email: 'another@example.test', password: 'a-secure-test-password-2026', status: 'admin' },
  })
  assert.equal(massAssignment.status, 400)
})

test('authenticated state changes require an allowlisted Origin as well as a CSRF token', async () => {
  const { session } = await register()
  const response = await call('/api/v1/auth/me', {
    method: 'PATCH',
    cookie: session.cookie,
    csrfToken: session.csrfToken,
    origin: '',
    body: { name: 'Updated Farmer' },
  })
  assert.equal(response.status, 403)
  assert.equal((await response.json()).error.code, 'ORIGIN_VALIDATION_FAILED')
})

test('CSRF token rotation protects profile updates and password changes revoke other sessions', async () => {
  await register()
  const firstLogin = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'farmer@example.test', password: 'a-secure-test-password-2026' },
  })
  const firstLoginPayload = await firstLogin.json()
  const first = sessionFrom(firstLogin, firstLoginPayload)

  const otherLogin = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'farmer@example.test', password: 'a-secure-test-password-2026' },
  })
  const second = sessionFrom(otherLogin, await otherLogin.json())

  const profile = await call('/api/v1/auth/me', { cookie: first.cookie })
  const freshCsrf = (await profile.json()).data.csrfToken
  const oldCsrf = await call('/api/v1/auth/me', { method: 'PATCH', cookie: first.cookie, csrfToken: first.csrfToken, body: { name: 'Updated Farmer' } })
  assert.equal(oldCsrf.status, 403)
  const update = await call('/api/v1/auth/me', {
    method: 'PATCH',
    cookie: first.cookie,
    csrfToken: freshCsrf,
    body: { name: 'Updated Farmer', status: 'admin' },
  })
  assert.equal(update.status, 400)
  const validUpdate = await call('/api/v1/auth/me', {
    method: 'PATCH',
    cookie: first.cookie,
    csrfToken: freshCsrf,
    body: { name: 'Updated Farmer' },
  })
  assert.equal((await validUpdate.json()).data.user.name, 'Updated Farmer')

  const changed = await call('/api/v1/auth/password/change', {
    method: 'POST',
    cookie: first.cookie,
    csrfToken: freshCsrf,
    body: { currentPassword: 'a-secure-test-password-2026', newPassword: 'another-secure-password-2026' },
  })
  assert.equal(changed.status, 200)
  assert.equal((await call('/api/v1/auth/me', { cookie: second.cookie })).status, 401)
  assert.equal((await call('/api/v1/auth/me', { cookie: first.cookie })).status, 200)

  const oldPassword = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'farmer@example.test', password: 'a-secure-test-password-2026' },
  })
  assert.equal(oldPassword.status, 401)
  const newPassword = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'farmer@example.test', password: 'another-secure-password-2026' },
  })
  assert.equal(newPassword.status, 200)
})

test('forgot-password sends a real-provider message and one-time reset revokes sessions', async () => {
  const { session } = await register()
  const request = await call('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: { email: 'farmer@example.test' },
  })
  assert.equal(request.status, 202)
  assert.equal(sentResetEmails.length, 1)

  const { token } = sentResetEmails[0]
  const storedUser = await User.findOne({ email: 'farmer@example.test' }).select('+passwordResetTokenHash')
  assert.equal(storedUser.passwordResetTokenHash, digestToken(token))
  assert.notEqual(storedUser.passwordResetTokenHash, token)

  const reset = await call('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { token, password: 'reset-secure-password-2026' },
  })
  assert.equal(reset.status, 200)
  assert.equal((await call('/api/v1/auth/me', { cookie: session.cookie })).status, 401)

  const reused = await call('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { token, password: 'reused-secure-password-2026' },
  })
  assert.equal(reused.status, 400)
  const login = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'farmer@example.test', password: 'reset-secure-password-2026' },
  })
  assert.equal(login.status, 200)
})

test('expired sessions and invalid credentials are denied', async () => {
  const { session } = await register()
  await UserSession.updateOne(
    { tokenHash: digestToken(decodeURIComponent(session.cookie.split('=')[1])) },
    { $set: { expiresAt: new Date(Date.now() - 1000) } },
  )
  assert.equal((await call('/api/v1/auth/me', { cookie: session.cookie })).status, 401)

  const invalid = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'missing@example.test', password: 'a-secure-test-password-2026' },
  })
  assert.equal(invalid.status, 401)
  assert.equal((await invalid.json()).error.message, 'Email or password is incorrect.')
})

test('farm data is owner-scoped, validates relationships, and archives without deleting history', async () => {
  const { session: ownerSession } = await register('owner@example.test')
  const farmResponse = await call('/api/v1/farms', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: {
      name: 'North Farm',
      areaAcres: 20,
      location: 'Meerut',
      farmCode: 'NF-001',
      soil: 'Alluvial',
      waterSource: 'Canal',
    },
  })
  assert.equal(farmResponse.status, 201)
  const farm = (await farmResponse.json()).data
  assert.equal(farm.areaAcres, 20)
  assert.equal(typeof farm.id, 'string')
  const farmPage = await call('/api/v1/farms?page=1&limit=1', { cookie: ownerSession.cookie })
  const farmPagePayload = await farmPage.json()
  assert.deepEqual(farmPagePayload.pagination, { page: 1, limit: 1, total: 1 })

  const fieldResponse = await call('/api/v1/fields', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, name: 'North block', areaAcres: 12 },
  })
  assert.equal(fieldResponse.status, 201)
  const field = (await fieldResponse.json()).data

  const invalidCrop = await call('/api/v1/crops', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, fieldId: '000000000000000000000001', crop: 'Wheat', areaAcres: 10 },
  })
  assert.equal(invalidCrop.status, 400)

  const cropResponse = await call('/api/v1/crops', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, fieldId: field.id, crop: 'Wheat', areaAcres: 10, stage: 'Sowing' },
  })
  assert.equal(cropResponse.status, 201)
  const crop = (await cropResponse.json()).data

  const irrigation = await call('/api/v1/irrigation', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, fieldId: field.id, method: 'Drip', date: '2026-12-18', waterLitres: 1200 },
  })
  assert.equal(irrigation.status, 201)

  const activity = await call('/api/v1/crop-activities', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, cropId: crop.id, date: '2026-12-18', activity: 'Sowing' },
  })
  assert.equal(activity.status, 201)

  const harvest = await call('/api/v1/harvest', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, fieldId: field.id, crop: 'Wheat', quantity: 100, unit: 'kg', amountMinor: 12550, receivedAmountMinor: 0, date: '2027-04-05' },
  })
  assert.equal(harvest.status, 201)
  const invalidMoney = await call('/api/v1/harvest', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, fieldId: field.id, crop: 'Wheat', quantity: 100, unit: 'kg', amountMinor: 12.5, date: '2027-04-05' },
  })
  assert.equal(invalidMoney.status, 400)

  const { session: otherSession } = await register('other@example.test')
  assert.equal((await call(`/api/v1/farms/${farm.id}`, { cookie: otherSession.cookie })).status, 404)
  assert.deepEqual((await (await call('/api/v1/farms', { cookie: otherSession.cookie })).json()).data, [])

  const archived = await call(`/api/v1/farms/${farm.id}/archive`, {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
  })
  assert.equal(archived.status, 200)
  assert.ok((await archived.json()).data.archivedAt)

  const rejectedField = await call('/api/v1/fields', {
    method: 'POST',
    cookie: ownerSession.cookie,
    csrfToken: ownerSession.csrfToken,
    body: { farmId: farm.id, name: 'South block', areaAcres: 8 },
  })
  assert.equal(rejectedField.status, 400)
  assert.equal((await call(`/api/v1/farms/${farm.id}`, { cookie: ownerSession.cookie })).status, 200)
})
