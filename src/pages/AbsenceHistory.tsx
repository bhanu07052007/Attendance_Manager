import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, FileText, Filter, Paperclip, RotateCcw, X } from 'lucide-react'
import { SLOTS, SUBJECTS, SUBJECT_BY_CODE, TIMETABLE } from '../data/academic'
import { applicationFor, type AbsenceApplication } from '../data/applications'
import { fmtPct, slotTime, type AttendanceRecord } from '../lib/attendance'
import { DAY_NAMES, fmtLong, fmtMedium, fromISO, monthKey, monthLabel } from '../lib/dates'
import { Button, Card, IconButton, Input, Label, Modal, PageHeader, Pill, Segmented, Select, cx } from '../components/ui'

type StatusFilter = 'all' | 'present' | 'absent'
const PAGE_SIZE = 12

function StatusBadge({ status }: { status: 'present' | 'absent' }) {
  return status === 'present' ? (
    <Pill variant="muted">
      <span className="inline-flex size-3.5 items-center justify-center rounded-full bg-fg">
        <Check className="size-2.5 text-ink" strokeWidth={3.5} />
      </span>
      Present
    </Pill>
  ) : (
    <Pill variant="strong">
      <span className="inline-flex size-3.5 items-center justify-center rounded-full border border-fg">
        <X className="size-2.5 text-fg" strokeWidth={3.5} />
      </span>
      Absent
    </Pill>
  )
}

function AppStatus({ app }: { app: AbsenceApplication }) {
  const v = app.status === 'Approved' ? 'strong' : app.status === 'Not submitted' ? 'dashed' : 'outline'
  return <Pill variant={v}>{app.status}</Pill>
}

