import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Camera,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LoaderCircle,
  MoreHorizontal,
  Plus,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { StatsCard } from '../components/StatsCard'
import { weeklyAttendance } from '../data/mockData'
import { useLateAlert } from '../components/lateAlertContext'
import { getBackendLectures, type BackendLecture } from '../services/lateAlertApi'
import type { AttendanceRecord, Lecture } from '../types'

const CameraScanner = lazy(() => import('../components/CameraScanner').then((module) => ({ default: module.CameraScanner })))

type DashboardPageProps = {
  lectures: Lecture[]
  attendance: AttendanceRecord[]
  search: string
  onCreate: () => void
  onQr: (lecture: Lecture) => void
  onToast: (message: string) => void
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  })
}

function StatusBadge({ status }: { status: Lecture['status'] }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><i />{status}</span>
}

const dashboardDate = new Date()
const todayLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(dashboardDate)
const dateEyebrow = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}).format(dashboardDate).toUpperCase()

function formatCountdown(milliseconds: number) {
  const totalSeconds = Math.ceil(Math.abs(milliseconds) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const remaining = [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
  return milliseconds > 0 ? `Starts in ${remaining}` : `Scheduled ${remaining} ago`
}

function DashboardOperationsPanel() {
  const [now, setNow] = useState(() => new Date())
  const [assignedLectures, setAssignedLectures] = useState<BackendLecture[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(true)
  const [scheduleError, setScheduleError] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [verification, setVerification] = useState<{ state: 'pending' | 'success' | 'failure'; message: string } | null>(null)
  const { alerts, serviceError, verifyArrival } = useLateAlert()
  const activeAlert = alerts[0]

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false
    const refreshSchedule = () => {
      void getBackendLectures().then((result) => {
        if (cancelled) return
        setAssignedLectures(result.lectures)
        setScheduleError('')
      }).catch((error: unknown) => {
        if (!cancelled) setScheduleError(error instanceof Error ? error.message : 'Could not load your live schedule.')
      }).finally(() => {
        if (!cancelled) setScheduleLoading(false)
      })
    }
    refreshSchedule()
    const timer = window.setInterval(refreshSchedule, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  const liveLecture = assignedLectures.find((lecture) => lecture.status === 'Live')
  const scheduledLectures = assignedLectures
    .filter((lecture) => ['Scheduled', 'Delayed'].includes(lecture.status))
    .sort((first, second) => Date.parse(first.scheduledStartTime) - Date.parse(second.scheduledStartTime))
  const nextLecture = liveLecture ?? scheduledLectures.find((lecture) => Date.parse(lecture.scheduledStartTime) >= now.getTime()) ?? scheduledLectures[0]

  const handleArrivalToken = useCallback(async (token: string) => {
    if (!activeAlert) return
    setVerification({ state: 'pending', message: 'Verifying your assigned lecture and classroom QR…' })
    try {
      const message = await verifyArrival(activeAlert.lectureId, token)
      setVerification({ state: 'success', message })
      setScannerOpen(false)
    } catch (error) {
      setVerification({
        state: 'failure',
        message: error instanceof Error ? error.message : 'Arrival verification failed. The late alert remains active.',
      })
    }
  }, [activeAlert, verifyArrival])

  return (
    <section className="dashboard-operations-grid" aria-label="Live lecture tools">
      <article className="panel dashboard-system-panel dashboard-clock-panel">
        <div className="dashboard-system-heading">
          <span className="dashboard-system-icon"><Clock3 size={17} /></span>
          <div><h2>Lecture time system</h2><p>Live local clock and assigned lecture timing</p></div>
          <span className="dashboard-live-indicator"><i /> LIVE</span>
        </div>
        <div className="dashboard-clock-readout" aria-live="off">
          <strong>{now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</strong>
          <span>{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · {Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time'}</span>
        </div>
        <div className="dashboard-next-lecture">
          {scheduleLoading ? <span className="dashboard-system-muted">Loading assigned lecture times…</span> : scheduleError ? (
            <span className="dashboard-system-error">{scheduleError}</span>
          ) : nextLecture ? (
            <>
              <span className="dashboard-system-muted">{liveLecture ? 'CURRENTLY LIVE' : 'NEXT ASSIGNED LECTURE'}</span>
              <strong>{nextLecture.subject}</strong>
              <span>{new Date(nextLecture.scheduledStartTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · {nextLecture.classroomName}</span>
              <b className={nextLecture.status === 'Delayed' ? 'dashboard-time-delayed' : ''}>
                {nextLecture.status === 'Live'
                  ? 'LIVE NOW'
                  : nextLecture.status === 'Delayed'
                    ? nextLecture.lateAlertStatus === 'active' ? 'LATE ALERT ACTIVE' : 'DELAYED · ARRIVAL NOT VERIFIED'
                    : formatCountdown(Date.parse(nextLecture.scheduledStartTime) - now.getTime())}
              </b>
            </>
          ) : <span className="dashboard-system-muted">No assigned lectures are available today.</span>}
        </div>
        <Link className="subtle-link" to="/timetable">Open timetable <ArrowRight size={14} /></Link>
      </article>

      <article className="panel dashboard-system-panel dashboard-scanner-panel">
        <div className="dashboard-system-heading">
          <span className="dashboard-system-icon"><Camera size={17} /></span>
          <div><h2>Classroom QR scanner</h2><p>Verify teacher arrival from the dashboard</p></div>
          {activeAlert && <span className="dashboard-alert-chip"><ShieldAlert size={12} /> ALERT</span>}
        </div>
        {serviceError && <p className="dashboard-system-error" role="status">{serviceError}</p>}
        {activeAlert ? (
          <>
            <div className="dashboard-active-alert">
              <strong>{activeAlert.subject}</strong>
              <span>{activeAlert.classroomName} · {activeAlert.delayMinutes} minutes delayed</span>
            </div>
            {scannerOpen ? (
              <Suspense fallback={<div className="dashboard-system-muted">Loading camera scanner…</div>}>
                <CameraScanner mode="scan" onToken={(token) => void handleArrivalToken(token)} />
              </Suspense>
            ) : (
              <button className="button button-primary dashboard-scanner-start" onClick={() => { setVerification(null); setScannerOpen(true) }}>
                <ScanLine size={15} /> Start arrival scanner
              </button>
            )}
          </>
        ) : (
          <div className="dashboard-scanner-empty">
            <ShieldCheck size={23} />
            <strong>No late-arrival alert</strong>
            <span>The camera scanner becomes available here when an assigned lecture passes its grace period.</span>
            <Link className="text-link" to="/teacher/attendance-qr"><QrCode size={14} /> Generate student attendance QR</Link>
          </div>
        )}
        {verification && (
          <div className={`dashboard-scan-result dashboard-scan-${verification.state}`} role={verification.state === 'failure' ? 'alert' : 'status'}>
            {verification.state === 'pending' ? <LoaderCircle size={15} className="loading-spin" /> : verification.state === 'success' ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
            <span>{verification.message}</span>
          </div>
        )}
      </article>
    </section>
  )
}

export function DashboardPage({
  lectures,
  attendance,
  search,
  onCreate,
  onQr,
  onToast,
}: DashboardPageProps) {
  const attended = attendance.filter((record) => record.status !== 'Absent').length
  const attendanceRate = Math.round((attended / attendance.length) * 100)
  const present = attendance.filter((record) => record.status === 'Present').length
  const onTimeRate = Math.round((present / attended) * 100)
  const followUpCount = attendance.filter((record) => record.status !== 'Present').length
  const attendanceMix = [
    { name: 'Present', value: present, color: '#58b99c' },
    { name: 'Late', value: attendance.filter((record) => record.status === 'Late').length, color: '#f1b85b' },
    { name: 'Absent', value: attendance.filter((record) => record.status === 'Absent').length, color: '#ef8b8b' },
  ]
  const completedCount = lectures.filter((lecture) => lecture.status === 'Completed').length
  const upcomingCount = lectures.filter((lecture) => lecture.status === 'Upcoming').length
  const liveCount = lectures.filter((lecture) => lecture.status === 'Live').length
  const visibleLectures = lectures
    .filter((lecture) => `${lecture.subject} ${lecture.code} ${lecture.room}`.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 4)
  return (
    <div className="dashboard-page">
      <div className="page-heading dashboard-heading">
        <div>
          <div className="welcome-line"><span className="welcome-spark">✦</span> {dateEyebrow}</div>
          <h1>Good morning, Alex <span className="wave">✦</span></h1>
          <p>Here’s what’s happening across your classes today.</p>
        </div>
        <div className="heading-actions">
          <span className="date-chip"><CalendarDays size={15} />{todayLabel}</span>
          <button className="button button-primary" onClick={onCreate}><Plus size={17} /> Plan a lecture</button>
        </div>
      </div>

      <div className="preview-banner">
        <span className="preview-banner-icon"><Sparkles size={16} /></span>
        <span><strong>Preview workspace</strong> — these sample records are for UI demonstration only, not live attendance data.</span>
        <button aria-label="Dismiss preview notice" onClick={(event) => event.currentTarget.parentElement?.remove()}><MoreHorizontal size={18} /></button>
      </div>

      <DashboardOperationsPanel />

      <section className="stats-grid" aria-label="Teaching overview">
        <StatsCard label="Lectures scheduled" value={String(lectures.length).padStart(2, '0')} note={`${completedCount} completed · ${liveCount} live · ${upcomingCount} upcoming`} icon={CalendarDays} tone="violet" trend="+2 this week" />
        <StatsCard label="Attendance today" value={`${attendanceRate}%`} note={`${attended} of ${attendance.length} sample students present or late`} icon={UsersRound} tone="mint" trend="+4.2%" />
        <StatsCard label="On-time arrivals" value={`${onTimeRate}%`} note={`${present} on time of ${attended} check-ins`} icon={Clock3} tone="amber" trend="+2.1%" />
        <StatsCard label="Needs follow-up" value={String(followUpCount)} note="Absent or late in sample data" icon={ArrowDownRight} tone="rose" />
      </section>

      <section className="dashboard-grid">
        <article className="panel trend-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row"><h2>Attendance trend</h2><span className="tiny-pill">THIS WEEK</span></div>
              <p>Daily check-in rate across your classes</p>
            </div>
            <button className="select-button" onClick={() => onToast('Showing the current demo week.')}>This week <ChevronRight size={14} className="rotate-90" /></button>
          </div>
          <div className="chart-legend">
            <span><i className="legend-dot violet-dot" /> This week</span>
            <span><i className="legend-dot pale-dot" /> Last week</span>
            <span className="chart-summary"><ArrowUpRight size={15} /> 8.4% vs last week</span>
          </div>
          <div className="trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyAttendance} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7868e8" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#7868e8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} dy={10} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={(value: number) => `${value}%`} />
                <Tooltip
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }}
                  formatter={(value) => [`${value}%`, 'Attendance']}
                />
                <Area type="monotone" dataKey="previous" stroke="#c9c4dd" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
                <Area type="monotone" dataKey="rate" stroke="#7566dd" strokeWidth={2.5} fill="url(#attendanceFill)" activeDot={{ r: 5, fill: '#7566dd', stroke: 'var(--surface)', strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="panel mix-panel">
          <div className="panel-heading">
            <div><h2>Today’s attendance</h2><p>Across active classroom sessions</p></div>
            <button className="icon-button panel-more" aria-label="Attendance chart options" onClick={() => onToast('Chart options are part of the upcoming analytics phase.')}><MoreHorizontal size={19} /></button>
          </div>
          <div className="mix-chart-wrap">
            <div className="mix-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={attendanceMix} dataKey="value" nameKey="name" innerRadius={51} outerRadius={69} paddingAngle={4} stroke="none">
                    {attendanceMix.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} students`, '']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-label"><strong>{attendance.length}</strong><span>students</span></div>
            </div>
            <div className="mix-legend">
              {attendanceMix.map((item) => (
                <div className="mix-legend-row" key={item.name}>
                  <span><i style={{ backgroundColor: item.color }} />{item.name}</span>
                  <strong>{item.value}<small> students</small></strong>
                </div>
              ))}
            </div>
          </div>
          <Link className="subtle-link" to="/attendance">View attendance records <ArrowRight size={15} /></Link>
        </article>
      </section>

      <section className="dashboard-grid lower-grid">
        <article className="panel schedule-panel">
          <div className="panel-heading">
            <div><h2>Your teaching schedule</h2><p>Upcoming and recently completed classes</p></div>
            <Link className="text-link" to="/lectures">Full schedule <ArrowRight size={15} /></Link>
          </div>
          <div className="schedule-table-wrap">
            <table className="data-table schedule-table">
              <thead><tr><th>CLASS</th><th>DATE & TIME</th><th>ROOM</th><th>STATUS</th><th /></tr></thead>
              <tbody>
                {visibleLectures.map((lecture) => (
                  <tr key={lecture.id}>
                    <td><div className="subject-cell"><span className="subject-icon"><BookOpen size={16} /></span><span><strong>{lecture.subject}</strong><small>{lecture.code}</small></span></div></td>
                    <td><strong className="table-date">{formatDate(lecture.date)}</strong><small className="table-subtext">{formatTime(lecture.start)} – {formatTime(lecture.end)}</small></td>
                    <td><span className="room-label">{lecture.room}</span></td>
                    <td><StatusBadge status={lecture.status} /></td>
                    <td>
                      {lecture.status !== 'Completed' ? (
                        <button className="row-action" aria-label={`Generate attendance QR for ${lecture.subject}`} title="Generate attendance QR" onClick={() => onQr(lecture)}><ScanLine size={17} /></button>
                      ) : <span className="completed-check"><Check size={16} /></span>}
                    </td>
                  </tr>
                ))}
                {visibleLectures.length === 0 && <tr><td className="empty-row" colSpan={5}>No lectures match “{search}”.</td></tr>}
              </tbody>
            </table>
          </div>
        </article>

        <aside className="right-rail">
          <article className="insight-card">
            <div className="insight-kicker"><span><Sparkles size={14} /> AI TEACHING NOTE</span><span className="preview-chip">PREVIEW</span></div>
            <h2>Your students are showing up strong.</h2>
            <p>Attendance is trending up this week. Consider checking in with the 2 students marked absent or late in today’s sample.</p>
            <button className="insight-action" onClick={() => onToast('AI insights will use authorized database records once the backend is connected.')}>Explore insights <ArrowRight size={15} /></button>
            <div className="insight-orbit orbit-one" /><div className="insight-orbit orbit-two" />
          </article>

          <article className="panel followup-panel">
            <div className="panel-heading compact-heading">
              <div><h2>Follow-ups</h2><p>Requires your attention</p></div>
              <span className="followup-count">{followUpCount}</span>
            </div>
            <div className="followup-item">
              <span className="followup-avatar avatar-rose">RK</span>
              <div><strong>Rohan Kumar</strong><small>Absent · Data Structures</small></div>
              <span className="followup-status">Review</span>
            </div>
            <div className="followup-item">
              <span className="followup-avatar avatar-amber">MS</span>
              <div><strong>Meera Singh</strong><small>Late · checked in 09:18</small></div>
              <span className="followup-status">Review</span>
            </div>
            <Link className="subtle-link followup-link" to="/attendance">See all follow-ups <ArrowRight size={14} /></Link>
          </article>
        </aside>
      </section>

      <section className="quick-actions">
        <div className="quick-action-copy"><span className="quick-action-mark"><ScanLine size={18} /></span><span><strong>Ready to start attendance?</strong><small>Open a lecture check-in preview for your classroom.</small></span></div>
        <button className="button button-dark" onClick={() => {
          const nextLecture = lectures.find((lecture) => lecture.status === 'Live') ?? lectures.find((lecture) => lecture.status === 'Upcoming')
          if (nextLecture) onQr(nextLecture)
        }}>Open check-in preview <ArrowRight size={16} /></button>
      </section>

      <div className="dashboard-footnote"><span><i /> Demo environment</span><span>Data shown is illustrative and will reset on refresh.</span><Link to="/reports">Reports <ChevronRight size={13} /></Link></div>
    </div>
  )
}
