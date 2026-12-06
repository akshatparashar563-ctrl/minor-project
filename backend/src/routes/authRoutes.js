import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { createAuthController } from '../controllers/authController.js'
import { createAuthService } from '../services/authService.js'

export function createAuthRouter({ User, Teacher, Student, config, authenticate }) {
  const router = Router()
  const authService = createAuthService({ User, Teacher, Student, config })
  const controller = createAuthController({ authService, config })
  const signInLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })

  router.post('/register', signInLimiter, controller.register)
  router.post('/login', signInLimiter, controller.login)
  router.get('/me', authenticate, controller.me)
  router.post('/logout', controller.logout)

  return router
}
