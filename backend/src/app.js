import { randomUUID } from 'node:crypto'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import pinoHttp from 'pino-http'
import { env as defaultEnv } from './config/env.js'
import { createLogger } from './config/logger.js'
import { AppError } from './errors/app-error.js'
import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import { createHealthRouter } from './routes/health.js'
import { createAuthRouter } from './routes/auth.js'
import { createFarmDataRouter } from './routes/farm-data.js'
import { databaseReady as defaultDatabaseReady } from './db/mongoose.js'

export function createApp({
  configuration = defaultEnv,
  logger = createLogger(configuration.LOG_LEVEL),
  databaseReady = defaultDatabaseReady,
  mailer,
} = {}) {
  const app = express()
  app.disable('x-powered-by')
  if (configuration.TRUST_PROXY) app.set('trust proxy', 1)

  app.use(pinoHttp({
    logger,
    genReqId: (_request, response) => {
      const id = randomUUID()
      response.setHeader('X-Request-Id', id)
      return id
    },
    serializers: {
      req: request => ({
        id: request.id,
        method: request.method,
        url: request.url.split('?')[0],
      }),
    },
  }))
  app.use(helmet())
  app.use(cors({
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key'],
    maxAge: 600,
    origin(origin, callback) {
      if (!origin || configuration.corsOrigins.includes(origin)) return callback(null, true)
      callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed.'))
    },
  }))
  app.use(express.json({ limit: '100kb', strict: true }))
  app.use(cookieParser())
  app.use('/api', rateLimit({
    windowMs: configuration.API_RATE_LIMIT_WINDOW_MS,
    limit: configuration.API_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => response.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Try again later.',
        requestId: request.id,
      },
    }),
  }))

  app.get('/health/live', (_request, response) => response.status(200).json({ data: { status: 'ok' } }))
  app.use('/api/v1/health', createHealthRouter(databaseReady))
  app.use('/api/v1/auth', createAuthRouter({ configuration, mailer }))
  app.use('/api/v1', createFarmDataRouter(configuration))
  app.use('/api', notFoundHandler)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
