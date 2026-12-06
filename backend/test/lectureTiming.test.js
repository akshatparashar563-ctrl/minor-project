import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createLectureTimingService } from '../src/services/lectureTimingService.js'
import { signSession } from '../src/utils/token.js'

const ids = {
  adminUser: 'a'.repeat(24),
  teacherUser: 'b'.repeat(24),
  otherTeacherUser: 'c'.repeat(24),
  studentUser: 'd'.repeat(24),
  otherStudentUser: 'e'.repeat(24),
  teacher: 'f'.repeat(24),
  otherTeacher: '1'.repeat(24),
  student: '2'.repeat(24),
  room: '3'.repeat(24),
  otherRoom: '4'.repeat(24),
  lateLecture: '5'.repeat(24),
  liveLecture: '6'.repeat(24),
}

function valueMatches(actual, expected) {
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    return Object.entries(expected).every(([operator, value]) => {
      if (operator === '$in') return value.includes(actual)
      if (operator === '$ne') return actual !== value
      if (operator === '$lt') return new Date(actual).getTime() < new Date(value).getTime()
      if (operator === '$lte') return new Date(actual).getTime() <= new Date(value).getTime()
      if (operator === '$gt') return new Date(actual).getTime() > new Date(value).getTime()
      if (operator === '$gte') return new Date(actual).getTime() >= new Date(value).getTime()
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

function createHarness() {
  let currentTime = new Date('2026-12-06T10:42:00.000Z')
  let tokenSequence = 0
  const events = []
  const state = {
    users: [
      { _id: ids.adminUser, name: 'Admin', email: 'admin@example.edu', role: 'admin' },
      { _id: ids.teacherUser, name: 'Teacher One', email: 'one@example.edu', role: 'teacher' },
      { _id: ids.otherTeacherUser, name: 'Teacher Two', email: 'two@example.edu', role: 'teacher' },
      { _id: ids.studentUser, name: 'Student One', email: 'student@example.edu', role: 'student' },
      { _id: ids.otherStudentUser, name: 'Student Two', email: 'student-two@example.edu', role: 'student' },
    ],
    teachers: [
      { _id: ids.teacher, userId: ids.teacherUser },
      { _id: ids.otherTeacher, userId: ids.otherTeacherUser },
    ],
    students: [
      { _id: ids.student, userId: ids.studentUser },
      { _id: '7'.repeat(24), userId: ids.otherStudentUser },
    ],
    classrooms: [
      { _id: ids.room, name: 'Room 101', code: 'R101' },
      { _id: ids.otherRoom, name: 'Room 202', code: 'R202' },
    ],
    lectures: [],
    arrivalTokens: [],
    attendanceTokens: [],
    attendance: [],
  }

  const models = {
    User: {
      findById: async (id) => state.users.find((user) => String(user._id) === String(id)) ?? null,
      find: async (filter) => state.users.filter((user) => matches(user, filter)),
    },
    Teacher: {
      findOne: async (filter) => state.teachers.find((teacher) => matches(teacher, filter)) ?? null,
      findById: async (id) => state.teachers.find((teacher) => String(teacher._id) === String(id)) ?? null,
      create: async (input) => {
        const teacher = { _id: '9'.repeat(24), ...input }
        state.teachers.push(teacher)
        return teacher
      },
    },
    Student: {
      findOne: async (filter) => state.students.find((student) => matches(student, filter)) ?? null,
      create: async (input) => {
        const student = { _id: '8'.repeat(24), ...input }
        state.students.push(student)
        return student
      },
    },
    Classroom: {
      find: async () => state.classrooms,
      findById: async (id) => state.classrooms.find((classroom) => String(classroom._id) === String(id)) ?? null,
      create: async (input) => {
        const classroom = { _id: '8'.repeat(24), ...input }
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
          _id: ids.liveLecture,
          actualArrivalTime: null,
          actualStartTime: null,
          actualEndTime: null,
          delayMinutes: 0,
          lateAlertStatus: 'inactive',
          arrivalVerified: false,
          arrivalQrTokenId: null,
          attendanceQrTokenId: null,
          status: 'Scheduled',
          ...input,
        }
        state.lectures.push(lecture)
        return lecture
      },
    },
    LectureQrToken: {
      create: async (input) => {
        const token = { _id: `arrival-${++tokenSequence}`, consumedAt: null, ...input }
        state.arrivalTokens.push(token)
        return token
      },
      findOneAndUpdate: async (filter, update) => {
        const token = state.arrivalTokens.find((item) => matches(item, filter))
        return token ? applyUpdate(token, update) : null
      },
    },
    AttendanceQrToken: {
      create: async (input) => {
        const token = { _id: `attendance-token-${++tokenSequence}`, ...input }
        state.attendanceTokens.push(token)
        return token
      },
      findOne: async (filter) => state.attendanceTokens.find((item) => matches(item, filter)) ?? null,
    },
    Attendance: {
      create: async (input) => {
        if (state.attendance.some((record) => String(record.lectureId) === String(input.lectureId)
          && String(record.studentId) === String(input.studentId))) {
          throw Object.assign(new Error('Duplicate attendance.'), { code: 11000 })
        }
        const record = { _id: `attendance-${state.attendance.length + 1}`, ...input }
        state.attendance.push(record)
        return record
      },
    },
  }
  const config = {
    frontendOrigins: ['http://localhost:5173'],
    jwtSecret: 'test-secret-with-more-than-thirty-two-characters',
    jwtExpiresIn: '1h',
    sessionCookieName: 'lecture_iq_session',
    cookieSameSite: 'lax',
    nodeEnv: 'test',
    gracePeriodMinutes: 10,
    qrTokenTtlSeconds: 90,
    campusTimeZone: 'Asia/Kolkata',
  }
  const io = { to: (room) => ({ emit: (event, data) => events.push({ room, event, data }) }) }
  const timingService = createLectureTimingService({
    models,
    io,
    gracePeriodMinutes: config.gracePeriodMinutes,
    qrTokenTtlSeconds: config.qrTokenTtlSeconds,
    campusTimeZone: config.campusTimeZone,
    now: () => new Date(currentTime),
    createToken: () => `opaque-token-value-${++tokenSequence}-0123456789`,
  })
  const app = createApp({
    config,
    models,
    isDatabaseConnected: () => true,
    io,
    timingService,
  })
  const bearer = (userId, role) => `Bearer ${signSession({ _id: userId, role }, config)}`

  function addLecture({ id = ids.lateLecture, teacherId = ids.teacher, teacherUserId = ids.teacherUser, classroomId = ids.room, scheduledStartTime }) {
    const lecture = {
      _id: id,
      subject: `Lecture ${id.slice(0, 3)}`,
      teacherId,
      teacherUserId,
      classroomId,
      classroom: 'Room 101',
      scheduledStartTime: new Date(scheduledStartTime),
      actualArrivalTime: null,
      actualStartTime: null,
      actualEndTime: null,
      delayMinutes: 0,
      lateAlertStatus: 'inactive',
      arrivalVerified: false,
      arrivalQrTokenId: null,
      attendanceQrTokenId: null,
      status: 'Scheduled',
    }
    state.lectures.push(lecture)
    return lecture
  }

  return {
    app,
    bearer,
    config,
    events,
    ids,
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

test('late alerts persist, route only to the assigned teacher, and clear with a one-use classroom QR', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds, addLecture, timingService, events, state } = harness
  const lecture = addLecture({
    scheduledStartTime: new Date(harness.currentTime.getTime() - 10 * 60_000),
  })
  const otherLecture = addLecture({
    id: '9'.repeat(24),
    teacherId: testIds.otherTeacher,
    teacherUserId: testIds.otherTeacherUser,
    classroomId: testIds.otherRoom,
    scheduledStartTime: lecture.scheduledStartTime,
  })

  const arrivalQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/arrival-qr`)
    .set('Authorization', bearer(testIds.adminUser, 'admin'))
    .send({})
  const wrongRoomQr = await request(app)
    .post(`/api/v1/lectures/${otherLecture._id}/arrival-qr`)
    .set('Authorization', bearer(testIds.adminUser, 'admin'))
    .send({})
  assert.equal(arrivalQr.status, 201)
  assert.equal(wrongRoomQr.status, 201)
  assert.equal(await timingService.runDelayCheck(harness.currentTime), 2)
  assert.equal(lecture.status, 'Delayed')
  assert.equal(lecture.delayMinutes, 10)
  assert.equal(lecture.lateAlertStatus, 'active')
  assert.equal(events.some((event) => event.event === 'late-alert:active' && event.room === `teacher:${testIds.teacherUser}`), true)
  assert.equal(events.some((event) => event.event === 'late-alert:active' && event.room === `teacher:${testIds.otherTeacherUser}`), true)

  const restored = await request(app)
    .get('/api/v1/teacher/late-alerts')
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
  assert.equal(restored.status, 200)
  assert.equal(restored.body.alerts.length, 1)

  const wrongTeacher = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.otherTeacherUser, 'teacher'))
    .send({ token: arrivalQr.body.token })
  assert.equal(wrongTeacher.status, 403)

  const wrongRoom = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({ token: wrongRoomQr.body.token })
  assert.equal(wrongRoom.status, 400)
  assert.equal(lecture.lateAlertStatus, 'active')

  const verifiedAt = harness.currentTime
  const verified = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({ token: arrivalQr.body.token, actualArrivalTime: '2000-01-01T00:00:00.000Z' })
  assert.equal(verified.status, 200)
  assert.equal(verified.body.message, 'Arrival Verified Successfully')
  assert.equal(new Date(verified.body.actualArrivalTime).getTime(), verifiedAt.getTime())
  assert.equal(lecture.arrivalVerified, true)
  assert.equal(lecture.lateAlertStatus, 'resolved')
  assert.equal(state.arrivalTokens.find((token) => token._id === lecture.arrivalQrTokenId).consumedAt.getTime(), verifiedAt.getTime())
  assert.equal(events.some((event) => event.event === 'late-alert:resolved' && event.room === `teacher:${testIds.teacherUser}`), true)

  const replay = await request(app)
    .post(`/api/v1/teacher/late-alerts/${lecture._id}/verify-arrival`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({ token: arrivalQr.body.token })
  assert.equal(replay.status, 409)

  const started = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/start`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({})
  assert.equal(started.status, 200)
  assert.equal(started.body.lecture.status, 'Live')
})

test('attendance QR replacement, expiry, and duplicate-check-in rules use the stored student profile', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds, addLecture, state } = harness
  const lecture = addLecture({
    id: testIds.liveLecture,
    scheduledStartTime: harness.currentTime,
  })
  lecture.status = 'Live'

  const firstQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({})
  assert.equal(firstQr.status, 201)
  assert.equal(JSON.parse(firstQr.body.qrPayload).token, firstQr.body.token)

  const replacementQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({})
  assert.equal(replacementQr.status, 201)

  const replacedToken = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.studentUser, 'student'))
    .send({ token: firstQr.body.token })
  assert.equal(replacedToken.status, 409)

  harness.currentTime = new Date(new Date(replacementQr.body.expiresAt).getTime() + 1)
  const expiredToken = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.studentUser, 'student'))
    .send({ token: replacementQr.body.token })
  assert.equal(expiredToken.status, 400)

  const activeQr = await request(app)
    .post(`/api/v1/lectures/${lecture._id}/attendance-qr`)
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({})
  assert.equal(activeQr.status, 201)
  const verifiedAt = harness.currentTime
  const checkIn = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.studentUser, 'student'))
    .send({ token: activeQr.body.token, checkedInAt: '2000-01-01T00:00:00.000Z' })
  assert.equal(checkIn.status, 201)
  assert.equal(new Date(checkIn.body.checkedInAt).getTime(), verifiedAt.getTime())
  assert.equal(state.attendance.length, 1)
  assert.equal(String(state.attendance[0].studentId), testIds.student)

  const duplicate = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.studentUser, 'student'))
    .send({ token: activeQr.body.token })
  assert.equal(duplicate.status, 409)

  const otherStudent = await request(app)
    .post('/api/v1/attendance/verify')
    .set('Authorization', bearer(testIds.otherStudentUser, 'student'))
    .send({ token: activeQr.body.token })
  assert.equal(otherStudent.status, 201)
  assert.equal(state.attendance.length, 2)
})

