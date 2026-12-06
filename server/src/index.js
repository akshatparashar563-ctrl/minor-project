import { createServer } from 'node:http'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { Server as SocketServer } from 'socket.io'
import { createApp } from './app.js'
import { getConfig } from './config.js'
import { AttendanceQrToken, AttendanceRecord, Classroom, Lecture, LectureQrToken, User } from './models/index.js'

const config = getConfig()
await mongoose.connect(config.mongoUri)

const httpServer = createServer()
const io = new SocketServer(httpServer, {
  cors: { origin: config.webOrigins, credentials: true },
})
io.use((socket, next) => {
  const cookieHeader = socket.handshake.headers.cookie ?? ''
  const sessionCookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${config.sessionCookieName}=`))
  try {
    const cookieToken = sessionCookie ? decodeURIComponent(sessionCookie.slice(config.sessionCookieName.length + 1)) : ''
    const token = socket.handshake.auth?.token || cookieToken
    if (!token) return next(new Error('Authentication required.'))
    const payload = jwt.verify(token, config.jwtSecret, {
      issuer: 'lecture-iq-api',
      audience: 'lecture-iq-web',
    })
    if (!payload || payload.role !== 'teacher' || typeof payload.sub !== 'string') {
      return next(new Error('Teacher authentication required.'))
    }
    socket.data.teacherId = payload.sub
    return next()
  } catch {
    return next(new Error('Session is invalid or expired.'))
  }
})

io.on('connection', (socket) => {
  socket.join(`teacher:${socket.data.teacherId}`)
})

const { app, timingService } = createApp({
  models: { User, Classroom, Lecture, LectureQrToken, AttendanceQrToken, AttendanceRecord },
  config,
  io,
})
httpServer.on('request', app)
const stopDelayMonitor = timingService.startDelayMonitor(config.schedulerIntervalMs)

httpServer.listen(config.port, () => {
  console.log(`Lecture IQ API listening on port ${config.port}`)
})

async function shutdown() {
  stopDelayMonitor()
  io.close()
  await mongoose.disconnect()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
