import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { connectDatabase, isDatabaseConnected } from '../src/config/db.js'
import { getConfig } from '../src/config/env.js'
import {
  Attendance,
  AttendanceQrToken,
  Classroom,
  Lecture,
  LectureQrToken,
  Student,
  Teacher,
  User,
} from '../src/models/index.js'

const config = getConfig()
const models = { User, Teacher, Student, Classroom, Lecture, Attendance, LectureQrToken, AttendanceQrToken }

// Vercel serverless functions do not keep a Socket.IO server running. The API
// remains available, while realtime notifications require a persistent host.
const realtime = { to: () => ({ emit() {} }) }
const app = createApp({ config, models, isDatabaseConnected, io: realtime })

let connectionPromise
async function ensureDatabaseConnection() {
  if (mongoose.connection.readyState === 1) return
  if (!connectionPromise) {
    connectionPromise = connectDatabase(config.mongoUri).catch((error) => {
      connectionPromise = undefined
      throw error
    })
  }
  await connectionPromise
}

export default async function handler(req, res) {
  try {
    await ensureDatabaseConnection()
  } catch (error) {
    console.error('MongoDB connection failed:', error instanceof Error ? error.name : 'unknown error')
    return res.status(503).json({ success: false, message: 'Database is unavailable. Check the backend configuration.' })
  }

  return app(req, res)
}
