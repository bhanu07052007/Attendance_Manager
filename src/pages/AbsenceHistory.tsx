import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Filter,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { fmtPct } from '../lib/attendance'
import { DAY_NAMES, fmtLong, fmtMedium, fromISO, monthKey, monthLabel, normalizeDateKey } from '../lib/dates'
import { getApiErrorMessage } from '../services/api'
import { deleteAttendance, getAttendanceHistory, updateAttendance } from '../services/attendanceService'
import type { BackendAttendanceRecord, BackendAttendanceStatus, ClassType } from '../types/api'
import { Button, Card, IconButton, Input, Label, Modal, PageHeader, Pill, Segmented, Select, cx } from '../components/ui'

type StatusFilter = 'all' | 'Present' | 'Absent' | 'Cancelled'
const PAGE_SIZE = 12

interface HistoryRow {
  id: string
  date: string
  dayLabel: string
  classType: ClassType
  subjectId: string
  subjectName: string
  subjectCode: string
  startTime: string
  endTime: string
  classroom: string
  status: BackendAttendanceStatus
}

function mapRecord(record: BackendAttendanceRecord): HistoryRow {
  const date = normalizeDateKey(record.date)
  const parsedDate = fromISO(date)
  const jsDay = Number.isNaN(parsedDate.getTime()) ? -1 : (parsedDate.getDay() + 6) % 7
  const subjectObj = record.subject && typeof record.subject === 'object' ? record.subject : null
  const timetableObj = record.timetable && typeof record.timetable === 'object' ? record.timetable : null
  const extraObj = record.extraClass && typeof record.extraClass === 'object' ? record.extraClass : null
  const classType: ClassType = record.classType === 'EXTRA' || extraObj ? 'EXTRA' : 'REGULAR'
  const dayLabel = timetableObj?.day || (jsDay >= 0 ? DAY_NAMES[jsDay] : '—')

  const raw = String(record.status || '').toLowerCase()
  const status: BackendAttendanceStatus =
    raw === 'cancelled' ? 'Cancelled' : raw === 'absent' ? 'Absent' : 'Present'

  return {
    id: record._id,
    date,
    dayLabel,
    classType,
    subjectId: subjectObj?._id ?? (typeof record.subject === 'string' ? record.subject : 'unknown'),
    subjectName: subjectObj?.name ?? 'Unknown subject',
    subjectCode: subjectObj?.code ?? '—',
    startTime: classType === 'EXTRA' ? extraObj?.startTime ?? '' : timetableObj?.startTime ?? '',
    endTime: classType === 'EXTRA' ? extraObj?.endTime ?? '' : timetableObj?.endTime ?? '',
    classroom: classType === 'EXTRA' ? extraObj?.classroom ?? '' : timetableObj?.classroom ?? '',
    status,
  }
}

function StatusBadge({ status }: { status: BackendAttendanceStatus }) {
  if (status === 'Present') {
    return (
      <Pill variant="outline" className="border-present/40 bg-present/10 text-present">
        <span className="inline-flex size-3.5 items-center justify-center rounded-full bg-present">
          <Check className="size-2.5 text-white" strokeWidth={3.5} />
        </span>
        Present
      </Pill>
    )
  }
  if (status === 'Cancelled') {
    return (
      <Pill variant="outline" className="border-dashed border-cancelled/50 bg-cancelled/10 text-cancelled">
        <Ban className="size-3" />
        Cancelled
      </Pill>
    )
  }
  return (
    <Pill variant="outline" className="border-absent/40 bg-absent/10 text-absent">
      <span className="inline-flex size-3.5 items-center justify-center rounded-full bg-absent">
        <X className="size-2.5 text-white" strokeWidth={3.5} />
      </span>
      Absent
    </Pill>
  )
}

