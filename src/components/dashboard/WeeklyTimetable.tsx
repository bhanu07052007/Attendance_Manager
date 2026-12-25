import { useMemo, useState } from 'react'
import { CalendarDays, Clock, MapPin, Plus } from 'lucide-react'
import {
  DAY_NAMES,
  DAY_SHORT,
  addDays,
  dayIndex,
  fmtShort,
  getSubjectFromTimetable,
  minutesOf,
  startOfWeek,
  toMinutes,
} from '../../lib/dates'
import type { TimetableEntry, Weekday } from '../../types/api'
import { Button, Card, CardHeader, Pill, Segmented, cx } from '../ui'

export function WeeklyTimetable({
  now,
  timetable,
  onManageSchedule,
}: {
  now: Date
  timetable: TimetableEntry[]
  onManageSchedule: () => void
}) {
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]
  const weekStart = startOfWeek(now)
  const weekEnd = addDays(weekStart, 6)
  const nowMinutes = minutesOf(now)

  const [view, setView] = useState<'week' | 'day'>('week')
  const [selectedDay, setSelectedDay] = useState<Weekday>(todayName)

  const byDay = useMemo(() => {
    const map = new Map<Weekday, TimetableEntry[]>()
    for (const d of DAY_NAMES) map.set(d, [])
    for (const entry of timetable) {
      const list = map.get(entry.day) ?? []
      list.push(entry)
      map.set(entry.day, list)
    }
    for (const d of DAY_NAMES) {
      map.get(d)?.sort((a, b) => a.startTime.localeCompare(b.startTime))
    }
    return map
  }, [timetable])

  const timeSlots = useMemo(() => {
    const set = new Map<string, { start: string; end: string }>()
    for (const entry of timetable) {
      const key = `${entry.startTime}-${entry.endTime}`
      if (!set.has(key)) set.set(key, { start: entry.startTime, end: entry.endTime })
    }
    return [...set.values()].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end))
  }, [timetable])

  const dayEntries = byDay.get(selectedDay) ?? []

  return (
    <Card className="p-5">
      <CardHeader
        icon={<CalendarDays className="size-[18px]" />}
        title="Weekly Timetable"
        subtitle={`Week of ${fmtShort(weekStart)} – ${fmtShort(weekEnd)} (Monday – Sunday)`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<'week' | 'day'>
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: 'week', label: 'Week' },
                { value: 'day', label: 'Day' },
              ]}
            />
            <Button size="sm" onClick={onManageSchedule}>
              <Plus className="size-3.5" /> Manage
            </Button>
          </div>
        }
      />

      {timetable.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-line p-10 text-center">
          <p className="text-sm font-medium text-fg">Your timetable is empty</p>
          <p className="mt-1 text-xs text-fg-3">
            Add your subjects and Monday–Sunday class slots to view your full weekly timetable here.
          </p>
          <Button variant="primary" size="sm" className="mt-4" onClick={onManageSchedule}>
            <Plus className="size-3.5" /> Set up timetable
          </Button>
        </div>
      ) : view === 'day' ? (
        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-7 gap-1.5">
            {DAY_NAMES.map((d, i) => {
              const dt = addDays(weekStart, i)
              const active = d === selectedDay
              const isToday = d === todayName
              return (
                <button
                  key={d}
                  onClick={() => setSelectedDay(d)}
                  aria-pressed={active}
                  className={cx(
                    'relative flex flex-col items-center rounded-lg border py-2 transition-colors',
                    active ? 'border-fg bg-raised' : 'border-line-2 bg-card-2 hover:border-line hover:bg-raised',
                  )}
                >
                  <span className="text-[11px] font-medium text-fg-3 uppercase">{DAY_SHORT[i]}</span>
                  <span className="mt-0.5 text-sm font-semibold text-fg tabular">{dt.getDate()}</span>
                  {isToday && <span className="absolute bottom-1 size-1 rounded-full bg-fg" aria-label="Today" />}
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-fg">{selectedDay}</h3>
              {selectedDay === todayName && <Pill variant="strong">Today</Pill>}
            </div>
            <span className="text-xs text-fg-3 tabular">
              {dayEntries.length} {dayEntries.length === 1 ? 'class' : 'classes'}
            </span>
          </div>

          {dayEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-2 p-8 text-center text-xs text-fg-3">
              No classes scheduled on {selectedDay}.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {dayEntries.map((entry) => {
                const subj = getSubjectFromTimetable(entry)
                const isCurrent =
                  entry.day === todayName &&
                  nowMinutes >= toMinutes(entry.startTime) &&
                  nowMinutes < toMinutes(entry.endTime)
                return (
                  <li
                    key={entry._id}
                    className={cx(
                      'flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
                      isCurrent ? 'border-fg bg-raised' : 'border-line-2 bg-card-2',
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-fg">{subj.name}</span>
                        <Pill variant="outline">{subj.code}</Pill>
                        {isCurrent && <Pill variant="strong">Ongoing</Pill>}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-4 text-xs text-fg-3">
                        <span className="inline-flex items-center gap-1 tabular">
                          <Clock className="size-3.5" /> {entry.startTime} – {entry.endTime}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" /> {entry.classroom?.trim() || 'Room not specified'}
                        </span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-fg-3">
            <Legend swatch="border-fg bg-raised" label="Today / Ongoing" />
            <Legend swatch="border-line-2 bg-card-2" label="Class" />
            <Legend swatch="border-dashed border-line-2" label="Free slot" />
          </div>

          <div className="-mx-5 mt-4 overflow-x-auto px-5 pb-1">
            <div className="grid min-w-[820px] grid-cols-[72px_repeat(7,minmax(0,1fr))] gap-1.5">
              <div />
              {DAY_NAMES.map((d, i) => (
                <button
                  key={d}
                  onClick={() => {
                    setSelectedDay(d)
                    setView('day')
                  }}
                  className={cx(
                    'rounded-lg border px-2 py-2 text-center transition-colors hover:border-fg-4',
                    i === todayIdx ? 'border-fg bg-raised' : 'border-line-2 bg-card-2',
                  )}
                >
                  <div className="text-[13px] font-semibold text-fg">{DAY_SHORT[i]}</div>
                  <div className="text-[11px] text-fg-3 tabular">
                    {i === todayIdx ? 'Today' : fmtShort(addDays(weekStart, i))}
                  </div>
                </button>
              ))}

              {timeSlots.map((slot) => (
                <Row key={`${slot.start}-${slot.end}`}>
                  <div className="flex flex-col justify-center pr-1 text-[11px] text-fg-3 tabular">
                    <span className="font-medium text-fg-2">{slot.start}</span>
                    <span>{slot.end}</span>
                  </div>
                  {DAY_NAMES.map((day, di) => {
                    const matches = (byDay.get(day) ?? []).filter(
                      (e) => e.startTime === slot.start && e.endTime === slot.end,
                    )
                    const isToday = di === todayIdx
                    const isCurrent =
                      isToday && nowMinutes >= toMinutes(slot.start) && nowMinutes < toMinutes(slot.end)
                    return (
                      <div key={day} className={cx(isToday && 'rounded-lg bg-white/[0.03]')}>
                        {matches.length === 0 ? (
                          <div className="flex h-full min-h-[76px] items-center justify-center rounded-lg border border-dashed border-line-2 text-[11px] text-fg-4">
                            Free
                          </div>
                        ) : (
                          <div className="flex h-full flex-col gap-1">
                            {matches.map((entry) => {
                              const subj = getSubjectFromTimetable(entry)
                              return (
                                <div
                                  key={entry._id}
                                  className={cx(
                                    'flex h-full min-h-[76px] flex-col rounded-lg border p-2 text-left',
                                    isCurrent
                                      ? 'border-fg bg-raised'
                                      : isToday
                                        ? 'border-line bg-raised'
                                        : 'border-line-2 bg-card-2',
                                  )}
                                  title={`${subj.name} (${subj.code}) · ${entry.startTime}–${entry.endTime}${entry.classroom ? ` · ${entry.classroom}` : ''}`}
                                >
                                  <div className="truncate text-[12px] font-semibold text-fg">{subj.code}</div>
                                  <div className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-fg-2">
                                    {subj.name}
                                  </div>
                                  <div className="mt-auto truncate pt-1 text-[10px] text-fg-3">
                                    {entry.classroom?.trim() || '—'}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </Row>
              ))}
            </div>
          </div>
        </>
      )}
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
