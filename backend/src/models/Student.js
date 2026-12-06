import mongoose from 'mongoose'

const studentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  studentNumber: { type: String, trim: true, maxlength: 40 },
  program: { type: String, trim: true, maxlength: 120 },
  yearOfStudy: { type: Number, min: 1, max: 10 },
}, { timestamps: true })

studentSchema.index({ studentNumber: 1 }, { unique: true, sparse: true })

export const Student = mongoose.model('Student', studentSchema)
