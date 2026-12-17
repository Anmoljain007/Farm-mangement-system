import 'dotenv/config'
import { pathToFileURL } from 'node:url'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { createLogger } from './config/logger.js'
import { connectDatabase, disconnectDatabase } from './db/mongoose.js'

export async function startServer() {
  const logger = createLogger(env.LOG_LEVEL)
  await connectDatabase(env.MONGODB_URI)
  const app = createApp({ configuration: env, logger })
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(env.PORT, () => resolve(listener))
    listener.once('error', reject)
  })
  logger.info({ port: env.PORT }, 'SmartFarm API listening')

  let stopping = false
  const stop = async signal => {
    if (stopping) return
    stopping = true
    logger.info({ signal }, 'Shutting down SmartFarm API')
    server.close(async error => {
      if (error) logger.error({ err: error }, 'HTTP server shutdown failed')
      try {
        await disconnectDatabase()
        process.exitCode = error ? 1 : 0
      } catch (disconnectError) {
        logger.error({ err: disconnectError }, 'MongoDB shutdown failed')
        process.exitCode = 1
      }
    })
  }
  process.once('SIGINT', () => void stop('SIGINT'))
  process.once('SIGTERM', () => void stop('SIGTERM'))
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch(error => {
    const logger = createLogger(env.LOG_LEVEL)
    logger.fatal({ err: error }, 'SmartFarm API could not start')
    process.exitCode = 1
  })
}
