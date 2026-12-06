import 'dotenv/config'

function required(name, value = process.env[name]) {
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

export function getConfig() {
  const jwtSecret = required('JWT_SECRET')
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.')

  const gracePeriodMinutes = Number(process.env.GRACE_PERIOD_MINUTES ?? 10)
  const qrTokenTtlSeconds = Number(process.env.QR_TOKEN_TTL_SECONDS ?? 90)
  const schedulerIntervalMs = Number(process.env.SCHEDULER_INTERVAL_MS ?? 5000)
  if (!Number.isInteger(gracePeriodMinutes) || gracePeriodMinutes < 1 || gracePeriodMinutes > 60) {
    throw new Error('GRACE_PERIOD_MINUTES must be an integer between 1 and 60.')
  }
  if (!Number.isInteger(qrTokenTtlSeconds) || qrTokenTtlSeconds < 30 || qrTokenTtlSeconds > 300) {
    throw new Error('QR_TOKEN_TTL_SECONDS must be an integer between 30 and 300.')
  }
  if (!Number.isInteger(schedulerIntervalMs) || schedulerIntervalMs < 1000) {
    throw new Error('SCHEDULER_INTERVAL_MS must be at least 1000.')
  }

  return {
    port: Number(process.env.PORT ?? 3001),
    mongoUri: required('MONGODB_URI'),
    jwtSecret,
    jwtExpiresIn: '12h',
    sessionCookieName: 'lectureiq_session',
    sessionMaxAgeMs: 12 * 60 * 60 * 1000,
    gracePeriodMinutes,
    qrTokenTtlSeconds,
    schedulerIntervalMs,
    webOrigins: (process.env.WEB_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((origin) => origin.trim()).filter(Boolean),
    isProduction: process.env.NODE_ENV === 'production',
  }
}
