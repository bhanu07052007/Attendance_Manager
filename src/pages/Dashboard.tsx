import { AlertTriangle, ArrowRight, BookOpen, CalendarClock, CircleCheck, RefreshCw, Target } from 'lucide-react'
import { fmtPct } from '../lib/attendance'
import {
  DAY_NAMES,
  dayIndex,
  getSubjectFromTimetable,
  minutesOf,
  normalizeDateKey,
  toISO,
  toMinutes,
} from '../lib/dates'
import { useNow } from '../lib/useNow'
import type {
  AttendanceAnalyticsResponse,
  BackendAttendanceRecord,
  BackendAttendanceStatus,
  ExtraClassDoc,
  OverallSummary,
  PendingAttendanceItem,
  SubjectDoc,
  TimetableEntry,
} from '../types/api'
import { PendingReminders } from '../components/dashboard/PendingReminders'
import { TodaysClasses, type TodayClassOccurrence } from '../components/dashboard/TodaysClasses'
import { WeeklyTimetable } from '../components/dashboard/WeeklyTimetable'
import { Button, Card, Pill, PageHeader, cx } from '../components/ui'

export function Dashboard({
  subjects,
  timetable,
  extraClasses,
  todayRecords,
  pending,
  pendingLoading,
  pendingError,
  analytics,
  overall,
  loading,
  error,
  savingId,
  pendingSavingId,
  markError,
  onMark,
  onResolvePending,
  onRefresh,
  onNavigate,
}: {
  subjects: SubjectDoc[]
  timetable: TimetableEntry[]
  extraClasses: ExtraClassDoc[]
  todayRecords: BackendAttendanceRecord[]
  pending: PendingAttendanceItem[]
  pendingLoading: boolean
  pendingError: string | null
  analytics: AttendanceAnalyticsResponse | null
  overall: OverallSummary | null
  loading: boolean
  error: string | null
  savingId: string | null
  pendingSavingId: string | null
  markError: string | null
  onMark: (
    occurrence: TodayClassOccurrence,
    status: BackendAttendanceStatus,
    existing?: BackendAttendanceRecord,
  ) => void
  onResolvePending: (item: PendingAttendanceItem, status: BackendAttendanceStatus) => void
  onRefresh: () => void
  onNavigate: (page: 'schedule' | 'calculator' | 'history') => void
}) {
  const now = useNow()
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]
  const todayKey = toISO(now)
  const nowMinutes = minutesOf(now)

  const todayRegular = timetable
    .filter((entry) => entry.day === todayName)
    .map((entry) => ({
      id: `REG_${entry._id}`,
      name: getSubjectFromTimetable(entry).name,
      startTime: entry.startTime,
      endTime: entry.endTime,
      classroom: entry.classroom ?? '',
      isExtra: false,
    }))

  const todayExtra = extraClasses
    .filter((ex) => normalizeDateKey(ex.date) === todayKey && !ex.isCancelled)
    .map((ex) => ({
      id: `EXT_${ex._id}`,
      name: ex.subject && typeof ex.subject === 'object' ? ex.subject.name : 'Extra Class',
      startTime: ex.startTime,
      endTime: ex.endTime,
      classroom: ex.classroom ?? '',
      isExtra: true,
    }))

  const todayClasses = [...todayRegular, ...todayExtra].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  )

  const nextClass = todayClasses.find((c) => toMinutes(c.endTime) > nowMinutes) ?? null
  const shortfalls =
    analytics?.data.filter((s) => s.totalConducted > 0 && s.currentPercentage < s.requiredPercentage) ?? []

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Real-time overview of attendance, pending reminders, today's classes, and your weekly schedule."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button size="sm" variant="primary" onClick={() => onNavigate('schedule')}>
              Subjects & Extra Classes <ArrowRight className="size-3.5" />
            </Button>
          </div>
        }
      />

      {/* Pending Attendance Reminders (Task 5) */}
      <PendingReminders
        now={now}
        pending={pending}
        loading={pendingLoading}
        error={pendingError}
        savingId={pendingSavingId}
        onResolve={onResolvePending}
      />

      {/* Live Attendance Overview Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Overall attendance</span>
            <Target className="size-4 text-accent" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg-strong tabular">
            {overall && overall.conducted > 0 ? fmtPct(overall.pct) : '—'}
          </div>
          <div className="mt-1 text-xs text-fg-3">
            {overall
              ? overall.conducted > 0
                ? `${overall.attended} / ${overall.conducted} conducted · target ${overall.requiredPercentage}%`
                : `Target ${overall.requiredPercentage}% · no conducted classes yet`
              : 'Configure attendance settings in Calculator'}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Registered subjects</span>
            <BookOpen className="size-4 text-accent" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg-strong tabular">{subjects.length}</div>
          <button
            onClick={() => onNavigate('schedule')}
            className="mt-1 text-xs text-accent underline-offset-4 hover:underline"
          >
            Manage subjects & extra classes
          </button>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Today&apos;s classes</span>
            <CircleCheck className="size-4 text-present" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-fg-strong tabular">{todayClasses.length}</div>
          <div className="mt-1 text-xs text-fg-3 tabular">
            {todayRecords.length} updated today
            {todayExtra.length > 0 ? ` · ${todayExtra.length} extra` : ''}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-fg-3">
            <span>Next class today</span>
            <CalendarClock className="size-4 text-cancelled" />
          </div>
          {nextClass ? (
            <>
              <div className="mt-3 flex items-center gap-2">
                <span className="truncate text-lg font-semibold text-fg-strong">{nextClass.name}</span>
                {nextClass.isExtra && <Pill variant="strong">Extra</Pill>}
              </div>
              <div className="mt-1 text-xs text-fg-3 tabular">
                {nextClass.startTime}–{nextClass.endTime}
                {nextClass.classroom ? ` · ${nextClass.classroom}` : ''}
              </div>
            </>
          ) : (
            <>
              <div className="mt-3 text-lg font-semibold text-fg-strong">No more today</div>
              <div className="mt-1 text-xs text-fg-3">
                {todayClasses.length === 0 ? 'No classes scheduled today' : 'All classes completed'}
              </div>
            </>
          )}
        </Card>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,420px)_minmax(0,1fr)]">
        <TodaysClasses
          now={now}
          timetable={timetable}
          extraClasses={extraClasses}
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
            extraClasses={extraClasses}
            onManageSchedule={() => onNavigate('schedule')}
          />

          {/* Attendance Shortfalls */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className={cx('size-4', shortfalls.length > 0 ? 'text-absent' : 'text-present')} />
                <h2 className="text-[15px] font-semibold text-fg-strong">Attendance Shortfalls</h2>
              </div>
              <button
                onClick={() => onNavigate('calculator')}
                className="text-xs text-accent underline-offset-4 hover:underline"
              >
                Open calculator
              </button>
            </div>
            {shortfalls.length === 0 ? (
              <p className="mt-3 text-xs text-fg-3">
                {analytics
                  ? 'All conducted subjects are currently at or above your required attendance percentage.'
                  : 'Configure attendance settings in the Attendance Calculator to monitor shortfalls.'}
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {shortfalls.map((s) => (
                  <div key={s.subjectId} className="rounded-xl border border-dashed border-absent/50 bg-absent/[0.07] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-fg-strong">{s.subjectName}</span>
                      <Pill variant="outline" className="border-absent/40 bg-absent/15 text-absent">
                        {fmtPct(s.currentPercentage)}
                      </Pill>
                    </div>
                    <p className="mt-1 text-xs text-fg-3 tabular">
                      {s.attended}/{s.totalConducted} conducted · required {s.requiredPercentage}% · attend next{' '}
                      {s.classesToAttendForRequired ?? '—'} classes
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
