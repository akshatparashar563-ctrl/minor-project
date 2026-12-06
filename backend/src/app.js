import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { createAuthenticate } from './middleware/authenticate.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { createAuthRouter } from './routes/authRoutes.js'
import { createHealthRouter } from './routes/healthRoutes.js'
import { createLectureRouter } from './routes/lectureRoutes.js'
import { createLectureTimingService } from './services/lectureTimingService.js'
import { httpError } from './utils/httpError.js'

export function createApp({ config, models, isDatabaseConnected, io, timingService: suppliedTimingService }) {
  const app = express()
  const authenticate = createAuthenticate(config)
  const healthRouter = createHealthRouter({ isDatabaseConnected })
  const timingService = suppliedTimingService ?? createLectureTimingService({
    models,
    io,
    gracePeriodMinutes: config.gracePeriodMinutes,
    qrTokenTtlSeconds: config.qrTokenTtlSeconds,
    campusTimeZone: config.campusTimeZone,
  })

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.frontendOrigins.includes(origin)) return callback(null, true)
      return callback(httpError(403, 'This origin is not allowed.'))
    },
    credentials: true,
  }))
  app.use(express.json({ limit: '16kb' }))
  app.use(cookieParser())

  app.use('/api/health', healthRouter)
  app.use('/api/v1/health', healthRouter)
  app.use('/api/v1/auth', createAuthRouter({
    User: models.User,
    Teacher: models.Teacher,
    Student: models.Student,
    config,
    authenticate,
  }))
  app.use('/api/v1', createLectureRouter({ models, authenticate, timingService }))
  app.set('timingService', timingService)
  app.use(notFound)
  app.use(errorHandler)

  return app
}
