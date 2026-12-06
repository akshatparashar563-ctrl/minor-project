import mongoose from 'mongoose'

const teacherSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  employeeNumber: { type: String, trim: true, maxlength: 40 },
  department: { type: String, trim: true, maxlength: 120 },
}, { timestamps: true })

teacherSchema.index({ employeeNumber: 1 }, { unique: true, sparse: true })

export const Teacher = mongoose.model('Teacher', teacherSchema)
