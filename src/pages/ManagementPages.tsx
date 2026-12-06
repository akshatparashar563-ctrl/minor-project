import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  Filter,
  Printer,
  ScanLine,
  Search,
  UsersRound,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AttendanceRecord, AttendanceStatus, Lecture } from '../types'
import { weeklyAttendance } from '../data/mockData'
import { StatsCard } from '../components/StatsCard'

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function StatusBadge({ status }: { status: Lecture['status'] }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><i />{status}</span>
}

function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  return <span className={`attendance-badge attendance-${status.toLowerCase()}`}><i />{status}</span>
}

type LecturesPageProps = {
  lectures: Lecture[]
  search: string
  onCreate: () => void
  onQr: (lecture: Lecture) => void
}

export function LecturesPage({ lectures, search, onCreate, onQr }: LecturesPageProps) {
  const [statusFilter, setStatusFilter] = useState('All classes')
  const filtered = lectures.filter((lecture) => {
    const matchesSearch = `${lecture.subject} ${lecture.code} ${lecture.room}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (statusFilter === 'All classes' || lecture.status === statusFilter)
  })

  return (
    <div className="management-page">
      <div className="page-heading">
        <div><span className="eyebrow">YOUR TEACHING</span><h1>Lecture schedule</h1><p>Plan your classes and keep every session on track.</p></div>
        <button className="button button-primary" onClick={onCreate}><CalendarDays size={16} /> Plan a lecture</button>
      </div>
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><FileBarChart2 size={15} /></span><span><strong>Preview schedule</strong> — changes stay in this browser session only.</span></div>
      <section className="stats-grid three-stats">
        <StatsCard label="Total lectures" value={String(lectures.length).padStart(2, '0')} note="In this demo schedule" icon={CalendarDays} tone="violet" />
        <StatsCard label="Completed" value={String(lectures.filter((lecture) => lecture.status === 'Completed').length).padStart(2, '0')} note="Marked complete" icon={Check} tone="mint" />
        <StatsCard label="Upcoming" value={String(lectures.filter((lecture) => lecture.status === 'Upcoming').length).padStart(2, '0')} note="On your sample schedule" icon={Clock3} tone="amber" />
      </section>
      <section className="panel management-panel">
        <div className="panel-heading management-panel-heading">
          <div><h2>All lectures</h2><p>{filtered.length} sessions in this preview schedule</p></div>
          <div className="table-controls">
            <label className="filter-select"><Filter size={15} /><select aria-label="Filter by lecture status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All classes</option><option>Live</option><option>Upcoming</option><option>Completed</option><option>Delayed</option></select><ChevronDown size={14} /></label>
            <button className="button button-secondary" onClick={onCreate}><CalendarDays size={15} /> New lecture</button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>SUBJECT</th><th>DATE</th><th>TIME</th><th>CLASSROOM</th><th>STATUS</th><th>CHECK-IN</th></tr></thead>
            <tbody>
              {filtered.map((lecture) => (
                <tr key={lecture.id}>
                  <td><div className="subject-cell"><span className="subject-icon"><FileBarChart2 size={16} /></span><span><strong>{lecture.subject}</strong><small>{lecture.code}</small></span></div></td>
                  <td>{new Date(`${lecture.date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td>{formatTime(lecture.start)} – {formatTime(lecture.end)}</td>
                  <td>{lecture.room}</td>
                  <td><StatusBadge status={lecture.status} /></td>
                  <td><button className="checkin-link" onClick={() => onQr(lecture)}><ScanLine size={15} /> Generate QR</button></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td className="empty-row" colSpan={6}>No lectures match the current search or filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <div className="management-note"><span className="note-icon">i</span> This schedule is preview data. Attendance QR generation uses lectures assigned to you in the backend.</div>
    </div>
  )
}

export function AttendancePage({ attendance, search }: { attendance: AttendanceRecord[]; search: string }) {
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const filtered = attendance.filter((record) => {
    const matchesSearch = `${record.name} ${record.roll} ${record.lecture}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (statusFilter === 'All statuses' || record.status === statusFilter)
  })
  const present = attendance.filter((record) => record.status === 'Present').length
  const absent = attendance.filter((record) => record.status === 'Absent').length
  const late = attendance.filter((record) => record.status === 'Late').length

  return (
    <div className="management-page">
      <div className="page-heading"><div><span className="eyebrow">CLASSROOM CHECK-INS</span><h1>Attendance records</h1><p>Review check-ins and follow up on absences or late arrivals.</p></div><button className="button button-secondary" onClick={() => window.print()}><Printer size={16} /> Print records</button></div>
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><UsersRound size={15} /></span><span><strong>Sample attendance</strong> — these records are illustrative and are not linked to students.</span></div>
      <section className="stats-grid three-stats">
        <StatsCard label="Present" value={`${Math.round((present / attendance.length) * 100)}%`} note={`${present} students in sample records`} icon={Check} tone="mint" />
        <StatsCard label="Absent" value={String(absent).padStart(2, '0')} note="Needs a follow-up" icon={UsersRound} tone="rose" />
        <StatsCard label="Late" value={String(late).padStart(2, '0')} note="Check-in after class start" icon={Clock3} tone="amber" />
      </section>
      <section className="panel management-panel">
        <div className="panel-heading management-panel-heading">
          <div><h2>Check-in activity</h2><p>Today · {filtered.length} of {attendance.length} demo records</p></div>
          <div className="table-controls">
            <label className="table-search"><Search size={15} /><input placeholder="Find student..." value={search} readOnly aria-label="Search is available in the top bar" /></label>
            <label className="filter-select"><Filter size={15} /><select aria-label="Filter by attendance status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option><option>Present</option><option>Late</option><option>Absent</option></select><ChevronDown size={14} /></label>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>STUDENT</th><th>LECTURE</th><th>DATE</th><th>CHECK-IN TIME</th><th>STATUS</th></tr></thead>
            <tbody>
              {filtered.map((record) => (
                <tr key={record.id}>
                  <td><div className="student-cell"><span className={`student-initial student-${record.status.toLowerCase()}`}>{record.name.split(' ').map((part) => part[0]).join('')}</span><span><strong>{record.name}</strong><small>{record.roll}</small></span></div></td>
                  <td>{record.lecture}</td><td>{record.date}</td><td>{record.checkIn}</td><td><AttendanceBadge status={record.status} /></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td className="empty-row" colSpan={5}>No attendance records match your search.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <div className="management-note"><span className="note-icon">i</span> The 10-minute grace period and duplicate check-in rules will be enforced by the attendance API, not this preview.</div>
    </div>
  )
}

export function AnalyticsPage({ attendance }: { attendance: AttendanceRecord[] }) {
  const [showAiNotes, setShowAiNotes] = useState(false)
  const present = attendance.filter((record) => record.status !== 'Absent').length
  const attendancePercent = Math.round((present / attendance.length) * 100)
  const subjectData = [
    { subject: 'Data Structures', rate: 83 },
    { subject: 'Web Technology', rate: 92 },
    { subject: 'Database Mgmt.', rate: 76 },
    { subject: 'Operating Sys.', rate: 88 },
  ]

  return (
    <div className="management-page">
      <div className="page-heading"><div><span className="eyebrow">PERFORMANCE OVERVIEW</span><h1>Teaching insights</h1><p>See patterns in attendance and identify where students need support.</p></div><button className="button button-secondary" onClick={() => window.print()}><CalendarDays size={16} /> This semester <ChevronDown size={14} /></button></div>
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><ArrowUpRight size={15} /></span><span><strong>Illustrative analytics</strong> — charts use the small sample dataset included in this UI preview.</span></div>
      <section className="stats-grid">
        <StatsCard label="Overall attendance" value={`${attendancePercent}%`} note="Based on demo check-ins" icon={UsersRound} tone="violet" trend="+3.6%" />
        <StatsCard label="Students recorded" value="48" note="Illustrative cohort size" icon={UsersRound} tone="mint" />
        <StatsCard label="Average class length" value="58 min" note="From sample schedule" icon={Clock3} tone="amber" />
        <StatsCard label="Classes completed" value="76%" note="Semester-to-date preview" icon={Check} tone="rose" />
      </section>
      <section className="dashboard-grid analytics-charts">
        <article className="panel trend-panel">
          <div className="panel-heading"><div><h2>Weekly attendance trend</h2><p>Check-in percentage by day</p></div><span className="chart-summary"><ArrowUpRight size={15} /> +8.4% this week</span></div>
          <div className="trend-chart analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyAttendance} margin={{ top: 10, right: 12, left: -18, bottom: 0 }} barGap={5}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} dy={10} />
                <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={(value: number) => `${value}%`} />
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} formatter={(value) => [`${value}%`, '']} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 16 }} />
                <Bar dataKey="rate" name="This week" fill="#7566dd" radius={[5, 5, 0, 0]} />
                <Bar dataKey="previous" name="Last week" fill="#d9d5e8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="panel subject-panel">
          <div className="panel-heading"><div><h2>Attendance by subject</h2><p>Sample class check-ins</p></div></div>
          <div className="subject-bars">
            {subjectData.map((item, index) => (
              <div className="subject-bar-row" key={item.subject}>
                <div className="subject-bar-label"><span>{item.subject}</span><strong>{item.rate}%</strong></div>
                <div className="subject-bar-track"><span className={`subject-bar-fill fill-${index}`} style={{ width: `${item.rate}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="chart-note"><i /> Figures shown here are example data.</div>
        </article>
      </section>
      <section className="insights-callout">
        <span className="insight-callout-icon"><ArrowUpRight size={19} /></span>
        <div><strong>One class worth a closer look</strong><p>Database Management attendance is trending below your sample average. Consider reviewing its recent sessions.</p></div>
        <button className="text-link" onClick={() => setShowAiNotes((current) => !current)}>{showAiNotes ? 'Hide AI notes' : 'View AI notes'} <ArrowRight size={15} /></button>
      </section>
      {showAiNotes && <div className="management-note"><span className="note-icon">i</span> AI notes are a UI placeholder. They will be generated from records the signed-in teacher is authorized to view.</div>}
    </div>
  )
}

type ReportsPageProps = {
  lectures: Lecture[]
  attendance: AttendanceRecord[]
  onToast: (message: string) => void
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ReportsPage({ lectures, attendance, onToast }: ReportsPageProps) {
  const [reportType, setReportType] = useState('Attendance records')
  const reports = useMemo(() => [
    { title: 'Attendance summary', description: 'Check-in outcomes across your demo classes.', icon: UsersRound, action: () => downloadCsv('lecture-iq-attendance-demo.csv', [['Student', 'Roll number', 'Lecture', 'Date', 'Check-in', 'Status'], ...attendance.map((record) => [record.name, record.roll, record.lecture, record.date, record.checkIn, record.status])]) },
    { title: 'Lecture activity', description: 'Scheduled sessions and their current status.', icon: CalendarDays, action: () => downloadCsv('lecture-iq-lectures-demo.csv', [['Subject', 'Course code', 'Date', 'Start', 'End', 'Room', 'Status'], ...lectures.map((lecture) => [lecture.subject, lecture.code, lecture.date, lecture.start, lecture.end, lecture.room, lecture.status])]) },
    { title: 'Student follow-ups', description: 'Students with an absent or late sample record.', icon: FileBarChart2, action: () => downloadCsv('lecture-iq-followups-demo.csv', [['Student', 'Roll number', 'Lecture', 'Status'], ...attendance.filter((record) => record.status !== 'Present').map((record) => [record.name, record.roll, record.lecture, record.status])]) },
  ], [attendance, lectures])

  function generateCustomReport() {
    const data = reportType === 'Lecture activity'
      ? [['Subject', 'Course code', 'Date', 'Start', 'End', 'Room', 'Status'], ...lectures.map((lecture) => [lecture.subject, lecture.code, lecture.date, lecture.start, lecture.end, lecture.room, lecture.status])]
      : [['Student', 'Roll number', 'Lecture', 'Date', 'Check-in', 'Status'], ...attendance.map((record) => [record.name, record.roll, record.lecture, record.date, record.checkIn, record.status])]
    downloadCsv('lecture-iq-custom-demo-report.csv', data)
    onToast('Downloaded a CSV built from the sample preview records.')
  }

  return (
    <div className="management-page">
      <div className="page-heading"><div><span className="eyebrow">EXPORT CENTER</span><h1>Reports & exports</h1><p>Download a useful snapshot for your teaching records.</p></div><button className="button button-secondary" onClick={() => window.print()}><Printer size={16} /> Print page</button></div>
      <div className="preview-banner compact-banner"><span className="preview-banner-icon"><FileSpreadsheet size={15} /></span><span><strong>Demo exports</strong> — downloaded CSV files contain sample data, not official records.</span></div>
      <div className="report-card-grid">
        {reports.map(({ title, description, icon: Icon, action }) => (
          <article className="panel report-card" key={title}>
            <span className="report-icon"><Icon size={19} /></span>
            <span className="eyebrow">CSV REPORT</span>
            <h2>{title}</h2><p>{description}</p>
            <button className="button button-secondary" onClick={() => {
              action()
              onToast('Downloaded a CSV built from the sample preview records.')
            }}><Download size={15} /> Download CSV</button>
          </article>
        ))}
      </div>
      <section className="panel custom-report-panel">
        <div className="custom-report-intro"><span className="report-icon"><FileBarChart2 size={19} /></span><div><h2>Build a custom report</h2><p>Choose the data you need and export it as a CSV.</p></div></div>
        <div className="custom-report-controls">
          <label className="form-field"><span>Report type</span><select value={reportType} onChange={(event) => setReportType(event.target.value)}><option>Attendance records</option><option>Lecture activity</option></select></label>
          <label className="form-field"><span>Date range</span><select defaultValue="This week"><option>This week</option><option>This month</option><option>This semester</option></select></label>
          <button className="button button-primary" onClick={generateCustomReport}><Download size={16} /> Generate report</button>
        </div>
      </section>
      <div className="management-note"><span className="note-icon">i</span> Exported files are generated in your browser from preview data. Server-backed reports will be added after API integration.</div>
    </div>
  )
}
