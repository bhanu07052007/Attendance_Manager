import { Ban, Check, Clock, LoaderCircle, MapPin, Plus, Sun, TriangleAlert, X } from 'lucide-react'
import {
  DAY_NAMES,
  dayIndex,
  fmtLong,
  getSubjectFromTimetable,
  minutesOf,
  normalizeDateKey,
  toISO,
  toMinutes,
} from '../../lib/dates'
import type {
  BackendAttendanceRecord,
  BackendAttendanceStatus,
  ClassType,
  ExtraClassDoc,
  TimetableEntry,
} from '../../types/api'
import { Button, Card, CardHeader, Pill, cx } from '../ui'

export interface TodayClassOccurrence {
  key: string
  classType: ClassType
  timetableId: string | null
  extraClassId: string | null
  subjectId: string
  subjectName: string
  subjectCode: string
  startTime: string
  endTime: string
  classroom: string
  isExtraCancelled: boolean
}

type Phase = 'completed' | 'ongoing' | 'upcoming' | 'cancelled'

function phaseOf(item: TodayClassOccurrence, now: Date, record?: BackendAttendanceRecord): Phase {
  if (record?.status === 'Cancelled' || item.isExtraCancelled) return 'cancelled'
  const m = minutesOf(now)
  if (m >= toMinutes(item.endTime)) return 'completed'
  if (m >= toMinutes(item.startTime)) return 'ongoing'
  return 'upcoming'
}

const PHASE_LABEL: Record<Phase, string> = {
  completed: 'Completed',
  ongoing: 'Ongoing',
  upcoming: 'Upcoming',
  cancelled: 'Cancelled',
}

function PhasePill({ phase }: { phase: Phase }) {
  if (phase === 'ongoing') {
    return (
      <Pill variant="strong">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-75" />
          <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
        </span>
        Ongoing
      </Pill>
    )
  }
  if (phase === 'cancelled') {
    return (
      <Pill variant="outline" className="border-dashed border-cancelled/50 bg-cancelled/10 text-cancelled">
        <Ban className="size-3" /> Cancelled
      </Pill>
    )
  }
  return <Pill variant={phase === 'completed' ? 'muted' : 'outline'}>{PHASE_LABEL[phase]}</Pill>
}

const MARKS: { value: BackendAttendanceStatus; label: string; icon: typeof Check }[] = [
  { value: 'Present', label: 'Present', icon: Check },
  { value: 'Absent', label: 'Absent', icon: X },
  { value: 'Cancelled', label: 'Cancelled', icon: Ban },
]

