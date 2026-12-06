import { Router } from 'express'
import { z } from 'zod'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { httpError } from '../utils/httpError.js'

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
const verifyTokenSchema = z.object({
  token: z.string().min(20).max(2048),
})

export function createLectureRouter({ models, authenticate, timingService }) {
  const { User, Teacher, Classroom, Lecture } = models
  const router = Router()
  const requireAdmin = authorizeRoles('admin')
  const requireTeacher = authorizeRoles('teacher')
  const requireStudent = authorizeRoles('student')

  async function getTeacherProfile(userId) {
    let teacher = await Teacher.findOne({ userId })
    if (!teacher) {
      try {
        teacher = await Teacher.create({ userId })
      } catch (error) {
        if (error?.code !== 11000) throw error
        teacher = await Teacher.findOne({ userId })
      }
    }
    if (!teacher) throw httpError(404, 'Teacher profile was not found.')
    return teacher
  }

  async function lectureResponse(lecture) {
    const [teacher, classroom] = await Promise.all([
      Teacher.findById(lecture.teacherId),
      Classroom.findById(lecture.classroomId),
    ])
    return {
      id: String(lecture._id),
      subject: lecture.subject,
      teacherId: teacher ? String(teacher.userId) : String(lecture.teacherUserId),
      classroomId: String(lecture.classroomId),
      classroomName: classroom?.name ?? lecture.classroom ?? 'Unknown classroom',
      scheduledStartTime: lecture.scheduledStartTime,
      actualArrivalTime: lecture.actualArrivalTime,
      actualStartTime: lecture.actualStartTime,
      actualEndTime: lecture.actualEndTime,
      delayMinutes: lecture.delayMinutes,
      lateAlertStatus: lecture.lateAlertStatus,
      arrivalVerified: lecture.arrivalVerified,
      status: lecture.status,
    }
  }

  router.use(authenticate)

  router.get('/classrooms', asyncHandler(async (_req, res) => {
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

  router.post('/classrooms', requireAdmin, asyncHandler(async (req, res) => {
    const input = createClassroomSchema.parse(req.body)
    const classroom = await Classroom.create({ name: input.name, code: input.code.toUpperCase() })
    res.status(201).json({
      success: true,
      classroom: { id: String(classroom._id), name: classroom.name, code: classroom.code },
    })
  }))

  router.get('/admin/teachers', requireAdmin, asyncHandler(async (_req, res) => {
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

  router.get('/lectures', asyncHandler(async (req, res) => {
    let filter = {}
    if (req.auth.role === 'teacher') {
      const teacher = await getTeacherProfile(req.auth.userId)
      filter = { teacherId: teacher._id }
    } else if (req.auth.role === 'student') {
      return res.json({ success: true, lectures: [] })
    }
    const lectures = await Lecture.find(filter)
    res.json({ success: true, lectures: await Promise.all(lectures.map(lectureResponse)) })
  }))

  router.post('/lectures', requireAdmin, asyncHandler(async (req, res) => {
    const input = createLectureSchema.parse(req.body)
    const teacherUser = await User.findById(input.teacherId)
    if (!teacherUser || teacherUser.role !== 'teacher') throw httpError(404, 'Assigned teacher was not found.')
    const [teacher, classroom] = await Promise.all([
      Teacher.findOne({ userId: teacherUser._id }),
      Classroom.findById(input.classroomId),
    ])
    if (!teacher) throw httpError(404, 'Assigned teacher profile was not found.')
    if (!classroom) throw httpError(404, 'Classroom was not found.')

    const lecture = await Lecture.create({
      subject: input.subject,
      teacherId: teacher._id,
      teacherUserId: teacherUser._id,
      classroom: classroom.name,
      classroomId: classroom._id,
      scheduledStartTime: new Date(input.scheduledStartTime),
    })
    res.status(201).json({ success: true, lecture: await lectureResponse(lecture) })
  }))

  router.post('/lectures/:lectureId/arrival-qr', requireAdmin, asyncHandler(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const input = qrIssueSchema.parse(req.body ?? {})
    const qr = await timingService.createClassroomQr({
      lectureId,
      issuedBy: req.auth.userId,
      expiresInSeconds: input.expiresInSeconds,
    })
    res.status(201).json({ success: true, ...qr })
  }))

  router.post('/lectures/:lectureId/attendance-qr', requireTeacher, asyncHandler(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const input = qrIssueSchema.parse(req.body ?? {})
    const teacher = await getTeacherProfile(req.auth.userId)
    const qr = await timingService.createAttendanceQr({
      lectureId,
      teacherId: teacher._id,
      teacherUserId: req.auth.userId,
      expiresInSeconds: input.expiresInSeconds,
    })
    res.status(201).json({ success: true, ...qr })
  }))

  router.post('/attendance/verify', requireStudent, asyncHandler(async (req, res) => {
    const { token } = verifyTokenSchema.parse(req.body)
    const result = await timingService.verifyStudentAttendance({
      studentUserId: req.auth.userId,
      token,
    })
    res.status(201).json(result)
  }))

  router.get('/teacher/late-alerts', requireTeacher, asyncHandler(async (req, res) => {
    const teacher = await getTeacherProfile(req.auth.userId)
    const alerts = await timingService.listActiveAlerts(teacher._id)
    res.json({ success: true, alerts })
  }))

  router.post('/teacher/late-alerts/:lectureId/verify-arrival', requireTeacher, asyncHandler(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const { token } = verifyTokenSchema.parse(req.body)
    const teacher = await getTeacherProfile(req.auth.userId)
    const result = await timingService.verifyTeacherArrival({
      lectureId,
      teacherId: teacher._id,
      teacherUserId: req.auth.userId,
      token,
    })
    res.json(result)
  }))

  router.post('/lectures/:lectureId/start', requireTeacher, asyncHandler(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const teacher = await getTeacherProfile(req.auth.userId)
    const lecture = await timingService.startLecture({
      lectureId,
      teacherId: teacher._id,
      teacherUserId: req.auth.userId,
    })
    res.json({
      success: true,
      lecture: { id: String(lecture._id), status: lecture.status, actualStartTime: lecture.actualStartTime },
    })
  }))

  router.post('/lectures/:lectureId/end', requireTeacher, asyncHandler(async (req, res) => {
    const lectureId = objectIdSchema.parse(req.params.lectureId)
    const teacher = await getTeacherProfile(req.auth.userId)
    const lecture = await timingService.endLecture({
      lectureId,
      teacherId: teacher._id,
      teacherUserId: req.auth.userId,
    })
    res.json({
      success: true,
      lecture: { id: String(lecture._id), status: lecture.status, actualEndTime: lecture.actualEndTime },
    })
  }))

  return router
}
