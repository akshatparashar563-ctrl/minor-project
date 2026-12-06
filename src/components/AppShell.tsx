import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  Bot,
  Camera,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Command,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Sun,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { NotificationCenter } from './ui'

export type UserRole = 'teacher' | 'student' | 'admin'

type NavItem = { label: string; to: string; icon: LucideIcon }

const navigationByRole: Record<UserRole, NavItem[]> = {
  teacher: [
    { label: 'Dashboard', to: '/teacher/dashboard', icon: LayoutDashboard },
    { label: 'Lecture planner', to: '/lectures', icon: BookOpen },
    { label: 'Timetable', to: '/timetable', icon: CalendarDays },
    { label: 'Live lecture', to: '/live-lecture', icon: ScanLine },
    { label: 'Generate attendance QR', to: '/teacher/attendance-qr', icon: QrCode },
    { label: 'QR attendance', to: '/attendance/qr', icon: Camera },
    { label: 'Attendance', to: '/attendance', icon: UsersRound },
    { label: 'Lecture history', to: '/lecture-history', icon: Activity },
    { label: 'Analytics', to: '/analytics', icon: Activity },
    { label: 'AI insights', to: '/ai-insights', icon: Sparkles },
    { label: 'AI assistant', to: '/ai-assistant', icon: Bot },
    { label: 'Reports', to: '/reports', icon: BookOpen },
    { label: 'Profile & settings', to: '/settings', icon: Settings },
  ],
  student: [
    { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
    { label: 'My timetable', to: '/timetable', icon: CalendarDays },
    { label: 'QR attendance', to: '/attendance/qr', icon: ScanLine },
    { label: 'Lecture history', to: '/lecture-history', icon: Activity },
    { label: 'AI assistant', to: '/ai-assistant', icon: Bot },
    { label: 'Profile & settings', to: '/settings', icon: Settings },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Classroom QR display', to: '/admin/classroom-qr', icon: Camera },
    { label: 'Timetable', to: '/timetable', icon: CalendarDays },
    { label: 'Attendance', to: '/attendance', icon: UsersRound },
    { label: 'Lecture history', to: '/lecture-history', icon: Activity },
    { label: 'Analytics', to: '/analytics', icon: Activity },
    { label: 'AI insights', to: '/ai-insights', icon: Sparkles },
    { label: 'AI assistant', to: '/ai-assistant', icon: Bot },
    { label: 'Profile & settings', to: '/settings', icon: Settings },
  ],
}

const pageNames: Record<string, string> = {
  '/dashboard': 'Teacher dashboard',
  '/teacher/dashboard': 'Teacher dashboard',
  '/student/dashboard': 'Student dashboard',
  '/admin/dashboard': 'Admin dashboard',
  '/admin/classroom-qr': 'Classroom QR display',
  '/lectures': 'Lecture planner',
  '/timetable': 'Timetable',
  '/live-lecture': 'Live lecture',
  '/teacher/attendance-qr': 'Generate attendance QR',
  '/attendance/qr': 'QR attendance',
  '/attendance': 'Attendance management',
  '/lecture-history': 'Lecture history',
  '/analytics': 'Analytics dashboard',
  '/ai-insights': 'AI insights',
  '/ai-assistant': 'AI assistant',
  '/reports': 'Reports & exports',
  '/settings': 'Profile & settings',
}

const profileByRole: Record<UserRole, { initials: string; name: string; detail: string; workspace: string }> = {
  teacher: { initials: 'AM', name: 'Alex Morgan', detail: 'Teacher · Computer Science', workspace: 'Faculty workspace' },
  student: { initials: 'JR', name: 'Jamie Rivera', detail: 'Student · Year 2', workspace: 'Student workspace' },
  admin: { initials: 'SK', name: 'Samira Khan', detail: 'Administrator', workspace: 'College administration' },
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

type AppShellProps = {
  children: ReactNode
  role: UserRole
  onCreate: () => void
  onToggleTheme: () => void
  onLogout: () => Promise<void>
  isDark: boolean
  search: string
  onSearchChange: (value: string) => void
}

export function AppShell({
  children,
  role,
  onCreate,
  onToggleTheme,
  onLogout,
  isDark,
  search,
  onSearchChange,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const profile = profileByRole[role]
  const pageName = pageNames[location.pathname] ?? 'Lecture IQ'
  const isBackendFeaturePage = (role === 'teacher' && location.pathname === '/attendance/qr') || location.pathname.startsWith('/admin/classroom-qr')

  async function signOut() {
    setLogoutError('')
    try {
      await onLogout()
      setProfileOpen(false)
      navigate('/login')
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Sign out failed. Please try again.')
    }
  }

  return (
    <div className="app-shell">
      <ScrollToTop />
      {mobileOpen && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><GraduationCap size={22} strokeWidth={2.2} /></div>
          <div>
            <div className="brand-name">lecture<span>iq</span></div>
            <div className="brand-caption">LEARNING, IN FOCUS</div>
          </div>
          <button aria-label="Close navigation" className="icon-button mobile-close" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>

        <div className="workspace-picker">
          <div className="workspace-avatar">N</div>
          <div className="workspace-copy"><span>Northstar College</span><small>{profile.workspace}</small></div>
          <ChevronDown size={15} className="muted-icon" />
        </div>

        <div className="nav-heading">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigationByRole[role].map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              {role === 'teacher' && label === 'Attendance' && <span className="nav-count">2</span>}
            </NavLink>
          ))}
        </nav>

        {role === 'teacher' && (
          <>
            <div className="nav-heading tools-heading">QUICK ACTION</div>
            <button className="nav-link" onClick={onCreate}><Plus size={18} strokeWidth={1.9} /><span>Plan a lecture</span></button>
          </>
        )}

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17} /></div>
            <div><strong>Need a hand?</strong><span>Visit the help center</span></div>
          </div>
          <div className="sidebar-profile">
            <div className="teacher-avatar">{profile.initials}</div>
            <div className="workspace-copy"><span>{profile.name}</span><small>{profile.detail}</small></div>
            <Link to="/settings" className="icon-button profile-settings" aria-label="Open profile and settings"><Settings size={17} /></Link>
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
            <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageName}</strong></div>
          </div>

          <div className="topbar-actions">
            {searchOpen ? (
              <div className="top-search">
                <Search size={16} />
                <input
                  autoFocus
                  aria-label="Search lectures and students"
                  placeholder="Search lectures or students..."
                  value={search}
                  onChange={(event) => onSearchChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      onSearchChange('')
                      setSearchOpen(false)
                    }
                  }}
                />
                <button className="search-close" aria-label="Close search" onClick={() => { onSearchChange(''); setSearchOpen(false) }}><X size={15} /></button>
              </div>
            ) : (
              <button className="icon-button header-search" aria-label="Open search" onClick={() => setSearchOpen(true)}>
                <Search size={18} /><span className="search-shortcut"><Command size={11} /> K</span>
              </button>
            )}

            <NotificationCenter />
            <button className="icon-button theme-button" aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={onToggleTheme}>
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="popover-anchor">
              <button className="user-menu-button" aria-expanded={profileOpen} onClick={() => setProfileOpen((current) => !current)}>
                <span className="teacher-avatar small-avatar">{profile.initials}</span>
                <span className="user-menu-copy"><strong>{profile.name}</strong><small>{role[0].toUpperCase() + role.slice(1)}</small></span>
                <ChevronDown size={14} className="muted-icon" />
              </button>
              {profileOpen && (
                <div className="popover profile-popover">
                  <div className="profile-popover-title">{profile.name}</div>
                  <div className="profile-popover-copy">{profile.detail}<br />Secure Lecture IQ session</div>
                  {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
                  <Link className="popover-action-link" to="/settings" onClick={() => setProfileOpen(false)}>Profile & settings</Link>
                  <button className="popover-action" onClick={() => void signOut()}>Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">{children}</div>
        <footer className="app-footer">
          <span>Lecture IQ <b>·</b> {role[0].toUpperCase() + role.slice(1)} workspace</span>
          <span className="demo-indicator"><i />{isBackendFeaturePage ? 'Late alerts · backend verified' : 'Other dashboard records · mock data'}</span>
        </footer>
      </main>
    </div>
  )
}
