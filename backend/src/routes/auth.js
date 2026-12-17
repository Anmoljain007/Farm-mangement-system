import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import { z } from 'zod'
import { AppError } from '../errors/app-error.js'
import { createAuthenticationMiddleware, rotateCsrfToken } from '../middleware/authentication.js'
import { User } from '../models/user.js'
import { UserSession } from '../models/user-session.js'
import { hashPassword, validatePasswordLength, verifyPassword } from '../security/password.js'
import { createOpaqueToken, digestToken } from '../security/tokens.js'
import { createMailer } from '../services/mailer.js'

const emailSchema = z.string().trim().pipe(z.email()).transform(value => value.toLowerCase())
const passwordSchema = z.string().min(12).max(128).superRefine((value, context) => {
  if (Buffer.byteLength(value, 'utf8') > 72) {
    context.addIssue({ code: 'custom', message: 'Password must be 72 UTF-8 bytes or fewer.' })
  }
})
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  password: passwordSchema,
}).strict()
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
}).strict()
const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(32).optional(),
  farmName: z.string().trim().max(120).optional(),
  location: z.string().trim().max(160).optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'At least one profile field is required.')
const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
}).strict()
const forgotSchema = z.object({ email: emailSchema }).strict()
const resetSchema = z.object({
  token: z.string().min(32).max(200),
  password: passwordSchema,
}).strict()

const publicUser = user => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  phone: user.phone,
  farmName: user.farmName,
  location: user.location,
  createdAt: user.createdAt,
})

function parseBody(schema, body) {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const details = parsed.error.issues.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message,
    }))
    throw new AppError(400, 'VALIDATION_ERROR', 'The submitted data is invalid.', details)
  }
  return parsed.data
}

function cookieOptions(configuration) {
  return {
    httpOnly: true,
    secure: configuration.NODE_ENV === 'production',
    sameSite: configuration.COOKIE_SAME_SITE,
    path: '/api/v1',
  }
}

function issueSession(response, configuration, issued) {
  response.cookie(configuration.SESSION_COOKIE_NAME, issued.token, {
    ...cookieOptions(configuration),
    maxAge: configuration.SESSION_TTL_MINUTES * 60 * 1000,
  })
  return {
    user: publicUser(issued.user),
    csrfToken: issued.csrfToken,
    expiresAt: issued.session.expiresAt,
  }
}

async function createSession(user, configuration, transaction) {
  const token = createOpaqueToken()
  const csrfToken = createOpaqueToken()
  const expiresAt = new Date(Date.now() + configuration.SESSION_TTL_MINUTES * 60 * 1000)
  const [session] = await UserSession.create([{
    userId: user._id,
    tokenHash: digestToken(token),
    csrfTokenHash: digestToken(csrfToken),
    expiresAt,
  }], { session: transaction })
  return { user, session, token, csrfToken }
}

