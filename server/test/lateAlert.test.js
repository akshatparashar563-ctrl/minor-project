import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createAuth } from '../src/auth.js'
import { createLectureTimingService } from '../src/services/lectureTimingService.js'

const ids = {
  admin: 'a'.repeat(24),
  teacher: 'b'.repeat(24),
  otherTeacher: 'c'.repeat(24),
  student: '9'.repeat(24),
  otherStudent: '8'.repeat(24),
  roomOne: 'd'.repeat(24),
  roomTwo: 'e'.repeat(24),
  lateLecture: 'f'.repeat(24),
  otherLecture: '1'.repeat(24),
  onTimeLecture: '2'.repeat(24),
}

function valueMatches(actual, expected) {
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    return Object.entries(expected).every(([operator, value]) => {
      if (operator === '$in') return value.includes(actual)
      if (operator === '$ne') return actual !== value
      if (operator === '$lt') return new Date(actual).getTime() < new Date(value).getTime()
      if (operator === '$gte') return new Date(actual).getTime() >= new Date(value).getTime()
      if (operator === '$lte') return new Date(actual).getTime() <= new Date(value).getTime()
      if (operator === '$gt') return new Date(actual).getTime() > new Date(value).getTime()
      return false
    })
  }
  if (expected instanceof Date) return new Date(actual).getTime() === expected.getTime()
  return String(actual ?? '') === String(expected ?? '')
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => valueMatches(document[key], expected))
}

function applyUpdate(document, update) {
  Object.assign(document, update.$set ?? {})
  return document
}

