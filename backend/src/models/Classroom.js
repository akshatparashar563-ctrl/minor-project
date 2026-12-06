import mongoose from 'mongoose'

const classroomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 2, maxlength: 32 },
}, { timestamps: true })

export const Classroom = mongoose.model('Classroom', classroomSchema)
