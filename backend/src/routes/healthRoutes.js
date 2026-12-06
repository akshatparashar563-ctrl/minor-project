import { Router } from 'express'

export function createHealthRouter({ isDatabaseConnected }) {
  const router = Router()

  router.get('/', (_req, res) => {
    const connected = isDatabaseConnected()
    res.status(connected ? 200 : 503).json({
      success: connected,
      service: 'lecture-iq-api',
      status: connected ? 'ready' : 'database-unavailable',
      database: connected ? 'connected' : 'disconnected',
    })
  })

  return router
}
