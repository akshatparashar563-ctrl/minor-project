import { z } from 'zod'
import { asyncHandler } from '../utils/asyncHandler.js'

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(['teacher', 'student']).default('student'),
})

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
})

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role }
}

function cookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production' || config.cookieSameSite === 'none',
    sameSite: config.cookieSameSite,
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
  }
}

export function createAuthController({ authService, config }) {
  return {
    register: asyncHandler(async (req, res) => {
      const input = registerSchema.parse(req.body)
      const { user, token } = await authService.register(input)
      res.cookie(config.sessionCookieName, token, cookieOptions(config))
      res.status(201).json({ success: true, user: publicUser(user) })
    }),

    login: asyncHandler(async (req, res) => {
      const input = loginSchema.parse(req.body)
      const { user, token } = await authService.login(input)
      res.cookie(config.sessionCookieName, token, cookieOptions(config))
      res.json({ success: true, user: publicUser(user) })
    }),

    me: asyncHandler(async (req, res) => {
      const user = await authService.getPublicUser(req.auth.userId)
      res.json({ success: true, user: publicUser(user) })
    }),

    logout: (_req, res) => {
      res.clearCookie(config.sessionCookieName, {
        httpOnly: true,
        secure: config.nodeEnv === 'production' || config.cookieSameSite === 'none',
        sameSite: config.cookieSameSite,
        path: '/',
      })
      res.json({ success: true })
    },
  }
}
