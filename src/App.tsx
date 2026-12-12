import { useEffect, useMemo, useState } from 'react'
import { AppShell, type Page } from './components/Shell'
import { SLOTS, TIMETABLE, TODAY, isCancelled } from './data/academic'
import { dayIndex, minutesOf, toMinutes } from './lib/dates'
import { overallStats, withTodayMarks, type Mark } from './lib/attendance'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { AttendanceCalculator } from './pages/AttendanceCalculator'
import { MessMenu } from './pages/MessMenu'
import { AbsenceHistory } from './pages/AbsenceHistory'

const TITLES: Record<Page, string> = {
  dashboard: 'Dashboard',
  calculator: 'Attendance Calculator',
  mess: 'Mess Menu',
  history: 'Absence History',
}

/** Sample starting state: the first finished class of the day is already marked present. */
function initialMarks(): Record<number, Mark> {
  const day = dayIndex(TODAY)
  if (day > 5) return {}
  const first = TIMETABLE[day].findIndex(
    (s, i) => s && !isCancelled(day, i) && minutesOf(TODAY) >= toMinutes(SLOTS[i].end),
  )
  return first >= 0 ? { [first]: 'present' } : {}
}

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [page, setPage] = useState<Page>('dashboard')
  const [marks, setMarks] = useState<Record<number, Mark>>(initialMarks)

  const records = useMemo(() => withTodayMarks(marks), [marks])
  const overall = useMemo(() => overallStats(records), [records])

  useEffect(() => {
    document.title = authed ? `${TITLES[page]} · IIITDM Attendance System` : 'Sign In · IIITDM Attendance System'
    window.scrollTo({ top: 0 })
  }, [authed, page])

  if (!authed)
    return (
      <Login
        onSignIn={() => {
          setPage('dashboard')
          setAuthed(true)
        }}
      />
    )

  return (
    <AppShell page={page} onNavigate={setPage} onLogout={() => setAuthed(false)} overall={overall}>
      {page === 'dashboard' && <Dashboard marks={marks} onMark={(slot, m) => setMarks((p) => ({ ...p, [slot]: m }))} />}
      {page === 'calculator' && <AttendanceCalculator records={records} />}
      {page === 'mess' && <MessMenu />}
      {page === 'history' && <AbsenceHistory records={records} />}
    </AppShell>
  )
}
