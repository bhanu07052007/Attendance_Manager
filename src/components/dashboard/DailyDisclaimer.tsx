import { AlertTriangle, CalendarCheck2, Clock, Info } from 'lucide-react'
import { fmtPct } from '../../lib/attendance'
import { DAY_NAMES, dayIndex, getSubjectFromTimetable, minutesOf, toMinutes } from '../../lib/dates'
import type {
  AttendanceAnalyticsResponse,
  BackendAttendanceRecord,
  TimetableEntry,
} from '../../types/api'
import { Pill } from '../ui'

function getRecordTimetableId(record: BackendAttendanceRecord): string {
  if (record.timetable && typeof record.timetable === 'object') return record.timetable._id
  return typeof record.timetable === 'string' ? record.timetable : ''
}

export function DailyDisclaimer({
  now,
  timetable,
  todayRecords,
  analytics,
}: {
  now: Date
  timetable: TimetableEntry[]
  todayRecords: BackendAttendanceRecord[]
  analytics: AttendanceAnalyticsResponse | null
}) {
  const todayName = DAY_NAMES[dayIndex(now)]
  const nowMinutes = minutesOf(now)
  const todayClasses = timetable
    .filter((entry) => entry.day === todayName)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const markedIds = new Set(todayRecords.map(getRecordTimetableId))
  const unmarkedToday = todayClasses.filter((c) => !markedIds.has(c._id))
  const upcomingToday = todayClasses.filter((c) => toMinutes(c.startTime) > nowMinutes)
  const shortfallSubjects =
    analytics?.data.filter((s) => s.totalConducted > 0 && s.currentPercentage < s.requiredPercentage) ?? []

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-sunken">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-side px-5 py-4">
        <div className="flex items-center gap-4">
          <div className="flex size-14 flex-col items-center justify-center rounded-lg border border-fg bg-card leading-none">
            <span className="text-[10px] font-medium tracking-wider text-fg-3 uppercase">
              {now.toLocaleDateString('en-IN', { month: 'short' })}
            </span>
            <span className="mt-1 text-xl font-semibold text-fg tabular">{now.getDate()}</span>
          </div>
          <div>
            <div className="text-[11px] font-medium tracking-[0.18em] text-fg-3 uppercase">Daily Summary</div>
            <h2 className="mt-0.5 text-lg font-semibold text-fg">
              {todayName}, {now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </h2>
          </div>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-fg-3">
          Live status derived from your MongoDB timetable, attendance records, and analytics.
        </p>
      </div>

      <div className="grid gap-px bg-line-2 md:grid-cols-3">
        <div className="bg-sunken p-4">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="size-4 text-fg" />
            <h3 className="text-[13px] font-semibold text-fg">Attendance Shortfalls</h3>
            <span className="ml-auto text-[11px] text-fg-4 tabular">{shortfallSubjects.length}</span>
          </div>
          {shortfallSubjects.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-2 p-3 text-xs text-fg-3">
              {analytics ? 'No subjects are below your required attendance threshold.' : 'Configure settings to monitor shortfalls.'}
            </p>
          ) : (
            <div className="space-y-2">
              {shortfallSubjects.map((s) => (
                <div key={s.subjectId} className="rounded-lg border border-line-2 bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-fg">{s.subjectName}</span>
                    <Pill variant="strong">{fmtPct(s.currentPercentage)}</Pill>
                  </div>
                  <p className="mt-1 text-xs text-fg-3">
                    Required: {s.requiredPercentage}% · Attend next {s.classesToAttendForRequired ?? '—'} classes
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-sunken p-4">
          <div className="mb-3 flex items-center gap-2">
            <CalendarCheck2 className="size-4 text-fg" />
            <h3 className="text-[13px] font-semibold text-fg">Unmarked Today</h3>
            <span className="ml-auto text-[11px] text-fg-4 tabular">{unmarkedToday.length}</span>
          </div>
          {unmarkedToday.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-2 p-3 text-xs text-fg-3">
              {todayClasses.length === 0 ? 'No classes scheduled today.' : 'All of today’s classes are marked.'}
            </p>
          ) : (
            <div className="space-y-2">
              {unmarkedToday.map((c) => {
                const subj = getSubjectFromTimetable(c)
                return (
                  <div key={c._id} className="rounded-lg border border-line-2 bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-fg">{subj.name}</span>
                      <Pill variant="outline">
                        {c.startTime}–{c.endTime}
                      </Pill>
                    </div>
                    <p className="mt-1 text-xs text-fg-3">{c.classroom?.trim() || 'Room not specified'}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-sunken p-4">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="size-4 text-fg" />
            <h3 className="text-[13px] font-semibold text-fg">Upcoming Today</h3>
            <span className="ml-auto text-[11px] text-fg-4 tabular">{upcomingToday.length}</span>
          </div>
          {upcomingToday.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-2 p-3 text-xs text-fg-3">
              No more classes scheduled later today.
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingToday.map((c) => {
                const subj = getSubjectFromTimetable(c)
                return (
                  <div key={c._id} className="rounded-lg border border-line-2 bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-fg">{subj.name}</span>
                      <Pill variant="outline">{c.startTime}</Pill>
                    </div>
                    <p className="mt-1 text-xs text-fg-3">{c.classroom?.trim() || 'Room not specified'}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-line-2 bg-side/60 px-5 py-2.5 text-[11px] text-fg-4">
        <Info className="size-3.5 shrink-0" />
        Institute announcements, assignment deadlines, and manual class cancellation endpoints are not yet available in
        the backend.
      </div>
    </section>
  )
}
