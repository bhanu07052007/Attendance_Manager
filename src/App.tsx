import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { AppShell, type Page } from './components/Shell'
import { getSubjectFromTimetable, toISO } from './lib/dates'
import { getApiErrorMessage, setUnauthorizedHandler } from './services/api'
import { clearSession, getStoredSession } from './services/authService'
import {
  computeOverallSummary,
  deleteAttendance,
  getAttendanceAnalytics,
  getAttendanceHistory,
  markAttendance,
  updateAttendance,
} from './services/attendanceService'
import { getSubjects } from './services/subjectService'
import { getTimetable } from './services/timetableService'
import type {
  AttendanceAnalyticsResponse,
  AuthUser,
  BackendAttendanceRecord,
  BackendAttendanceStatus,
  SubjectDoc,
  TimetableEntry,
} from './types/api'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { ScheduleManager } from './pages/ScheduleManager'
import { AttendanceCalculator } from './pages/AttendanceCalculator'
import { MessMenu } from './pages/MessMenu'
import { AbsenceHistory } from './pages/AbsenceHistory'

const TITLES: Record<Page, string> = {
  dashboard: 'Dashboard',
  schedule: 'Subjects & Timetable',
  calculator: 'Attendance Calculator',
  mess: 'Mess Menu',
  history: 'Absence History',
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredSession()?.user ?? null)
  const [sessionMessage, setSessionMessage] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('dashboard')

  // Real backend state
  const [subjects, setSubjects] = useState<SubjectDoc[]>([])
  const [timetable, setTimetable] = useState<TimetableEntry[]>([])
  const [todayRecords, setTodayRecords] = useState<BackendAttendanceRecord[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  const [analytics, setAnalytics] = useState<AttendanceAnalyticsResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)
  const [settingsMissing, setSettingsMissing] = useState(false)

  const [savingTimetableId, setSavingTimetableId] = useState<string | null>(null)
  const [markError, setMarkError] = useState<string | null>(null)
  const [historyRefreshToken, setHistoryRefreshToken] = useState(0)

  const handleLogout = useCallback((reason?: string) => {
    clearSession()
    setUser(null)
    setSubjects([])
    setTimetable([])
    setTodayRecords([])
    setScheduleError(null)
    setAnalytics(null)
    setAnalyticsError(null)
    setSettingsMissing(false)
    setMarkError(null)
    setSavingTimetableId(null)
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
        return
      } else {
        setAnalytics(null)
        setAnalyticsError(getApiErrorMessage(error, 'Unable to load attendance analytics.'))
      }
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  const loadScheduleData = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    const todayKey = toISO(new Date())
    try {
      const [subjectsData, timetableData, attendanceData] = await Promise.all([
        getSubjects(),
        getTimetable(),
        getAttendanceHistory({ date: todayKey }),
      ])
      setSubjects(subjectsData)
      setTimetable(timetableData)
      setTodayRecords(attendanceData.attendance)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        return
      }
      setScheduleError(getApiErrorMessage(error, 'Unable to load subjects and timetable.'))
    } finally {
      setScheduleLoading(false)
    }
  }, [])

  const refreshAll = useCallback(async () => {
    await Promise.all([loadScheduleData(), loadAnalytics()])
    setHistoryRefreshToken((n) => n + 1)
  }, [loadScheduleData, loadAnalytics])

  useEffect(() => {
    if (user) {
      void loadScheduleData()
      void loadAnalytics()
    }
  }, [user, loadScheduleData, loadAnalytics])

  const handleMarkAttendance = useCallback(
    async (
      entry: TimetableEntry,
      status: BackendAttendanceStatus | null,
      existing?: BackendAttendanceRecord,
    ) => {
      const subj = getSubjectFromTimetable(entry)
      if (!subj.id) {
        setMarkError('This timetable slot is missing a valid subject reference.')
        return
      }
      setMarkError(null)
      setSavingTimetableId(entry._id)
      try {
        if (status === null) {
          if (existing) {
            await deleteAttendance(existing._id)
          }
        } else if (existing) {
          await updateAttendance(existing._id, status)
        } else {
          await markAttendance({
            subjectId: subj.id,
            timetableId: entry._id,
            date: toISO(new Date()),
            status,
          })
        }
        const todayKey = toISO(new Date())
        const updatedToday = await getAttendanceHistory({ date: todayKey })
        setTodayRecords(updatedToday.attendance)
        await loadAnalytics()
        setHistoryRefreshToken((n) => n + 1)
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          return
        }
        setMarkError(getApiErrorMessage(error, 'Unable to save attendance.'))
      } finally {
        setSavingTimetableId(null)
      }
    },
    [loadAnalytics],
  )

  const overall = useMemo(
    () => (analytics ? computeOverallSummary(analytics.data, analytics.settings) : null),
    [analytics],
  )

  const shortfalls = useMemo(
    () =>
      analytics?.data.filter(
        (s) => s.totalConducted > 0 && s.currentPercentage < s.requiredPercentage,
      ) ?? [],
    [analytics],
  )

  useEffect(() => {
    document.title = user
      ? `${TITLES[page]} · IIITDM Attendance System`
      : 'Sign In · IIITDM Attendance System'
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
      shortfalls={shortfalls}
      analyticsLoading={analyticsLoading}
    >
      {page === 'dashboard' && (
        <Dashboard
          subjects={subjects}
          timetable={timetable}
          todayRecords={todayRecords}
          analytics={analytics}
          overall={overall}
          loading={scheduleLoading || analyticsLoading}
          error={scheduleError}
          savingId={savingTimetableId}
          markError={markError}
          onMark={(entry, status, existing) => void handleMarkAttendance(entry, status, existing)}
          onRefresh={() => void refreshAll()}
          onNavigate={setPage}
        />
      )}
      {page === 'schedule' && (
        <ScheduleManager
          subjects={subjects}
          timetable={timetable}
          loading={scheduleLoading}
          error={scheduleError}
          onRefresh={refreshAll}
        />
      )}
      {page === 'calculator' && (
        <AttendanceCalculator
          user={user}
          analytics={analytics}
          loading={analyticsLoading}
          error={analyticsError}
          settingsMissing={settingsMissing}
          onRetry={() => void loadAnalytics()}
          onManageSchedule={() => setPage('schedule')}
        />
      )}
      {page === 'mess' && <MessMenu />}
      {page === 'history' && (
        <AbsenceHistory
          refreshToken={historyRefreshToken}
          onChanged={() => {
            void loadScheduleData()
            void loadAnalytics()
          }}
        />
      )}
    </AppShell>
  )
}
