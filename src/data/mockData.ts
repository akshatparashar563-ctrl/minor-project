import type { AttendanceRecord, Lecture } from '../types'

const sampleNow = Date.now()

function dateOffset(offset: number) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function displayDate(offset: number) {
  return new Date(`${dateOffset(offset)}T12:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function timeOffset(minutes: number) {
  const date = new Date(sampleNow + minutes * 60_000)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function checkInOffset(minutes: number) {
  return new Date(sampleNow + minutes * 60_000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export const initialLectures: Lecture[] = [
  {
    id: 'lec-01',
    subject: 'Data Structures',
    code: 'CS-501',
    date: dateOffset(0),
    start: timeOffset(-20),
    end: timeOffset(40),
    room: 'Room 201',
    status: 'Live',
    attendees: 42,
  },
  {
    id: 'lec-02',
    subject: 'Web Technology',
    code: 'CS-504',
    date: dateOffset(0),
    start: timeOffset(90),
    end: timeOffset(150),
    room: 'Room 105',
    status: 'Upcoming',
    attendees: 0,
  },
  {
    id: 'lec-03',
    subject: 'Database Management',
    code: 'CS-503',
    date: dateOffset(1),
    start: '10:00',
    end: '11:00',
    room: 'Lab 302',
    status: 'Upcoming',
    attendees: 0,
  },
  {
    id: 'lec-04',
    subject: 'Operating Systems',
    code: 'CS-502',
    date: dateOffset(-1),
    start: '14:00',
    end: '15:00',
    room: 'Room 204',
    status: 'Completed',
    attendees: 38,
  },
  {
    id: 'lec-05',
    subject: 'Computer Networks',
    code: 'CS-505',
    date: dateOffset(2),
    start: '09:00',
    end: '10:00',
    room: 'Room 101',
    status: 'Upcoming',
    attendees: 0,
  },
]

export const initialAttendance: AttendanceRecord[] = [
  { id: 'att-01', name: 'Aarav Sharma', roll: 'CS23101', lecture: 'Data Structures', date: displayDate(0), checkIn: checkInOffset(-18), status: 'Present' },
  { id: 'att-02', name: 'Priya Patel', roll: 'CS23102', lecture: 'Data Structures', date: displayDate(0), checkIn: checkInOffset(-16), status: 'Present' },
  { id: 'att-03', name: 'Rohan Kumar', roll: 'CS23103', lecture: 'Data Structures', date: displayDate(0), checkIn: '—', status: 'Absent' },
  { id: 'att-04', name: 'Meera Singh', roll: 'CS23104', lecture: 'Data Structures', date: displayDate(0), checkIn: checkInOffset(-2), status: 'Late' },
  { id: 'att-05', name: 'Kabir Verma', roll: 'CS23105', lecture: 'Web Technology', date: displayDate(0), checkIn: checkInOffset(91), status: 'Present' },
  { id: 'att-06', name: 'Ananya Rao', roll: 'CS23106', lecture: 'Data Structures', date: displayDate(0), checkIn: checkInOffset(-14), status: 'Present' },
]

export const weeklyAttendance = [
  { day: 'Mon', rate: 78, previous: 68 },
  { day: 'Tue', rate: 86, previous: 74 },
  { day: 'Wed', rate: 72, previous: 80 },
  { day: 'Thu', rate: 91, previous: 77 },
  { day: 'Fri', rate: 84, previous: 71 },
  { day: 'Sat', rate: 94, previous: 82 },
  { day: 'Sun', rate: 88, previous: 76 },
]

export const demoStudents = [
  { id: 'std-01', name: 'Aarav Sharma', roll: 'CS23101', course: 'Data Structures', attendance: 94, status: 'On track' },
  { id: 'std-02', name: 'Priya Patel', roll: 'CS23102', course: 'Web Technology', attendance: 91, status: 'On track' },
  { id: 'std-03', name: 'Rohan Kumar', roll: 'CS23103', course: 'Data Structures', attendance: 68, status: 'Needs review' },
  { id: 'std-04', name: 'Meera Singh', roll: 'CS23104', course: 'Database Management', attendance: 72, status: 'Needs review' },
  { id: 'std-05', name: 'Kabir Verma', roll: 'CS23105', course: 'Web Technology', attendance: 88, status: 'On track' },
  { id: 'std-06', name: 'Ananya Rao', roll: 'CS23106', course: 'Data Structures', attendance: 96, status: 'On track' },
]

export const monthlyAttendance = [
  { month: 'Jul', attendance: 76 },
  { month: 'Aug', attendance: 82 },
  { month: 'Sep', attendance: 79 },
  { month: 'Oct', attendance: 87 },
  { month: 'Nov', attendance: 84 },
  { month: 'Dec', attendance: 91 },
]

export const demoAiInsights = [
  {
    id: 'insight-01',
    title: 'A small check-in could help',
    description: 'Rohan has missed several recent sessions in Data Structures. A personal follow-up may help identify what support he needs.',
    type: 'Student support',
    confidence: 'High signal',
    tone: 'rose',
  },
  {
    id: 'insight-02',
    title: 'Web Technology is trending upward',
    description: 'Sample check-ins show more students arriving on time over the last two weeks.',
    type: 'Class trend',
    confidence: 'Positive trend',
    tone: 'mint',
  },
  {
    id: 'insight-03',
    title: 'Consider a room change',
    description: 'The current classroom has a short turnaround before your next lecture. Review the timetable for conflicts.',
    type: 'Schedule note',
    confidence: 'Needs review',
    tone: 'amber',
  },
]
