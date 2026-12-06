import { createHash, randomBytes } from 'node:crypto'
import { httpError } from '../utils/httpError.js'

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function randomToken() {
  return randomBytes(32).toString('base64url')
}

function createZonedDateFormatter(timeZone, withTime = false) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' } : {}),
  })
}

function partsFor(formatter, date) {
  return Object.fromEntries(formatter.formatToParts(date)
    .filter((part) => part.type !== 'literal')
    .map((part) => [part.type, Number(part.value)]))
}

function zonedMidnightToUtc(year, month, day, formatter) {
  const desired = Date.UTC(year, month - 1, day)
  let guess = desired
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const actual = partsFor(formatter, new Date(guess))
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour ?? 0, actual.minute ?? 0, actual.second ?? 0)
    guess += desired - actualAsUtc
  }
  return new Date(guess)
}

function localDayBounds(date, dayFormatter, timeFormatter) {
  const parts = partsFor(dayFormatter, date)
  const start = zonedMidnightToUtc(parts.year, parts.month, parts.day, timeFormatter)
  const nextDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1))
  const end = zonedMidnightToUtc(nextDay.getUTCFullYear(), nextDay.getUTCMonth() + 1, nextDay.getUTCDate(), timeFormatter)
  return { start, end, key: `${parts.year}-${parts.month}-${parts.day}` }
}

function minutesLate(scheduledStartTime, now) {
  return Math.max(0, Math.floor((now.getTime() - new Date(scheduledStartTime).getTime()) / 60_000))
}

function teacherRoom(teacherUserId) {
  return `teacher:${String(teacherUserId)}`
}