function MarkControl({
  value,
  busy,
  disabled,
  onChange,
}: {
  value: BackendAttendanceStatus | null
  busy: boolean
  disabled: boolean
  onChange: (next: BackendAttendanceStatus) => void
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
              'flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
              active && v === 'Present' && 'border-present/60 bg-present/15 text-present',
              active && v === 'Absent' && 'border-absent/60 bg-absent/15 text-absent',
              active && v === 'Cancelled' && 'border-cancelled/60 bg-cancelled/15 text-cancelled',
              !active && 'border-line-2 bg-card-2 text-fg-2 hover:border-line hover:bg-raised hover:text-fg-strong',
            )}
          >
            {busy && active ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <span
                className={cx(
                  'inline-flex size-4 items-center justify-center rounded-full',
                  active && v === 'Present' && 'bg-present',
                  active && v === 'Absent' && 'bg-absent',
                  active && v === 'Cancelled' && 'bg-cancelled',
                  !active && 'border border-fg-4',
                )}
              >
                <Icon
                  className={cx('size-2.5', active ? 'text-white' : 'text-fg-2')}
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

function getRecordTimetableId(record: BackendAttendanceRecord): string {
  if (record.timetable && typeof record.timetable === 'object') return record.timetable._id
  return typeof record.timetable === 'string' ? record.timetable : ''
}

function getRecordExtraClassId(record: BackendAttendanceRecord): string {
  if (record.extraClass && typeof record.extraClass === 'object') return record.extraClass._id
  return typeof record.extraClass === 'string' ? record.extraClass : ''
}

function getExtraSubject(extra: ExtraClassDoc) {
  if (extra.subject && typeof extra.subject === 'object') {
    return { id: extra.subject._id, name: extra.subject.name, code: extra.subject.code }
  }
  return { id: typeof extra.subject === 'string' ? extra.subject : '', name: 'Deleted subject', code: '—' }
}

export function TodaysClasses({
  now,
  timetable,
  extraClasses,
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
  extraClasses: ExtraClassDoc[]
  todayRecords: BackendAttendanceRecord[]
  loading: boolean
  error: string | null
  savingId: string | null
  markError: string | null
  onMark: (
    occurrence: TodayClassOccurrence,
    status: BackendAttendanceStatus,
    existing?: BackendAttendanceRecord,
  ) => void
  onManageSchedule: () => void
}) {
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]
  const todayKey = toISO(now)

  const regularItems: TodayClassOccurrence[] = timetable
    .filter((entry) => entry.day === todayName)
    .map((entry) => {
      const subj = getSubjectFromTimetable(entry)
      return {
        key: `REG_${entry._id}`,
        classType: 'REGULAR',
        timetableId: entry._id,
        extraClassId: null,
        subjectId: subj.id,
        subjectName: subj.name,
        subjectCode: subj.code,
        startTime: entry.startTime,
        endTime: entry.endTime,
        classroom: entry.classroom ?? '',
        isExtraCancelled: false,
      }
    })

  const extraItems: TodayClassOccurrence[] = extraClasses
    .filter((extra) => normalizeDateKey(extra.date) === todayKey)
    .map((extra) => {
      const subj = getExtraSubject(extra)
      return {
        key: `EXT_${extra._id}`,
        classType: 'EXTRA',
        timetableId: null,
        extraClassId: extra._id,
        subjectId: subj.id,
        subjectName: subj.name,
        subjectCode: subj.code,
        startTime: extra.startTime,
        endTime: extra.endTime,
        classroom: extra.classroom ?? '',
        isExtraCancelled: Boolean(extra.isCancelled),
      }
    })

  const classes = [...regularItems, ...extraItems].sort((a, b) => a.startTime.localeCompare(b.startTime))

  const recordByOccurrence = new Map<string, BackendAttendanceRecord>()
  for (const r of todayRecords) {
    const extraId = getRecordExtraClassId(r)
    if (extraId) {
      recordByOccurrence.set(`EXT_${extraId}`, r)
    } else {
      const ttId = getRecordTimetableId(r)
      if (ttId) recordByOccurrence.set(`REG_${ttId}`, r)
    }
  }

  const completed = classes.filter((c) => phaseOf(c, now, recordByOccurrence.get(c.key)) === 'completed').length
  const marked = classes.filter((c) => recordByOccurrence.has(c.key) || c.isExtraCancelled).length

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
              ['Updated', `${marked}/${classes.length}`],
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
        <div role="alert" className="mx-4 mt-4 flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{markError}</span>
        </div>
      )}

      {loading && classes.length === 0 ? (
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
              ? 'Add your subjects, regular timetable, or one-time extra classes to track today’s attendance.'
              : 'No regular or extra classes are scheduled for today.'}
          </p>
          <Button size="sm" onClick={onManageSchedule}>
            Manage Timetable
          </Button>
        </div>
      ) : (
        <ol className="space-y-3 p-4">
          {classes.map((item) => {
            const existing = recordByOccurrence.get(item.key)
            const phase = phaseOf(item, now, existing)
            const currentValue: BackendAttendanceStatus | null = existing
              ? existing.status
              : item.isExtraCancelled
                ? 'Cancelled'
                : null
            const isBusy = savingId === item.key

            return (
              <li
                key={item.key}
                className={cx(
                  'rounded-xl border p-4 transition-colors',
                  phase === 'ongoing' && 'border-accent/60 bg-accent/10',
                  phase === 'completed' && 'border-line-2 bg-card-2',
                  phase === 'upcoming' && 'border-line bg-card',
                  phase === 'cancelled' && 'hatch border-dashed border-cancelled/45',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2 tabular">
                    <Clock className="size-3.5 text-fg-3" />
                    {item.startTime} – {item.endTime}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!currentValue && <Pill variant="dashed">Pending</Pill>}
                    <PhasePill phase={phase} />
                  </div>
                </div>
                <div className="mt-2">
                  <div className={cx('flex flex-wrap items-center gap-2')}>
                    <span
                      className={cx(
                        'text-[15px] font-semibold text-fg-strong',
                        phase === 'cancelled' && 'text-fg-3 line-through decoration-cancelled/70',
                      )}
                    >
                      {item.subjectName}
                    </span>
                    {item.classType === 'EXTRA' && <Pill variant="strong">Extra Class</Pill>}
                  </div>
                  <div className="mt-0.5 text-xs text-fg-3">{item.subjectCode}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-fg-3" /> {item.classroom.trim() || 'Room not specified'}
                  </span>
                </div>
                <div className="mt-3">
                  <MarkControl
                    value={currentValue}
                    busy={isBusy}
                    disabled={!item.subjectId}
                    onChange={(next) => onMark(item, next, existing)}
                  />
                  {phase === 'cancelled' && (
                    <p className="mt-2 text-[11px] text-fg-3">
                      Excluded from both attended and conducted attendance calculations.
                    </p>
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
