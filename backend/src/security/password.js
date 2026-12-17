import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { AppError } from '../errors/app-error.js'

const COST = 12
const DUMMY_HASH = await bcrypt.hash(randomBytes(32).toString('hex'), COST)

export function validatePasswordLength(password) {
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError(400, 'PASSWORD_TOO_LONG', 'Password must be 72 UTF-8 bytes or fewer.')
  }
}

export async function hashPassword(password) {
  validatePasswordLength(password)
  return bcrypt.hash(password, COST)
}

export async function verifyPassword(password, hash) {
  validatePasswordLength(password)
  return bcrypt.compare(password, hash || DUMMY_HASH)
}