function createHarness({ databaseReady = () => true } = {}) {
  let currentTime = new Date('2026-12-06T10:42:00.000Z')
  let qrId = 0
  let attendanceQrId = 0
  let attendanceId = 0
  let tokenId = 0
  const events = []
  const state = {
    users: [
      { _id: ids.admin, name: 'Admin', email: 'admin@example.edu', role: 'admin' },
      { _id: ids.teacher, name: 'Teacher One', email: 'one@example.edu', role: 'teacher' },
      { _id: ids.otherTeacher, name: 'Teacher Two', email: 'two@example.edu', role: 'teacher' },
      { _id: ids.student, name: 'Student One', email: 'student@example.edu', role: 'student' },
      { _id: ids.otherStudent, name: 'Student Two', email: 'student-two@example.edu', role: 'student' },
    ],
    classrooms: [
      { _id: ids.roomOne, name: 'Room 101', code: 'R101' },
      { _id: ids.roomTwo, name: 'Room 202', code: 'R202' },
    ],
    lectures: [],
    qrTokens: [],
    attendanceQrTokens: [],
    attendanceRecords: [],
  }
  const models = {
    User: {
      findById: async (id) => state.users.find((user) => String(user._id) === String(id)) ?? null,
      find: async (filter) => state.users.filter((user) => matches(user, filter)),
    },
    Classroom: {
      find: async () => state.classrooms,
      findById: async (id) => state.classrooms.find((classroom) => String(classroom._id) === String(id)) ?? null,
      create: async (input) => {
        const classroom = { _id: '3'.repeat(24), ...input }
        state.classrooms.push(classroom)
        return classroom
      },
    },
    Lecture: {
      find: async (filter) => state.lectures.filter((lecture) => matches(lecture, filter)),
      findById: async (id) => state.lectures.find((lecture) => String(lecture._id) === String(id)) ?? null,
      findOneAndUpdate: async (filter, update) => {
        const lecture = state.lectures.find((item) => matches(item, filter))
        return lecture ? applyUpdate(lecture, update) : null
      },
      create: async (input) => {
        const lecture = {
          _id: ids.otherLecture,
          actualArrivalTime: null,
          actualStartTime: null,
          actualEndTime: null,
          delayMinutes: 0,
          lateAlertStatus: 'inactive',
          arrivalVerified: false,
          arrivalQrTokenId: null,
          status: 'Scheduled',
          ...input,
        }
        state.lectures.push(lecture)
        return lecture
      },
    },
    LectureQrToken: {
      create: async (input) => {
        const qrToken = { _id: `qr-${++qrId}`, consumedAt: null, ...input }
        state.qrTokens.push(qrToken)
        return qrToken
      },
      findOneAndUpdate: async (filter, update) => {
        const qrToken = state.qrTokens.find((item) => matches(item, filter))
        return qrToken ? applyUpdate(qrToken, update) : null
      },
    },
    AttendanceQrToken: {
      create: async (input) => {
        const qrToken = { _id: `attendance-qr-${++attendanceQrId}`, ...input }
        state.attendanceQrTokens.push(qrToken)
        return qrToken
      },
      findOne: async (filter) => state.attendanceQrTokens.find((item) => matches(item, filter)) ?? null,
    },
    AttendanceRecord: {
      create: async (input) => {
        if (state.attendanceRecords.some((record) => String(record.lectureId) === String(input.lectureId)
          && String(record.studentId) === String(input.studentId))) {
          throw Object.assign(new Error('Duplicate attendance.'), { code: 11000 })
        }
        const record = { _id: `attendance-${++attendanceId}`, ...input }
        state.attendanceRecords.push(record)
        return record
      },
    },
  }
  const config = {
    jwtSecret: 'test-secret-with-more-than-thirty-two-characters',
    sessionCookieName: 'lectureiq_session',
    sessionMaxAgeMs: 43_200_000,
    isProduction: false,
    webOrigins: ['http://localhost:5173'],
    gracePeriodMinutes: 10,
    qrTokenTtlSeconds: 90,
  }
  const io = { to: (room) => ({ emit: (event, data) => events.push({ room, event, data }) }) }
  const timingService = createLectureTimingService({
    models,
    io,
    gracePeriodMinutes: config.gracePeriodMinutes,
    qrTokenTtlSeconds: config.qrTokenTtlSeconds,
    now: () => new Date(currentTime),
    createToken: () => `opaque-arrival-token-${++tokenId}`,
  })
  const { app } = createApp({ models, config, io, timingService, databaseReady })
  const auth = createAuth(config)
  const bearer = (userId, role) => `Bearer ${auth.signSession({ _id: userId, role })}`

  function addLecture({ id, teacherId = ids.teacher, classroomId = ids.roomOne, scheduledStartTime }) {
    const lecture = {
      _id: id,
      subject: `Lecture ${id.slice(0, 3)}`,
      teacherId,
      classroomId,
      scheduledStartTime: new Date(scheduledStartTime),
      actualArrivalTime: null,
      actualStartTime: null,
      actualEndTime: null,
      delayMinutes: 0,
      lateAlertStatus: 'inactive',
      arrivalVerified: false,
      arrivalQrTokenId: null,
      status: 'Scheduled',
    }
    state.lectures.push(lecture)
    return lecture
  }

  return {
    app,
    auth,
    bearer,
    config,
    events,
    ids,
    models,
    state,
    timingService,
    addLecture,
    get currentTime() { return new Date(currentTime) },
    set currentTime(value) { currentTime = new Date(value) },
  }
}

let activeHarness
afterEach(() => {
  activeHarness = undefined
})

test('health endpoint reports database readiness and allows only configured browser origins', async () => {
  activeHarness = createHarness()
  const readyResponse = await request(activeHarness.app)
    .get('/api/v1/health')
    .set('Origin', 'http://localhost:5173')

  assert.equal(readyResponse.status, 200)
  assert.deepEqual(readyResponse.body, {
    success: true,
    service: 'lecture-iq-api',
    database: 'connected',
  })
  assert.equal(readyResponse.headers['access-control-allow-origin'], 'http://localhost:5173')
  assert.equal(readyResponse.headers['access-control-allow-credentials'], 'true')

  const unavailableHarness = createHarness({ databaseReady: () => false })
  const unavailableResponse = await request(unavailableHarness.app).get('/api/v1/health')
  assert.equal(unavailableResponse.status, 503)
  assert.equal(unavailableResponse.body.database, 'disconnected')

  const disallowedOrigin = await request(activeHarness.app)
    .get('/api/v1/health')
    .set('Origin', 'https://untrusted.example')
  assert.equal(disallowedOrigin.status, 403)
})

