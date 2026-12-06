import mongoose from 'mongoose'

const lectureSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true, maxlength: 180 },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true, index: true },
  scheduledStartTime: { type: Date, required: true, index: true },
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
