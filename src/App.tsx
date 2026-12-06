import { lazy, Suspense, useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { AppShell, type UserRole } from './components/AppShell'
import { CreateLectureModal } from './components/Dialogs'
import { LateAlertProvider } from './components/LateAlertProvider'
import { LoadingState } from './components/ui'
import { ApiError } from './services/apiClient'
import { initialAttendance, initialLectures } from './data/mockData'
import { currentUser, logout } from './services/authApi'
import type { Lecture } from './types'
import './App.css'

const LandingPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.LandingPage })))
const LoginPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.LoginPage })))
const RegistrationPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.RegistrationPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const LecturesPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.LecturesPage })))
const AttendancePage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.AttendancePage })))
const AnalyticsPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.AnalyticsPage })))
const ReportsPage = lazy(() => import('./pages/ManagementPages').then((module) => ({ default: module.ReportsPage })))
const StudentDashboardPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.StudentDashboardPage })))
const AdminDashboardPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AdminDashboardPage })))
const TimetablePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.TimetablePage })))
const LiveLecturePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.LiveLecturePage })))
const TeacherAttendanceQrPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.TeacherAttendanceQrPage })))
const QrAttendancePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.QrAttendancePage })))
const LectureHistoryPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.LectureHistoryPage })))
const AiInsightsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AiInsightsPage })))
const AiAssistantPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AiAssistantPage })))
const ProfileSettingsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.ProfileSettingsPage })))
const ClassroomQrPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.ClassroomQrPage })))

type WorkspaceProps = {
  role: UserRole
}

function Workspace({ role }: WorkspaceProps) {
  const [lectures, setLectures] = useState(initialLectures)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')
  const [isDark, setIsDark] = useState(false)
  const navigate = useNavigate()
  const dashboardPath = role === 'admin'
    ? '/admin/dashboard'
    : role === 'student'
      ? '/student/dashboard'
      : '/teacher/dashboard'

  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  }, [isDark])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  function addLecture(lecture: Omit<Lecture, 'id' | 'status' | 'attendees'>) {
    setLectures((current) => [
      { ...lecture, id: `demo-${Date.now()}`, status: 'Upcoming', attendees: 0 },
      ...current,
    ])
    setIsCreateOpen(false)
    setToast('Lecture added to this preview. It is not saved to a server.')
  }

  return (
    <LateAlertProvider key={role} role={role}>
      <AppShell
        role={role}
        onCreate={() => setIsCreateOpen(true)}
        onToggleTheme={() => setIsDark((current) => !current)}
        onLogout={async () => {
          await logout()
        }}
        isDark={isDark}
        search={search}
        onSearchChange={setSearch}
      >
        <Suspense fallback={<LoadingState />}>
          <Routes>
            <Route path="/dashboard" element={<Navigate to={dashboardPath} replace />} />
            <Route path="/teacher/dashboard" element={role === 'teacher' ? <DashboardPage lectures={lectures} attendance={initialAttendance} search={search} onCreate={() => setIsCreateOpen(true)} onQr={() => navigate('/teacher/attendance-qr')} onToast={setToast} /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/student/dashboard" element={role === 'student' ? <StudentDashboardPage lectures={lectures} /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/admin/dashboard" element={role === 'admin' ? <AdminDashboardPage lectures={lectures} attendance={initialAttendance} /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/lectures" element={<LecturesPage lectures={lectures} search={search} onCreate={() => setIsCreateOpen(true)} onQr={() => navigate('/teacher/attendance-qr')} />} />
            <Route path="/timetable" element={<TimetablePage lectures={lectures} />} />
            <Route path="/live-lecture" element={<LiveLecturePage lectures={lectures} onQr={() => navigate('/teacher/attendance-qr')} />} />
            <Route path="/teacher/attendance-qr" element={role === 'teacher' ? <TeacherAttendanceQrPage /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/attendance/qr" element={<QrAttendancePage />} />
            <Route path="/attendance" element={<AttendancePage attendance={initialAttendance} search={search} />} />
            <Route path="/lecture-history" element={<LectureHistoryPage search={search} />} />
            <Route path="/analytics" element={<AnalyticsPage attendance={initialAttendance} />} />
            <Route path="/ai-insights" element={<AiInsightsPage onToast={setToast} />} />
            <Route path="/ai-assistant" element={<AiAssistantPage />} />
            <Route path="/settings" element={<ProfileSettingsPage role={role} onToast={setToast} />} />
            <Route path="/admin/classroom-qr" element={role === 'admin' ? <ClassroomQrPage /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/admin/classroom-qr/:lectureId" element={role === 'admin' ? <ClassroomQrPage /> : <Navigate to={dashboardPath} replace />} />
            <Route path="/profile" element={<Navigate to="/settings" replace />} />
            <Route path="/reports" element={<ReportsPage lectures={lectures} attendance={initialAttendance} onToast={setToast} />} />
            <Route path="*" element={<Navigate to="/teacher/dashboard" replace />} />
          </Routes>
        </Suspense>
        <CreateLectureModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} onSave={addLecture} />
        {toast && <div className="toast" role="status"><span className="toast-dot" />{toast}</div>}
      </AppShell>
    </LateAlertProvider>
  )
}

function App() {
  const [role, setRole] = useState<UserRole>('teacher')

  useEffect(() => {
    void currentUser()
      .then(({ user }) => setRole(user.role))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status !== 401) {
          console.error('Unable to restore the Lecture IQ session:', error)
        }
      })
  }, [])

  return (
    <HashRouter>
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage onLogin={setRole} />} />
          <Route path="/register" element={<RegistrationPage onRegister={setRole} />} />
          <Route path="*" element={<Workspace role={role} />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}

export default App
