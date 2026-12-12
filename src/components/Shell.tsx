import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bell,
  CalendarX2,
  Calculator,
  ChevronDown,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { NOTICES, STUDENT } from '../data/academic'
import { fmtShort, fromISO } from '../lib/dates'
import { fmtPct, type Stats } from '../lib/attendance'
import { useNow } from '../lib/useNow'
import { IconButton, Logo, cx } from './ui'

export type Page = 'dashboard' | 'calculator' | 'mess' | 'history'

export const NAV: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calculator', label: 'Attendance Calculator', icon: Calculator },
  { id: 'mess', label: 'Mess Menu', icon: UtensilsCrossed },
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

function Header({ onNavigate, onLogout, onMenu }: { onNavigate: (p: Page) => void; onLogout: () => void; onMenu: () => void }) {
  const now = useNow()
  const [bell, setBell] = useState(false)
  const [profile, setProfile] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)
  const profRef = useRef<HTMLDivElement>(null)
  useOutside(bellRef, () => setBell(false))
  useOutside(profRef, () => setProfile(false))
  const notices = NOTICES.slice(0, 5)

  return (
    <header className="sticky top-0 z-40 border-b border-line-2 bg-ink/90 backdrop-blur-md">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
        <button onClick={() => onNavigate('dashboard')} className="shrink-0" aria-label="Go to dashboard">
          <Logo />
        </button>
        <div className="mx-2 hidden h-8 w-px bg-line-2 md:block" />
        <div className="hidden min-w-0 md:block">
          <div className="truncate text-sm font-medium text-fg">
            {greeting(now.getHours())}, {STUDENT.firstName}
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
              <span className="absolute top-2 right-2 size-2 rounded-full bg-fg ring-2 ring-card" />
            </IconButton>
            {bell && (
              <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-card shadow-card">
                <div className="flex items-center justify-between border-b border-line-2 px-4 py-3">
                  <span className="text-sm font-semibold text-fg">Notifications</span>
                  <span className="text-xs text-fg-3">{notices.length} new</span>
                </div>
                <ul className="max-h-80 divide-y divide-line-2 overflow-auto">
                  {notices.map((n) => (
                    <li key={n.id} className="px-4 py-3 hover:bg-card-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-medium text-fg">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-fg-4">{fmtShort(fromISO(n.date))}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-fg-3">{n.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div ref={profRef} className="relative">
            <button
              onClick={() => setProfile((p) => !p)}
              className="flex items-center gap-2.5 rounded-lg border border-transparent py-1 pr-2 pl-1 transition-colors hover:border-line hover:bg-card"
              aria-expanded={profile}
            >
              <span className="inline-flex size-8 items-center justify-center rounded-full border border-line bg-raised text-xs font-semibold text-fg">
                AM
              </span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block text-[13px] font-medium text-fg">{STUDENT.name}</span>
                <span className="block text-[11px] text-fg-3 tabular">{STUDENT.roll}</span>
              </span>
              <ChevronDown className="hidden size-4 text-fg-3 lg:block" />
            </button>
            {profile && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl border border-line bg-card p-2 shadow-card">
                <div className="px-3 py-2">
                  <div className="text-sm font-medium text-fg">{STUDENT.name}</div>
                  <div className="text-xs text-fg-3">{STUDENT.roll}</div>
                  <div className="mt-1 text-xs text-fg-3">
                    {STUDENT.programme} · {STUDENT.semester}
                  </div>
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
}: {
  page: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  overall: Stats
}) {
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
                  'group relative flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-fg transition-colors',
                  active ? 'bg-raised' : 'hover:bg-card-2',
                )}
              >
                {active && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-fg" />}
                <span className="w-4 text-[11px] text-fg-4 tabular">{String(i + 1).padStart(2, '0')}</span>
                <Icon className="size-[18px] text-fg" />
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
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-fg tabular">{fmtPct(overall.pct)}</span>
            <span className="text-xs text-fg-3">target 75%</span>
          </div>
          <div className="relative mt-3 h-1.5 rounded-full bg-track">
            <div className="h-full rounded-full bg-fg" style={{ width: `${Math.min(100, overall.pct)}%` }} />
            <span className="absolute -top-1 h-3.5 w-0.5 rounded bg-fg-3" style={{ left: '75%' }} />
          </div>
          <div className="mt-2 text-xs text-fg-3 tabular">
            {overall.attended} of {overall.conducted} classes attended
          </div>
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
  page,
  onNavigate,
  onLogout,
  overall,
  children,
}: {
  page: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  overall: Stats
  children: ReactNode
}) {
  const [drawer, setDrawer] = useState(false)
  const go = (p: Page) => {
    setDrawer(false)
    onNavigate(p)
  }
  return (
    <div className="min-h-screen bg-sunken">
      <Header onNavigate={go} onLogout={onLogout} onMenu={() => setDrawer(true)} />
      <div className="flex">
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-l border-line-2 bg-side lg:block">
          <SidebarNav page={page} onNavigate={go} onLogout={onLogout} overall={overall} />
        </aside>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setDrawer(false)} />
          <aside className="absolute top-0 right-0 flex h-full w-72 flex-col border-l border-line bg-side">
            <div className="flex h-16 items-center justify-between border-b border-line-2 px-4">
              <Logo />
              <IconButton label="Close navigation" onClick={() => setDrawer(false)}>
                <X className="size-[18px]" />
              </IconButton>
            </div>
            <div className="flex-1">
              <SidebarNav page={page} onNavigate={go} onLogout={onLogout} overall={overall} />
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
