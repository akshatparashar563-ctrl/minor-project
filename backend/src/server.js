import 'dotenv/config'
import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { Server as SocketServer } from 'socket.io'
import { createApp } from './app.js'
import { connectDatabase, isDatabaseConnected } from './config/db.js'
import { getConfig } from './config/env.js'
import { verifySession } from './utils/token.js'
import { User, Teacher, Student, Classroom, Lecture, Attendance, LectureQrToken, AttendanceQrToken } from './models/index.js'

const config = getConfig()

try {
  await connectDatabase(config.mongoUri)
} catch (error) {
  console.error('MongoDB connection failed. Check MONGODB_URI, Atlas credentials, and network access.')
  console.error(`Connection error type: ${error instanceof Error ? error.name : 'unknown'}.`)
  process.exit(1)
}

let socketServer
const realtime = {
  to(room) {
    return socketServer?.to(room) ?? { emit() {} }
  },
}
const app = createApp({
  config,
  models: { User, Teacher, Student, Classroom, Lecture, Attendance, LectureQrToken, AttendanceQrToken },
  isDatabaseConnected,
  io: realtime,
})
const httpServer = createServer(app)
socketServer = new SocketServer(httpServer, {
  cors: { origin: config.frontendOrigins, credentials: true },
})
socketServer.use((socket, next) => {
  const cookieHeader = socket.request.headers.cookie ?? ''
  const sessionCookie = cookieHeader.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${config.sessionCookieName}=`))
  const token = sessionCookie?.slice(config.sessionCookieName.length + 1)
  if (!token) return next(new Error('Authentication required.'))
  try {
    const payload = verifySession(decodeURIComponent(token), config)
    if (typeof payload !== 'object' || typeof payload.sub !== 'string'
      || !['teacher', 'student', 'admin'].includes(payload.role)) {
      return next(new Error('Invalid session.'))
    }
    socket.data.auth = { userId: payload.sub, role: payload.role }
    return next()
  } catch {
    return next(new Error('Invalid session.'))
  }
})
socketServer.on('connection', (socket) => {
  if (socket.data.auth.role === 'teacher') {
    socket.join(`teacher:${socket.data.auth.userId}`)
  }
})
const stopDelayMonitor = app.get('timingService').startDelayMonitor(15_000)

httpServer.listen(config.port, () => {
  console.log(`Lecture IQ backend listening on port ${config.port}`)
  console.log(`MongoDB connection state: ${mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'}`)
})

async function shutdown() {
  stopDelayMonitor()
  socketServer.close(async () => {
    await mongoose.disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