export function AbsenceHistory({
  refreshToken = 0,
  onChanged,
}: {
  refreshToken?: number
  onChanged?: () => void
}) {
  const [records, setRecords] = useState<HistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mutatingId, setMutatingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [month, setMonth] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<HistoryRow | null>(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await getAttendanceHistory()
      const mapped = response.attendance
        .map(mapRecord)
        .sort((a, b) => {
          if (a.date !== b.date) return a.date < b.date ? 1 : -1
          return b.startTime.localeCompare(a.startTime)
        })
      setRecords(mapped)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        return
      }
      setError(getApiErrorMessage(err, 'Unable to load attendance history.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory, refreshToken])

  const handleSetStatus = async (row: HistoryRow, nextStatus: BackendAttendanceStatus) => {
    setActionError(null)
    setMutatingId(row.id)
    try {
      await updateAttendance(row.id, nextStatus)
      setOpen((prev) => (prev && prev.id === row.id ? { ...prev, status: nextStatus } : prev))
      await loadHistory()
      onChanged?.()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update attendance record.'))
    } finally {
      setMutatingId(null)
    }
  }

  const handleDeleteRecord = async (row: HistoryRow) => {
    if (!window.confirm(`Delete attendance record for ${row.subjectName} on ${row.date}?`)) return
    setActionError(null)
    setMutatingId(row.id)
    try {
      await deleteAttendance(row.id)
      setOpen(null)
      await loadHistory()
      onChanged?.()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete attendance record.'))
    } finally {
      setMutatingId(null)
    }
  }

  const subjects = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>()
    for (const r of records) {
      if (!map.has(r.subjectId)) {
        map.set(r.subjectId, { id: r.subjectId, code: r.subjectCode, name: r.subjectName })
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [records])

  const months = useMemo(() => {
    const m = new Map<string, { present: number; absent: number; cancelled: number }>()
    for (const r of records) {
      const k = monthKey(fromISO(r.date))
      const e = m.get(k) ?? { present: 0, absent: 0, cancelled: 0 }
      if (r.status === 'Present') e.present++
      else if (r.status === 'Absent') e.absent++
      else e.cancelled++
      m.set(k, e)
    }
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  }, [records])

  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          (month === 'all' || monthKey(fromISO(r.date)) === month) &&
          (!from || r.date >= from) &&
          (!to || r.date <= to) &&
          (subject === 'all' || r.subjectId === subject) &&
          (status === 'all' || r.status === status),
      ),
    [records, month, from, to, subject, status],
  )

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const cur = Math.min(page, pages - 1)
  const rows = filtered.slice(cur * PAGE_SIZE, cur * PAGE_SIZE + PAGE_SIZE)

  const fPresent = filtered.filter((r) => r.status === 'Present').length
  const fAbsent = filtered.filter((r) => r.status === 'Absent').length
  const fCancelled = filtered.filter((r) => r.status === 'Cancelled').length
  const fConducted = fPresent + fAbsent
  const fPct = fConducted > 0 ? (fPresent / fConducted) * 100 : 0

  const active = month !== 'all' || Boolean(from) || Boolean(to) || subject !== 'all' || status !== 'all'

  const reset = () => {
    setMonth('all')
    setFrom('')
    setTo('')
    setSubject('all')
    setStatus('all')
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
        subtitle="Inspect Present, Absent, and Cancelled attendance records. Cancelled classes are excluded from percentages."
        action={
          <Button size="sm" onClick={() => void loadHistory()} disabled={loading}>
            <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
          </Button>
        }
      />

      {loading && records.length === 0 ? (
        <Card className="flex items-center justify-center gap-3 p-16 text-sm text-fg-2">
          <LoaderCircle className="size-5 animate-spin text-fg" />
          Loading attendance history…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center gap-4 p-12 text-center">
          <TriangleAlert className="size-8 text-fg" />
          <div>
            <h2 className="text-base font-semibold text-fg">Could not load attendance history</h2>
            <p className="mt-1 text-sm text-fg-3">{error}</p>
          </div>
          <Button onClick={() => void loadHistory()}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </Card>
      ) : (
        <>
          {months.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold text-fg">Monthly attendance history</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {months.map(([k, v]) => {
                  const conducted = v.present + v.absent
                  const pct = conducted > 0 ? (v.present / conducted) * 100 : 0
                  const selected = month === k
                  return (
                    <button
                      key={k}
                      onClick={() => upd(setMonth)(selected ? 'all' : k)}
                      aria-pressed={selected}
                      className={cx(
                        'rounded-xl border p-4 text-left transition-colors',
                        selected ? 'border-accent bg-accent/15' : 'border-line bg-card hover:bg-card-2',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-fg-strong">{monthLabel(k)}</span>
                        <span className="text-sm font-semibold text-fg-strong tabular">
                          {conducted > 0 ? fmtPct(pct) : '—'}
                        </span>
                      </div>
                      <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-track">
                        <div
                          className={cx('h-full', pct >= 75 ? 'bg-present' : 'bg-absent')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-fg-3 tabular">
                        <span className="text-present">{v.present} present</span>
                        <span className="text-absent">{v.absent} absent</span>
                        {v.cancelled > 0 && <span className="text-cancelled">{v.cancelled} cancelled</span>}
                        <span className="ml-auto">{conducted} conducted</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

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
                <Input
                  id="f-from"
                  type="date"
                  className="h-10"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => upd(setFrom)(e.target.value)}
                />
              </div>
              <div className="w-[calc(50%-6px)] sm:w-40">
                <Label htmlFor="f-to">To</Label>
                <Input
                  id="f-to"
                  type="date"
                  className="h-10"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => upd(setTo)(e.target.value)}
                />
              </div>
              <div className="w-full sm:w-52">
                <Label htmlFor="f-subject">Subject</Label>
                <Select id="f-subject" value={subject} onChange={(e) => upd(setSubject)(e.target.value)}>
                  <option value="all">All subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code !== '—' ? `${s.code} · ${s.name}` : s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Segmented<StatusFilter>
                  value={status}
                  onChange={upd(setStatus)}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'Present', label: 'Present' },
                    { value: 'Absent', label: 'Absent' },
                    { value: 'Cancelled', label: 'Cancelled' },
                  ]}
                />
              </div>
              <Button variant="ghost" onClick={reset} disabled={!active}>
                <RotateCcw className="size-4" /> Reset
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 text-xs text-fg-3 tabular">
              <span>
                <strong className="font-semibold text-fg-strong">{filtered.length}</strong> records
              </span>
              <span className="text-present">{fPresent} present</span>
              <span className="text-absent">{fAbsent} absent</span>
              <span className="text-cancelled">{fCancelled} cancelled (excluded)</span>
              <span className="ml-auto font-medium text-fg-strong">
                Conducted: {fConducted > 0 ? `${fPresent}/${fConducted} (${fmtPct(fPct)})` : '0'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line-2 bg-card-2 text-[11px] font-medium tracking-wider text-fg-3 uppercase">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Day</th>
                    <th className="px-3 py-3 font-medium">Subject</th>
                    <th className="px-3 py-3 font-medium">Type</th>
                    <th className="px-3 py-3 font-medium">Class timing</th>
                    <th className="px-3 py-3 font-medium">Classroom</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-2">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      className={cx('transition-colors hover:bg-card-2', r.status === 'Absent' && 'bg-absent/[0.04]')}
                    >
                      <td className="px-5 py-3 font-medium whitespace-nowrap text-fg tabular">
                        {fmtMedium(fromISO(r.date))}
                      </td>
                      <td className="px-3 py-3 text-fg-2">{r.dayLabel}</td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-fg">{r.subjectName}</div>
                        <div className="text-xs text-fg-3">{r.subjectCode}</div>
                      </td>
                      <td className="px-3 py-3">
                        <Pill variant={r.classType === 'EXTRA' ? 'strong' : 'outline'}>
                          {r.classType === 'EXTRA' ? 'Extra Class' : 'Regular'}
                        </Pill>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-fg-2 tabular">
                        {r.startTime && r.endTime ? `${r.startTime}–${r.endTime}` : '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-fg-2">{r.classroom || '—'}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" onClick={() => setOpen(r)}>
                          <FileText className="size-3.5" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-5 py-14 text-center text-sm text-fg-3">
                        {records.length === 0
                          ? 'No attendance records have been recorded for your account yet.'
                          : 'No records match the selected filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-line-2 px-5 py-3 text-xs text-fg-3">
              <span className="tabular">
                {filtered.length
                  ? `${cur * PAGE_SIZE + 1}–${Math.min(filtered.length, (cur + 1) * PAGE_SIZE)} of ${filtered.length}`
                  : '0 records'}
              </span>
              <div className="flex items-center gap-2">
                <IconButton label="Previous page" className="size-8" disabled={cur === 0} onClick={() => setPage(cur - 1)}>
                  <ChevronLeft className="size-4" />
                </IconButton>
                <span className="tabular">
                  Page {cur + 1} of {pages}
                </span>
                <IconButton
                  label="Next page"
                  className="size-8"
                  disabled={cur >= pages - 1}
                  onClick={() => setPage(cur + 1)}
                >
                  <ChevronRight className="size-4" />
                </IconButton>
              </div>
            </div>
          </Card>

          <RecordDetailsModal
            record={open}
            busy={open ? mutatingId === open.id : false}
            actionError={actionError}
            onSetStatus={handleSetStatus}
            onDelete={handleDeleteRecord}
            onClose={() => {
              setActionError(null)
              setOpen(null)
            }}
          />
        </>
      )}
    </div>
  )
}

function RecordDetailsModal({
  record,
  busy,
  actionError,
  onSetStatus,
  onDelete,
  onClose,
}: {
  record: HistoryRow | null
  busy: boolean
  actionError: string | null
  onSetStatus: (row: HistoryRow, status: BackendAttendanceStatus) => void
  onDelete: (row: HistoryRow) => void
  onClose: () => void
}) {
  if (!record) return null
  const rows: [string, string][] = [
    ['Date', fmtLong(fromISO(record.date))],
    ['Day', record.dayLabel],
    ['Type', record.classType === 'EXTRA' ? 'Extra Class' : 'Regular'],
    ['Subject', record.subjectCode !== '—' ? `${record.subjectName} (${record.subjectCode})` : record.subjectName],
    ['Class timing', record.startTime && record.endTime ? `${record.startTime} – ${record.endTime}` : '—'],
    ['Classroom', record.classroom || '—'],
  ]
  const options: BackendAttendanceStatus[] = ['Present', 'Absent', 'Cancelled']
  return (
    <Modal open onClose={onClose} title="Attendance record details">
      {actionError && (
        <div role="alert" className="mb-4 flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      <div className="flex items-center justify-between rounded-lg border border-line bg-card-2 px-4 py-3">
        <span className="text-sm text-fg-2">Recorded status</span>
        <StatusBadge status={record.status} />
      </div>
      <dl className="mt-4 divide-y divide-line-2 rounded-lg border border-line-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-4 py-2.5 text-sm">
            <dt className="text-fg-3">{k}</dt>
            <dd className="text-fg">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <div className="mb-2 text-xs font-medium text-fg-3">Update status</div>
        <div className="grid grid-cols-3 gap-2">
          {options.map((opt) => (
            <Button
              key={opt}
              size="sm"
              variant={record.status === opt ? 'primary' : 'secondary'}
              disabled={busy || record.status === opt}
              onClick={() => onSetStatus(record, opt)}
            >
              {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
              {opt}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDelete(record)}>
          <Trash2 className="size-3.5" /> Delete record
        </Button>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  )
}
