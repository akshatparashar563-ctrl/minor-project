import mongoose from 'mongoose'

const attendanceRecordSchema = new mongoose.Schema({
  lectureId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lecture', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true },
  checkedInAt: { type: Date, required: true },
}, { timestamps: true })

attendanceRecordSchema.index({ lectureId: 1, studentId: 1 }, { unique: true })

export const AttendanceRecord = mongoose.model('AttendanceRecord', attendanceRecordSchema)
