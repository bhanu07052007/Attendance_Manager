import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { AppShell, type Page } from './components/Shell'
import { SLOTS, TIMETABLE, TODAY, isCancelled } from './data/academic'
import { dayIndex, minutesOf, toMinutes } from './lib/dates'
import { type Mark } from './lib/attendance'
import { getApiErrorMessage, setUnauthorizedHandler } from './services/api'
import { clearSession, getStoredSession } from './services/authService'
import { computeOverallSummary, getAttendanceAnalytics } from './services/attendanceService'
import type { AttendanceAnalyticsResponse, AuthUser } from './types/api'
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

/** Sample starting state for Dashboard's interactive daily schedule view. */
function initialMarks(): Record<number, Mark> {
  const day = dayIndex(TODAY)
  if (day > 5) return {}
  const first = TIMETABLE[day].findIndex(
    (s, i) => s && !isCancelled(day, i) && minutesOf(TODAY) >= toMinutes(SLOTS[i].end),
  )
  return first >= 0 ? { [first]: 'present' } : {}
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredSession()?.user ?? null)
  const [sessionMessage, setSessionMessage] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [marks, setMarks] = useState<Record<number, Mark>>(initialMarks)

  const [analytics, setAnalytics] = useState<AttendanceAnalyticsResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)
  const [settingsMissing, setSettingsMissing] = useState(false)

  const handleLogout = useCallback((reason?: string) => {
    clearSession()
    setUser(null)
    setAnalytics(null)
    setAnalyticsError(null)
    setSettingsMissing(false)
    setPage('dashboard')
    setSessionMessage(reason ?? null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      handleLogout(msg || 'Your session has expired. Please sign in again.')
    })
    return () => setUnauthorizedHandler(null)
  }, [handleLogout])

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    setAnalyticsError(null)
    setSettingsMissing(false)
    try {
      const response = await getAttendanceAnalytics()
      setAnalytics(response)
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 400 &&
        typeof error.response?.data?.message === 'string' &&
        error.response.data.message.toLowerCase().includes('settings')
      ) {
        setAnalytics(null)
        setSettingsMissing(true)
        setAnalyticsError(error.response.data.message)
      } else if (axios.isAxiosError(error) && error.response?.status === 401) {
        // Unauthorized handler already clears session and shows login.
        return
      } else {
        setAnalytics(null)
        setAnalyticsError(getApiErrorMessage(error, 'Unable to load attendance analytics.'))
      }
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) {
      void loadAnalytics()
    }
  }, [user, loadAnalytics])

  const overall = useMemo(
    () => (analytics ? computeOverallSummary(analytics.data, analytics.settings) : null),
    [analytics],
  )

  useEffect(() => {
    document.title = user ? `${TITLES[page]} · IIITDM Attendance System` : 'Sign In · IIITDM Attendance System'
    window.scrollTo({ top: 0 })
  }, [user, page])

  if (!user) {
    return (
      <Login
        sessionMessage={sessionMessage}
        onSignIn={(authenticatedUser) => {
          setSessionMessage(null)
          setPage('dashboard')
          setUser(authenticatedUser)
        }}
      />
    )
  }

  return (
    <AppShell
      user={user}
      page={page}
      onNavigate={setPage}
      onLogout={() => handleLogout()}
      overall={overall}
      analyticsLoading={analyticsLoading}
    >
      {page === 'dashboard' && <Dashboard marks={marks} onMark={(slot, m) => setMarks((p) => ({ ...p, [slot]: m }))} />}
      {page === 'calculator' && (
        <AttendanceCalculator
          user={user}
          analytics={analytics}
          loading={analyticsLoading}
          error={analyticsError}
          settingsMissing={settingsMissing}
          onRetry={loadAnalytics}
        />
      )}
      {page === 'mess' && <MessMenu />}
      {page === 'history' && <AbsenceHistory />}
    </AppShell>
  )
}