export function AbsenceHistory({ records }: { records: AttendanceRecord[] }) {
  const all = useMemo(
    () =>
      records
        .filter((r): r is AttendanceRecord & { status: 'present' | 'absent' } => r.status !== 'cancelled')
        .sort((a, b) => (a.date === b.date ? b.slot - a.slot : a.date < b.date ? 1 : -1)),
    [records],
  )
  const months = useMemo(() => {
    const m = new Map<string, { present: number; absent: number }>()
    for (const r of all) {
      const k = monthKey(fromISO(r.date))
      const e = m.get(k) ?? { present: 0, absent: 0 }
      e[r.status]++
      m.set(k, e)
    }
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  }, [all])

  const [month, setMonth] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('absent')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<AttendanceRecord | null>(null)

  const filtered = all.filter(
    (r) =>
      (month === 'all' || monthKey(fromISO(r.date)) === month) &&
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (subject === 'all' || r.code === subject) &&
      (status === 'all' || r.status === status),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const cur = Math.min(page, pages - 1)
  const rows = filtered.slice(cur * PAGE_SIZE, cur * PAGE_SIZE + PAGE_SIZE)
  const fAbsent = filtered.filter((r) => r.status === 'absent').length
  const fPresent = filtered.filter((r) => r.status === 'present').length
  const active = month !== 'all' || from || to || subject !== 'all' || status !== 'absent'

  const reset = () => {
    setMonth('all')
    setFrom('')
    setTo('')
    setSubject('all')
    setStatus('absent')
    setPage(0)
  }
  const upd =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v)
      setPage(0)
    }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Absence History"
        subtitle="Every class you missed this semester, with the attendance record for each day."
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold text-fg">Monthly attendance history</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {months.map(([k, v]) => {
            const total = v.present + v.absent
            const pct = (v.present / total) * 100
            const selected = month === k
            return (
              <button
                key={k}
                onClick={() => upd(setMonth)(selected ? 'all' : k)}
                aria-pressed={selected}
                className={cx(
                  'rounded-xl border p-4 text-left transition-colors',
                  selected ? 'border-fg bg-raised' : 'border-line bg-card hover:bg-card-2',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-fg">{monthLabel(k)}</span>
                  <span className="text-sm font-semibold text-fg tabular">{fmtPct(pct)}</span>
                </div>
                <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-track">
                  <div className="h-full bg-fg" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2.5 flex gap-4 text-xs text-fg-3 tabular">
                  <span>{v.present} present</span>
                  <span className="text-fg">{v.absent} absent</span>
                  <span className="ml-auto">{total} classes</span>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-line-2 p-5">
          <div className="mr-auto flex items-center gap-2 self-center">
            <Filter className="size-4 text-fg" />
            <span className="text-sm font-semibold text-fg">Filters</span>
          </div>
          <div className="w-full sm:w-40">
            <Label htmlFor="f-month">Month</Label>
            <Select id="f-month" value={month} onChange={(e) => upd(setMonth)(e.target.value)}>
              <option value="all">All months</option>
              {months.map(([k]) => (
                <option key={k} value={k}>
                  {monthLabel(k)}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-[calc(50%-6px)] sm:w-40">
            <Label htmlFor="f-from">From</Label>
            <Input id="f-from" type="date" className="h-10" value={from} onChange={(e) => upd(setFrom)(e.target.value)} />
          </div>
          <div className="w-[calc(50%-6px)] sm:w-40">
            <Label htmlFor="f-to">To</Label>
            <Input id="f-to" type="date" className="h-10" value={to} min={from} onChange={(e) => upd(setTo)(e.target.value)} />
          </div>
          <div className="w-full sm:w-56">
            <Label htmlFor="f-subject">Subject</Label>
            <Select id="f-subject" value={subject} onChange={(e) => upd(setSubject)(e.target.value)}>
              <option value="all">All subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.short} · {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Segmented
              value={status}
              onChange={upd(setStatus)}
              options={[
                { value: 'all', label: 'All' },
                { value: 'present', label: 'Present' },
                { value: 'absent', label: 'Absent' },
              ]}
            />
          </div>
          <Button variant="ghost" onClick={reset} disabled={!active}>
            <RotateCcw className="size-4" /> Reset
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 text-xs text-fg-3 tabular">
          <span>
            <strong className="font-semibold text-fg">{filtered.length}</strong> records
          </span>
          <span>{fPresent} present</span>
          <span className="text-fg">{fAbsent} absent</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-y border-line-2 bg-card-2 text-[11px] font-medium tracking-wider text-fg-3 uppercase">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-3 py-3 font-medium">Day</th>
                <th className="px-3 py-3 font-medium">Subject</th>
                <th className="px-3 py-3 font-medium">Faculty</th>
                <th className="px-3 py-3 font-medium">Class timing</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Application</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {rows.map((r) => {
                const subj = SUBJECT_BY_CODE[r.code]
                const app = applicationFor(r)
                return (
                  <tr key={r.id} className={cx('transition-colors hover:bg-card-2', r.status === 'absent' && 'bg-white/[0.015]')}>
                    <td className="px-5 py-3 font-medium whitespace-nowrap text-fg tabular">{fmtMedium(fromISO(r.date))}</td>
                    <td className="px-3 py-3 text-fg-2">{DAY_NAMES[r.day]}</td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-fg">{subj.name}</div>
                      <div className="text-xs text-fg-3">
                        {subj.code} · {TIMETABLE[r.day][r.slot]?.kind}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-fg-2">{subj.faculty}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-fg-2 tabular">{slotTime(r.slot)}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      {r.status === 'absent' ? (
                        <div className="flex items-center justify-end gap-2">
                          <AppStatus app={app} />
                          <Button size="sm" onClick={() => setOpen(r)}>
                            <FileText className="size-3.5" /> View
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-fg-4">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-sm text-fg-3">
                    No records match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line-2 px-5 py-3 text-xs text-fg-3">
          <span className="tabular">
            {filtered.length ? `${cur * PAGE_SIZE + 1}–${Math.min(filtered.length, (cur + 1) * PAGE_SIZE)} of ${filtered.length}` : '0 records'}
          </span>
          <div className="flex items-center gap-2">
            <IconButton label="Previous page" className="size-8" disabled={cur === 0} onClick={() => setPage(cur - 1)}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <span className="tabular">
              Page {cur + 1} of {pages}
            </span>
            <IconButton label="Next page" className="size-8" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        </div>
      </Card>

      <ApplicationModal record={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function ApplicationModal({ record, onClose }: { record: AttendanceRecord | null; onClose: () => void }) {
  if (!record) return null
  const subj = SUBJECT_BY_CODE[record.code]
  const app = applicationFor(record)
  const slot = SLOTS[record.slot]
  const rows: [string, string][] = [
    ['Date', fmtLong(fromISO(record.date))],
    ['Subject', `${subj.name} (${subj.code})`],
    ['Faculty', subj.faculty],
    ['Class timing', `${slot.start} – ${slot.end} · ${TIMETABLE[record.day][record.slot]?.room ?? ''}`],
  ]
  return (
    <Modal open onClose={onClose} title="Absence application">
      <div className="flex items-center justify-between rounded-lg border border-line bg-card-2 px-4 py-3">
        <span className="text-sm text-fg-2">Application status</span>
        <AppStatus app={app} />
      </div>
      <dl className="mt-4 divide-y divide-line-2 rounded-lg border border-line-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-4 py-2.5 text-sm">
            <dt className="text-fg-3">{k}</dt>
            <dd className="text-fg">{v}</dd>
          </div>
        ))}
      </dl>

      {app.status === 'Not submitted' ? (
        <div className="mt-4 rounded-lg border border-dashed border-line p-4 text-sm text-fg-2">
          No application has been submitted for this absence. Submitting applications from this app will be available
          in a later release; contact your faculty advisor in the meantime.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="rounded-lg border border-line-2 bg-card-2 p-4">
            <div className="flex items-center justify-between text-xs text-fg-3">
              <span className="font-medium tracking-wide uppercase">{app.category}</span>
              <span className="tabular">Submitted {fmtMedium(fromISO(app.submittedOn!))}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-fg">{app.reason}</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-xs text-fg-2">
              <Paperclip className="size-3.5" /> {app.attachment}
            </div>
          </div>
          <div className="rounded-lg border border-line-2 p-4">
            <div className="text-xs text-fg-3">Reviewed by</div>
            <div className="mt-0.5 text-sm font-medium text-fg">{app.reviewer}</div>
            <p className="mt-2 text-sm text-fg-2">{app.remarks}</p>
          </div>
        </div>
      )}
      <div className="mt-5 flex justify-end">
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  )
}
