import jwt from 'jsonwebtoken'

const issuer = 'lecture-iq-api'
const audience = 'lecture-iq-web'

export function signSession(user, config) {
  return jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
    issuer,
    audience,
  })
}

export function verifySession(token, config) {
  return jwt.verify(token, config.jwtSecret, { issuer, audience })
}