export function createLectureTimingService({
  models,
  io,
  gracePeriodMinutes = 10,
  qrTokenTtlSeconds = 90,
  campusTimeZone = 'Asia/Kolkata',
  now = () => new Date(),
  createToken = randomToken,
}) {
  const { Lecture, LectureQrToken, Classroom, AttendanceQrToken, Attendance, Student } = models
  const gracePeriodMs = gracePeriodMinutes * 60_000
  const dayFormatter = createZonedDateFormatter(campusTimeZone)
  const timeFormatter = createZonedDateFormatter(campusTimeZone, true)

  function emitAlert(teacherUserId, event, data) {
    io?.to(teacherRoom(teacherUserId)).emit(event, data)
  }

  function isSameCampusDay(first, second) {
    return localDayBounds(new Date(first), dayFormatter, timeFormatter).key
      === localDayBounds(second, dayFormatter, timeFormatter).key
  }

  async function getStudentProfile(userId) {
    let student = await Student.findOne({ userId })
    if (!student) {
      try {
        student = await Student.create({ userId })
      } catch (error) {
        if (error?.code !== 11000) throw error
        student = await Student.findOne({ userId })
      }
    }
    if (!student) throw httpError(404, 'Student profile was not found.')
    return student
  }

  async function activateDelay(lecture, currentTime = now()) {
    if (!isSameCampusDay(lecture.scheduledStartTime, currentTime)) return null
    const updated = await Lecture.findOneAndUpdate({
      _id: lecture._id,
      actualStartTime: null,
      arrivalVerified: false,
      lateAlertStatus: { $ne: 'active' },
      status: { $in: ['Scheduled', 'Delayed'] },
      scheduledStartTime: { $lte: new Date(currentTime.getTime() - gracePeriodMs) },
    }, {
      $set: {
        status: 'Delayed',
        lateAlertStatus: 'active',
        delayMinutes: minutesLate(lecture.scheduledStartTime, currentTime),
      },
    }, { new: true })

    if (updated) {
      emitAlert(updated.teacherUserId, 'late-alert:active', {
        lectureId: String(updated._id),
        subject: updated.subject,
        classroomId: String(updated.classroomId),
        scheduledStartTime: updated.scheduledStartTime,
        delayMinutes: updated.delayMinutes,
        lateAlertStatus: updated.lateAlertStatus,
      })
    }
    return updated
  }

  async function runDelayCheck(currentTime = now()) {
    const { start: dayStart, end: dayEnd } = localDayBounds(currentTime, dayFormatter, timeFormatter)
    const pastLectures = await Lecture.find({
      status: { $in: ['Scheduled', 'Delayed'] },
      scheduledStartTime: { $lt: dayStart },
      actualStartTime: null,
    })
    for (const lecture of pastLectures) {
      const hadActiveAlert = lecture.lateAlertStatus === 'active'
      const expired = await Lecture.findOneAndUpdate({
        _id: lecture._id,
        status: { $in: ['Scheduled', 'Delayed'] },
        actualStartTime: null,
      }, {
        $set: { status: 'Expired', lateAlertStatus: 'resolved' },
      }, { new: true })
      if (expired && hadActiveAlert) {
        emitAlert(expired.teacherUserId, 'late-alert:resolved', {
          lectureId: String(expired._id),
          lateAlertStatus: expired.lateAlertStatus,
        })
      }
    }

    const overdue = await Lecture.find({
      status: { $in: ['Scheduled', 'Delayed'] },
      scheduledStartTime: {
        $gte: dayStart,
        $lt: dayEnd,
        $lte: new Date(currentTime.getTime() - gracePeriodMs),
      },
      actualStartTime: null,
      arrivalVerified: false,
      lateAlertStatus: { $ne: 'active' },
    })
    let activated = 0
    for (const lecture of overdue) {
      if (await activateDelay(lecture, currentTime)) activated += 1
    }
    return activated
  }

  async function createAttendanceQr({ lectureId, teacherId, teacherUserId, expiresInSeconds = qrTokenTtlSeconds }) {
    const currentTime = now()
    const lecture = await Lecture.findById(lectureId)
    if (!lecture) throw httpError(404, 'Lecture was not found.')
    if (String(lecture.teacherId) !== String(teacherId)) {
      throw httpError(403, 'You are not assigned to this lecture.')
    }
    if (!isSameCampusDay(lecture.scheduledStartTime, currentTime)
      || !['Scheduled', 'Delayed', 'Live'].includes(lecture.status)
      || lecture.actualEndTime) {
      throw httpError(409, 'This lecture is not currently eligible for an attendance QR code.')
    }

    const token = createToken()
    const expiresAt = new Date(currentTime.getTime() + expiresInSeconds * 1000)
    const qrToken = await AttendanceQrToken.create({
      tokenHash: hashToken(token),
      lectureId: lecture._id,
      classroomId: lecture.classroomId,
      expiresAt,
      issuedBy: teacherUserId,
    })
    const updated = await Lecture.findOneAndUpdate({
      _id: lecture._id,
      teacherId,
      status: { $in: ['Scheduled', 'Delayed', 'Live'] },
      actualEndTime: null,
    }, { $set: { attendanceQrTokenId: qrToken._id } }, { new: true })
    if (!updated) throw httpError(409, 'The lecture changed while its attendance QR was being issued.')

    return {
      token,
      qrPayload: JSON.stringify({ token }),
      expiresAt,
      lecture: {
        id: String(updated._id),
        subject: updated.subject,
        classroomId: String(updated.classroomId),
      },
    }
  }

  async function verifyStudentAttendance({ studentUserId, token }) {
    const currentTime = now()
    const student = await getStudentProfile(studentUserId)
    const qrToken = await AttendanceQrToken.findOne({
      tokenHash: hashToken(token),
      expiresAt: { $gt: currentTime },
    })
    if (!qrToken) throw httpError(400, 'This attendance QR is invalid or expired.')

    const lecture = await Lecture.findById(qrToken.lectureId)
    if (!lecture
      || String(lecture.attendanceQrTokenId) !== String(qrToken._id)
      || String(lecture.classroomId) !== String(qrToken.classroomId)
      || !isSameCampusDay(lecture.scheduledStartTime, currentTime)
      || !['Scheduled', 'Delayed', 'Live'].includes(lecture.status)
      || lecture.actualEndTime) {
      throw httpError(409, 'This attendance QR is no longer active for its lecture.')
    }

    let attendance
    try {
      attendance = await Attendance.create({
        lectureId: lecture._id,
        studentId: student._id,
        status: currentTime.getTime() > new Date(lecture.scheduledStartTime).getTime() + gracePeriodMs ? 'late' : 'present',
        checkedInAt: currentTime,
      })
    } catch (error) {
      if (error?.code === 11000) throw httpError(409, 'Attendance has already been recorded for this lecture.')
      throw error
    }

    return {
      success: true,
      message: 'Attendance recorded successfully.',
      lectureId: String(lecture._id),
      checkedInAt: attendance.checkedInAt,
    }
  }

  async function createClassroomQr({ lectureId, issuedBy, expiresInSeconds = qrTokenTtlSeconds }) {
    const currentTime = now()
    const lecture = await Lecture.findById(lectureId)
    if (!lecture) throw httpError(404, 'Lecture was not found.')
    if (!isSameCampusDay(lecture.scheduledStartTime, currentTime)) {
      throw httpError(409, 'Classroom QR codes can only be issued on the scheduled lecture date.')
    }
    if (!['Scheduled', 'Delayed'].includes(lecture.status) || lecture.actualStartTime || lecture.actualEndTime) {
      throw httpError(409, 'This lecture is not eligible for an arrival QR code.')
    }

    const token = createToken()
    const expiresAt = new Date(currentTime.getTime() + expiresInSeconds * 1000)
    const qrToken = await LectureQrToken.create({
      tokenHash: hashToken(token),
      lectureId: lecture._id,
      classroomId: lecture.classroomId,
      expiresAt,
      issuedBy,
    })
    const updated = await Lecture.findOneAndUpdate({
      _id: lecture._id,
      status: { $in: ['Scheduled', 'Delayed'] },
      actualStartTime: null,
      actualEndTime: null,
    }, { $set: { arrivalQrTokenId: qrToken._id } }, { new: true })
    if (!updated) throw httpError(409, 'The lecture changed while its QR code was being issued.')

    return {
      token,
      qrPayload: JSON.stringify({ token }),
      expiresAt,
      lecture: {
        id: String(updated._id),
        subject: updated.subject,
        classroomId: String(updated.classroomId),
      },
    }
  }

  async function listActiveAlerts(teacherId) {
    const lectures = await Lecture.find({
      teacherId,
      status: 'Delayed',
      lateAlertStatus: 'active',
      arrivalVerified: false,
      actualStartTime: null,
    })

    return Promise.all(lectures.map(async (lecture) => {
      const classroom = await Classroom.findById(lecture.classroomId)
      return {
        lectureId: String(lecture._id),
        subject: lecture.subject,
        classroomId: String(lecture.classroomId),
        classroomName: classroom?.name ?? 'Assigned classroom',
        scheduledStartTime: lecture.scheduledStartTime,
        delayMinutes: lecture.delayMinutes,
        lateAlertStatus: lecture.lateAlertStatus,
      }
    }))
  }

  async function verifyTeacherArrival({ lectureId, teacherId, teacherUserId, token }) {
    const currentTime = now()
    const lecture = await Lecture.findById(lectureId)
    if (!lecture) throw httpError(404, 'Scheduled lecture was not found.')
    if (String(lecture.teacherId) !== String(teacherId)) {
      throw httpError(403, 'You are not assigned to this lecture.')
    }
    if (!isSameCampusDay(lecture.scheduledStartTime, currentTime)) {
      throw httpError(409, 'This QR code is not for a lecture scheduled today.')
    }
    if (lecture.status !== 'Delayed' || lecture.lateAlertStatus !== 'active' || lecture.arrivalVerified || lecture.actualStartTime) {
      throw httpError(409, 'There is no active late-arrival alert for this lecture.')
    }
    if (!lecture.arrivalQrTokenId) throw httpError(400, 'No active classroom QR code is assigned to this lecture.')

    const consumedToken = await LectureQrToken.findOneAndUpdate({
      _id: lecture.arrivalQrTokenId,
      tokenHash: hashToken(token),
      lectureId: lecture._id,
      classroomId: lecture.classroomId,
      expiresAt: { $gt: currentTime },
      consumedAt: null,
    }, { $set: { consumedAt: currentTime } }, { new: true })
    if (!consumedToken) {
      throw httpError(400, 'This classroom QR code is invalid, expired, already used, or belongs to another lecture.')
    }

    const updated = await Lecture.findOneAndUpdate({
      _id: lecture._id,
      teacherId,
      status: 'Delayed',
      lateAlertStatus: 'active',
      arrivalVerified: false,
      actualArrivalTime: null,
      actualStartTime: null,
      arrivalQrTokenId: consumedToken._id,
    }, {
      $set: {
        actualArrivalTime: currentTime,
        delayMinutes: minutesLate(lecture.scheduledStartTime, currentTime),
        arrivalVerified: true,
        lateAlertStatus: 'resolved',
      },
    }, { new: true })

    if (!updated) throw httpError(409, 'The lecture alert changed while the QR code was being verified. Request a new code.')

    const result = {
      lectureId: String(updated._id),
      actualArrivalTime: updated.actualArrivalTime,
      delayMinutes: updated.delayMinutes,
      arrivalVerified: updated.arrivalVerified,
      lateAlertStatus: updated.lateAlertStatus,
    }
    emitAlert(teacherUserId, 'late-alert:resolved', result)
    return { success: true, message: 'Arrival Verified Successfully', ...result }
  }

  async function startLecture({ lectureId, teacherId, teacherUserId }) {
    const currentTime = now()
    const lecture = await Lecture.findById(lectureId)
    if (!lecture) throw httpError(404, 'Lecture was not found.')
    if (String(lecture.teacherId) !== String(teacherId)) throw httpError(403, 'You are not assigned to this lecture.')
    if (lecture.actualStartTime || !['Scheduled', 'Delayed'].includes(lecture.status)) {
      throw httpError(409, 'This lecture cannot be started in its current state.')
    }
    if (!isSameCampusDay(lecture.scheduledStartTime, currentTime)) {
      throw httpError(409, 'This scheduled lecture has expired.')
    }

    if (currentTime.getTime() > new Date(lecture.scheduledStartTime).getTime() + gracePeriodMs && !lecture.arrivalVerified) {
      await activateDelay(lecture, currentTime)
      throw httpError(409, 'Scan the active classroom QR code to verify your arrival before starting this delayed lecture.')
    }

    const updated = await Lecture.findOneAndUpdate({
      _id: lecture._id,
      teacherId,
      actualStartTime: null,
      status: { $in: ['Scheduled', 'Delayed'] },
      ...(lecture.arrivalVerified ? {} : { lateAlertStatus: { $ne: 'active' } }),
    }, {
      $set: {
        status: 'Live',
        actualStartTime: currentTime,
        actualEndTime: null,
        ...(lecture.arrivalVerified ? { lateAlertStatus: 'resolved' } : { delayMinutes: 0 }),
      },
    }, { new: true })
    if (!updated) throw httpError(409, 'The lecture state changed. Refresh and try again.')
    if (lecture.lateAlertStatus === 'active') {
      emitAlert(teacherUserId, 'late-alert:resolved', { lectureId: String(updated._id), lateAlertStatus: 'resolved' })
    }
    return updated
  }

  async function endLecture({ lectureId, teacherId, teacherUserId }) {
    const updated = await Lecture.findOneAndUpdate({
      _id: lectureId,
      teacherId,
      status: 'Live',
      actualEndTime: null,
    }, { $set: { status: 'Completed', actualEndTime: now() } }, { new: true })
    if (!updated) throw httpError(409, 'Only the assigned teacher can end an active lecture.')
    emitAlert(teacherUserId, 'late-alert:resolved', { lectureId: String(updated._id), lateAlertStatus: 'resolved' })
    return updated
  }

  function startDelayMonitor(intervalMs) {
    let timer
    let stopped = false
    const tick = async () => {
      if (stopped) return
      try {
        await runDelayCheck()
      } catch {
        console.error('Late lecture monitor failed while checking scheduled lectures.')
      }
      if (!stopped) timer = setTimeout(tick, intervalMs)
    }
    timer = setTimeout(tick, 0)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }

  return {
    runDelayCheck,
    startDelayMonitor,
    createAttendanceQr,
    verifyStudentAttendance,
    createClassroomQr,
    listActiveAlerts,
    verifyTeacherArrival,
    startLecture,
    endLecture,
  }
}
