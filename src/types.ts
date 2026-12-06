export type LectureStatus = 'Live' | 'Upcoming' | 'Completed' | 'Delayed'

export type Lecture = {
  id: string
  subject: string
  code: string
  date: string
  start: string
  end: string
  room: string
  status: LectureStatus
  attendees: number
}

export type AttendanceStatus = 'Present' | 'Late' | 'Absent'

export type AttendanceRecord = {
  id: string
  name: string
  roll: string
  lecture: string
  date: string
  checkIn: string
  status: AttendanceStatus
}
