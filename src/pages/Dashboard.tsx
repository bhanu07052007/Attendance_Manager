import { ArrowRight, BookOpen, CalendarClock, CircleCheck, RefreshCw, Target } from 'lucide-react'
import { fmtPct } from '../lib/attendance'
import { DAY_NAMES, dayIndex, getSubjectFromTimetable, minutesOf, toMinutes } from '../lib/dates'
import { useNow } from '../lib/useNow'
import type {
  AttendanceAnalyticsResponse,
  BackendAttendanceRecord,
  BackendAttendanceStatus,
  OverallSummary,
  SubjectDoc,
  TimetableEntry,
} from '../types/api'
import { DailyDisclaimer } from '../components/dashboard/DailyDisclaimer'
import { TimetableUpload } from '../components/dashboard/TimetableUpload'
import { TodaysClasses } from '../components/dashboard/TodaysClasses'
import { WeeklyTimetable } from '../components/dashboard/WeeklyTimetable'
import { Button, Card, PageHeader, cx } from '../components/ui'

export function Dashboard({
  subjects,
  timetable,
  todayRecords,
  analytics,
  overall,
  loading,
  error,
  savingId,
  markError,
  onMark,
  onRefresh,
  onNavigate,
}: {
  subjects: SubjectDoc[]
  timetable: TimetableEntry[]
  todayRecords: BackendAttendanceRecord[]
  analytics: AttendanceAnalyticsResponse | null
  overall: OverallSummary | null
  loading: boolean
  error: string | null
  savingId: string | null
  markError: string | null
  onMark: (entry: TimetableEntry, status: BackendAttendanceStatus | null, existing?: BackendAttendanceRecord) => void
  onRefresh: () => void
  onNavigate: (page: 'schedule' | 'calculator' | 'history' | 'mess') => void
}) {
  const now = useNow()
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]
  const nowMinutes = minutesOf(now)

  const todayClasses = timetable
    .filter((entry) => entry.day === todayName)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const nextClass =
    todayClasses.find((entry) => toMinutes(entry.endTime) > nowMinutes) ?? null
  const nextSubject = nextClass ? getSubjectFromTimetable(nextClass) : null

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Real-time overview of today's schedule, attendance progress, and weekly timetable."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button size="sm" variant="primary" onClick={() => onNavigate('schedule')}>
              Subjects & Timetable <ArrowRight className="size-3.5" />
            </Button>
          </div>
        }
      />

      {/* Live Attendance Overview Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Overall attendance</span>
            <Target className="size-4 text-fg" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg tabular">
            {overall && overall.conducted > 0 ? fmtPct(overall.pct) : '—'}
          </div>
          <div className="mt-1 text-xs text-fg-3">
            {overall
              ? overall.conducted > 0
                ? `${overall.attended} / ${overall.conducted} classes · target ${overall.requiredPercentage}%`
                : `Target ${overall.requiredPercentage}% · no records yet`
              : 'Configure attendance settings in Calculator'}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Registered subjects</span>
            <BookOpen className="size-4 text-fg" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg tabular">{subjects.length}</div>
          <button
            onClick={() => onNavigate('schedule')}
            className="mt-1 text-xs text-fg-2 underline-offset-4 hover:underline"
          >
            Manage subjects
          </button>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Today&apos;s classes</span>
            <CircleCheck className="size-4 text-fg" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg tabular">{todayClasses.length}</div>
          <div className="mt-1 text-xs text-fg-3 tabular">
            {todayRecords.length} marked today ({todayName})
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Next class today</span>
            <CalendarClock className="size-4 text-fg" />
          </div>
          {nextClass && nextSubject ? (
            <>
              <div className="mt-3 truncate text-lg font-semibold text-fg">{nextSubject.name}</div>
              <div className="mt-1 text-xs text-fg-3 tabular">
                {nextClass.startTime}–{nextClass.endTime}
                {nextClass.classroom ? ` · ${nextClass.classroom}` : ''}
              </div>
            </>
          ) : (
            <>
              <div className="mt-3 text-lg font-semibold text-fg">No more today</div>
              <div className="mt-1 text-xs text-fg-3">
                {todayClasses.length === 0 ? 'No classes scheduled today' : 'All classes completed'}
              </div>
            </>
          )}
        </Card>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        <TodaysClasses
          now={now}
          timetable={timetable}
          todayRecords={todayRecords}
          loading={loading}
          error={error}
          savingId={savingId}
          markError={markError}
          onMark={onMark}
          onManageSchedule={() => onNavigate('schedule')}
        />
        <div className="min-w-0 space-y-6">
          <WeeklyTimetable
            now={now}
            timetable={timetable}
            onManageSchedule={() => onNavigate('schedule')}
          />
          <TimetableUpload />
        </div>
      </div>

      <DailyDisclaimer
        now={now}
        timetable={timetable}
        todayRecords={todayRecords}
        analytics={analytics}
      />
    </div>
  )
}
