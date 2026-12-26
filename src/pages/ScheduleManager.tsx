import { useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  BookOpen,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { DAY_NAMES, DAY_SHORT, dayIndex, fmtMedium, fromISO, normalizeDateKey, toISO } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { getApiErrorMessage } from '../services/api'
import { createSubject, deleteSubject, updateSubject } from '../services/subjectService'
import {
  createTimetableEntry,
  deleteTimetableEntry,
  updateTimetableEntry,
} from '../services/timetableService'
import {
  cancelExtraClass,
  createExtraClass,
  deleteExtraClass,
  updateExtraClass,
} from '../services/extraClassService'
import type { ExtraClassDoc, SubjectDoc, TimetableEntry, Weekday } from '../types/api'
import { Button, Card, CardHeader, Input, Label, Modal, PageHeader, Pill, Select, cx } from '../components/ui'

function getSubjectId(ref: TimetableEntry['subject'] | ExtraClassDoc['subject']): string {
  if (ref && typeof ref === 'object') return ref._id
  return typeof ref === 'string' ? ref : ''
}

function resolveSubject(
  ref: TimetableEntry['subject'] | ExtraClassDoc['subject'],
  subjectMap: Map<string, SubjectDoc>,
) {
  const id = getSubjectId(ref)
  if (ref && typeof ref === 'object') {
    return { id, name: ref.name, code: ref.code }
  }
  const found = subjectMap.get(id)
  if (found) return { id: found._id, name: found.name, code: found.code }
  return { id, name: 'Deleted subject', code: '—' }
}

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

export function ScheduleManager({
  subjects,
  timetable,
  extraClasses,
  loading,
  error,
  onRefresh,
}: {
  subjects: SubjectDoc[]
  timetable: TimetableEntry[]
  extraClasses: ExtraClassDoc[]
  loading: boolean
  error: string | null
  onRefresh: () => Promise<void>
}) {
  const now = useNow(60000)
  const todayIdx = dayIndex(now)
  const todayName = DAY_NAMES[todayIdx]
  const [selectedDay, setSelectedDay] = useState<Weekday>(todayName)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // Subject modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<SubjectDoc | null>(null)
  const [subjName, setSubjName] = useState('')
  const [subjCode, setSubjCode] = useState('')
  const [subjCredits, setSubjCredits] = useState('3')
  const [subjSaving, setSubjSaving] = useState(false)
  const [subjError, setSubjError] = useState<string | null>(null)

  // Regular timetable modal
  const [ttModalOpen, setTtModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null)
  const [ttSubjectId, setTtSubjectId] = useState('')
  const [ttDay, setTtDay] = useState<Weekday>(todayName)
  const [ttStart, setTtStart] = useState('09:00')
  const [ttEnd, setTtEnd] = useState('09:55')
  const [ttRoom, setTtRoom] = useState('')
  const [ttSaving, setTtSaving] = useState(false)
  const [ttError, setTtError] = useState<string | null>(null)

  // One-time extra class modal
  const [extraModalOpen, setExtraModalOpen] = useState(false)
  const [editingExtra, setEditingExtra] = useState<ExtraClassDoc | null>(null)
  const [exSubjectId, setExSubjectId] = useState('')
  const [exDate, setExDate] = useState(() => toISO(new Date()))
  const [exStart, setExStart] = useState('10:00')
  const [exEnd, setExEnd] = useState('11:00')
  const [exRoom, setExRoom] = useState('')
  const [exSaving, setExSaving] = useState(false)
  const [exError, setExError] = useState<string | null>(null)

  const [busyId, setBusyId] = useState<string | null>(null)

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s._id, s])), [subjects])

  const entriesByDay = useMemo(() => {
    const map = new Map<Weekday, TimetableEntry[]>()
    for (const d of DAY_NAMES) map.set(d, [])
    for (const entry of timetable) {
      map.get(entry.day)?.push(entry)
    }
    for (const d of DAY_NAMES) {
      map.get(d)?.sort((a, b) => a.startTime.localeCompare(b.startTime))
    }
    return map
  }, [timetable])

  const sortedExtras = useMemo(
    () =>
      [...extraClasses].sort((a, b) => {
        const da = normalizeDateKey(a.date)
        const db = normalizeDateKey(b.date)
        if (da !== db) return da < db ? 1 : -1
        return a.startTime.localeCompare(b.startTime)
      }),
    [extraClasses],
  )

  // Subject CRUD
  const openAddSubject = () => {
    setEditingSubject(null)
    setSubjName('')
    setSubjCode('')
    setSubjCredits('3')
    setSubjError(null)
    setSubjectModalOpen(true)
  }

  const openEditSubject = (s: SubjectDoc) => {
    setEditingSubject(s)
    setSubjName(s.name)
    setSubjCode(s.code)
    setSubjCredits(String(s.credits ?? 0))
    setSubjError(null)
    setSubjectModalOpen(true)
  }

  const submitSubject = async (e: FormEvent) => {
    e.preventDefault()
    setSubjError(null)
    const name = subjName.trim()
    const code = subjCode.trim().toUpperCase()
    const credits = subjCredits === '' ? 0 : Number(subjCredits)

    if (!name || !code) {
      setSubjError('Subject name and code are required.')
      return
    }
    if (!Number.isFinite(credits) || credits < 0) {
      setSubjError('Credits must be a non-negative number.')
      return
    }

    setSubjSaving(true)
    try {
      if (editingSubject) {
        await updateSubject(editingSubject._id, { name, code, credits })
        setNotice({ kind: 'ok', text: `Updated subject ${code}.` })
      } else {
        await createSubject({ name, code, credits })
        setNotice({ kind: 'ok', text: `Added subject ${code}.` })
      }
      setSubjectModalOpen(false)
      await onRefresh()
    } catch (err) {
      setSubjError(getApiErrorMessage(err, 'Unable to save subject.'))
    } finally {
      setSubjSaving(false)
    }
  }

  const removeSubject = async (s: SubjectDoc) => {
    if (!window.confirm(`Delete subject "${s.code} · ${s.name}"?`)) return
    setNotice(null)
    setBusyId(s._id)
    try {
      await deleteSubject(s._id)
      setNotice({ kind: 'ok', text: `Deleted subject ${s.code}.` })
      await onRefresh()
    } catch (err) {
      setNotice({ kind: 'err', text: getApiErrorMessage(err, 'Unable to delete subject.') })
    } finally {
      setBusyId(null)
    }
  }

  // Regular timetable CRUD
  const openAddTimetable = (day: Weekday = selectedDay) => {
    setEditingEntry(null)
    setTtSubjectId(subjects[0]?._id ?? '')
    setTtDay(day)
    setTtStart('09:00')
    setTtEnd('09:55')
    setTtRoom('')
    setTtError(null)
    setTtModalOpen(true)
  }

  const openEditTimetable = (entry: TimetableEntry) => {
    setEditingEntry(entry)
    setTtSubjectId(getSubjectId(entry.subject) || subjects[0]?._id || '')
    setTtDay(entry.day)
    setTtStart(entry.startTime)
    setTtEnd(entry.endTime)
    setTtRoom(entry.classroom ?? '')
    setTtError(null)
    setTtModalOpen(true)
  }

  const submitTimetable = async (e: FormEvent) => {
    e.preventDefault()
    setTtError(null)
    if (!ttSubjectId) return setTtError('Please select a subject.')
    if (!TIME_REGEX.test(ttStart) || !TIME_REGEX.test(ttEnd))
      return setTtError('Enter valid start and end times in HH:mm format.')
    if (ttStart >= ttEnd) return setTtError('End time must be after start time.')

    setTtSaving(true)
    try {
      const payload = {
        subjectId: ttSubjectId,
        day: ttDay,
        startTime: ttStart,
        endTime: ttEnd,
        classroom: ttRoom.trim(),
      }
      if (editingEntry) {
        await updateTimetableEntry(editingEntry._id, payload)
        setNotice({ kind: 'ok', text: `Updated ${ttDay} regular slot.` })
      } else {
        await createTimetableEntry(payload)
        setNotice({ kind: 'ok', text: `Added regular slot on ${ttDay}.` })
      }
      setSelectedDay(ttDay)
      setTtModalOpen(false)
      await onRefresh()
    } catch (err) {
      setTtError(getApiErrorMessage(err, 'Unable to save timetable entry.'))
    } finally {
      setTtSaving(false)
    }
  }

  const removeTimetable = async (entry: TimetableEntry) => {
    const subj = resolveSubject(entry.subject, subjectMap)
    if (!window.confirm(`Remove ${subj.name} (${entry.startTime}–${entry.endTime}) from ${entry.day}?`)) return
    setNotice(null)
    setBusyId(entry._id)
    try {
      await deleteTimetableEntry(entry._id)
      setNotice({ kind: 'ok', text: `Removed regular class slot from ${entry.day}.` })
      await onRefresh()
    } catch (err) {
      setNotice({ kind: 'err', text: getApiErrorMessage(err, 'Unable to delete timetable entry.') })
    } finally {
      setBusyId(null)
    }
  }

  // Extra class CRUD
  const openAddExtra = () => {
    setEditingExtra(null)
    setExSubjectId(subjects[0]?._id ?? '')
    setExDate(toISO(new Date()))
    setExStart('10:00')
    setExEnd('11:00')
    setExRoom('')
    setExError(null)
    setExtraModalOpen(true)
  }

  const openEditExtra = (extra: ExtraClassDoc) => {
    setEditingExtra(extra)
    setExSubjectId(getSubjectId(extra.subject) || subjects[0]?._id || '')
    setExDate(normalizeDateKey(extra.date))
    setExStart(extra.startTime)
    setExEnd(extra.endTime)
    setExRoom(extra.classroom ?? '')
    setExError(null)
    setExtraModalOpen(true)
  }

  const submitExtra = async (e: FormEvent) => {
    e.preventDefault()
    setExError(null)
    if (!exSubjectId) return setExError('Please select a subject.')
    if (!exDate) return setExError('Please choose a date for the extra class.')
    if (!TIME_REGEX.test(exStart) || !TIME_REGEX.test(exEnd))
      return setExError('Enter valid start and end times in HH:mm format.')
    if (exStart >= exEnd) return setExError('End time must be after start time.')

    setExSaving(true)
    try {
      const payload = {
        subjectId: exSubjectId,
        date: exDate,
        startTime: exStart,
        endTime: exEnd,
        classroom: exRoom.trim(),
      }
      if (editingExtra) {
        await updateExtraClass(editingExtra._id, payload)
        setNotice({ kind: 'ok', text: `Updated extra class on ${exDate}.` })
      } else {
        await createExtraClass(payload)
        setNotice({ kind: 'ok', text: `Added one-time extra class on ${exDate}. Regular timetable unchanged.` })
      }
      setExtraModalOpen(false)
      await onRefresh()
    } catch (err) {
      setExError(getApiErrorMessage(err, 'Unable to save extra class.'))
    } finally {
      setExSaving(false)
    }
  }

  const handleCancelExtra = async (extra: ExtraClassDoc) => {
    const subj = resolveSubject(extra.subject, subjectMap)
    if (!window.confirm(`Cancel extra class for ${subj.name} on ${normalizeDateKey(extra.date)}?`)) return
    setNotice(null)
    setBusyId(extra._id)
    try {
      await cancelExtraClass(extra._id)
      setNotice({ kind: 'ok', text: `Cancelled extra class for ${subj.name}. Regular classes remain unaffected.` })
      await onRefresh()
    } catch (err) {
      setNotice({ kind: 'err', text: getApiErrorMessage(err, 'Unable to cancel extra class.') })
    } finally {
      setBusyId(null)
    }
  }

  const removeExtra = async (extra: ExtraClassDoc) => {
    const subj = resolveSubject(extra.subject, subjectMap)
    if (
      !window.confirm(
        `Delete extra class for ${subj.name} on ${normalizeDateKey(extra.date)}? Any linked attendance record for this extra class will also be removed.`,
      )
    )
      return
    setNotice(null)
    setBusyId(extra._id)
    try {
      await deleteExtraClass(extra._id)
      setNotice({ kind: 'ok', text: `Deleted extra class for ${subj.name}.` })
      await onRefresh()
    } catch (err) {
      setNotice({ kind: 'err', text: getApiErrorMessage(err, 'Unable to delete extra class.') })
    } finally {
      setBusyId(null)
    }
  }

  const dayEntries = entriesByDay.get(selectedDay) ?? []

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Subjects & Timetable"
        subtitle="Manage subjects, your recurring Monday–Sunday timetable, and one-time extra classes."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void onRefresh()} disabled={loading}>
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button size="sm" onClick={openAddSubject}>
              <Plus className="size-3.5" /> Add Subject
            </Button>
            <Button size="sm" onClick={openAddExtra} disabled={subjects.length === 0}>
              <CalendarPlus className="size-3.5" /> Add Extra Class
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => openAddTimetable(selectedDay)}
              disabled={subjects.length === 0}
            >
              <Plus className="size-3.5" /> Add Regular Slot
            </Button>
          </div>
        }
      />

      {notice && (
        <div
          role={notice.kind === 'err' ? 'alert' : 'status'}
          className={cx(
            'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs',
            notice.kind === 'ok'
              ? 'border-present/50 bg-present/10 text-present'
              : 'border-absent/50 bg-absent/10 text-absent',
          )}
        >
          <span className="flex items-center gap-2">
            {notice.kind === 'ok' ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <TriangleAlert className="size-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button onClick={() => setNotice(null)} className="text-fg-3 hover:text-fg">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <TriangleAlert className="size-6 text-fg" />
          <p className="text-sm text-fg-2">{error}</p>
          <Button size="sm" onClick={() => void onRefresh()}>
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </Card>
      )}

      {loading && subjects.length === 0 && timetable.length === 0 ? (
        <Card className="flex items-center justify-center gap-3 p-16 text-sm text-fg-2">
          <LoaderCircle className="size-5 animate-spin text-fg" />
          Loading subjects and timetable…
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
            {/* Subjects */}
            <Card className="p-5">
              <CardHeader
                icon={<BookOpen className="size-[18px]" />}
                title="Subjects"
                subtitle={`${subjects.length} registered ${subjects.length === 1 ? 'subject' : 'subjects'}`}
                action={
                  <Button size="sm" onClick={openAddSubject}>
                    <Plus className="size-3.5" /> Add
                  </Button>
                }
              />

              {subjects.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-line p-8 text-center">
                  <p className="text-sm font-medium text-fg">No subjects added yet</p>
                  <p className="mt-1 text-xs text-fg-3">
                    Create your subjects first so you can schedule regular and extra classes.
                  </p>
                  <Button variant="primary" size="sm" className="mt-4" onClick={openAddSubject}>
                    <Plus className="size-3.5" /> Add your first subject
                  </Button>
                </div>
              ) : (
                <ul className="mt-5 space-y-2.5">
                  {subjects.map((s) => {
                    const slotCount = timetable.filter((t) => getSubjectId(t.subject) === s._id).length
                    const extraCount = extraClasses.filter((ex) => getSubjectId(ex.subject) === s._id).length
                    return (
                      <li
                        key={s._id}
                        className="rounded-xl border border-line-2 bg-card-2 p-3.5 transition-colors hover:border-line"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Pill variant="outline">{s.code}</Pill>
                              <span className="text-[11px] text-fg-3 tabular">{s.credits} credits</span>
                            </div>
                            <div className="mt-1.5 text-sm font-semibold text-fg">{s.name}</div>
                            <div className="mt-1 text-[11px] text-fg-4 tabular">
                              {slotCount} weekly {slotCount === 1 ? 'class' : 'classes'}
                              {extraCount > 0 ? ` · ${extraCount} extra` : ''}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              onClick={() => openEditSubject(s)}
                              className="inline-flex size-8 items-center justify-center rounded-lg border border-transparent text-fg-3 hover:border-line hover:bg-raised hover:text-fg"
                              aria-label={`Edit ${s.code}`}
                              title="Edit subject"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              onClick={() => void removeSubject(s)}
                              disabled={busyId === s._id}
                              className="inline-flex size-8 items-center justify-center rounded-lg border border-transparent text-fg-3 hover:border-line hover:bg-raised hover:text-fg disabled:opacity-40"
                              aria-label={`Delete ${s.code}`}
                              title="Delete subject"
                            >
                              {busyId === s._id ? (
                                <LoaderCircle className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            {/* Regular Weekly Timetable */}
            <Card className="p-5">
              <CardHeader
                icon={<CalendarClock className="size-[18px]" />}
                title="Recurring Weekly Timetable"
                subtitle="Browse Monday through Sunday and manage your recurring regular classes."
                action={
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => openAddTimetable(selectedDay)}
                    disabled={subjects.length === 0}
                  >
                    <Plus className="size-3.5" /> Add to {selectedDay.slice(0, 3)}
                  </Button>
                }
              />

              <div className="mt-5 grid grid-cols-7 gap-1.5">
                {DAY_NAMES.map((day, idx) => {
                  const active = selectedDay === day
                  const isToday = day === todayName
                  const count = entriesByDay.get(day)?.length ?? 0
                  return (
                    <button
                      key={day}
                      onClick={() => setSelectedDay(day)}
                      aria-pressed={active}
                      className={cx(
                        'relative flex flex-col items-center rounded-lg border px-1 py-2.5 transition-colors',
                        active ? 'border-accent bg-accent/15' : 'border-line-2 bg-card-2 hover:border-line hover:bg-raised',
                      )}
                    >
                      <span className="text-[11px] font-medium text-fg-3 uppercase">{DAY_SHORT[idx]}</span>
                      <span className="mt-0.5 text-sm font-semibold text-fg-strong tabular">{count}</span>
                      {isToday && (
                        <span className="absolute bottom-1 size-1 rounded-full bg-accent" aria-label="Today" />
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="mt-5 flex items-center justify-between border-b border-line-2 pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-fg">{selectedDay}</h3>
                  {selectedDay === todayName && <Pill variant="strong">Today</Pill>}
                </div>
                <span className="text-xs text-fg-3 tabular">
                  {dayEntries.length} regular {dayEntries.length === 1 ? 'class' : 'classes'}
                </span>
              </div>

              {dayEntries.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-line p-10 text-center">
                  <p className="text-sm font-medium text-fg">No regular classes scheduled on {selectedDay}</p>
                  <p className="mt-1 text-xs text-fg-3">
                    {subjects.length === 0
                      ? 'Add at least one subject before creating timetable entries.'
                      : `Click "Add to ${selectedDay.slice(0, 3)}" to schedule a recurring class.`}
                  </p>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {dayEntries.map((entry) => {
                    const subj = resolveSubject(entry.subject, subjectMap)
                    return (
                      <li
                        key={entry._id}
                        className="flex flex-col gap-3 rounded-xl border border-line bg-card-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2 tabular">
                              <Clock className="size-3.5 text-fg-3" />
                              {entry.startTime} – {entry.endTime}
                            </span>
                            <Pill variant="outline">{subj.code}</Pill>
                            <Pill variant="muted">Regular</Pill>
                          </div>
                          <div className="mt-1.5 text-[15px] font-semibold text-fg">{subj.name}</div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-fg-3">
                            <MapPin className="size-3.5" />
                            {entry.classroom?.trim() ? entry.classroom : 'Classroom not specified'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button size="sm" onClick={() => openEditTimetable(entry)}>
                            <Pencil className="size-3.5" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === entry._id}
                            onClick={() => void removeTimetable(entry)}
                          >
                            {busyId === entry._id ? (
                              <LoaderCircle className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="size-3.5" />
                            )}
                            Delete
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>

          {/* One-Time Extra Classes */}
          <Card className="p-5">
            <CardHeader
              icon={<CalendarPlus className="size-[18px]" />}
              title="One-Time Extra Classes"
              subtitle="Add additional classes conducted on a specific date without modifying your recurring Monday–Sunday timetable."
              action={
                <Button size="sm" variant="primary" onClick={openAddExtra} disabled={subjects.length === 0}>
                  <Plus className="size-3.5" /> Add Extra Class
                </Button>
              }
            />

            {sortedExtras.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-line p-10 text-center">
                <p className="text-sm font-medium text-fg">No extra classes scheduled</p>
                <p className="mt-1 text-xs text-fg-3">
                  Use &ldquo;Add Extra Class&rdquo; to schedule a one-off lecture, lab, or makeup session on any date.
                </p>
              </div>
            ) : (
              <ul className="mt-5 grid gap-3 md:grid-cols-2">
                {sortedExtras.map((extra) => {
                  const subj = resolveSubject(extra.subject, subjectMap)
                  const dateKey = normalizeDateKey(extra.date)
                  const isBusy = busyId === extra._id
                  return (
                    <li
                      key={extra._id}
                      className={cx(
                        'flex flex-col gap-3 rounded-xl border p-4',
                        extra.isCancelled
                          ? 'hatch border-dashed border-cancelled/45'
                          : 'border-dashed border-accent/45 bg-card-2',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Pill variant="strong">Extra Class</Pill>
                            <Pill variant="outline">{subj.code}</Pill>
                            {extra.isCancelled && (
                              <Pill variant="outline" className="border-dashed border-cancelled/50 bg-cancelled/10 text-cancelled">
                                <Ban className="size-3" /> Cancelled
                              </Pill>
                            )}
                          </div>
                          <div
                            className={cx(
                              'mt-1.5 text-[15px] font-semibold text-fg-strong',
                              extra.isCancelled && 'text-fg-3 line-through decoration-cancelled/70',
                            )}
                          >
                            {subj.name}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-3">
                            <span className="tabular">
                              {fmtMedium(fromISO(dateKey))} ({DAY_NAMES[dayIndex(fromISO(dateKey))]})
                            </span>
                            <span className="inline-flex items-center gap-1 tabular">
                              <Clock className="size-3.5" />
                              {extra.startTime} – {extra.endTime}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5" />
                              {extra.classroom?.trim() || 'Room not specified'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" onClick={() => openEditExtra(extra)} disabled={isBusy}>
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                        {!extra.isCancelled && (
                          <Button size="sm" onClick={() => void handleCancelExtra(extra)} disabled={isBusy}>
                            {isBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                            Cancel
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => void removeExtra(extra)} disabled={isBusy}>
                          <Trash2 className="size-3.5" /> Delete
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Subject Modal */}
      <Modal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
      >
        <form onSubmit={submitSubject} className="space-y-4">
          {subjError && (
            <div role="alert" className="flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{subjError}</span>
            </div>
          )}
          <div>
            <Label htmlFor="subj-name">Subject Name</Label>
            <Input
              id="subj-name"
              placeholder="e.g. Data Structures"
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
              disabled={subjSaving}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="subj-code">Subject Code</Label>
              <Input
                id="subj-code"
                placeholder="e.g. CS201"
                value={subjCode}
                onChange={(e) => setSubjCode(e.target.value.toUpperCase())}
                disabled={subjSaving}
              />
            </div>
            <div>
              <Label htmlFor="subj-credits">Credits</Label>
              <Input
                id="subj-credits"
                type="number"
                min={0}
                step="0.5"
                value={subjCredits}
                onChange={(e) => setSubjCredits(e.target.value)}
                disabled={subjSaving}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setSubjectModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={subjSaving}>
              {subjSaving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" /> Saving…
                </>
              ) : editingSubject ? (
                'Save Changes'
              ) : (
                'Add Subject'
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Regular Timetable Modal */}
      <Modal
        open={ttModalOpen}
        onClose={() => setTtModalOpen(false)}
        title={editingEntry ? 'Edit Regular Timetable Slot' : 'Add Regular Timetable Slot'}
      >
        <form onSubmit={submitTimetable} className="space-y-4">
          {ttError && (
            <div role="alert" className="flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{ttError}</span>
            </div>
          )}
          <div>
            <Label htmlFor="tt-subject">Subject</Label>
            <Select id="tt-subject" value={ttSubjectId} onChange={(e) => setTtSubjectId(e.target.value)} disabled={ttSaving}>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tt-day">Weekday (Recurring)</Label>
            <Select id="tt-day" value={ttDay} onChange={(e) => setTtDay(e.target.value as Weekday)} disabled={ttSaving}>
              {DAY_NAMES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tt-start">Start Time (HH:mm)</Label>
              <Input id="tt-start" type="time" value={ttStart} onChange={(e) => setTtStart(e.target.value)} disabled={ttSaving} />
            </div>
            <div>
              <Label htmlFor="tt-end">End Time (HH:mm)</Label>
              <Input id="tt-end" type="time" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} disabled={ttSaving} />
            </div>
          </div>
          <div>
            <Label htmlFor="tt-room">Classroom</Label>
            <Input id="tt-room" placeholder="e.g. LH-101" value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} disabled={ttSaving} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setTtModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={ttSaving}>
              {ttSaving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" /> Saving…
                </>
              ) : editingEntry ? (
                'Save Changes'
              ) : (
                'Add Regular Slot'
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Extra Class Modal */}
      <Modal
        open={extraModalOpen}
        onClose={() => setExtraModalOpen(false)}
        title={editingExtra ? 'Edit Extra Class' : 'Add Extra Class'}
      >
        <form onSubmit={submitExtra} className="space-y-4">
          {exError && (
            <div role="alert" className="flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{exError}</span>
            </div>
          )}
          <div className="rounded-lg border border-line-2 bg-card-2 px-3 py-2 text-xs text-fg-3">
            Class type: <strong className="text-fg">Extra Class</strong> — applies only to the selected date and does not
            modify your recurring weekly timetable.
          </div>
          <div>
            <Label htmlFor="ex-subject">Subject</Label>
            <Select id="ex-subject" value={exSubjectId} onChange={(e) => setExSubjectId(e.target.value)} disabled={exSaving}>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ex-date">Specific Date</Label>
            <Input id="ex-date" type="date" value={exDate} onChange={(e) => setExDate(e.target.value)} disabled={exSaving} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ex-start">Start Time (HH:mm)</Label>
              <Input id="ex-start" type="time" value={exStart} onChange={(e) => setExStart(e.target.value)} disabled={exSaving} />
            </div>
            <div>
              <Label htmlFor="ex-end">End Time (HH:mm)</Label>
              <Input id="ex-end" type="time" value={exEnd} onChange={(e) => setExEnd(e.target.value)} disabled={exSaving} />
            </div>
          </div>
          <div>
            <Label htmlFor="ex-room">Classroom</Label>
            <Input id="ex-room" placeholder="e.g. LH-202" value={exRoom} onChange={(e) => setExRoom(e.target.value)} disabled={exSaving} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setExtraModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={exSaving}>
              {exSaving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" /> Saving…
                </>
              ) : editingExtra ? (
                'Save Changes'
              ) : (
                'Add Extra Class'
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
