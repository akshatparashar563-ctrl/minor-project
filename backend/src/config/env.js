function required(name, value) {
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

export function getConfig(env = process.env) {
  const port = Number(env.PORT ?? 3002)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }

  const mongoUri = required('MONGODB_URI or MONGO_URI', env.MONGODB_URI ?? env.MONGO_URI)
  if (!/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
    throw new Error('MONGODB_URI must be a MongoDB connection string.')
  }

  const jwtSecret = required('JWT_SECRET', env.JWT_SECRET)
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.')

  const cookieSameSite = (env.COOKIE_SAME_SITE ?? 'lax').toLowerCase()
  if (!['lax', 'strict', 'none'].includes(cookieSameSite)) {
    throw new Error('COOKIE_SAME_SITE must be lax, strict, or none.')
  }

  const frontendOrigins = (env.FRONTEND_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  if (frontendOrigins.length === 0) throw new Error('FRONTEND_ORIGINS must contain at least one origin.')

  const gracePeriodMinutes = Number(env.GRACE_PERIOD_MINUTES ?? 10)
  if (!Number.isInteger(gracePeriodMinutes) || gracePeriodMinutes < 1 || gracePeriodMinutes > 120) {
    throw new Error('GRACE_PERIOD_MINUTES must be an integer between 1 and 120.')
  }

  const qrTokenTtlSeconds = Number(env.QR_TOKEN_TTL_SECONDS ?? 90)
  if (!Number.isInteger(qrTokenTtlSeconds) || qrTokenTtlSeconds < 30 || qrTokenTtlSeconds > 300) {
    throw new Error('QR_TOKEN_TTL_SECONDS must be an integer between 30 and 300.')
  }

  const campusTimeZone = env.CAMPUS_TIME_ZONE ?? 'Asia/Kolkata'
  try {
    new Intl.DateTimeFormat('en', { timeZone: campusTimeZone })
  } catch {
    throw new Error('CAMPUS_TIME_ZONE must be a valid IANA time zone.')
  }

  return {
    port,
    nodeEnv: env.NODE_ENV ?? 'development',
    mongoUri,
    jwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN ?? '12h',
    frontendOrigins,
    cookieSameSite,
    sessionCookieName: 'lecture_iq_session',
    gracePeriodMinutes,
    qrTokenTtlSeconds,
    campusTimeZone,
  }
}