test('grace-period monitoring uses the configured campus date rather than UTC midnight', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  harness.currentTime = new Date('2026-12-06T18:45:00.000Z')
  const lecture = harness.addLecture({
    scheduledStartTime: new Date('2026-12-06T18:35:00.000Z'),
  })

  assert.equal(await harness.timingService.runDelayCheck(harness.currentTime), 1)
  assert.equal(lecture.status, 'Delayed')
  assert.equal(lecture.lateAlertStatus, 'active')
})

test('admin classroom and lecture routes return the contracts consumed by the UI', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds } = harness
  const denied = await request(app)
    .post('/api/v1/classrooms')
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
    .send({ name: 'Room 303', code: 'r303' })
  assert.equal(denied.status, 403)

  const classroom = await request(app)
    .post('/api/v1/classrooms')
    .set('Authorization', bearer(testIds.adminUser, 'admin'))
    .send({ name: 'Room 303', code: 'r303' })
  assert.equal(classroom.status, 201)
  assert.deepEqual(classroom.body.classroom, {
    id: '8'.repeat(24),
    name: 'Room 303',
    code: 'R303',
  })

  const scheduled = await request(app)
    .post('/api/v1/lectures')
    .set('Authorization', bearer(testIds.adminUser, 'admin'))
    .send({
      subject: 'Computer Science',
      teacherId: testIds.teacherUser,
      classroomId: classroom.body.classroom.id,
      scheduledStartTime: '2026-12-06T11:00:00.000Z',
    })
  assert.equal(scheduled.status, 201)
  assert.equal(scheduled.body.lecture.subject, 'Computer Science')
  assert.equal(scheduled.body.lecture.teacherId, testIds.teacherUser)
  assert.equal(scheduled.body.lecture.classroomName, 'Room 303')
  assert.equal(scheduled.body.lecture.status, 'Scheduled')

  const teacherLectures = await request(app)
    .get('/api/v1/lectures')
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))
  assert.equal(teacherLectures.status, 200)
  assert.equal(teacherLectures.body.lectures.length, 1)
  assert.equal(teacherLectures.body.lectures[0].classroomName, 'Room 303')
})

test('existing teacher accounts acquire a profile when first using lecture routes', async () => {
  activeHarness = createHarness()
  const harness = activeHarness
  const { app, bearer, ids: testIds, state } = harness
  state.teachers = state.teachers.filter((teacher) => String(teacher.userId) !== testIds.teacherUser)

  const response = await request(app)
    .get('/api/v1/lectures')
    .set('Authorization', bearer(testIds.teacherUser, 'teacher'))

  assert.equal(response.status, 200)
  assert.deepEqual(response.body.lectures, [])
  assert.equal(state.teachers.some((teacher) => String(teacher.userId) === testIds.teacherUser), true)
})
