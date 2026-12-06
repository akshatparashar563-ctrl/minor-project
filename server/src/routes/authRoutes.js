import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { z } from 'zod'
import { sessionCookieOptions } from '../auth.js'
import { asyncRoute, httpError } from '../http.js'

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(['teacher', 'student']).default('teacher'),
})

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
})

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role }
}

export function createAuthRouter({ User, auth, config }) {
  const router = Router()

  router.post('/register', asyncRoute(async (req, res) => {
    const input = registerSchema.parse(req.body)
    const email = input.email.toLowerCase()
    const existing = await User.findOne({ email })
    if (existing) throw httpError(409, 'An account with that email already exists.')

    const passwordHash = await bcrypt.hash(input.password, 12)
    const user = await User.create({ name: input.name, email, passwordHash, role: input.role })
    res.cookie(config.sessionCookieName, auth.signSession(user), sessionCookieOptions(config))
    res.status(201).json({ success: true, user: publicUser(user) })
  }))

  router.post('/login', asyncRoute(async (req, res) => {
    const input = loginSchema.parse(req.body)
    const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash')
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw httpError(401, 'Email or password is incorrect.')
    }

    res.cookie(config.sessionCookieName, auth.signSession(user), sessionCookieOptions(config))
    res.json({ success: true, user: publicUser(user) })
  }))

  router.get('/me', auth.authenticate, asyncRoute(async (req, res) => {
    const user = await User.findById(req.auth.userId)
    if (!user) throw httpError(401, 'Your account is no longer available. Please sign in again.')
    res.json({ success: true, user: publicUser(user) })
  }))

  router.post('/logout', (_req, res) => {
    res.clearCookie(config.sessionCookieName, {
      httpOnly: true,
      secure: config.isProduction,
      sameSite: 'lax',
      path: '/',
    })
    res.status(200).json({ success: true })
  })

  return router
}
