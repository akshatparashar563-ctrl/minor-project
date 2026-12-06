import { verifySession } from '../utils/token.js'
import { httpError } from '../utils/httpError.js'

export function createAuthenticate(config) {
  return function authenticate(req, _res, next) {
    const cookieToken = req.cookies?.[config.sessionCookieName]
    const bearerToken = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
    const token = cookieToken || bearerToken
    if (!token) return next(httpError(401, 'Please sign in to continue.'))

    try {
      const payload = verifySession(token, config)
      if (typeof payload !== 'object' || typeof payload.sub !== 'string'
        || !['teacher', 'student', 'admin'].includes(payload.role)) {
        return next(httpError(401, 'Your session is invalid. Please sign in again.'))
      }
      req.auth = { userId: payload.sub, role: payload.role }
      return next()
    } catch {
      return next(httpError(401, 'Your session is invalid or expired. Please sign in again.'))
    }
  }
}
