import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { createAuth } from './auth.js'
import { asyncHandlerError, httpError } from './http.js'
import { createAuthRouter } from './routes/authRoutes.js'
import { createLectureRouter } from './routes/lectureRoutes.js'
import { createLectureTimingService } from './services/lectureTimingService.js'

export function createApp({
  models,
  config,
  io,
  timingService: providedTimingService,
  databaseReady = () => models.Lecture?.db?.readyState === 1,
}) {
  const app = express()
  const auth = createAuth(config)
  const timingService = providedTimingService ?? createLectureTimingService({
    models,
    io,
    gracePeriodMinutes: config.gracePeriodMinutes,
    qrTokenTtlSeconds: config.qrTokenTtlSeconds,
  })

  app.disable('x-powered-by')
  app.set('trust proxy', config.isProduction ? 1 : false)
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.webOrigins.includes(origin)) return callback(null, true)
      return callback(httpError(403, 'This origin is not allowed.'))
    },
    credentials: true,
  }))
  app.use(express.json({ limit: '16kb' }))
  app.use(cookieParser())

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })

  app.get('/api/v1/health', (_req, res) => {
    const connected = databaseReady()
    res.status(connected ? 200 : 503).json({
      success: connected,
      service: 'lecture-iq-api',
      database: connected ? 'connected' : 'disconnected',
    })
  })
  app.use('/api/v1/auth', authLimiter, createAuthRouter({ User: models.User, auth, config }))
  app.use('/api/v1', createLectureRouter({ models, auth, timingService }))
  app.use((_req, _res, next) => next(httpError(404, 'The requested API route was not found.')))
  app.use(asyncHandlerError)

  return { app, auth, timingService }
}
