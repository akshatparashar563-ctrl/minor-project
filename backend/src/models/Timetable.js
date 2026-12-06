import mongoose from 'mongoose'

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const timetableSchema = new mongoose.Schema({
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true, index: true },
  subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
  dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
  startTime: { type: String, required: true, match: timePattern },
  endTime: {
    type: String,
    required: true,
    match: timePattern,
    validate: {
      validator(value) {
        return !this.startTime || value > this.startTime
      },
      message: 'endTime must be later than startTime.',
    },
  },
  classroom: { type: String, required: true, trim: true, maxlength: 120 },
  effectiveFrom: { type: Date, required: true },
  effectiveUntil: {
    type: Date,
    default: null,
    validate: {
      validator(value) {
        return !value || !this.effectiveFrom || value >= this.effectiveFrom
      },
      message: 'effectiveUntil must be on or after effectiveFrom.',
    },
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true })

timetableSchema.index({ teacherId: 1, dayOfWeek: 1, startTime: 1 })

export const Timetable = mongoose.model('Timetable', timetableSchema)
