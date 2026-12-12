import { Ban, Check, Coffee, MapPin, Minus, Sun, UserRound, X } from 'lucide-react'
import { LUNCH, LUNCH_AFTER, SLOTS, SUBJECT_BY_CODE, TIMETABLE, TODAY, isCancelled } from '../../data/academic'
import { DAY_NAMES, dayIndex, fmtLong, minutesOf, toMinutes } from '../../lib/dates'
import type { Mark } from '../../lib/attendance'
import { Card, CardHeader, Pill, cx } from '../ui'

type Phase = 'completed' | 'ongoing' | 'upcoming' | 'cancelled'

export function phaseOf(slot: number, now: Date, cancelled: boolean): Phase {
  if (cancelled) return 'cancelled'
  const m = minutesOf(now)
  const s = SLOTS[slot]
  if (m >= toMinutes(s.end)) return 'completed'
  if (m >= toMinutes(s.start)) return 'ongoing'
  return 'upcoming'
}

const PHASE_LABEL: Record<Phase, string> = {
  completed: 'Completed',
  ongoing: 'Ongoing',
  upcoming: 'Upcoming',
  cancelled: 'Cancelled',
}

function PhasePill({ phase }: { phase: Phase }) {
  if (phase === 'ongoing')
    return (
      <Pill variant="strong">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-fg opacity-70" />
          <span className="relative inline-flex size-1.5 rounded-full bg-fg" />
        </span>
        Ongoing
      </Pill>
    )
  if (phase === 'cancelled')
    return (
      <Pill variant="dashed">
        <Ban className="size-3" /> Cancelled
      </Pill>
    )
  return <Pill variant={phase === 'completed' ? 'muted' : 'outline'}>{PHASE_LABEL[phase]}</Pill>
}

const MARKS: { value: Mark; label: string; icon: typeof Check }[] = [
  { value: 'present', label: 'Present', icon: Check },
  { value: 'absent', label: 'Absent', icon: X },
  { value: 'unmarked', label: 'Not marked', icon: Minus },
]

function MarkControl({
  value,
  onChange,
  disabled,
}: {
  value: Mark
  onChange: (m: Mark) => void
  disabled: boolean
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
            disabled={disabled}
            onClick={() => onChange(v)}
            className={cx(
              'flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium text-fg transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              active
                ? v === 'unmarked'
                  ? 'border-fg-4 bg-raised'
                  : 'border-fg bg-raised'
                : 'border-line-2 bg-card-2 hover:border-line hover:bg-raised',
            )}
          >
            <span
              className={cx(
                'inline-flex size-4 items-center justify-center rounded-full',
                active && v !== 'unmarked' ? 'bg-fg' : 'border border-fg-4',
              )}
            >
              <Icon className={cx('size-2.5', active && v !== 'unmarked' ? 'text-ink' : 'text-fg')} strokeWidth={3} />
            </span>
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function TodaysClasses({
  now,
  marks,
  onMark,
}: {
  now: Date
  marks: Record<number, Mark>
  onMark: (slot: number, m: Mark) => void
}) {
  const day = dayIndex(TODAY)
  const row = day < 6 ? TIMETABLE[day] : []
  const classes = row.map((s, i) => ({ s, i })).filter((x) => x.s)
  const active = classes.filter((c) => !isCancelled(day, c.i))
  const marked = active.filter((c) => marks[c.i] && marks[c.i] !== 'unmarked').length
  const completed = active.filter((c) => phaseOf(c.i, now, false) === 'completed').length

  return (
    <Card className="flex flex-col">
      <div className="border-b border-line-2 p-5">
        <CardHeader title="Today's Classes" subtitle={fmtLong(TODAY)} />
        {classes.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ['Scheduled', active.length],
              ['Completed', completed],
              ['Marked', `${marked}/${active.length}`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg border border-line-2 bg-card-2 py-2">
                <div className="text-base font-semibold text-fg tabular">{v}</div>
                <div className="text-[11px] text-fg-3">{l}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {classes.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-card-2">
            <Sun className="size-5 text-fg" />
          </span>
          <div className="text-sm font-medium text-fg">No classes on {DAY_NAMES[day]}</div>
          <p className="max-w-[240px] text-xs text-fg-3">Enjoy the break. Monday's schedule is in the weekly timetable.</p>
        </div>
      ) : (
        <ol className="space-y-3 p-4">
          {row.map((s, i) => {
            const slot = SLOTS[i]
            const lunch =
              i === LUNCH_AFTER + 1 && row.slice(i).some(Boolean) ? (
                <li key="lunch" className="flex items-center gap-3 px-1 py-1 text-[11px] text-fg-4">
                  <Coffee className="size-3.5" /> Lunch break · {LUNCH.start}–{LUNCH.end}
                  <span className="h-px flex-1 bg-line-2" />
                </li>
              ) : null
            if (!s) {
              // Hide trailing free periods after the last class of the day.
              if (!row.slice(i).some(Boolean)) return lunch
              return [
                lunch,
                <li key={i} className="flex items-center gap-3 px-1 py-1 text-[11px] text-fg-4">
                  <span className="tabular">
                    {slot.start}–{slot.end}
                  </span>
                  Free period
                  <span className="h-px flex-1 border-t border-dashed border-line" />
                </li>,
              ]
            }
            const subj = SUBJECT_BY_CODE[s.code]
            const cancelled = isCancelled(day, i)
            const phase = phaseOf(i, now, cancelled)
            return [
              lunch,
              <li
                key={i}
                className={cx(
                  'rounded-xl border p-4 transition-colors',
                  phase === 'ongoing' && 'border-fg bg-raised',
                  phase === 'completed' && 'border-line-2 bg-card-2',
                  phase === 'upcoming' && 'border-line bg-card',
                  phase === 'cancelled' && 'hatch border-dashed border-line',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-medium text-fg-2 tabular">
                    {slot.start} – {slot.end}
                  </div>
                  <PhasePill phase={phase} />
                </div>
                <div className="mt-2">
                  <div className={cx('text-[15px] font-semibold text-fg', cancelled && 'line-through decoration-fg-3')}>
                    {subj.name}
                  </div>
                  <div className="mt-0.5 text-xs text-fg-3">
                    {subj.code} · {s.kind}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-3.5 text-fg-3" /> {subj.faculty}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-fg-3" /> {s.room}
                  </span>
                </div>
                {cancelled ? (
                  <p className="mt-3 text-xs text-fg-3">Not counted towards attendance.</p>
                ) : (
                  <div className="mt-3">
                    <MarkControl
                      value={marks[i] ?? 'unmarked'}
                      onChange={(m) => onMark(i, m)}
                      disabled={phase === 'upcoming'}
                    />
                    {phase === 'upcoming' && (
                      <p className="mt-2 text-[11px] text-fg-4">Marking opens at {slot.start}.</p>
                    )}
                  </div>
                )}
              </li>,
            ]
          })}
        </ol>
      )}
    </Card>
  )
}
