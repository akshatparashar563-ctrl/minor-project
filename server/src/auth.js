import jwt from 'jsonwebtoken'
import { httpError } from './http.js'

export function createAuth({ jwtSecret, sessionCookieName }) {
  function signSession(user) {
    return jwt.sign({ role: user.role }, jwtSecret, {
      subject: String(user._id),
      expiresIn: '12h',
      issuer: 'lecture-iq-api',
      audience: 'lecture-iq-web',
    })
  }

  function authenticate(req, _res, next) {
    const cookieToken = req.cookies?.[sessionCookieName]
    const bearerToken = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
    const token = cookieToken || bearerToken
    if (!token) return next(httpError(401, 'Please sign in to continue.'))

    try {
      const payload = jwt.verify(token, jwtSecret, {
        issuer: 'lecture-iq-api',
        audience: 'lecture-iq-web',
      })
      if (typeof payload !== 'object' || typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
        return next(httpError(401, 'Your session is invalid. Please sign in again.'))
      }
      req.auth = { userId: payload.sub, role: payload.role }
      return next()
    } catch {
      return next(httpError(401, 'Your session has expired. Please sign in again.'))
    }
  }

  function requireRole(...roles) {
    return (req, _res, next) => {
      if (!req.auth || !roles.includes(req.auth.role)) return next(httpError(403, 'You do not have permission to perform this action.'))
      return next()
    }
  }

  return { signSession, authenticate, requireRole }
}

export function sessionCookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: config.sessionMaxAgeMs,
  }
}
