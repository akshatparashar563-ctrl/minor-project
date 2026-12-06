export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

export function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

export function asyncHandlerError(error, _req, res, _next) {
  if (error?.name === 'ZodError') {
    return res.status(400).json({ success: false, message: 'Please check the submitted information.', issues: error.issues })
  }
  if (error?.code === 11000) {
    return res.status(409).json({ success: false, message: 'A record with that value already exists.' })
  }
  const status = Number.isInteger(error?.status) ? error.status : 500
  if (status >= 500) console.error('Request failed:', error)
  return res.status(status).json({
    success: false,
    message: status >= 500 ? 'The server could not complete the request.' : error.message,
  })
}
