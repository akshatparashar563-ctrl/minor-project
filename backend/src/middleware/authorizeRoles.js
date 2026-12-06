import { httpError } from '../utils/httpError.js'

export function authorizeRoles(...allowedRoles) {
  return function authorize(req, _res, next) {
    if (!req.auth) return next(httpError(401, 'Please sign in to continue.'))
    if (!allowedRoles.includes(req.auth.role)) {
      return next(httpError(403, 'You do not have permission to perform this action.'))
    }
    return next()
  }
}
