import { Router } from 'express'

export function createHealthRouter(databaseReady) {
  const router = Router()

  router.get('/live', (_request, response) => {
    response.status(200).json({ data: { status: 'ok' } })
  })

  router.get('/ready', (_request, response) => {
    const ready = databaseReady()
    response.status(ready ? 200 : 503).json({
      data: {
        status: ready ? 'ready' : 'not_ready',
        database: ready ? 'connected' : 'disconnected',
      },
    })
  })

  return router
}
