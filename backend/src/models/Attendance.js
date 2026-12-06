import mongoose from 'mongoose'

const attendanceSchema = new mongoose.Schema({
  lectureId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lecture', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  status: { type: String, enum: ['present', 'late', 'absent'], required: true },
  checkedInAt: { type: Date, default: null },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true })

attendanceSchema.index({ lectureId: 1, studentId: 1 }, { unique: true })

export const Attendance = mongoose.model('Attendance', attendanceSchema)
