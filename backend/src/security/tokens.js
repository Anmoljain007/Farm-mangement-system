import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export function createOpaqueToken() {
  return randomBytes(32).toString('base64url')
}

export function digestToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function compareTokenDigest(token, expectedDigest) {
  if (!token || !expectedDigest) return false
  const actual = Buffer.from(digestToken(token), 'hex')
  const expected = Buffer.from(expectedDigest, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
