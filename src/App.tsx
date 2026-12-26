import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { AppShell, type Page } from './components/Shell'
import { toISO } from './lib/dates'
import { getApiErrorMessage, setUnauthorizedHandler } from './services/api'
import {
  clearSession,
  getStoredSession,
  logoutSession,
  verifyActiveSession,
} from './services/authService'
import {
  computeOverallSummary,
  getAttendanceAnalytics,
  getAttendanceHistory,
  getPendingAttendance,
  markAttendance,
  updateAttendance,
} from './services/attendanceService'
import { getSubjects } from './services/subjectService'
import { getTimetable } from './services/timetableService'
import { getExtraClasses } from './services/extraClassService'
import type {
  AttendanceAnalyticsResponse,
  AuthUser,
  BackendAttendanceRecord,
  BackendAttendanceStatus,
  ExtraClassDoc,
  PendingAttendanceItem,
  SubjectDoc,
  TimetableEntry,
} from './types/api'
import type { TodayClassOccurrence } from './components/dashboard/TodaysClasses'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { ScheduleManager } from './pages/ScheduleManager'
import { AttendanceCalculator } from './pages/AttendanceCalculator'
import { AbsenceHistory } from './pages/AbsenceHistory'

const TITLES: Record<Page, string> = {
  dashboard: 'Dashboard',
  schedule: 'Subjects & Timetable',
  calculator: 'Attendance Calculator',
  history: 'Absence History',
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredSession()?.user ?? null)
  const [sessionMessage, setSessionMessage] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('dashboard')

  // Live backend state
  const [subjects, setSubjects] = useState<SubjectDoc[]>([])
  const [timetable, setTimetable] = useState<TimetableEntry[]>([])
  const [extraClasses, setExtraClasses] = useState<ExtraClassDoc[]>([])
  const [todayRecords, setTodayRecords] = useState<BackendAttendanceRecord[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  const [pending, setPending] = useState<PendingAttendanceItem[]>([])
  const [pendingLoading, setPendingLoading] = useState(false)
  const [pendingError, setPendingError] = useState<string | null>(null)
  const [pendingSavingId, setPendingSavingId] = useState<string | null>(null)

  const [analytics, setAnalytics] = useState<AttendanceAnalyticsResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)
  const [settingsMissing, setSettingsMissing] = useState(false)

  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [markError, setMarkError] = useState<string | null>(null)
  const [historyRefreshToken, setHistoryRefreshToken] = useState(0)

  const resetLocalState = useCallback((reason?: string) => {
    clearSession()
    setUser(null)
    setSubjects([])
    setTimetable([])
    setExtraClasses([])
    setTodayRecords([])
    setPending([])
    setPendingError(null)
    setScheduleError(null)
    setAnalytics(null)
    setAnalyticsError(null)
    setSettingsMissing(false)
    setMarkError(null)
    setSavingKey(null)
    setPendingSavingId(null)
    setPage('dashboard')
    setSessionMessage(reason ?? null)
  }, [])

  const handleLogout = useCallback((reason?: string, revokeRemote = true) => {
    if (revokeRemote) {
      void logoutSession().finally(() => resetLocalState(reason))
    } else {
      resetLocalState(reason)
    }
  }, [resetLocalState])

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      handleLogout(msg || 'Your session has expired. Please sign in again.', false)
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

  const loadPending = useCallback(async () => {
    setPendingLoading(true)
    setPendingError(null)
    try {
      const response = await getPendingAttendance(toISO(new Date()))
      setPending(response.pending)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        return
      }
      setPendingError(getApiErrorMessage(error, 'Unable to load pending attendance reminders.'))
    } finally {
      setPendingLoading(false)
    }
  }, [])

  const loadScheduleData = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    const todayKey = toISO(new Date())
    try {
      const [subjectsData, timetableData, extraData, attendanceData] = await Promise.all([
        getSubjects(),
        getTimetable(),
        getExtraClasses(),
        getAttendanceHistory({ date: todayKey }),
      ])
      setSubjects(subjectsData)
      setTimetable(timetableData)
      setExtraClasses(extraData)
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
    await Promise.all([loadScheduleData(), loadAnalytics(), loadPending()])
    setHistoryRefreshToken((n) => n + 1)
  }, [loadScheduleData, loadAnalytics, loadPending])

  useEffect(() => {
    if (!user) return
    let active = true
    verifyActiveSession()
      .then((res) => {
        if (!active) return
        if (res.user) {
          setUser((prev) =>
            prev && prev.id === res.user.id && prev.name === res.user.name ? prev : res.user,
          )
        }
        void loadScheduleData()
        void loadAnalytics()
        void loadPending()
      })
      .catch(() => {
        // 401 handler clears session & redirects to Login automatically
      })
    return () => {
      active = false
    }
  }, [user?.id, loadScheduleData, loadAnalytics, loadPending])

  const handleMarkAttendance = useCallback(
    async (
      occurrence: TodayClassOccurrence,
      status: BackendAttendanceStatus,
      existing?: BackendAttendanceRecord,
    ) => {
      if (!occurrence.subjectId) {
        setMarkError('This class slot is missing a valid subject reference.')
        return
      }
      setMarkError(null)
      setSavingKey(occurrence.key)
      try {
        if (existing) {
          await updateAttendance(existing._id, status)
        } else {
          await markAttendance({
            subjectId: occurrence.subjectId,
            classType: occurrence.classType,
            timetableId: occurrence.classType === 'REGULAR' ? occurrence.timetableId : null,
            extraClassId: occurrence.classType === 'EXTRA' ? occurrence.extraClassId : null,
            date: toISO(new Date()),
            status,
          })
        }
        await refreshAll()
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          return
        }
        setMarkError(getApiErrorMessage(error, 'Unable to save attendance.'))
      } finally {
        setSavingKey(null)
      }
    },
    [refreshAll],
  )

  const handleResolvePending = useCallback(
    async (item: PendingAttendanceItem, status: BackendAttendanceStatus) => {
      setMarkError(null)
      setPendingSavingId(item.occurrenceId)
      try {
        await markAttendance({
          subjectId: item.subject._id,
          classType: item.classType,
          timetableId: item.classType === 'REGULAR' ? item.timetableId : null,
          extraClassId: item.classType === 'EXTRA' ? item.extraClassId : null,
          date: item.date,
          status,
        })
        await refreshAll()
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          return
        }
        setPendingError(getApiErrorMessage(error, 'Unable to update pending attendance.'))
      } finally {
        setPendingSavingId(null)
      }
    },
    [refreshAll],
  )

  const overall = useMemo(
    () => (analytics ? computeOverallSummary(analytics.data, analytics.settings, analytics.overall) : null),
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
      ? `${TITLES[page]} · Attendance Portal`
      : 'Sign In · Attendance Portal'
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
      onNavigate={(nextPage) => {
        setPage(nextPage)
        // Always refresh live figures when returning to analytics-backed views
        if (nextPage === 'dashboard' || nextPage === 'calculator') {
          void loadAnalytics()
          void loadPending()
        }
      }}
      onLogout={() => handleLogout()}
      overall={overall}
      shortfalls={shortfalls}
      pendingCount={pending.length}
      analyticsLoading={analyticsLoading}
    >
      {page === 'dashboard' && (
        <Dashboard
          subjects={subjects}
          timetable={timetable}
          extraClasses={extraClasses}
          todayRecords={todayRecords}
          pending={pending}
          pendingLoading={pendingLoading}
          pendingError={pendingError}
          analytics={analytics}
          overall={overall}
          loading={scheduleLoading || analyticsLoading}
          error={scheduleError}
          savingId={savingKey}
          pendingSavingId={pendingSavingId}
          markError={markError}
          onMark={(occ, status, existing) => void handleMarkAttendance(occ, status, existing)}
          onResolvePending={(item, status) => void handleResolvePending(item, status)}
          onRefresh={() => void refreshAll()}
          onNavigate={setPage}
        />
      )}
      {page === 'schedule' && (
        <ScheduleManager
          subjects={subjects}
          timetable={timetable}
          extraClasses={extraClasses}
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
      {page === 'history' && (
        <AbsenceHistory
          refreshToken={historyRefreshToken}
          onChanged={() => {
            void refreshAll()
          }}
        />
      )}
    </AppShell>
  )
}
