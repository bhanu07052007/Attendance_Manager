import { Check, Clock, LoaderCircle, MapPin, Minus, Plus, Sun, TriangleAlert, X } from 'lucide-react'
import {
  DAY_NAMES,
  dayIndex,
  fmtLong,
  getSubjectFromTimetable,
  minutesOf,
  toMinutes,
} from '../../lib/dates'
import type { BackendAttendanceRecord, BackendAttendanceStatus, TimetableEntry } from '../../types/api'
import { Button, Card, CardHeader, Pill, cx } from '../ui'

type Phase = 'completed' | 'ongoing' | 'upcoming'

function phaseOf(entry: TimetableEntry, now: Date): Phase {
  const m = minutesOf(now)
  if (m >= toMinutes(entry.endTime)) return 'completed'
  if (m >= toMinutes(entry.startTime)) return 'ongoing'
  return 'upcoming'
}

const PHASE_LABEL: Record<Phase, string> = {
  completed: 'Completed',
  ongoing: 'Ongoing',
  upcoming: 'Upcoming',
}

function PhasePill({ phase }: { phase: Phase }) {
  if (phase === 'ongoing') {
    return (
      <Pill variant="strong">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-fg opacity-70" />
          <span className="relative inline-flex size-1.5 rounded-full bg-fg" />
        </span>
        Ongoing
      </Pill>
    )
  }
  return <Pill variant={phase === 'completed' ? 'muted' : 'outline'}>{PHASE_LABEL[phase]}</Pill>
}

type MarkOption = 'Present' | 'Absent' | 'Unmarked'

function getRecordTimetableId(record: BackendAttendanceRecord): string {
  if (record.timetable && typeof record.timetable === 'object') return record.timetable._id
  return typeof record.timetable === 'string' ? record.timetable : ''
}

const MARKS: { value: MarkOption; label: string; icon: typeof Check }[] = [
  { value: 'Present', label: 'Present', icon: Check },
  { value: 'Absent', label: 'Absent', icon: X },
  { value: 'Unmarked', label: 'Not marked', icon: Minus },
]

function MarkControl({
  value,
  busy,
  disabled,
  onChange,
}: {
  value: MarkOption
  busy: boolean
  disabled: boolean
  onChange: (next: MarkOption) => void
}) {
  return (
    <div role="radiogroup" aria-label="Attendance" className="grid grid-cols-3 gap-1.5">
      {MARKS.map(({ value: v, label, icon: Icon }) => {
        const active = value === v
        return (
          <button
            key={v}
            role="radio"
            aria-checked={active}
            disabled={disabled || busy}
            onClick={() => {
              if (!active) onChange(v)
            }}
            className={cx(
              'flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium text-fg transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              active
                ? v === 'Unmarked'
                  ? 'border-fg-4 bg-raised'
                  : 'border-fg bg-raised'
                : 'border-line-2 bg-card-2 hover:border-line hover:bg-raised',
            )}
          >
            {busy && active ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <span
                className={cx(
                  'inline-flex size-4 items-center justify-center rounded-full',
                  active && v !== 'Unmarked' ? 'bg-fg' : 'border border-fg-4',
                )}
              >
                <Icon
                  className={cx('size-2.5', active && v !== 'Unmarked' ? 'text-ink' : 'text-fg')}
                  strokeWidth={3}
                />
              </span>
            )}
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function TodaysClasses({
  now,
  timetable,
  todayRecords,
  loading,
  error,
  savingId,
  markError,
  onMark,
  onManageSchedule,
}: {
  now: Date
  timetable: TimetableEntry[]
  todayRecords: BackendAttendanceRecord[]
  loading: boolean
  error: string | null
  savingId: string | null
  markError: string | null
  onMark: (entry: TimetableEntry, status: BackendAttendanceStatus | null, existing?: BackendAttendanceRecord) => void
  onManageSchedule: () => void
}) {
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]

  const classes = timetable
    .filter((entry) => entry.day === todayName)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const recordByTimetable = new Map<string, BackendAttendanceRecord>()
  for (const r of todayRecords) {
    const ttId = getRecordTimetableId(r)
    if (ttId) recordByTimetable.set(ttId, r)
  }

  const completed = classes.filter((c) => phaseOf(c, now) === 'completed').length
  const marked = classes.filter((c) => recordByTimetable.has(c._id)).length

  return (
    <Card className="flex flex-col">
      <div className="border-b border-line-2 p-5">
        <CardHeader
          title="Today's Classes"
          subtitle={fmtLong(now)}
          action={
            <Button size="sm" variant="ghost" onClick={onManageSchedule}>
              <Plus className="size-3.5" /> Edit
            </Button>
          }
        />
        {classes.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ['Scheduled', classes.length],
              ['Completed', completed],
              ['Marked', `${marked}/${classes.length}`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg border border-line-2 bg-card-2 py-2">
                <div className="text-base font-semibold text-fg tabular">{v}</div>
                <div className="text-[11px] text-fg-3">{l}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {markError && (
        <div role="alert" className="mx-4 mt-4 flex gap-2 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs text-fg">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{markError}</span>
        </div>
      )}

      {loading && timetable.length === 0 ? (
        <div className="flex items-center justify-center gap-2 p-10 text-sm text-fg-3">
          <LoaderCircle className="size-4 animate-spin text-fg" /> Loading today&apos;s classes…
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-2 p-10 text-center text-xs text-fg-3">
          <TriangleAlert className="size-5 text-fg" />
          <span>{error}</span>
        </div>
      ) : classes.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-card-2">
            <Sun className="size-5 text-fg" />
          </span>
          <div className="text-sm font-medium text-fg">No classes scheduled on {todayName}</div>
          <p className="max-w-[260px] text-xs text-fg-3">
            {timetable.length === 0
              ? 'Add your subjects and weekly timetable to see today’s schedule and mark attendance.'
              : 'No timetable entries are configured for today.'}
          </p>
          <Button size="sm" onClick={onManageSchedule}>
            Manage Timetable
          </Button>
        </div>
      ) : (
        <ol className="space-y-3 p-4">
          {classes.map((entry) => {
            const subj = getSubjectFromTimetable(entry)
            const phase = phaseOf(entry, now)
            const existing = recordByTimetable.get(entry._id)
            const currentValue: MarkOption = existing ? existing.status : 'Unmarked'
            const isBusy = savingId === entry._id

            return (
              <li
                key={entry._id}
                className={cx(
                  'rounded-xl border p-4 transition-colors',
                  phase === 'ongoing' && 'border-fg bg-raised',
                  phase === 'completed' && 'border-line-2 bg-card-2',
                  phase === 'upcoming' && 'border-line bg-card',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2 tabular">
                    <Clock className="size-3.5 text-fg-3" />
                    {entry.startTime} – {entry.endTime}
                  </div>
                  <PhasePill phase={phase} />
                </div>
                <div className="mt-2">
                  <div className="text-[15px] font-semibold text-fg">{subj.name}</div>
                  <div className="mt-0.5 text-xs text-fg-3">{subj.code}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-fg-3" /> {entry.classroom?.trim() || 'Room not specified'}
                  </span>
                </div>
                <div className="mt-3">
                  <MarkControl
                    value={currentValue}
                    busy={isBusy}
                    disabled={!subj.id}
                    onChange={(next) => onMark(entry, next === 'Unmarked' ? null : next, existing)}
                  />
                  {phase === 'upcoming' && !existing && (
                    <p className="mt-2 text-[11px] text-fg-4">Scheduled at {entry.startTime}.</p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
