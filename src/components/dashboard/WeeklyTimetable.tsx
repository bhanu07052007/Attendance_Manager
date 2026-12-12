import { Ban, CalendarDays, Coffee } from 'lucide-react'
import {
  LUNCH,
  LUNCH_AFTER,
  SLOTS,
  SUBJECT_BY_CODE,
  TIMETABLE,
  TODAY,
  WEEK_START,
  isCancelled,
  shortFaculty,
  type Session,
} from '../../data/academic'
import { DAY_SHORT, addDays, dayIndex, fmtShort, minutesOf, toMinutes } from '../../lib/dates'
import { Card, CardHeader, cx } from '../ui'

export function TimetableCell({
  session,
  cancelled,
  today,
  current,
}: {
  session: Session | null
  cancelled: boolean
  today: boolean
  current: boolean
}) {
  if (!session)
    return (
      <div className="flex h-full min-h-[84px] items-center justify-center rounded-lg border border-dashed border-line-2 text-[11px] text-fg-4">
        Free
      </div>
    )
  const subj = SUBJECT_BY_CODE[session.code]
  return (
    <div
      className={cx(
        'flex h-full min-h-[84px] flex-col rounded-lg border p-2 text-left',
        cancelled
          ? 'hatch border-dashed border-line'
          : current
            ? 'border-fg bg-raised'
            : today
              ? 'border-line bg-raised'
              : 'border-line-2 bg-card-2',
      )}
      title={`${subj.name} · ${subj.faculty} · ${session.room}${cancelled ? ' · Cancelled' : ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className={cx('text-[13px] font-semibold text-fg', cancelled && 'line-through decoration-fg-3')}>
          {subj.short}
        </span>
        {cancelled ? (
          <Ban className="size-3 text-fg" aria-label="Cancelled" />
        ) : (
          session.kind !== 'Lecture' && (
            <span className="rounded border border-line px-1 text-[9px] font-medium tracking-wide text-fg-2 uppercase">
              {session.kind === 'Lab' ? 'Lab' : 'Tut'}
            </span>
          )
        )}
      </div>
      <div className="mt-1 truncate text-[11px] text-fg-2">{shortFaculty(subj.faculty)}</div>
      <div className="mt-auto truncate pt-1 text-[11px] text-fg-3">{cancelled ? 'Cancelled' : session.room}</div>
    </div>
  )
}

export function WeeklyTimetable({ now }: { now: Date }) {
  const today = dayIndex(TODAY)
  const m = minutesOf(now)
  const currentSlot = SLOTS.findIndex((s) => m >= toMinutes(s.start) && m < toMinutes(s.end))
  const weekEnd = addDays(WEEK_START, 5)

  return (
    <Card className="p-5">
      <CardHeader
        icon={<CalendarDays className="size-[18px]" />}
        title="Weekly Timetable"
        subtitle={`Week of ${fmtShort(WEEK_START)} – ${fmtShort(weekEnd)}`}
      />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-fg-3">
        <Legend swatch="border-fg bg-raised" label="Today" />
        <Legend swatch="border-line-2 bg-card-2" label="Class" />
        <Legend swatch="border-dashed border-line-2" label="Free period" />
        <Legend swatch="hatch border-dashed border-line" label="Cancelled" />
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded border border-line px-1 text-[9px] text-fg-2 uppercase">Lab</span>/
          <span className="rounded border border-line px-1 text-[9px] text-fg-2 uppercase">Tut</span> session type
        </span>
      </div>

      <div className="-mx-5 mt-4 overflow-x-auto px-5 pb-1">
        <div className="grid min-w-[720px] grid-cols-[72px_repeat(6,minmax(0,1fr))] gap-1.5">
          <div />
          {DAY_SHORT.slice(0, 6).map((d, i) => (
            <div
              key={d}
              className={cx(
                'rounded-lg border px-2 py-2 text-center',
                i === today ? 'border-fg bg-raised' : 'border-line-2 bg-card-2',
              )}
            >
              <div className="text-[13px] font-semibold text-fg">{d}</div>
              <div className="text-[11px] text-fg-3 tabular">
                {i === today ? 'Today' : fmtShort(addDays(WEEK_START, i))}
              </div>
            </div>
          ))}

          {SLOTS.map((slot, si) => (
            <Row key={slot.id}>
              <div className="flex flex-col justify-center pr-1 text-[11px] text-fg-3 tabular">
                <span className="font-medium text-fg-2">{slot.start}</span>
                <span>{slot.end}</span>
              </div>
              {TIMETABLE.map((row, di) => (
                <div key={di} className={cx(di === today && 'rounded-lg bg-white/[0.03]')}>
                  <TimetableCell
                    session={row[si]}
                    cancelled={isCancelled(di, si)}
                    today={di === today}
                    current={di === today && si === currentSlot}
                  />
                </div>
              ))}
              {si === LUNCH_AFTER && (
                <>
                  <div className="flex items-center text-[11px] text-fg-4 tabular">{LUNCH.start}</div>
                  <div className="col-span-6 flex items-center justify-center gap-2 rounded-lg border border-line-2 bg-sunken py-1.5 text-[11px] tracking-[0.2em] text-fg-3 uppercase">
                    <Coffee className="size-3.5" /> Lunch break
                  </div>
                </>
              )}
            </Row>
          ))}
        </div>
      </div>
    </Card>
  )
}

function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx('size-3 rounded-[4px] border', swatch)} />
      {label}
    </span>
  )
}
