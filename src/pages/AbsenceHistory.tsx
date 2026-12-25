import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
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
import type { BackendAttendanceRecord, BackendAttendanceStatus } from '../types/api'
import { Button, Card, IconButton, Input, Label, Modal, PageHeader, Pill, Segmented, Select, cx } from '../components/ui'

type StatusFilter = 'all' | 'present' | 'absent'
const PAGE_SIZE = 12

interface HistoryRow {
  id: string
  date: string
  dayLabel: string
  subjectId: string
  subjectName: string
  subjectCode: string
  startTime: string
  endTime: string
  classroom: string
  status: 'present' | 'absent'
}

function mapRecord(record: BackendAttendanceRecord): HistoryRow {
  const date = normalizeDateKey(record.date)
  const parsedDate = fromISO(date)
  const jsDay = Number.isNaN(parsedDate.getTime()) ? -1 : (parsedDate.getDay() + 6) % 7
  const subjectObj = record.subject && typeof record.subject === 'object' ? record.subject : null
  const timetableObj = record.timetable && typeof record.timetable === 'object' ? record.timetable : null
  const dayLabel = timetableObj?.day || (jsDay >= 0 ? DAY_NAMES[jsDay] : '—')
  const normalizedStatus = record.status.toLowerCase() === 'absent' ? 'absent' : 'present'

  return {
    id: record._id,
    date,
    dayLabel,
    subjectId: subjectObj?._id ?? (typeof record.subject === 'string' ? record.subject : 'unknown'),
    subjectName: subjectObj?.name ?? 'Unknown subject',
    subjectCode: subjectObj?.code ?? '—',
    startTime: timetableObj?.startTime ?? '',
    endTime: timetableObj?.endTime ?? '',
    classroom: timetableObj?.classroom ?? '',
    status: normalizedStatus,
  }
}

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
  const [status, setStatus] = useState<StatusFilter>('absent')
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

  const handleToggleStatus = async (row: HistoryRow, nextStatus: BackendAttendanceStatus) => {
    setActionError(null)
    setMutatingId(row.id)
    try {
      await updateAttendance(row.id, nextStatus)
      setOpen((prev) =>
        prev && prev.id === row.id ? { ...prev, status: nextStatus === 'Absent' ? 'absent' : 'present' } : prev,
      )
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
    const m = new Map<string, { present: number; absent: number }>()
    for (const r of records) {
      const k = monthKey(fromISO(r.date))
      const e = m.get(k) ?? { present: 0, absent: 0 }
      e[r.status]++
      m.set(k, e)
    }
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  }, [records])

  const filtered = records.filter(
    (r) =>
      (month === 'all' || monthKey(fromISO(r.date)) === month) &&
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (subject === 'all' || r.subjectId === subject) &&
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
        subtitle="Your authenticated attendance records from MongoDB, with monthly summaries and filters."
        action={
          <Button size="sm" onClick={loadHistory} disabled={loading}>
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
          <Button onClick={loadHistory}>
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
                  const total = v.present + v.absent
                  const pct = total > 0 ? (v.present / total) * 100 : 0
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
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code !== '—' ? `${s.code} · ${s.name}` : s.name}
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
              {records.length === 0 && (
                <span className="ml-auto text-fg-4">No attendance records stored yet</span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line-2 bg-card-2 text-[11px] font-medium tracking-wider text-fg-3 uppercase">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Day</th>
                    <th className="px-3 py-3 font-medium">Subject</th>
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
                      className={cx('transition-colors hover:bg-card-2', r.status === 'absent' && 'bg-white/[0.015]')}
                    >
                      <td className="px-5 py-3 font-medium whitespace-nowrap text-fg tabular">
                        {fmtMedium(fromISO(r.date))}
                      </td>
                      <td className="px-3 py-3 text-fg-2">{r.dayLabel}</td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-fg">{r.subjectName}</div>
                        <div className="text-xs text-fg-3">{r.subjectCode}</div>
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
                      <td colSpan={7} className="px-5 py-14 text-center text-sm text-fg-3">
                        {records.length === 0
                          ? 'No attendance records have been recorded for your account yet.'
                          : status === 'absent'
                            ? 'No absences match these filters. Switch Status to "All" to view present records.'
                            : 'No records match these filters.'}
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
            onToggleStatus={handleToggleStatus}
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
  onToggleStatus,
  onDelete,
  onClose,
}: {
  record: HistoryRow | null
  busy: boolean
  actionError: string | null
  onToggleStatus: (row: HistoryRow, status: BackendAttendanceStatus) => void
  onDelete: (row: HistoryRow) => void
  onClose: () => void
}) {
  if (!record) return null
  const rows: [string, string][] = [
    ['Date', fmtLong(fromISO(record.date))],
    ['Day', record.dayLabel],
    ['Subject', record.subjectCode !== '—' ? `${record.subjectName} (${record.subjectCode})` : record.subjectName],
    ['Class timing', record.startTime && record.endTime ? `${record.startTime} – ${record.endTime}` : '—'],
    ['Classroom', record.classroom || '—'],
  ]
  const nextStatus: BackendAttendanceStatus = record.status === 'absent' ? 'Present' : 'Absent'
  return (
    <Modal open onClose={onClose} title="Attendance record details">
      {actionError && (
        <div role="alert" className="mb-4 flex gap-2 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs text-fg">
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
      {record.status === 'absent' && (
        <div className="mt-4 rounded-lg border border-dashed border-line p-4 text-xs leading-relaxed text-fg-2">
          Submitting absence applications from the portal is not yet connected to the backend. Contact your faculty
          advisor if you need to submit supporting documentation.
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => onToggleStatus(record, nextStatus)}>
            {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
            Mark as {nextStatus}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDelete(record)}>
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </div>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  )
}