test('on-time lecture start does not create a late alert and uses server time', async () => {
  activeHarness = createHarness()
  const { app, bearer, ids: testIds, addLecture, timingService, currentTime, events, state } = activeHarness
  const lecture = addLecture({
    id: testIds.onTimeLecture,
    scheduledStartTime: currentTime,
  })
  const staleLecture = addLecture({
    id: '4'.repeat(24),
    scheduledStartTime: new Date('2026-12-05T10:00:00.000Z'),
  })
  staleLecture.status = 'Delayed'
  staleLecture.lateAlertStatus = 'active'

  assert.equal(await timingService.runDelayCheck(currentTime), 0)
  assert.equal(staleLecture.status, 'Expired')
  assert.equal(staleLecture.lateAlertStatus, 'resolved')
  const startTimeFromClient = '2000-01-01T00:00:00.000Z'
  const response = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/start`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({ actualStartTime: startTimeFromClient })

  assert.equal(response.status, 200)
  assert.equal(new Date(response.body.lecture.actualStartTime).getTime(), currentTime.getTime())
  assert.equal(lecture.status, 'Live')
  assert.equal(events.filter((event) => event.event === 'late-alert:active').length, 0)
  assert.equal(events.some((event) => event.event === 'late-alert:resolved' && event.data.lectureId === staleLecture._id), true)
  assert.equal(state.lectures.find((item) => item._id === lecture._id).actualStartTime.toISOString(), currentTime.toISOString())
})

test('delayed lecture alert survives refresh and only the assigned teacher can clear it with the current room QR', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds, addLecture, timingService, state, events } = harness
  const lateLecture = addLecture({
    id: testIds.lateLecture,
    scheduledStartTime: new Date(harness.currentTime.getTime() - 10 * 60_000),
  })
  const otherLecture = addLecture({
    id: testIds.otherLecture,
    classroomId: testIds.roomTwo,
    scheduledStartTime: lateLecture.scheduledStartTime,
  })

  const firstQr = await request(app)
    .post(`/api/v1/lectures/${lateLecture._id}/arrival-qr`)
    .set('Authorization', bearer(testIds.admin, 'admin'))
    .send({})
  const otherQr = await request(app)
    .post(`/api/v1/lectures/${otherLecture._id}/arrival-qr`)
    .set('Authorization', bearer(testIds.admin, 'admin'))
    .send({})
  assert.equal(firstQr.status, 201)
  assert.equal(otherQr.status, 201)

  assert.equal(await timingService.runDelayCheck(harness.currentTime), 2)
  assert.equal(lateLecture.status, 'Delayed')
  assert.equal(lateLecture.delayMinutes, 10)
  assert.equal(lateLecture.lateAlertStatus, 'active')
  assert.equal(events.some((event) => event.event === 'late-alert:active' && event.room === `teacher:${testIds.teacher}`), true)

  const restoredAfterRefresh = await request(app)
    .get('/api/v1/teacher/late-alerts')
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
  assert.equal(restoredAfterRefresh.status, 200)
  assert.equal(restoredAfterRefresh.body.alerts.length, 2)

  const anotherTeacherAttempt = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lateLecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.otherTeacher, 'teacher'))
    .send({ token: firstQr.body.token })
  assert.equal(anotherTeacherAttempt.status, 403)
  assert.equal(lateLecture.lateAlertStatus, 'active')

  const wrongRoomAttempt = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lateLecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({ token: otherQr.body.token })
  assert.equal(wrongRoomAttempt.status, 400)
  assert.equal(lateLecture.lateAlertStatus, 'active')

  harness.currentTime = new Date(new Date(firstQr.body.expiresAt).getTime() + 1)
  const expiredAttempt = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lateLecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({ token: firstQr.body.token })
  assert.equal(expiredAttempt.status, 400)
  assert.equal(lateLecture.lateAlertStatus, 'active')

  const currentQr = await request(app)
    .post(`/api/v1/lectures/${lateLecture._id}/arrival-qr`)
    .set('Authorization', bearer(testIds.admin, 'admin'))
    .send({})
  assert.equal(currentQr.status, 201)
  const verifiedAt = harness.currentTime
  const verified = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lateLecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({ token: currentQr.body.token, actualArrivalTime: '2000-01-01T00:00:00.000Z' })
  assert.equal(verified.status, 200)
  assert.equal(verified.body.message, 'Arrival Verified Successfully')
  assert.equal(new Date(verified.body.actualArrivalTime).getTime(), verifiedAt.getTime())
  assert.equal(lateLecture.arrivalVerified, true)
  assert.equal(lateLecture.lateAlertStatus, 'resolved')
  assert.equal(state.qrTokens.find((token) => token._id === lateLecture.arrivalQrTokenId).consumedAt.toISOString(), verifiedAt.toISOString())
  assert.equal(events.some((event) => event.event === 'late-alert:resolved'), true)

  const replay = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lateLecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({ token: currentQr.body.token })
  assert.equal(replay.status, 409)

  const startAfterVerifiedArrival = await request(app)
    .post(`/api/v1/lectures/${lateLecture._id}/start`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({})
  assert.equal(startAfterVerifiedArrival.status, 200)
  assert.equal(new Date(startAfterVerifiedArrival.body.lecture.actualStartTime).getTime(), verifiedAt.getTime())
})

test('assigned teacher can generate expiring attendance QR and students can check in once', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds, addLecture, state } = harness
  const lecture = addLecture({
    id: '5'.repeat(24),
    scheduledStartTime: harness.currentTime,
  })
  lecture.status = 'Live'

  const wrongTeacher = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.otherTeacher, 'teacher'))
    .send({})
  assert.equal(wrongTeacher.status, 403)

  const firstQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({})
  assert.equal(firstQr.status, 201)
  assert.equal(JSON.parse(firstQr.body.qrPayload).token, firstQr.body.token)

  const replacementQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({})
  assert.equal(replacementQr.status, 201)

  const invalidatedQr = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.student, 'student'))
    .send({ token: firstQr.body.token })
  assert.equal(invalidatedQr.status, 409)

  harness.currentTime = new Date(new Date(replacementQr.body.expiresAt).getTime() + 1)
  const expiredQr = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.student, 'student'))
    .send({ token: replacementQr.body.token })
  assert.equal(expiredQr.status, 400)

  const activeQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacher, 'teacher'))
    .send({})
  assert.equal(activeQr.status, 201)

  const checkedInAt = harness.currentTime
  const firstCheckIn = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.student, 'student'))
    .send({ token: activeQr.body.token, checkedInAt: '2000-01-01T00:00:00.000Z' })
  assert.equal(firstCheckIn.status, 201)
  assert.equal(firstCheckIn.body.message, 'Attendance recorded successfully.')
  assert.equal(new Date(firstCheckIn.body.checkedInAt).getTime(), checkedInAt.getTime())

  const secondStudent = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.otherStudent, 'student'))
    .send({ token: activeQr.body.token })
  assert.equal(secondStudent.status, 201)

  const duplicate = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.student, 'student'))
    .send({ token: activeQr.body.token })
  assert.equal(duplicate.status, 409)
  assert.equal(state.attendanceRecords.length, 2)
  assert.equal(lecture.attendanceQrTokenId, state.attendanceQrTokens.at(-1)._id)
})
