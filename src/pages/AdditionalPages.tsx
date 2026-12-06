import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Building2,
  Camera,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileClock,
  GraduationCap,
  Lightbulb,
  MapPin,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  ScanLine,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
  Video,
  Wifi,
  CheckCircle2,
  LoaderCircle,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Link, useParams } from 'react-router-dom'
import { AttendanceTrendChart } from '../components/Charts'
import { useLateAlert } from '../components/lateAlertContext'
import { DataTable, FormInput, LoadingState, StatusBadge, type TableColumn } from '../components/ui'
import { demoAiInsights, demoStudents, initialAttendance, initialLectures, weeklyAttendance } from '../data/mockData'
import type { AttendanceRecord, Lecture } from '../types'
import type { UserRole } from '../components/AppShell'
import { StatsCard } from '../components/StatsCard'
import { Button } from '../components/ui'
import {
  createAttendanceQr,
  type IssuedAttendanceQr,
} from '../services/attendanceApi'
import {
  createArrivalQr,
  createBackendClassroom,
  createBackendLecture,
  getBackendClassrooms,
  getBackendLectures,
  getBackendTeachers,
  type BackendClassroom,
  type BackendLecture,
  type BackendTeacher,
  type IssuedClassroomQr,
} from '../services/lateAlertApi'
import { verifyAttendanceToken } from '../services/attendanceApi'

const CameraScanner = lazy(() => import('../components/CameraScanner').then((module) => ({ default: module.CameraScanner })))

function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  )
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function formatLongDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function getWeekStart(offset: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  const day = date.getDay()
  date.setDate(date.getDate() - ((day + 6) % 7) + offset * 7)
  return date
}

function asIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function StudentDashboardPage({ lectures }: { lectures: Lecture[] }) {
  const upcoming = lectures.filter((lecture) => lecture.status === 'Upcoming').slice(0, 3)
  const [verification, setVerification] = useState<{ state: 'pending' | 'success' | 'failure'; message: string } | null>(null)

  const handleAttendanceToken = async (token: string) => {
    setVerification({ state: 'pending', message: 'Checking the QR token with the attendance service…' })
    try {
      const result = await verifyAttendanceToken(token)
      setVerification({ state: result.success ? 'success' : 'failure', message: result.message })
    } catch (error) {
      setVerification({
        state: 'failure',
        message: error instanceof Error ? error.message : 'Attendance verification failed. The scan was not recorded.',
      })
    }
  }

  return (
    <div className="management-page">
      <div className="student-welcome-card">
        <div><span className="eyebrow">MONDAY, DECEMBER 6 · YOUR WEEK AT A GLANCE</span><h1>Good morning, Jamie.</h1><p>You’re finding your rhythm. Here’s what’s ahead in your classes.</p><div className="student-welcome-actions"><Link className="button button-primary" to="/timetable">Open my timetable <ArrowRight size={15} /></Link><Link className="student-quiet-link" to="/attendance/qr">Check in to a class <ScanLine size={15} /></Link></div></div>
        <div className="student-welcome-art"><div className="student-art-circle art-circle-one" /><div className="student-art-circle art-circle-two" />        <span className="student-art-icon"><GraduationCap size={29} /></span><span className="student-art-star">✦</span></div>
      </div>
      <section className="panel student-dashboard-scanner">
        <div className="panel-heading">
          <div><h2>Scan attendance QR</h2><p>Check in to a class with your device camera. Camera access starts only when you choose Start Camera.</p></div>
          <span className="secure-label"><ShieldCheck size={12} /> CAMERA ONLY</span>
        </div>
        <Suspense fallback={<LoadingState />}>
          <CameraScanner mode="scan" onToken={(token) => void handleAttendanceToken(token)} />
        </Suspense>
        {verification && (
          <div className={`verification-result verification-${verification.state}`} role={verification.state === 'failure' ? 'alert' : 'status'}>
            {verification.state === 'pending' ? <LoaderCircle size={16} className="loading-spin" /> : verification.state === 'success' ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
            <span>
              <strong>{verification.state === 'success' ? 'Attendance verified' : verification.state === 'pending' ? 'Verifying scan' : 'Attendance not recorded'}</strong>
              <small>{verification.message}</small>
            </span>
          </div>
        )}
      </section>
      <section className="stats-grid three-stats">
        <StatsCard label="Attendance this term" value="91%" note="You’re above the 75% target" icon={CheckCheck} tone="mint" trend="+3.2%" />
        <StatsCard label="Classes this week" value="12" note="2 classes remaining today" icon={CalendarDays} tone="violet" />
        <StatsCard label="Learning streak" value="8 days" note="Keep your momentum going" icon={Sparkles} tone="amber" trend="Personal best" />
      </section>
      <section className="dashboard-grid student-dashboard-grid">
        <article className="panel trend-panel">
          <div className="panel-heading"><div><h2>Your attendance journey</h2><p>A steady view of your check-ins this week</p></div><Link className="text-link" to="/lecture-history">View history <ArrowRight size={14} /></Link></div>
          <AttendanceTrendChart data={weeklyAttendance} height={220} />
          <div className="student-chart-note"><span className="student-goal"><i /> Personal goal: 85%</span><span>Sample progress · confirm with your institution</span></div>
        </article>
        <article className="panel today-panel">
          <div className="panel-heading"><div><h2>Next up</h2><p>Your next scheduled class</p></div><span className="next-up-live"><i /> IN 48 MIN</span></div>
          <div className="next-class-card"><span className="next-class-mark"><CalendarDays size={20} /></span><span className="next-class-copy"><strong>Web Technology</strong><small>CS-504 · Today, 11:30 AM</small></span><span className="attendance-pulse"><span /><span /><span /></span></div>
          <div className="next-class-meta"><span><MapPin size={14} /> Room 105</span><span><Clock3 size={14} /> 60 minutes</span></div>
          <Link className="button button-primary button-full" to="/timetable">See full timetable <ArrowRight size={15} /></Link>
        </article>
      </section>
      <section className="panel student-upcoming-panel">
        <div className="panel-heading"><div><h2>Coming up this week</h2><p>Keep your class plan close</p></div><Link className="text-link" to="/timetable">Full timetable <ArrowRight size={14} /></Link></div>
        <div className="student-lecture-list">
          {upcoming.map((lecture) => <div className="student-lecture-row" key={lecture.id}><span className="student-day-chip">{new Date(`${lecture.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}<strong>{new Date(`${lecture.date}T12:00:00`).getDate()}</strong></span><span className="student-lecture-info"><strong>{lecture.subject}</strong><small>{lecture.code} · {lecture.room}</small></span><span className="student-time">{formatTime(lecture.start)} – {formatTime(lecture.end)}</span><StatusBadge status={lecture.status} /><Link className="student-row-arrow" to="/timetable" aria-label={`View ${lecture.subject} on timetable`}><ChevronRight size={17} /></Link></div>)}
        </div>
      </section>
      <div className="student-support-note"><Lightbulb size={17} /><span><strong>A little consistency goes a long way.</strong> Your attendance insights are private to you and intended to help you stay on track.</span><Link to="/ai-assistant">Ask your assistant <ArrowRight size={14} /></Link></div>
    </div>
  )
}

export function AdminDashboardPage({ lectures, attendance }: { lectures: Lecture[]; attendance: AttendanceRecord[] }) {
  const onTrack = demoStudents.filter((student) => student.status === 'On track').length
  const needsReview = demoStudents.length - onTrack
  const columns: TableColumn<(typeof demoStudents)[number]>[] = [
    { key: 'name', header: 'STUDENT', render: (student) => <div className="student-cell"><span className="student-initial">{student.name.split(' ').map((part) => part[0]).join('')}</span><span><strong>{student.name}</strong><small>{student.roll}</small></span></div> },
    { key: 'course', header: 'COURSE', render: (student) => student.course },
    { key: 'attendance', header: 'ATTENDANCE', render: (student) => <strong className={student.attendance < 75 ? 'risk-number' : ''}>{student.attendance}%</strong> },
    { key: 'status', header: 'STATUS', render: (student) => <span className={`attendance-badge ${student.status === 'On track' ? 'attendance-present' : 'attendance-late'}`}><i />{student.status}</span> },
  ]
  return (
    <div className="management-page">
      <PageHeader eyebrow="CAMPUS OVERVIEW" title="Good morning, Samira." description="A clear view of today’s teaching activity across Northstar College." action={<Button variant="secondary" onClick={() => window.print()}><Download size={15} /> Export overview</Button>} />
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><ShieldCheck size={15} /></span><span><strong>Admin preview</strong> — metrics are illustrative and do not represent a live institution.</span></div>
      <section className="stats-grid">
        <StatsCard label="Active lectures" value={String(lectures.filter((lecture) => lecture.status === 'Live').length + 8)} note="Across 4 departments today" icon={Video} tone="violet" trend="Live now" />
        <StatsCard label="Campus attendance" value="88.4%" note={`${attendance.length} preview records today`} icon={UsersRound} tone="mint" trend="+2.8%" />
        <StatsCard label="Students on track" value={`${Math.round((onTrack / demoStudents.length) * 100)}%`} note={`${onTrack} of ${demoStudents.length} sample profiles`} icon={Check} tone="amber" />
        <StatsCard label="Needs attention" value={String(needsReview)} note="Sample students below target" icon={ArrowDownRight} tone="rose" />
      </section>
      <section className="dashboard-grid admin-chart-grid">
        <article className="panel trend-panel"><div className="panel-heading"><div><h2>Campus attendance trend</h2><p>Weekly average across the sample departments</p></div><span className="chart-summary"><ArrowUpRight size={14} /> +2.8% this week</span></div><AttendanceTrendChart data={weeklyAttendance} height={225} mode="bar" /></article>
        <article className="panel admin-department-panel"><div className="panel-heading"><div><h2>Department pulse</h2><p>Attendance by department</p></div><button className="icon-button panel-more" aria-label="Department chart options"><MoreHorizontal size={18} /></button></div>{[{ name: 'Computer Science', value: 92, tone: 'fill-1' }, { name: 'Mathematics', value: 87, tone: 'fill-0' }, { name: 'Physics', value: 81, tone: 'fill-2' }, { name: 'Humanities', value: 78, tone: 'fill-3' }].map((dept) => <div className="subject-bar-row" key={dept.name}><div className="subject-bar-label"><span>{dept.name}</span><strong>{dept.value}%</strong></div><div className="subject-bar-track"><span className={`subject-bar-fill ${dept.tone}`} style={{ width: `${dept.value}%` }} /></div></div>)}<p className="chart-note"><i /> Sample-only department rollup</p></article>
      </section>
      <section className="panel management-panel admin-students-panel">
        <div className="panel-heading management-panel-heading"><div><h2>Student support watchlist</h2><p>Sample records below the 75% attendance threshold</p></div><Link className="text-link" to="/attendance">Open attendance management <ArrowRight size={14} /></Link></div>
        <DataTable columns={columns} rows={demoStudents.filter((student) => student.attendance < 75)} emptyMessage="No students are below the sample threshold." />
      </section>
    </div>
  )
}

export function TimetablePage({ lectures = initialLectures }: { lectures?: Lecture[] }) {
  const [weekOffset, setWeekOffset] = useState(0)
  const weekStart = getWeekStart(weekOffset)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart)
    date.setDate(date.getDate() + index)
    return date
  })
  const endDate = days[6]
  const formatRange = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return (
    <div className="management-page">
      <PageHeader eyebrow="YOUR WEEK, AT A GLANCE" title="Timetable" description="A clear plan for the week ahead, across your classrooms." action={<Link className="button button-primary" to="/lectures"><CalendarDays size={15} /> Manage lectures</Link>} />
      <section className="panel timetable-panel">
        <div className="timetable-toolbar">
          <div className="week-controls"><button className="icon-button" aria-label="Previous week" onClick={() => setWeekOffset((offset) => offset - 1)}><ChevronLeft size={18} /></button><strong>{formatRange(weekStart)} – {formatRange(endDate)}, {endDate.getFullYear()}</strong><button className="icon-button" aria-label="Next week" onClick={() => setWeekOffset((offset) => offset + 1)}><ChevronRight size={18} /></button><button className="today-button" onClick={() => setWeekOffset(0)}>Today</button></div>
          <div className="timetable-legend"><span><i className="legend-dot violet-dot" /> Lecture</span><span><i className="legend-dot pale-dot" /> No class</span></div>
        </div>
        <div className="timetable-grid">
          <div className="time-column"><div className="timetable-day-heading">TIME</div>{['09 AM', '10 AM', '11 AM', '12 PM', '01 PM', '02 PM', '03 PM'].map((time) => <div className="time-slot" key={time}>{time}</div>)}</div>
          {days.map((day) => {
            const isoDay = asIsoDate(day)
            const dayLectures = lectures.filter((lecture) => lecture.date === isoDay)
            return <div className={`timetable-day ${asIsoDate(new Date()) === isoDay ? 'timetable-today' : ''}`} key={isoDay}>
              <div className="timetable-day-heading"><span>{day.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</span><strong>{day.getDate()}</strong></div>
              <div className="timetable-day-body">
                {['09 AM', '10 AM', '11 AM', '12 PM', '01 PM', '02 PM', '03 PM'].map((time) => <div className="time-grid-line" key={time} />)}
                {dayLectures.map((lecture, index) => <Link className={`timetable-event event-${index % 3}`} to="/live-lecture" key={lecture.id} title={`${lecture.subject} · ${lecture.room}`}><strong>{lecture.subject}</strong><span>{formatTime(lecture.start)}–{formatTime(lecture.end)}</span><small>{lecture.room}</small></Link>)}
                {dayLectures.length === 0 && <span className="no-classes-label">No classes</span>}
              </div>
            </div>
          })}
        </div>
        <div className="timetable-footnote"><span><i /> Preview schedule</span> Lecture events are illustrative and do not sync with a calendar.</div>
      </section>
    </div>
  )
}

export function LiveLecturePage({ lectures = initialLectures, onQr }: { lectures?: Lecture[]; onQr: (lecture: Lecture) => void }) {
  const activeLecture = lectures.find((lecture) => lecture.status === 'Live') ?? lectures[0]
  const [isPaused, setIsPaused] = useState(false)
  const [ended, setEnded] = useState(false)
  const [cameraPreviewOpen, setCameraPreviewOpen] = useState(false)
  return (
    <div className="management-page">
      <PageHeader eyebrow="CLASSROOM CONTROL" title="Live lecture" description="Keep an eye on the session while you focus on teaching." action={<span className={`session-status ${ended ? 'session-ended' : 'session-live'}`}><i />{ended ? 'SESSION ENDED' : isPaused ? 'PAUSED' : 'LIVE SESSION'}</span>} />
      <div className="live-layout">
        <div className="live-main-column">
          <article className="live-session-card">
            <div className="live-session-top"><div><span className="eyebrow">CURRENT SESSION · {activeLecture.code}</span><h2>{activeLecture.subject}</h2><p>{activeLecture.room} <span>·</span> Today, {formatTime(activeLecture.start)} – {formatTime(activeLecture.end)}</p></div><span className="live-time-pill"><span /> {isPaused ? 'PAUSED' : ended ? 'ENDED' : 'IN PROGRESS'}</span></div>
            <div className="live-session-visual"><div className="live-orbit live-orbit-a" /><div className="live-orbit live-orbit-b" /><div className="live-orbit live-orbit-c" /><div className="live-classroom-icon"><Video size={28} /></div><div className="live-visual-copy"><span>LECTURE IN SESSION</span><strong>{isPaused ? 'Session paused' : ended ? 'Session complete' : 'Your classroom is connected'}</strong><small>Preview mode · no live classroom feed</small></div><div className="connection-pills"><span><Wifi size={13} /> Connected</span><span><Mic size={13} /> Audio ready</span></div></div>
            <div className="live-stats"><div><span>TIME ELAPSED</span><strong>{ended ? '00:00:00' : isPaused ? '00:31:42' : '00:31:42'}</strong></div><div><span>CHECKED IN</span><strong>{initialAttendance.filter((record) => record.status !== 'Absent').length}<small> / 48 students</small></strong></div><div><span>ON TIME</span><strong>84%</strong></div></div>
            <div className="live-controls"><div className="live-control-primary"><Button variant="secondary" onClick={() => onQr(activeLecture)}><QrCode size={16} /> Generate attendance QR</Button><Link className="button button-primary" to="/attendance/qr"><Camera size={16} /> Start Camera &amp; Scan</Link></div><div><Button variant="secondary" onClick={() => setIsPaused((paused) => !paused)} disabled={ended}>{isPaused ? <Play size={15} /> : <Pause size={15} />}{isPaused ? 'Resume' : 'Pause'}</Button><Button variant={ended ? 'secondary' : 'dark'} onClick={() => setEnded(true)} disabled={ended}><Check size={15} />{ended ? 'Ended' : 'End lecture'}</Button></div></div>
            <div className="live-demo-warning"><ShieldCheck size={16} /> Controls are local preview interactions. Actual session times and check-ins will be written by the backend.</div>
          </article>
          <article className="panel teacher-camera-panel">
            <div className="panel-heading"><div><h2>Optional camera preview</h2><p>Preview an available camera. Video stays on this device.</p></div><span className="preview-chip">TEACHER TOOL</span></div>
            {!cameraPreviewOpen ? <Button variant="secondary" onClick={() => setCameraPreviewOpen(true)}><Camera size={15} /> Open camera preview</Button> : <Suspense fallback={<LoadingState />}><CameraScanner mode="preview" /></Suspense>}
          </article>
        </div>
        <aside className="live-side-column">
          <article className="panel live-attendance-panel"><div className="panel-heading"><div><h2>Live attendance</h2><p>Latest preview check-ins</p></div><Link className="text-link" to="/attendance">View all <ArrowRight size={13} /></Link></div>{initialAttendance.slice(0, 4).map((record) => <div className="live-attendee" key={record.id}><span className={`student-initial student-${record.status.toLowerCase()}`}>{record.name.split(' ').map((part) => part[0]).join('')}</span><span><strong>{record.name}</strong><small>{record.roll}</small></span><span className="live-attendee-time">{record.checkIn}</span></div>)}</article>
          <article className="live-tips-card"><span className="feature-icon feature-violet"><Lightbulb size={17} /></span><h3>Teaching tip</h3><p>Keep the check-in QR visible for the first few minutes so everyone has time to arrive.</p><span className="preview-chip">SAMPLE TIP</span></article>
        </aside>
      </div>
    </div>
  )
}

function defaultScheduleInput() {
  const date = new Date(Date.now() + 30 * 60_000)
  date.setSeconds(0, 0)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`
}

export function ClassroomQrPage() {
  const { lectureId: routeLectureId } = useParams()
  const [lectures, setLectures] = useState<BackendLecture[]>([])
  const [classrooms, setClassrooms] = useState<BackendClassroom[]>([])
  const [teachers, setTeachers] = useState<BackendTeacher[]>([])
  const [selectedLectureId, setSelectedLectureId] = useState(routeLectureId ?? '')
  const [issuedQr, setIssuedQr] = useState<IssuedClassroomQr | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [issuing, setIssuing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [classroomName, setClassroomName] = useState('')
  const [classroomCode, setClassroomCode] = useState('')
  const [subject, setSubject] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [classroomId, setClassroomId] = useState('')
  const [scheduledStartTime, setScheduledStartTime] = useState(defaultScheduleInput)
  const issuingRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      getBackendLectures(),
      getBackendClassrooms(),
      getBackendTeachers(),
    ]).then(([lectureResult, classroomResult, teacherResult]) => {
      if (cancelled) return
      setLectures(lectureResult.lectures)
      setClassrooms(classroomResult.classrooms)
      setTeachers(teacherResult.teachers)
      setClassroomId((current) => current || classroomResult.classrooms[0]?.id || '')
      setTeacherId((current) => current || teacherResult.teachers[0]?.id || '')
    }).catch((requestError: unknown) => {
      if (!cancelled) setError(requestError instanceof Error ? requestError.message : 'Could not load classroom data.')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  const activeLectureId = selectedLectureId || routeLectureId || lectures[0]?.id || ''

  const issueQr = useCallback(async () => {
    if (!activeLectureId || issuingRef.current) return
    issuingRef.current = true
    setIssuing(true)
    setError('')
    try {
      const result = await createArrivalQr(activeLectureId)
      setIssuedQr(result)
    } catch (requestError) {
      setIssuedQr(null)
      setError(requestError instanceof Error ? requestError.message : 'Could not generate the classroom QR code.')
    } finally {
      issuingRef.current = false
      setIssuing(false)
    }
  }, [activeLectureId])

  useEffect(() => {
    if (!issuedQr) return
    const expiresAt = new Date(issuedQr.expiresAt).getTime()
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      setRemainingSeconds(seconds)
      if (seconds <= 10 && !issuingRef.current) void issueQr()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [issueQr, issuedQr])

  async function handleCreateClassroom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      const result = await createBackendClassroom({ name: classroomName, code: classroomCode })
      setClassroomName('')
      setClassroomCode('')
      setClassrooms((current) => [...current, result.classroom])
      setClassroomId(result.classroom.id)
      setNotice('Classroom added.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create the classroom.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreateLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      const result = await createBackendLecture({
        subject,
        teacherId,
        classroomId,
        scheduledStartTime: new Date(scheduledStartTime).toISOString(),
      })
      setLectures((current) => [result.lecture, ...current])
      setSelectedLectureId(result.lecture.id)
      setIssuedQr(null)
      setSubject('')
      setNotice('Lecture scheduled.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not schedule the lecture.')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedLecture = lectures.find((lecture) => lecture.id === activeLectureId)

  return (
    <div className="management-page">
      <PageHeader eyebrow="CLASSROOM ARRIVAL" title="Classroom QR display" description="Create a short-lived classroom code for the assigned teacher to scan after a late alert." />
      <div className="ai-disclaimer"><ShieldCheck size={16} /><span>QR tokens are created and verified by the backend, expire quickly, and can be used once. Keep this display in the assigned classroom.</span></div>
      {error && <div className="camera-error" role="alert"><ShieldAlert size={16} /><span>{error}</span></div>}
      {notice && <div className="preview-banner compact-banner" role="status"><span className="preview-banner-icon"><CheckCircle2 size={15} /></span><span>{notice}</span></div>}
      <section className="panel classroom-qr-panel">
        <div className="panel-heading"><div><h2>Arrival check-in code</h2><p>Select the scheduled lecture to display its room-bound QR.</p></div><span className="secure-label"><ShieldCheck size={13} /> BACKEND VERIFIED</span></div>
        {loading ? <LoadingState label="Loading scheduled lectures…" /> : (
          <div className="classroom-qr-content">
            <div className="classroom-qr-controls">
              <label className="form-field"><span>Scheduled lecture</span><select value={activeLectureId} onChange={(event) => { setSelectedLectureId(event.target.value); setIssuedQr(null) }}><option value="">Select a lecture</option>{lectures.map((lecture) => <option value={lecture.id} key={lecture.id}>{lecture.subject} · {lecture.classroomName} · {new Date(lecture.scheduledStartTime).toLocaleString()}</option>)}</select></label>
              {selectedLecture && <div className="classroom-qr-summary"><strong>{selectedLecture.subject}</strong><span>{selectedLecture.classroomName} · {new Date(selectedLecture.scheduledStartTime).toLocaleString()}</span><StatusBadge status={selectedLecture.status} /></div>}
              <Button variant="primary" disabled={!activeLectureId || issuing} onClick={() => void issueQr()}><RefreshCw size={15} />{issuing ? 'Generating…' : issuedQr ? 'Refresh QR code' : 'Generate classroom QR'}</Button>
              <p className="camera-privacy-note"><ShieldAlert size={14} /> QR codes expire automatically and are invalidated when replaced.</p>
            </div>
            <div className="classroom-qr-display">
              {issuedQr ? <><div className="classroom-qr-image"><QRCodeSVG value={issuedQr.qrPayload} size={220} level="M" includeMargin /></div><strong>{issuedQr.lecture.subject}</strong><span>Expires in {remainingSeconds}s · refreshes automatically</span></> : <div className="classroom-qr-empty"><QrCode size={34} /><strong>QR code not generated</strong><small>Choose a lecture, then generate its temporary classroom code.</small></div>}
            </div>
          </div>
        )}
      </section>
      <div className="classroom-admin-forms">
        <section className="panel classroom-admin-form">
          <div className="panel-heading"><div><h2>Schedule a lecture</h2><p>Assign a teacher, room, and server-recognized start time.</p></div></div>
          <form className="auth-form" onSubmit={(event) => void handleCreateLecture(event)}>
            <FormInput label="Lecture subject" value={subject} onChange={(event) => setSubject(event.target.value)} required minLength={2} maxLength={180} />
            <label className="form-field"><span>Assigned teacher</span><select value={teacherId} onChange={(event) => setTeacherId(event.target.value)} required><option value="">Select a teacher</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name} · {teacher.email}</option>)}</select></label>
            <label className="form-field"><span>Classroom</span><select value={classroomId} onChange={(event) => setClassroomId(event.target.value)} required><option value="">Select a classroom</option>{classrooms.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name} · {classroom.code}</option>)}</select></label>
            <FormInput label="Scheduled start" type="datetime-local" value={scheduledStartTime} onChange={(event) => setScheduledStartTime(event.target.value)} required />
            <Button type="submit" variant="primary" disabled={submitting || !teachers.length || !classrooms.length}><CalendarDays size={15} /> Schedule lecture</Button>
          </form>
        </section>
        <section className="panel classroom-admin-form">
          <div className="panel-heading"><div><h2>Add a classroom</h2><p>Classroom codes bind arrival QR tokens to a physical room.</p></div><Building2 size={18} /></div>
          <form className="auth-form" onSubmit={(event) => void handleCreateClassroom(event)}>
            <FormInput label="Classroom name" value={classroomName} onChange={(event) => setClassroomName(event.target.value)} required minLength={2} maxLength={120} />
            <FormInput label="Room code" value={classroomCode} onChange={(event) => setClassroomCode(event.target.value)} required minLength={2} maxLength={32} />
            <Button type="submit" variant="secondary" disabled={submitting}><Building2 size={15} /> Add classroom</Button>
          </form>
        </section>
      </div>
    </div>
  )
}

export function TeacherAttendanceQrPage() {
  const [lectures, setLectures] = useState<BackendLecture[]>([])
  const [selectedLectureId, setSelectedLectureId] = useState('')
  const [issuedQr, setIssuedQr] = useState<IssuedAttendanceQr | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [loading, setLoading] = useState(true)
  const [issuing, setIssuing] = useState(false)
  const [error, setError] = useState('')
  const issuingRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    void getBackendLectures().then((result) => {
      if (cancelled) return
      const eligibleLectures = result.lectures.filter((lecture) => ['Scheduled', 'Delayed', 'Live'].includes(lecture.status))
      setLectures(eligibleLectures)
      setSelectedLectureId(eligibleLectures.find((lecture) => lecture.status === 'Live')?.id ?? eligibleLectures[0]?.id ?? '')
    }).catch((requestError: unknown) => {
      if (!cancelled) setError(requestError instanceof Error ? requestError.message : 'Could not load your scheduled lectures.')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  const selectedLecture = lectures.find((lecture) => lecture.id === selectedLectureId)
  const issueQr = useCallback(async () => {
    if (!selectedLectureId || issuingRef.current) return
    issuingRef.current = true
    setIssuing(true)
    setError('')
    try {
      const result = await createAttendanceQr(selectedLectureId)
      setIssuedQr(result)
      setRemainingSeconds(Math.max(0, Math.ceil((new Date(result.expiresAt).getTime() - Date.now()) / 1000)))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not generate the attendance QR code.')
    } finally {
      issuingRef.current = false
      setIssuing(false)
    }
  }, [selectedLectureId])

  useEffect(() => {
    if (!issuedQr) return
    const expiresAt = new Date(issuedQr.expiresAt).getTime()
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      setRemainingSeconds(seconds)
      if (seconds <= 10 && !issuingRef.current) void issueQr()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [issueQr, issuedQr])

  return (
    <div className="management-page">
      <PageHeader
        eyebrow="STUDENT ATTENDANCE"
        title="Generate attendance QR"
        description="Display a short-lived check-in code for students in your assigned lecture."
        action={<Link className="text-link" to="/live-lecture"><ArrowLeft size={14} /> Back to live lecture</Link>}
      />
      <div className="ai-disclaimer"><ShieldCheck size={16} /><span>Students scan this code with their signed-in accounts. The server verifies the lecture, expires the code, and rejects duplicate check-ins. Each scan is timestamped by the server.</span></div>
      {error && <div className="camera-error" role="alert"><ShieldAlert size={16} /><span>{error}</span></div>}
      <section className="panel classroom-qr-panel">
        <div className="panel-heading"><div><h2>Attendance check-in code</h2><p>Select one of your assigned lectures and generate its QR code.</p></div><span className="secure-label"><ShieldCheck size={13} /> BACKEND VERIFIED</span></div>
        {loading ? <LoadingState label="Loading your scheduled lectures…" /> : lectures.length === 0 ? (
          <div className="late-alert-empty-state"><CalendarDays size={25} /><strong>No assigned lectures available</strong><small>Ask your administrator to assign you a lecture scheduled for today.</small></div>
        ) : (
          <div className="classroom-qr-content">
            <div className="classroom-qr-controls">
              <label className="form-field"><span>Scheduled lecture</span><select value={selectedLectureId} onChange={(event) => { setSelectedLectureId(event.target.value); setIssuedQr(null); setRemainingSeconds(0) }}>{lectures.map((lecture) => <option value={lecture.id} key={lecture.id}>{lecture.subject} · {lecture.classroomName} · {new Date(lecture.scheduledStartTime).toLocaleString()}</option>)}</select></label>
              {selectedLecture && <div className="classroom-qr-summary"><strong>{selectedLecture.subject}</strong><span>{selectedLecture.classroomName} · {new Date(selectedLecture.scheduledStartTime).toLocaleString()}</span><StatusBadge status={selectedLecture.status} /></div>}
              <Button variant="primary" disabled={!selectedLectureId || issuing} onClick={() => void issueQr()}><QrCode size={15} />{issuing ? 'Generating…' : issuedQr ? 'Refresh QR code' : 'Generate attendance QR'}</Button>
              <p className="camera-privacy-note"><ShieldAlert size={14} /> QR codes expire automatically; generating a new one invalidates the old code.</p>
            </div>
            <div className="classroom-qr-display">
              {issuedQr ? <><div className="classroom-qr-image"><QRCodeSVG value={issuedQr.qrPayload} size={220} level="M" includeMargin /></div><strong>{issuedQr.lecture.subject}</strong><span>Expires in {remainingSeconds}s · refreshes automatically</span></> : <div className="classroom-qr-empty"><QrCode size={34} /><strong>QR code not generated</strong><small>Choose a lecture, then select Generate attendance QR.</small></div>}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export function QrAttendancePage() {
  const [verification, setVerification] = useState<{ state: 'idle' | 'pending' | 'success' | 'failure'; message: string }>({ state: 'idle', message: '' })
  const [selectedAlertId, setSelectedAlertId] = useState('')
  const { role, alerts, serviceError, verifyArrival } = useLateAlert()
  const isTeacher = role === 'teacher'
  const selectedAlert = alerts.find((alert) => alert.lectureId === selectedAlertId) ?? alerts[0]

  async function handleToken(token: string) {
    if (isTeacher) {
      if (!selectedAlert) return
      setVerification({ state: 'pending', message: 'Checking teacher assignment, classroom, lecture date, and one-time QR validity…' })
      try {
        const message = await verifyArrival(selectedAlert.lectureId, token)
        setVerification({ state: 'success', message })
      } catch (error) {
        setVerification({
          state: 'failure',
          message: error instanceof Error ? error.message : 'Arrival verification failed. The alert remains active.',
        })
      }
      return
    }

    setVerification({ state: 'pending', message: 'Checking the QR token with the attendance service…' })
    try {
      const result = await verifyAttendanceToken(token)
      setVerification({ state: result.success ? 'success' : 'failure', message: result.message })
    } catch (error) {
      setVerification({
        state: 'failure',
        message: error instanceof Error ? error.message : 'Attendance verification failed. The scan was not recorded.',
      })
    }
  }

  return (
    <div className="management-page qr-attendance-page">
      <PageHeader
        eyebrow={isTeacher ? 'TEACHER ARRIVAL VERIFICATION' : 'STUDENT CHECK-IN'}
        title={isTeacher ? 'Verify your classroom arrival' : 'Check in to your lecture'}
        description={isTeacher ? 'Scan the active classroom QR code to verify your arrival and clear a late alert.' : 'Scan the QR code your teacher displays in the classroom.'}
        action={isTeacher
          ? <Link className="text-link" to="/teacher/attendance-qr"><QrCode size={14} /> Generate student attendance QR</Link>
          : <Link className="text-link" to="/timetable"><ArrowLeft size={14} /> Back to timetable</Link>}
      />
      {isTeacher && serviceError && <div className="camera-error" role="status"><ShieldAlert size={16} /><span>{serviceError}</span></div>}
      <div className="qr-attendance-layout">
        <section className="panel scan-panel">
          <div className="scan-panel-heading"><span className="scan-panel-icon"><ScanLine size={20} /></span><span><strong>{isTeacher ? 'Late-arrival QR scanner' : 'Classroom QR scanner'}</strong><small>{isTeacher ? 'Only a valid code for your assigned lecture and room can clear the alert.' : 'Position the active lecture code inside the frame.'}</small></span><span className="secure-label"><ShieldCheck size={13} /> SECURE CHECK-IN</span></div>
          {isTeacher && alerts.length > 1 && <label className="form-field alert-lecture-select"><span>Choose the lecture to verify</span><select value={selectedAlert?.lectureId ?? ''} onChange={(event) => { setSelectedAlertId(event.target.value); setVerification({ state: 'idle', message: '' }) }}>{alerts.map((alert) => <option value={alert.lectureId} key={alert.lectureId}>{alert.subject} · {alert.classroomName}</option>)}</select></label>}
          {isTeacher && !alerts.length ? (
            <div className="late-alert-empty-state">
              <ShieldCheck size={25} />
              <strong>{serviceError ? 'Alert status unavailable' : 'No active late alerts'}</strong>
              <small>{serviceError ? 'Reconnect to the backend to restore your active alert state.' : 'Lecture IQ continues monitoring your scheduled lectures. A late alert will appear here after the 10-minute grace period.'}</small>
            </div>
          ) : <Suspense fallback={<LoadingState />}><CameraScanner mode="scan" onToken={(token) => void handleToken(token)} /></Suspense>}
          {verification.state !== 'idle' && <div className={`verification-result verification-${verification.state}`} role={verification.state === 'failure' ? 'alert' : 'status'}>{verification.state === 'pending' ? <LoaderCircle size={16} className="loading-spin" /> : verification.state === 'success' ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}<span><strong>{verification.state === 'success' ? isTeacher ? 'Arrival Verified Successfully' : 'Attendance verified' : verification.state === 'pending' ? 'Verifying scan' : isTeacher ? 'Arrival not verified · alert continues' : 'Attendance not recorded'}</strong><small>{verification.message}</small></span></div>}
        </section>
        <aside className="qr-instructions">
          <article className="panel instruction-panel"><span className="eyebrow">{isTeacher ? 'LATE ARRIVAL' : 'HOW IT WORKS'}</span><h2>{isTeacher ? 'Clear your alert securely' : 'Three quick steps'}</h2><div className="instruction-step"><span>01</span><div><strong>{isTeacher ? 'Open the correct classroom' : 'Be in your classroom'}</strong><small>{isTeacher ? 'The QR must match your assigned lecture room.' : 'Check that the room matches your timetable.'}</small></div></div><div className="instruction-step"><span>02</span><div><strong>Scan the displayed QR</strong><small>Camera scanning only. Tokens expire quickly and cannot be reused.</small></div></div><div className="instruction-step"><span>03</span><div><strong>{isTeacher ? 'Wait for server verification' : 'Confirm your check-in'}</strong><small>{isTeacher ? 'Only a verified response records arrival and stops the alert.' : 'One check-in per student, per lecture.'}</small></div></div></article>
          <article className="qr-expiry-card"><Clock3 size={17} /><span><strong>{isTeacher ? 'Beep needs an open app' : 'Short-lived by design'}</strong><small>{isTeacher ? 'Mobile browsers may suspend sound in the background. Keep Lecture IQ open and enable sound after an alert.' : 'QR sessions expire automatically to prevent reuse.'}</small></span></article>
        </aside>
      </div>
    </div>
  )
}

export function LectureHistoryPage({ search = '' }: { search?: string }) {
  const history = useMemo(() => initialLectures.filter((lecture) => lecture.status === 'Completed').map((lecture) => ({
    ...lecture,
    attendanceRate: lecture.attendees ? Math.round((lecture.attendees / 48) * 100) : 0,
  })), [])
  const filtered = history.filter((lecture) => `${lecture.subject} ${lecture.code}`.toLowerCase().includes(search.toLowerCase()))
  const columns: TableColumn<(typeof history)[number]>[] = [
    { key: 'date', header: 'DATE', render: (lecture) => formatLongDate(lecture.date) },
    { key: 'lecture', header: 'LECTURE', render: (lecture) => <div className="subject-cell"><span className="subject-icon"><FileClock size={16} /></span><span><strong>{lecture.subject}</strong><small>{lecture.code}</small></span></div> },
    { key: 'time', header: 'TIME', render: (lecture) => `${formatTime(lecture.start)} – ${formatTime(lecture.end)}` },
    { key: 'room', header: 'ROOM', render: (lecture) => lecture.room },
    { key: 'attendance', header: 'ATTENDANCE', render: (lecture) => <strong>{lecture.attendanceRate}%</strong> },
    { key: 'status', header: 'STATUS', render: (lecture) => <StatusBadge status={lecture.status} /> },
  ]
  return (
    <div className="management-page">
      <PageHeader eyebrow="SESSION ARCHIVE" title="Lecture history" description="Review completed sessions and revisit your classroom records." action={<Button variant="secondary" onClick={() => window.print()}><Download size={15} /> Export history</Button>} />
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><FileClock size={15} /></span><span><strong>Preview archive</strong> — session history is based on the included sample schedule.</span></div>
      <section className="stats-grid three-stats"><StatsCard label="Sessions completed" value={String(history.length).padStart(2, '0')} note="In this sample archive" icon={Check} tone="mint" /><StatsCard label="Avg. attendance" value="86%" note="Across sample sessions" icon={UsersRound} tone="violet" /><StatsCard label="Teaching hours" value="24.5" note="This semester · illustrative" icon={Clock3} tone="amber" /></section>
      <section className="panel management-panel"><div className="panel-heading management-panel-heading"><div><h2>Completed sessions</h2><p>{filtered.length} sessions in this preview</p></div><span className="history-range"><CalendarDays size={14} /> Current term</span></div><DataTable columns={columns} rows={filtered} emptyMessage="No completed lectures match your search." /></section>
    </div>
  )
}

export function AiInsightsPage({ onToast }: { onToast: (message: string) => void }) {
  const [filter, setFilter] = useState('All insights')
  const filteredInsights = demoAiInsights.filter((insight) => filter === 'All insights' || insight.type === filter)
  return (
    <div className="management-page">
      <PageHeader eyebrow="THOUGHTFUL CLASSROOM SIGNALS" title="AI insights" description="Find useful patterns that can guide a more personal follow-up." action={<span className="ai-preview-pill"><Sparkles size={14} /> SAMPLE INSIGHTS</span>} />
      <div className="ai-disclaimer"><ShieldCheck size={16} /><span><strong>Human-first, preview-only.</strong> These examples are mock content. Real insights will only use authorized records and should support—not replace—teacher judgment.</span></div>
      <section className="ai-insight-hero"><div><span className="eyebrow">THIS WEEK’S CLASSROOM PULSE</span><h2>Good momentum, with a couple of moments to notice.</h2><p>Example insight summary based on the local demo records.</p></div><div className="ai-pulse-score"><Sparkles size={18} /><strong>82</strong><small>sample pulse</small></div></section>
      <div className="insight-filter-row"><div><h2>Suggested insights</h2><p>Three examples to explore</p></div><label className="filter-select"><select aria-label="Filter AI insights" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All insights</option><option>Student support</option><option>Class trend</option><option>Schedule note</option></select><ChevronDown size={14} /></label></div>
      <div className="ai-insight-list">{filteredInsights.map((insight) => <article className="panel ai-insight-card" key={insight.id}><span className={`ai-insight-icon insight-${insight.tone}`}><Sparkles size={18} /></span><div className="ai-insight-content"><div className="ai-insight-meta"><span>{insight.type}</span><span className={`confidence-tag confidence-${insight.tone}`}>{insight.confidence}</span></div><h3>{insight.title}</h3><p>{insight.description}</p><button className="insight-review-link" onClick={() => onToast('This example insight is not linked to real student records.')}>Review context <ArrowRight size={14} /></button></div><button className="icon-button" aria-label="More insight options" onClick={() => onToast('Insight actions will be available when AI services are connected.')}><MoreHorizontal size={18} /></button></article>)}</div>
      <div className="ai-footnote"><Lightbulb size={15} /> AI-generated guidance must be explainable, privacy-aware, and reviewed by educators.</div>
    </div>
  )
}

type ChatMessage = { id: string; role: 'assistant' | 'user'; text: string }

export function AiAssistantPage() {
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'welcome', role: 'assistant', text: 'Hi Alex! I can help you explore sample attendance patterns, plan a lecture, or draft a follow-up note. What would you like to work on?' },
  ])
  const suggestions = ['Summarize this week’s attendance', 'Who may need a check-in?', 'Help me plan tomorrow']

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = prompt.trim()
    if (!question) return
    const answer = question.toLowerCase().includes('attendance')
      ? 'In the sample week, attendance trends upward overall. Remember that these figures are illustrative and are not connected to live records.'
      : question.toLowerCase().includes('check-in') || question.toLowerCase().includes('student')
        ? 'The preview list highlights Rohan and Meera for a possible follow-up. Please review verified records before taking action.'
        : 'I can help outline a plan. The preview timetable shows a few classes across the week; confirm the real schedule with your institution.'
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', text: question }, { id: `assistant-${Date.now()}`, role: 'assistant', text: answer }])
    setPrompt('')
  }

  function chooseSuggestion(value: string) {
    setPrompt(value)
  }

  return (
    <div className="management-page assistant-page">
      <PageHeader eyebrow="YOUR TEACHING COPILOT" title="AI assistant" description="A thoughtful place to explore your classroom questions." action={<span className="ai-preview-pill"><span /> PREVIEW MODE</span>} />
      <div className="assistant-layout">
        <section className="panel assistant-chat">
          <div className="assistant-chat-head"><span className="assistant-avatar"><Bot size={19} /></span><span><strong>Lecture IQ assistant</strong><small><i /> Example responses · no live AI connection</small></span><button className="icon-button" aria-label="More conversation options"><MoreHorizontal size={18} /></button></div>
          <div className="chat-messages">
            {messages.map((message) => <div className={`chat-message message-${message.role}`} key={message.id}>{message.role === 'assistant' && <span className="chat-mini-avatar"><Sparkles size={13} /></span>}<p>{message.text}</p></div>)}
          </div>
          {messages.length === 1 && <div className="prompt-suggestions"><span>TRY ASKING</span>{suggestions.map((suggestion) => <button key={suggestion} onClick={() => chooseSuggestion(suggestion)}>{suggestion} <ArrowUpRight size={13} /></button>)}</div>}
          <form className="chat-composer" onSubmit={sendMessage}><textarea aria-label="Ask the Lecture IQ assistant" rows={1} placeholder="Ask a question about your teaching day..." value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} /><div className="composer-footer"><span><ShieldCheck size={13} /> Avoid including sensitive student information</span><button type="submit" aria-label="Send message" disabled={!prompt.trim()}><Send size={15} /></button></div></form>
          <div className="assistant-disclaimer">Preview assistant · responses are scripted examples, not generated by Gemini.</div>
        </section>
        <aside className="assistant-side">
          <article className="panel assistant-context"><span className="eyebrow">YOUR PREVIEW CONTEXT</span><h3>Teaching workspace</h3><div><CalendarDays size={15} /><span><strong>5</strong><small>sample lectures</small></span></div><div><UsersRound size={15} /><span><strong>6</strong><small>sample attendance records</small></span></div><div><Sparkles size={15} /><span><strong>3</strong><small>example insights</small></span></div></article>
          <article className="assistant-safety"><ShieldCheck size={17} /><strong>Designed to keep teachers in control</strong><p>AI should assist your judgment, not make decisions about students.</p></article>
        </aside>
      </div>
    </div>
  )
}

export function ProfileSettingsPage({ role, onToast }: { role: UserRole; onToast: (message: string) => void }) {
  const [tab, setTab] = useState('Profile')
  const [displayName, setDisplayName] = useState(role === 'student' ? 'Jamie Rivera' : role === 'admin' ? 'Samira Khan' : 'Alex Morgan')
  const [email, setEmail] = useState(role === 'student' ? 'jamie@northstar.edu' : role === 'admin' ? 'samira@northstar.edu' : 'alex.morgan@northstar.edu')
  const [saved, setSaved] = useState(false)
  const roleTitle = role === 'teacher' ? 'Faculty · Computer Science' : role === 'student' ? 'Student · Year 2' : 'College administrator'
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(true)
    onToast('Profile preferences saved in this preview only.')
  }
  return (
    <div className="management-page">
      <PageHeader eyebrow="ACCOUNT PREFERENCES" title="Profile & settings" description="Manage how your Lecture IQ workspace looks and feels." />
      <div className="settings-layout">
        <aside className="panel settings-nav"><div className="settings-user-card"><span className="settings-avatar">{displayName.split(' ').map((part) => part[0]).join('')}</span><strong>{displayName}</strong><small>{roleTitle}</small><span className="preview-chip">PREVIEW ACCOUNT</span></div>{['Profile', 'Preferences', 'Notifications', 'Security'].map((item) => <button className={`settings-tab ${tab === item ? 'settings-tab-active' : ''}`} key={item} onClick={() => { setTab(item); setSaved(false) }}><span>{item === 'Profile' ? <UserRound size={15} /> : item === 'Preferences' ? <Sparkles size={15} /> : item === 'Notifications' ? <MessageCircle size={15} /> : <ShieldCheck size={15} />}</span>{item}<ChevronRight size={14} /></button>)}</aside>
        <section className="panel settings-content">
          {tab === 'Profile' && <><div className="settings-content-heading"><h2>Personal information</h2><p>Update your profile details for this local preview.</p></div><form className="settings-form" onSubmit={saveProfile}><div className="settings-profile-avatar"><span className="settings-avatar large-settings-avatar">{displayName.split(' ').map((part) => part[0]).join('')}</span><div><strong>Profile photo</strong><small>Photo upload will be available in a later phase.</small></div><Button type="button" onClick={() => onToast('Profile photo upload is not part of this UI preview.')}>Change photo</Button></div><FormInput label="Display name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required /><FormInput label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /><FormInput label="Role" value={roleTitle} readOnly /><div className="settings-save-row"><span>{saved ? <><Check size={14} /> Saved to preview state</> : 'Changes are not synced to an account.'}</span><Button variant="primary" type="submit">Save changes</Button></div></form></>}
          {tab === 'Preferences' && <PreferenceSettings onToast={onToast} />}
          {tab === 'Notifications' && <NotificationSettings onToast={onToast} />}
          {tab === 'Security' && <div className="settings-content-heading"><h2>Security</h2><p>Authentication and password management are planned for the backend phase.</p><div className="settings-placeholder-card"><ShieldCheck size={20} /><span><strong>Preview account is not authenticated</strong><small>There are no stored passwords, tokens, or active sessions in this frontend.</small></span></div><Button onClick={() => onToast('Secure sign-in will be implemented with the authentication API.')}>Review sign-in settings</Button></div>}
        </section>
      </div>
    </div>
  )
}

function PreferenceSettings({ onToast }: { onToast: (message: string) => void }) {
  const [compact, setCompact] = useState(false)
  const [weekStartsMonday, setWeekStartsMonday] = useState(true)
  return <div className="settings-content-heading"><h2>Workspace preferences</h2><p>Choose how your timetable and lists are displayed.</p><PreferenceToggle title="Compact schedule view" description="Show more classes on screen at once." value={compact} onChange={setCompact} /><PreferenceToggle title="Start week on Monday" description="Use a Monday-first calendar layout." value={weekStartsMonday} onChange={setWeekStartsMonday} /><Button variant="primary" onClick={() => onToast('Preferences saved in this preview only.')}>Save preferences</Button></div>
}

function NotificationSettings({ onToast }: { onToast: (message: string) => void }) {
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [attendanceAlerts, setAttendanceAlerts] = useState(true)
  const [weeklySummary, setWeeklySummary] = useState(false)
  return <div className="settings-content-heading"><h2>Notifications</h2><p>Choose the updates you would like to see in your workspace.</p><PreferenceToggle title="Email notifications" description="Send important classroom updates to your inbox." value={emailAlerts} onChange={setEmailAlerts} /><PreferenceToggle title="Attendance follow-ups" description="Let me know when a class needs a review." value={attendanceAlerts} onChange={setAttendanceAlerts} /><PreferenceToggle title="Weekly summary" description="A digest of teaching activity every Friday." value={weeklySummary} onChange={setWeeklySummary} /><Button variant="primary" onClick={() => onToast('Notification preferences saved in this preview only.')}>Save notification settings</Button></div>
}

function PreferenceToggle({ title, description, value, onChange }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  return <div className="preference-toggle-row"><span><strong>{title}</strong><small>{description}</small></span><button className={`toggle-switch ${value ? 'toggle-on' : ''}`} role="switch" aria-checked={value} aria-label={title} onClick={() => onChange(!value)}><i /></button></div>
}
