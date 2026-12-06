import mongoose from 'mongoose'

const lectureQrTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  lectureId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lecture', required: true, index: true },
  classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true, index: true },
  expiresAt: { type: Date, required: true, index: true },
  consumedAt: { type: Date, default: null },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

lectureQrTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const LectureQrToken = mongoose.model('LectureQrToken', lectureQrTokenSchema)