export function createAuthRouter({ configuration, mailer = createMailer(configuration) }) {
  const router = Router()
  const { requireAuthentication, requireCsrf } = createAuthenticationMiddleware(configuration)
  const limiter = rateLimit({
    windowMs: configuration.AUTH_RATE_LIMIT_WINDOW_MS,
    limit: configuration.AUTH_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => response.status(429).json({
      error: {
        code: 'AUTH_RATE_LIMITED',
        message: 'Too many authentication attempts. Try again later.',
        requestId: request.id,
      },
    }),
  })

  router.use(limiter)

  router.post('/register', async (request, response) => {
    const input = parseBody(registerSchema, request.body)
    validatePasswordLength(input.password)
    const passwordHash = await hashPassword(input.password)
    const transaction = await mongoose.startSession()
    let issued
    try {
      await transaction.withTransaction(async () => {
        const [user] = await User.create([{
          name: input.name,
          email: input.email,
          passwordHash,
        }], { session: transaction })
        issued = await createSession(user, configuration, transaction)
      })
    } finally {
      await transaction.endSession()
    }
    response.status(201).json({ data: issueSession(response, configuration, issued) })
  })

  router.post('/login', async (request, response) => {
    const input = parseBody(loginSchema, request.body)
    validatePasswordLength(input.password)
    const user = await User.findOne({ email: input.email }).select('+passwordHash')
    const validPassword = await verifyPassword(input.password, user?.passwordHash)
    if (!user || user.status !== 'active' || !validPassword) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
    }
    const issued = await createSession(user, configuration)
    response.status(200).json({ data: issueSession(response, configuration, issued) })
  })

  router.get('/me', requireAuthentication, async (request, response) => {
    const csrfToken = await rotateCsrfToken(request.auth.session)
    response.json({ data: { user: publicUser(request.auth.user), csrfToken } })
  })

  router.get('/csrf', requireAuthentication, async (request, response) => {
    const csrfToken = await rotateCsrfToken(request.auth.session)
    response.json({ data: { csrfToken } })
  })

  router.patch('/me', requireAuthentication, requireCsrf, async (request, response) => {
    const input = parseBody(profileSchema, request.body)
    const user = await User.findOneAndUpdate(
      { _id: request.auth.userId, status: 'active' },
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    ).select('name email status phone farmName location createdAt')
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'The account could not be found.')
    response.json({ data: { user: publicUser(user) } })
  })

  router.post('/logout', requireAuthentication, requireCsrf, async (request, response) => {
    await UserSession.deleteOne({ _id: request.auth.session._id, userId: request.auth.userId })
    response.clearCookie(configuration.SESSION_COOKIE_NAME, cookieOptions(configuration))
    response.json({ data: { signedOut: true } })
  })

  router.post('/password/change', requireAuthentication, requireCsrf, async (request, response) => {
    const input = parseBody(passwordChangeSchema, request.body)
    validatePasswordLength(input.currentPassword)
    const user = await User.findById(request.auth.userId).select('+passwordHash')
    if (!user || !await verifyPassword(input.currentPassword, user.passwordHash)) {
      throw new AppError(400, 'CURRENT_PASSWORD_INVALID', 'The current password is incorrect.')
    }
    if (input.currentPassword === input.newPassword) {
      throw new AppError(400, 'PASSWORD_UNCHANGED', 'Choose a password different from the current password.')
    }
    user.passwordHash = await hashPassword(input.newPassword)
    await user.save()
    await UserSession.deleteMany({ userId: user._id, _id: { $ne: request.auth.session._id } })
    response.json({ data: { passwordChanged: true } })
  })

  router.post('/password/forgot', async (request, response) => {
    if (!configuration.smtpConfigured) {
      throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Password recovery is unavailable until SMTP is configured.')
    }
    const { email } = parseBody(forgotSchema, request.body)
    const user = await User.findOne({ email, status: 'active' })
    if (user) {
      const token = createOpaqueToken()
      user.passwordResetTokenHash = digestToken(token)
      user.passwordResetExpiresAt = new Date(Date.now() + configuration.PASSWORD_RESET_TTL_MINUTES * 60 * 1000)
      await user.save()
      try {
        await mailer.sendPasswordReset({ email: user.email, name: user.name, token })
      } catch (error) {
        user.passwordResetTokenHash = undefined
        user.passwordResetExpiresAt = undefined
        await user.save()
        if (error instanceof AppError) throw error
        throw new AppError(503, 'EMAIL_DELIVERY_FAILED', 'Password recovery email could not be sent. Try again later.')
      }
    }
    response.status(202).json({ data: { message: 'If an active account matches that email, reset instructions have been sent.' } })
  })

  router.post('/password/reset', async (request, response) => {
    const input = parseBody(resetSchema, request.body)
    const transaction = await mongoose.startSession()
    try {
      await transaction.withTransaction(async () => {
        const user = await User.findOne({
          passwordResetTokenHash: digestToken(input.token),
          passwordResetExpiresAt: { $gt: new Date() },
          status: 'active',
        }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt').session(transaction)
        if (!user) throw new AppError(400, 'RESET_TOKEN_INVALID', 'This password reset link is invalid or expired.')
        user.passwordHash = await hashPassword(input.password)
        user.passwordResetTokenHash = undefined
        user.passwordResetExpiresAt = undefined
        await user.save({ session: transaction })
        await UserSession.deleteMany({ userId: user._id }, { session: transaction })
      })
    } finally {
      await transaction.endSession()
    }
    response.clearCookie(configuration.SESSION_COOKIE_NAME, cookieOptions(configuration))
    response.json({ data: { passwordReset: true } })
  })

  return router
}
