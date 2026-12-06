import { Router } from 'express'
import { z } from 'zod'
import { asyncRoute, httpError } from '../http.js'

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'A valid record ID is required.')
const scheduleSchema = z.string().trim().min(20).max(40)
  .refine((value) => Number.isFinite(Date.parse(value)) && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value), 'Use an ISO date and time with a timezone.')
const createClassroomSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(32),
})
const createLectureSchema = z.object({
  subject: z.string().trim().min(2).max(180),
  teacherId: objectIdSchema,
  classroomId: objectIdSchema,
  scheduledStartTime: scheduleSchema,
})
const qrIssueSchema = z.object({
  expiresInSeconds: z.number().int().min(30).max(300).optional(),
}).default({})
const verifyArrivalSchema = z.object({
  token: z.string().min(20).max(2048),
})
const verifyAttendanceSchema = z.object({
  token: z.string().min(20).max(2048),
})

export function createLectureRouter({ models, auth, timingService }) {
  const { User, Classroom, Lecture } = models
  const router = Router()
  router.use(auth.authenticate)

  router.get('/classrooms', asyncRoute(async (_req, res) => {
    const classrooms = await Classroom.find({})
    res.json({
      success: true,
      classrooms: classrooms.map((classroom) => ({
        id: String(classroom._id),
        name: classroom.name,
        code: classroom.code,
      })),
    })
  }))

  router.post('/classrooms', auth.requireRole('admin'), asyncRoute(async (req, res) => {
    const input = createClassroomSchema.parse(req.body)
    const classroom = await Classroom.create({ name: input.name, code: input.code.toUpperCase() })
    res.status(201).json({
      success: true,
      classroom: { id: String(classroom._id), name: classroom.name, code: classroom.code },
    })
  }))

  router.get('/admin/teachers', auth.requireRole('admin'), asyncRoute(async (_req, res) => {
    const teachers = await User.find({ role: 'teacher' })
    res.json({
      success: true,
      teachers: teachers.map((teacher) => ({
        id: String(teacher._id),
        name: teacher.name,
        email: teacher.email,
      })),
    })
  }))

  router.get('/lectures', asyncRoute(async (req, res) => {
    const filter = req.auth.role === 'admin' ? {} : { teacherId: req.auth.userId }
    const lectures = await Lecture.find(filter)
    const result = await Promise.all(lectures.map(async (lecture) => {
      const classroom = await Classroom.findById(lecture.classroomId)
      return {
        id: String(lecture._id),
        subject: lecture.subject,
        teacherId: String(lecture.teacherId),
        classroomId: String(lecture.classroomId),
        classroomName: classroom?.name ?? 'Unknown classroom',
        scheduledStartTime: lecture.scheduledStartTime,
        actualArrivalTime: lecture.actualArrivalTime,
        actualStartTime: lecture.actualStartTime,
        actualEndTime: lecture.actualEndTime,
        delayMinutes: lecture.delayMinutes,
        lateAlertStatus: lecture.lateAlertStatus,
        arrivalVerified: lecture.arrivalVerified,
        status: lecture.status,
      }
    }))
    res.json({ success: true, lectures: result })
  }))

  router.post('/lectures', auth.requireRole('admin'), asyncRoute(async (req, res) => {
    const input = createLectureSchema.parse(req.body)
    const teacher = await User.findById(input.teacherId)
    if (!teacher || teacher.role !== 'teacher') throw httpError(404, 'Assigned teacher was not found.')
    const classroom = await Classroom.findById(input.classroomId)
    if (!classroom) throw httpError(404, 'Classroom was not found.')

    const lecture = await Lecture.create({
      subject: input.subject,
      teacherId: teacher._id,
      classroomId: classroom._id,
      scheduledStartTime: new Date(input.scheduledStartTime),
    })
    res.status(201).json({
      success: true,
      lecture: {
        id: String(lecture._id),
        subject: lecture.subject,
        teacherId: String(lecture.teacherId),
        classroomId: String(lecture.classroomId),
        scheduledStartTime: lecture.scheduledStartTime,
        status: lecture.status,
      },
    })
  }))

  router.post('/lectures/:lectureId/arrival-qr', auth.requireRole('admin'), asyncRoute(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const input = qrIssueSchema.parse(req.body ?? {})
    const qr = await timingService.createClassroomQr({
      lectureId,
      issuedBy: req.auth.userId,
      expiresInSeconds: input.expiresInSeconds,
    })
    res.status(201).json({ success: true, ...qr })
  }))

  router.post('/lectures/:lectureId/attendance-qr', auth.requireRole('teacher'), asyncRoute(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const input = qrIssueSchema.parse(req.body ?? {})
    const qr = await timingService.createAttendanceQr({
      lectureId,
      teacherId: req.auth.userId,
      expiresInSeconds: input.expiresInSeconds,
    })
    res.status(201).json({ success: true, ...qr })
  }))

  router.post('/attendance/verify', auth.requireRole('student'), asyncRoute(async (req, res) => {
    const { token } = verifyAttendanceSchema.parse(req.body)
    const result = await timingService.verifyStudentAttendance({
      studentId: req.auth.userId,
      token,
    })
    res.status(201).json(result)
  }))

  router.get('/teacher/late-alerts', auth.requireRole('teacher'), asyncRoute(async (req, res) => {
    const alerts = await timingService.listActiveAlerts(req.auth.userId)
    res.json({ success: true, alerts })
  }))

  router.post('/teacher/late-alerts/:lectureId/verify-arrival', auth.requireRole('teacher'), asyncRoute(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const { token } = verifyArrivalSchema.parse(req.body)
    const result = await timingService.verifyTeacherArrival({
      lectureId,
      teacherId: req.auth.userId,
      token,
    })
    res.json(result)
  }))

  router.post('/lectures/:lectureId/start', auth.requireRole('teacher'), asyncRoute(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const lecture = await timingService.startLecture({ lectureId, teacherId: req.auth.userId })
    res.json({ success: true, lecture: { id: String(lecture._id), status: lecture.status, actualStartTime: lecture.actualStartTime } })
  }))

  router.post('/lectures/:lectureId/end', auth.requireRole('teacher'), asyncRoute(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const lecture = await timingService.endLecture({ lectureId, teacherId: req.auth.userId })
    res.json({ success: true, lecture: { id: String(lecture._id), status: lecture.status, actualEndTime: lecture.actualEndTime } })
  }))

  return router
}
