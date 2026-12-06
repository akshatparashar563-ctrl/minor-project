import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { Lecture, Timetable } from '../src/models/index.js'
import { verifyPassword } from '../src/utils/password.js'
import mongoose from 'mongoose'
import { getConfig } from '../src/config/env.js'

const config = {
  frontendOrigins: ['http://localhost:5173'],
  jwtSecret: 'test-secret-that-is-long-enough-for-the-backend',
  jwtExpiresIn: '1h',
  sessionCookieName: 'lecture_iq_session',
  cookieSameSite: 'lax',
  nodeEnv: 'test',
  gracePeriodMinutes: 10,
  qrTokenTtlSeconds: 90,
  campusTimeZone: 'Asia/Kolkata',
}

test('configuration accepts the existing MONGO_URI key', () => {
  const configured = getConfig({
    MONGO_URI: 'mongodb://localhost:27017/lecture_iq_test',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-the-backend',
  })

  assert.equal(configured.mongoUri, 'mongodb://localhost:27017/lecture_iq_test')
  assert.equal(configured.port, 3002)
})

function createHarness({ connected = true } = {}) {
  let user = null
  const teachers = []
  const students = []
  const User = {
    findOne: () => ({
      select: async () => user,
    }),
    create: async (input) => {
      user = { _id: 'teacher-1', ...input }
      return user
    },
    deleteOne: async () => {
      user = null
    },
    findById: async (id) => (user && String(user._id) === id ? user : null),
  }
  const Teacher = {
    create: async (input) => {
      const teacher = { _id: 'teacher-profile-1', ...input }
      teachers.push(teacher)
      return teacher
    },
    findOne: async ({ userId }) => teachers.find((teacher) => String(teacher.userId) === String(userId)) ?? null,
    findById: async (id) => teachers.find((teacher) => String(teacher._id) === String(id)) ?? null,
  }
  const Student = {
    create: async (input) => {
      const student = { _id: 'student-profile-1', ...input }
      students.push(student)
      return student
    },
    findOne: async ({ userId }) => students.find((student) => String(student.userId) === String(userId)) ?? null,
  }
  const app = createApp({
    config,
    models: { User, Teacher, Student },
    isDatabaseConnected: () => connected,
  })
  return { app, get user() { return user }, teachers, students }
}

test('health endpoint reports readiness at both supported paths', async () => {
  const ready = createHarness()
  const response = await request(ready.app)
    .get('/api/health')
    .set('Origin', 'http://localhost:5173')

  assert.equal(response.status, 200)
  assert.equal(response.body.status, 'ready')
  assert.equal(response.body.database, 'connected')
  assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:5173')
  assert.equal(response.headers['access-control-allow-credentials'], 'true')

  const compatiblePath = await request(ready.app).get('/api/v1/health')
  assert.equal(compatiblePath.status, 200)

  const unavailable = createHarness({ connected: false })
  const unavailableResponse = await request(unavailable.app).get('/api/health')
  assert.equal(unavailableResponse.status, 503)
  assert.equal(unavailableResponse.body.database, 'disconnected')
})

test('CORS rejects origins not configured for the frontend', async () => {
  const harness = createHarness()
  const response = await request(harness.app)
    .get('/api/health')
    .set('Origin', 'https://untrusted.example')

  assert.equal(response.status, 403)
})

test('registration hashes passwords, rejects admin self-registration, and authenticates sessions', async () => {
  const harness = createHarness()
  const rejectedAdmin = await request(harness.app)
    .post('/api/v1/auth/register')
    .send({ name: 'Admin User', email: 'admin@example.edu', password: 'valid-password', role: 'admin' })
  assert.equal(rejectedAdmin.status, 400)

  const registered = await request(harness.app)
    .post('/api/v1/auth/register')
    .send({ name: 'Teacher User', email: 'TEACHER@example.edu', password: 'valid-password', role: 'teacher' })
  assert.equal(registered.status, 201)
  assert.equal(registered.body.user.email, 'teacher@example.edu')
  assert.equal('passwordHash' in registered.body.user, false)
  assert.equal(await verifyPassword('valid-password', harness.user.passwordHash), true)
  assert.notEqual(harness.user.passwordHash, 'valid-password')
  assert.equal(harness.teachers.length, 1)
  assert.equal(String(harness.teachers[0].userId), String(harness.user._id))

  const cookie = registered.headers['set-cookie'][0].split(';')[0]
  const session = await request(harness.app).get('/api/v1/auth/me').set('Cookie', cookie)
  assert.equal(session.status, 200)
  assert.equal(session.body.user.role, 'teacher')

  const invalidLogin = await request(harness.app)
    .post('/api/v1/auth/login')
    .send({ email: 'teacher@example.edu', password: 'incorrect-password' })
  assert.equal(invalidLogin.status, 401)

  const unauthenticated = await request(harness.app).get('/api/v1/auth/me')
  assert.equal(unauthenticated.status, 401)
})

test('lecture and timetable models validate references and scheduled time order', async () => {
  const teacherId = new mongoose.Types.ObjectId()
  const timetable = new Timetable({
    teacherId,
    subject: 'Computer Science',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '10:00',
    classroom: 'Room 101',
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
  })
  await timetable.validate()

  const invalidTimetable = new Timetable({
    teacherId,
    subject: 'Computer Science',
    dayOfWeek: 1,
    startTime: '10:00',
    endTime: '09:00',
    classroom: 'Room 101',
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
  })
  await assert.rejects(invalidTimetable.validate())

  const lecture = new Lecture({
    teacherId,
    teacherUserId: new mongoose.Types.ObjectId(),
    subject: 'Computer Science',
    classroom: 'Room 101',
    scheduledStartTime: new Date('2026-01-01T09:00:00.000Z'),
    scheduledEndTime: new Date('2026-01-01T10:00:00.000Z'),
  })
  await lecture.validate()
  assert.equal(Timetable.schema.path('teacherId').options.ref, 'Teacher')
  assert.equal(Lecture.schema.path('timetableId').options.ref, 'Timetable')
})
