import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  MONGODB_URI: z.string().trim().min(1).optional(),
  CORS_ORIGINS: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(120),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  TRUST_PROXY: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  SESSION_COOKIE_NAME: z.string().trim().min(1).default('smartfarm_session'),
  SESSION_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(480),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  SMTP_USERNAME: z.string().trim().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().trim().optional(),
  PUBLIC_APP_URL: z.string().trim().optional(),
})

export function parseEnvironment(source = process.env) {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const details = parsed.error.issues.map(issue => `${issue.path.join('.') || 'environment'}: ${issue.message}`).join('; ')
    throw new Error(`Invalid backend configuration: ${details}`)
  }

  const { CORS_ORIGINS, ...values } = parsed.data
  const rawOrigins = CORS_ORIGINS ?? (values.NODE_ENV === 'production' ? '' : 'http://localhost:5173')
  const corsOrigins = rawOrigins.split(',').map(value => value.trim()).filter(Boolean).map(value => {
    let url
    try {
      url = new URL(value)
    } catch {
      throw new Error(`Invalid backend configuration: CORS origin "${value}" must be an absolute HTTP(S) origin.`)
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
      throw new Error(`Invalid backend configuration: CORS origin "${value}" must contain only an HTTP(S) scheme, host, and optional port.`)
    }
    return url.origin
  })

  if (!corsOrigins.length) {
    throw new Error('Invalid backend configuration: set CORS_ORIGINS to at least one trusted frontend origin.')
  }
  if (values.NODE_ENV === 'production' && !values.MONGODB_URI) {
    throw new Error('Invalid backend configuration: MONGODB_URI is required in production.')
  }
  const smtpValues = [values.SMTP_HOST, values.SMTP_USERNAME, values.SMTP_PASSWORD, values.SMTP_FROM]
  const hasSomeSmtpValues = smtpValues.some(Boolean)
  const hasAllSmtpValues = smtpValues.every(Boolean)
  if (hasSomeSmtpValues && !hasAllSmtpValues) {
    throw new Error('Invalid backend configuration: SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM must be configured together.')
  }
  if (values.NODE_ENV === 'production' && (!hasAllSmtpValues || !values.PUBLIC_APP_URL)) {
    throw new Error('Invalid backend configuration: production requires SMTP settings and PUBLIC_APP_URL for password recovery.')
  }
  if (values.COOKIE_SAME_SITE === 'none' && values.NODE_ENV !== 'production') {
    throw new Error('Invalid backend configuration: COOKIE_SAME_SITE=none requires production HTTPS.')
  }
  if (values.PUBLIC_APP_URL) {
    let appUrl
    try {
      appUrl = new URL(values.PUBLIC_APP_URL)
    } catch {
      throw new Error('Invalid backend configuration: PUBLIC_APP_URL must be an absolute HTTP(S) URL.')
    }
    if (!['http:', 'https:'].includes(appUrl.protocol) || appUrl.username || appUrl.password) {
      throw new Error('Invalid backend configuration: PUBLIC_APP_URL must use HTTP(S) and contain no credentials.')
    }
  }

  return {
    ...values,
    corsOrigins,
    smtpConfigured: hasAllSmtpValues && Boolean(values.PUBLIC_APP_URL),
  }
}

export const env = parseEnvironment()
