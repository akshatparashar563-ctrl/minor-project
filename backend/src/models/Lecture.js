import mongoose from 'mongoose'

const lectureSchema = new mongoose.Schema({
  timetableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Timetable', default: null, index: true },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true, index: true },
  teacherUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
  classroom: { type: String, required: true, trim: true, maxlength: 120 },
  classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', default: null, index: true },
  scheduledStartTime: { type: Date, required: true, index: true },
  scheduledEndTime: {
    type: Date,
    default: null,
    validate: {
      validator(value) {
        return !value || !this.scheduledStartTime || value > this.scheduledStartTime
      },
      message: 'scheduledEndTime must be after scheduledStartTime.',
    },
  },
  actualArrivalTime: { type: Date, default: null },
  actualStartTime: { type: Date, default: null },
  actualEndTime: { type: Date, default: null },
  delayMinutes: { type: Number, min: 0, default: 0 },
  lateAlertStatus: { type: String, enum: ['inactive', 'active', 'resolved'], default: 'inactive', index: true },
  arrivalVerified: { type: Boolean, default: false },
  arrivalQrTokenId: { type: mongoose.Schema.Types.ObjectId, ref: 'LectureQrToken', default: null },
  attendanceQrTokenId: { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceQrToken', default: null },
  status: { type: String, enum: ['Scheduled', 'Delayed', 'Live', 'Completed', 'Expired'], default: 'Scheduled', index: true },
}, { timestamps: true })

lectureSchema.index({ teacherId: 1, scheduledStartTime: 1, status: 1 })

export const Lecture = mongoose.model('Lecture', lectureSchema)
