import { httpError } from '../utils/httpError.js'

export function notFound(_req, _res, next) {
  next(httpError(404, 'The requested API route was not found.'))
}
