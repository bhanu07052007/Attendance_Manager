import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bell,
  BookOpen,
  CalendarX2,
  Calculator,
  ChevronDown,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import { fmtPct } from '../lib/attendance'
import { useNow } from '../lib/useNow'
import type { AuthUser, OverallSummary, SubjectAttendanceAnalytics } from '../types/api'
import { IconButton, Logo, cx } from './ui'

export type Page = 'dashboard' | 'schedule' | 'calculator' | 'history'

export const NAV: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'schedule', label: 'Subjects & Timetable', icon: BookOpen },
  { id: 'calculator', label: 'Attendance Calculator', icon: Calculator },
  { id: 'history', label: 'Absence History', icon: CalendarX2 },
]

function greeting(h: number) {
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function useOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut()
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [ref, onOut])
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'ST'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function firstNameOf(name: string) {
  return name.trim().split(/\s+/)[0] || 'Student'
}

function Header({
  user,
  shortfalls,
  pendingCount,
  onNavigate,
  onLogout,
  onMenu,
}: {
  user: AuthUser
  shortfalls: SubjectAttendanceAnalytics[]
  pendingCount: number
  onNavigate: (p: Page) => void
  onLogout: () => void
  onMenu: () => void
}) {
  const now = useNow()
  const [bell, setBell] = useState(false)
  const [profile, setProfile] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)
  const profRef = useRef<HTMLDivElement>(null)
  useOutside(bellRef, () => setBell(false))
  useOutside(profRef, () => setProfile(false))
  const initials = initialsOf(user.name)
  const firstName = firstNameOf(user.name)
  const alertTotal = shortfalls.length + (pendingCount > 0 ? 1 : 0)

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-side/90 backdrop-blur-md">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
        <button onClick={() => onNavigate('dashboard')} className="shrink-0" aria-label="Go to dashboard">
          <Logo />
        </button>
        <div className="mx-2 hidden h-8 w-px bg-line-2 md:block" />
        <div className="hidden min-w-0 md:block">
          <div className="truncate text-sm font-medium text-fg-strong">
            {greeting(now.getHours())}, {firstName}
          </div>
          <div className="truncate text-xs text-fg-3">Welcome back to your academic day</div>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2.5 rounded-lg border border-line-2 bg-card px-3 py-1.5 sm:flex">
            <Clock className="size-4 text-fg-3" />
            <div className="leading-tight">
              <div className="text-[13px] font-medium text-fg tabular">
                {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
              </div>
              <div className="text-[11px] text-fg-3">
                {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>

          <div ref={bellRef} className="relative">
            <IconButton label="Notifications" onClick={() => setBell((b) => !b)} aria-expanded={bell}>
              <Bell className="size-[18px]" />
              {alertTotal > 0 && (
                <span className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-card-2" />
              )}
            </IconButton>
            {bell && (
              <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-card shadow-card">
                <div className="flex items-center justify-between border-b border-line-2 px-4 py-3">
                  <span className="text-sm font-semibold text-fg-strong">Attendance Alerts</span>
                  <span className="text-xs text-fg-3">{alertTotal}</span>
                </div>
                {alertTotal === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-fg-3">
                    No shortfalls or pending attendance reminders.
                  </p>
                ) : (
                  <ul className="max-h-80 divide-y divide-line-2 overflow-auto">
                    {pendingCount > 0 && (
                      <li>
                        <button
                          onClick={() => {
                            setBell(false)
                            onNavigate('dashboard')
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-card-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] font-medium text-fg">Pending Attendance Reminder</span>
                            <span className="shrink-0 text-[11px] font-semibold text-cancelled tabular">{pendingCount}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-fg-3">
                            Update attendance for previous {pendingCount === 1 ? 'class' : 'classes'} from your dashboard.
                          </p>
                        </button>
                      </li>
                    )}
                    {shortfalls.map((s) => (
                      <li key={s.subjectId} className="px-4 py-3 hover:bg-card-2">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[13px] font-medium text-fg">{s.subjectName}</span>
                          <span className="shrink-0 text-[11px] font-semibold text-absent tabular">
                            {fmtPct(s.currentPercentage)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-fg-3">
                          Below {s.requiredPercentage}% target · attend next {s.classesToAttendForRequired ?? '—'} classes
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div ref={profRef} className="relative">
            <button
              onClick={() => setProfile((p) => !p)}
              className="flex items-center gap-2.5 rounded-lg border border-transparent py-1 pr-2 pl-1 transition-colors hover:border-line hover:bg-card"
              aria-expanded={profile}
            >
              <span className="inline-flex size-8 items-center justify-center rounded-full border border-accent/40 bg-accent/15 text-xs font-semibold text-fg-strong">
                {initials}
              </span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block text-[13px] font-medium text-fg">{user.name}</span>
                <span className="block text-[11px] text-fg-3">{user.email}</span>
              </span>
              <ChevronDown className="hidden size-4 text-fg-3 lg:block" />
            </button>
            {profile && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl border border-line bg-card p-2 shadow-card">
                <div className="px-3 py-2">
                  <div className="text-sm font-medium text-fg">{user.name}</div>
                  <div className="truncate text-xs text-fg-3">{user.email}</div>
                  <div className="mt-1 text-xs text-fg-3 capitalize">{user.role}</div>
                </div>
                <div className="my-1 h-px bg-line-2" />
                <button
                  onClick={onLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-fg hover:bg-raised"
                >
                  <LogOut className="size-4" /> Logout
                </button>
              </div>
            )}
          </div>

          <IconButton label="Open navigation" className="lg:hidden" onClick={onMenu}>
            <Menu className="size-[18px]" />
          </IconButton>
        </div>
      </div>
    </header>
  )
}

function SidebarNav({
  page,
  onNavigate,
  onLogout,
  overall,
  analyticsLoading,
}: {
  page: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  overall: OverallSummary | null
  analyticsLoading?: boolean
}) {
  const target = overall?.requiredPercentage ?? 0
  return (
    <nav aria-label="Main navigation" className="flex h-full flex-col p-4">
      <div className="px-2 pb-3 text-[11px] font-medium tracking-[0.14em] text-fg-4 uppercase">Navigation</div>
      <ul className="space-y-1">
        {NAV.map((n, i) => {
          const active = page === n.id
          const Icon = n.icon
          return (
            <li key={n.id}>
              <button
                onClick={() => onNavigate(n.id)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'group relative flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent/15 text-fg-strong'
                    : 'text-fg-2 hover:bg-card-2 hover:text-fg-strong',
                )}
              >
                {active && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-accent" />}
                <span className="w-4 text-[11px] text-fg-4 tabular">{String(i + 1).padStart(2, '0')}</span>
                <Icon className={cx('size-[18px]', active ? 'text-accent' : 'text-fg-3 group-hover:text-fg')} />
                <span className="truncate">{n.label}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-auto space-y-3">
        <button
          onClick={() => onNavigate('calculator')}
          className="w-full rounded-xl border border-line bg-card p-4 text-left transition-colors hover:bg-card-2"
        >
          <div className="text-[11px] font-medium tracking-wide text-fg-3 uppercase">Overall attendance</div>
          {analyticsLoading ? (
            <div className="mt-2 text-xs text-fg-3">Loading attendance…</div>
          ) : overall ? (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-fg-strong tabular">
                  {overall.conducted > 0 ? fmtPct(overall.pct) : '—'}
                </span>
                {target > 0 && <span className="text-xs text-fg-3">target {target}%</span>}
              </div>
              <div className="relative mt-3 h-1.5 rounded-full bg-track">
                <div
                  className={cx(
                    'h-full rounded-full transition-all',
                    overall.conducted === 0
                      ? 'bg-accent'
                      : overall.pct >= target
                        ? 'bg-present'
                        : 'bg-absent',
                  )}
                  style={{ width: `${Math.min(100, overall.conducted > 0 ? overall.pct : 0)}%` }}
                />
                {target > 0 && (
                  <span className="absolute -top-1 h-3.5 w-0.5 rounded bg-fg-2" style={{ left: `${target}%` }} />
                )}
              </div>
              <div className="mt-2 text-xs text-fg-3 tabular">
                {overall.conducted > 0
                  ? `${overall.attended} of ${overall.conducted} classes attended`
                  : 'No conducted classes yet'}
              </div>
            </>
          ) : (
            <div className="mt-2 text-xs text-fg-3">Open calculator to configure or view analytics.</div>
          )}
        </button>
        <button
          onClick={onLogout}
          className="flex h-11 w-full items-center gap-3 rounded-lg border border-line-2 px-3 text-sm font-medium text-fg transition-colors hover:bg-card-2"
        >
          <span className="w-4 text-[11px] text-fg-4 tabular">05</span>
          <LogOut className="size-[18px]" /> Logout
        </button>
      </div>
    </nav>
  )
}

export function AppShell({
  user,
  page,
  onNavigate,
  onLogout,
  overall,
  shortfalls,
  pendingCount,
  analyticsLoading,
  children,
}: {
  user: AuthUser
  page: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  overall: OverallSummary | null
  shortfalls: SubjectAttendanceAnalytics[]
  pendingCount: number
  analyticsLoading?: boolean
  children: ReactNode
}) {
  const [drawer, setDrawer] = useState(false)
  const go = (p: Page) => {
    setDrawer(false)
    onNavigate(p)
  }
  return (
    <div className="min-h-screen bg-sunken">
      <Header
        user={user}
        shortfalls={shortfalls}
        pendingCount={pendingCount}
        onNavigate={go}
        onLogout={onLogout}
        onMenu={() => setDrawer(true)}
      />
      <div className="flex">
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-l border-line bg-side lg:block">
          <SidebarNav
            page={page}
            onNavigate={go}
            onLogout={onLogout}
            overall={overall}
            analyticsLoading={analyticsLoading}
          />
        </aside>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={() => setDrawer(false)} />
          <aside className="absolute top-0 right-0 flex h-full w-72 flex-col border-l border-line bg-side">
            <div className="flex h-16 items-center justify-between border-b border-line-2 px-4">
              <Logo />
              <IconButton label="Close navigation" onClick={() => setDrawer(false)}>
                <X className="size-[18px]" />
              </IconButton>
            </div>
            <div className="flex-1">
              <SidebarNav
                page={page}
                onNavigate={go}
                onLogout={onLogout}
                overall={overall}
                analyticsLoading={analyticsLoading}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
