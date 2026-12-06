import { useState, type FormEvent } from 'react'
import { AlertTriangle, CalendarDays, Clock3 } from 'lucide-react'
import type { Lecture } from '../types'
import { Button, Modal } from './ui'

type CreateLectureModalProps = {
  open: boolean
  onClose: () => void
  onSave: (lecture: Omit<Lecture, 'id' | 'status' | 'attendees'>) => void
}

function localDateValue() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

export function CreateLectureModal({ open, onClose, onSave }: CreateLectureModalProps) {
  const [error, setError] = useState('')

  if (!open) return null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const date = String(formData.get('date'))
    const start = String(formData.get('start'))
    const end = String(formData.get('end'))
    if (new Date(`${date}T${end}`) <= new Date(`${date}T${start}`)) {
      setError('End time must be later than the start time.')
      return
    }
    onSave({
      subject: String(formData.get('subject')).trim(),
      code: String(formData.get('code')).trim(),
      date,
      start,
      end,
      room: String(formData.get('room')).trim(),
    })
  }

  return (
    <Modal open={open} title="Plan a lecture" eyebrow="LECTURE PLANNER" description="Add a class to your local preview schedule." onClose={onClose}>
        <form className="lecture-form" onSubmit={handleSubmit}>
          <label className="form-field form-wide">
            <span>Subject name</span>
            <input name="subject" required maxLength={80} placeholder="e.g. Data Structures" />
          </label>
          <label className="form-field">
            <span>Course code</span>
            <input name="code" required maxLength={20} placeholder="CS-501" />
          </label>
          <label className="form-field">
            <span>Classroom</span>
            <input name="room" required maxLength={40} placeholder="Room 201" />
          </label>
          <label className="form-field form-wide">
            <span>Date</span>
            <span className="input-with-icon"><CalendarDays size={16} /><input name="date" type="date" defaultValue={localDateValue()} required /></span>
          </label>
          <label className="form-field">
            <span>Start time</span>
            <span className="input-with-icon"><Clock3 size={16} /><input name="start" type="time" required /></span>
          </label>
          <label className="form-field">
            <span>End time</span>
            <span className="input-with-icon"><Clock3 size={16} /><input name="end" type="time" required /></span>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-notice"><AlertTriangle size={15} /> Preview only. This schedule won’t persist after refresh.</div>
          <div className="modal-actions">
            <Button type="button" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary">Add to schedule</Button>
          </div>
        </form>
    </Modal>
  )
}

