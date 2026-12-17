import { AppError } from '../errors/app-error.js'
import { User } from '../models/user.js'
import { UserSession } from '../models/user-session.js'
import { compareTokenDigest, createOpaqueToken, digestToken } from '../security/tokens.js'

export function createAuthenticationMiddleware(configuration) {
  const requireAuthentication = async (request, _response, next) => {
    const rawToken = request.cookies?.[configuration.SESSION_COOKIE_NAME]
    if (!rawToken) return next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to continue.'))

    const now = new Date()
    const session = await UserSession.findOne({
      tokenHash: digestToken(rawToken),
      expiresAt: { $gt: now },
    }).select('+csrfTokenHash')
    if (!session) return next(new AppError(401, 'SESSION_EXPIRED', 'Your session has expired. Sign in again.'))

    const user = await User.findById(session.userId).select('name email status phone farmName location createdAt')
    if (!user || user.status !== 'active') {
      await UserSession.deleteOne({ _id: session._id })
      return next(new AppError(401, 'SESSION_REVOKED', 'This session is no longer active. Sign in again.'))
    }

    if (now.getTime() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
      session.lastSeenAt = now
      await session.save()
    }
    request.auth = { userId: user._id, user, session }
    next()
  }

  const requireCsrf = (request, _response, next) => {
    const origin = request.get('Origin')
    if (!origin || !configuration.corsOrigins.includes(origin)) {
      return next(new AppError(403, 'ORIGIN_VALIDATION_FAILED', 'This request origin is not allowed.'))
    }
    const token = request.get('X-CSRF-Token')
    if (!compareTokenDigest(token, request.auth?.session?.csrfTokenHash)) {
      return next(new AppError(403, 'CSRF_VALIDATION_FAILED', 'Refresh the page and try again.'))
    }
    next()
  }

  return { requireAuthentication, requireCsrf }
}

export async function rotateCsrfToken(session) {
  const csrfToken = createOpaqueToken()
  session.csrfTokenHash = digestToken(csrfToken)
  await session.save()
  return csrfToken
}
