import { Ban, CalendarClock, Check, Clock, LoaderCircle, MapPin, TriangleAlert, X } from 'lucide-react'
import { addDays, fmtMedium, fromISO, toISO } from '../../lib/dates'
import type { BackendAttendanceStatus, PendingAttendanceItem } from '../../types/api'
import { Button, Card, CardHeader, Pill, cx } from '../ui'

const ACTIONS: { status: BackendAttendanceStatus; label: string; icon: typeof Check }[] = [
  { status: 'Present', label: 'Present', icon: Check },
  { status: 'Absent', label: 'Absent', icon: X },
  { status: 'Cancelled', label: 'Cancelled', icon: Ban },
]

export function PendingReminders({
  now,
  pending,
  loading,
  error,
  savingId,
  onResolve,
}: {
  now: Date
  pending: PendingAttendanceItem[]
  loading: boolean
  error: string | null
  savingId: string | null
  onResolve: (item: PendingAttendanceItem, status: BackendAttendanceStatus) => void
}) {
  const yesterdayKey = toISO(addDays(now, -1))
  const yesterdayItems = pending.filter((p) => p.date === yesterdayKey)
  const olderItems = pending.filter((p) => p.date !== yesterdayKey)

  if (loading && pending.length === 0) {
    return null
  }

  if (error) {
    return (
      <Card className="border-dashed border-absent/50 bg-absent/[0.06] p-4">
        <div className="flex items-center gap-2 text-xs text-absent">
          <TriangleAlert className="size-4 shrink-0" />
          <span>Unable to load pending attendance reminders: {error}</span>
        </div>
      </Card>
    )
  }

  if (pending.length === 0) {
    return null
  }

  const headline =
    yesterdayItems.length > 0 ? "Yesterday's Attendance Pending" : 'Pending Attendance Reminder'

  const subtitle =
    yesterdayItems.length > 0
      ? `You have ${yesterdayItems.length} ${yesterdayItems.length === 1 ? 'class' : 'classes'} from ${fmtMedium(fromISO(yesterdayKey))} for which attendance has not been updated${olderItems.length > 0 ? `, plus ${olderItems.length} older pending ${olderItems.length === 1 ? 'class' : 'classes'}.` : '.'}`
      : `You have ${pending.length} previous ${pending.length === 1 ? 'class' : 'classes'} waiting for attendance confirmation. Pending classes are excluded from finalized calculations until updated.`

  const renderGroup = (title: string, items: PendingAttendanceItem[]) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs font-medium text-fg-3">
        <span>{title}</span>
        <span className="tabular">{items.length} pending</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => {
          const isBusy = savingId === item.occurrenceId
          return (
            <div
              key={item.occurrenceId}
              className="flex flex-col gap-3 rounded-xl border border-line bg-card-2 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-fg-strong">{item.subject.name}</span>
                    <Pill variant="outline">{item.subject.code}</Pill>
                    {item.classType === 'EXTRA' && <Pill variant="strong">Extra Class</Pill>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-3">
                    <span className="tabular">
                      {fmtMedium(fromISO(item.date))} ({item.day})
                    </span>
                    <span className="inline-flex items-center gap-1 tabular">
                      <Clock className="size-3.5" />
                      {item.startTime} – {item.endTime}
                    </span>
                    {item.classroom && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {item.classroom}
                      </span>
                    )}
                  </div>
                </div>
                <Pill variant="outline" className="border-dashed border-cancelled/50 bg-cancelled/10 text-cancelled">
                  Pending
                </Pill>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {ACTIONS.map(({ status, label, icon: Icon }) => (
                  <Button
                    key={status}
                    size="sm"
                    disabled={isBusy}
                    onClick={() => onResolve(item, status)}
                    className={cx(
                      'h-9 text-xs',
                      status === 'Present' && 'border-present/35 text-present hover:border-present/70 hover:bg-present/15',
                      status === 'Absent' && 'border-absent/35 text-absent hover:border-absent/70 hover:bg-absent/15',
                      status === 'Cancelled' &&
                        'border-cancelled/35 text-cancelled hover:border-cancelled/70 hover:bg-cancelled/15',
                    )}
                  >
                    {isBusy ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <Icon className="size-3.5" />
                    )}
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )

  return (
    <Card className="border-cancelled/50 p-5">
      <CardHeader
        icon={<CalendarClock className="size-[18px] text-cancelled" />}
        title={headline}
        subtitle={subtitle}
        action={
          <Pill variant="outline" className="border-cancelled/40 bg-cancelled/15 text-cancelled">
            {pending.length} pending
          </Pill>
        }
      />

      <div className="mt-5 space-y-5">
        {yesterdayItems.length > 0 && renderGroup('Yesterday', yesterdayItems)}
        {olderItems.length > 0 && renderGroup('Older Pending Classes', olderItems)}
      </div>

      <p className="mt-4 border-t border-line-2 pt-3 text-[11px] text-fg-4">
        Pending classes are never automatically marked Present or Absent and do not affect finalized percentages until
        you choose Present, Absent, or Cancelled.
      </p>
    </Card>
  )
}
