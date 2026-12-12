/**
 * Editable sample academic data.
 * Replace these values with data from the institute database / timetable extraction later.
 */
import { addDays, dayIndex, startOfWeek, toISO } from '../lib/dates'

export const STUDENT = {
  name: 'Aarav Mehta',
  firstName: 'Aarav',
  roll: 'CS22B1045',
  programme: 'B.Tech Computer Science and Engineering',
  semester: 'Semester 6',
  hostel: 'Hall of Residence II',
}

export type SubjectCode = 'CS3001' | 'CS3003' | 'CS3005' | 'MA3001' | 'CS3007'

export interface Subject {
  code: SubjectCode
  name: string
  short: string
  faculty: string
}

export const SUBJECTS: Subject[] = [
  { code: 'CS3001', name: 'Design and Analysis of Algorithms', short: 'DAA', faculty: 'Dr. Ramesh Kumar' },
  { code: 'CS3003', name: 'Database Management Systems', short: 'DBMS', faculty: 'Dr. Priya Sharma' },
  { code: 'CS3005', name: 'Computer Networks', short: 'CN', faculty: 'Dr. Anil Verma' },
  { code: 'MA3001', name: 'Probability and Statistics', short: 'P&S', faculty: 'Dr. Sunita Rao' },
  { code: 'CS3007', name: 'Operating Systems', short: 'OS', faculty: 'Dr. Vikram Singh' },
]

export const SUBJECT_BY_CODE = Object.fromEntries(SUBJECTS.map((s) => [s.code, s])) as Record<SubjectCode, Subject>

export function shortFaculty(name: string) {
  // "Dr. Ramesh Kumar" -> "Dr. R. Kumar"
  const parts = name.split(' ')
  if (parts.length < 3) return name
  return `${parts[0]} ${parts[1][0]}. ${parts.slice(2).join(' ')}`
}

export interface Slot {
  id: number
  start: string
  end: string
}

export const SLOTS: Slot[] = [
  { id: 0, start: '09:00', end: '09:55' },
  { id: 1, start: '10:00', end: '10:55' },
  { id: 2, start: '11:00', end: '11:55' },
  { id: 3, start: '12:00', end: '12:55' },
  { id: 4, start: '14:00', end: '14:55' },
  { id: 5, start: '15:00', end: '15:55' },
]

/** Lunch break is shown after this slot index */
export const LUNCH_AFTER = 3
export const LUNCH = { start: '13:00', end: '14:00' }

export type SessionKind = 'Lecture' | 'Tutorial' | 'Lab'

export interface Session {
  code: SubjectCode
  room: string
  kind: SessionKind
}

const L = (code: SubjectCode, room: string): Session => ({ code, room, kind: 'Lecture' })
const T = (code: SubjectCode, room: string): Session => ({ code, room, kind: 'Tutorial' })
const P = (code: SubjectCode, room: string): Session => ({ code, room, kind: 'Lab' })

/** Weekly timetable: index 0 = Monday … 5 = Saturday, one entry per slot (null = free period). */
export const TIMETABLE: (Session | null)[][] = [
  [L('CS3001', 'LH-101'), L('CS3005', 'LH-102'), null, L('MA3001', 'LH-204'), P('CS3003', 'CC Lab 2'), null],
  [L('CS3007', 'LH-103'), L('CS3001', 'LH-101'), L('CS3003', 'LH-202'), null, T('CS3005', 'LH-102'), T('MA3001', 'LH-204')],
  [L('MA3001', 'LH-204'), L('CS3007', 'LH-103'), T('CS3001', 'LH-101'), L('CS3005', 'LH-102'), null, P('CS3007', 'CC Lab 1')],
  [L('CS3003', 'LH-202'), null, L('CS3007', 'LH-103'), L('CS3001', 'LH-101'), P('CS3005', 'Networks Lab'), null],
  [L('CS3005', 'LH-102'), L('MA3001', 'LH-204'), L('CS3003', 'LH-202'), T('CS3007', 'LH-103'), P('CS3001', 'CC Lab 2'), null],
  [L('CS3001', 'LH-101'), T('CS3003', 'LH-202'), L('MA3001', 'LH-204'), null, null, null],
]

/** Teaching weeks in the semester, used to estimate remaining classes. */
export const SEMESTER_WEEKS = 16
/** Weeks already completed before the current week (sample data). */
export const WEEKS_ELAPSED = 9

export const TODAY = new Date()
export const WEEK_START = startOfWeek(TODAY)
export const SEMESTER_START = addDays(WEEK_START, -7 * WEEKS_ELAPSED)

/** Sample absence rates per subject — tune these to change the generated sample history. */
export const SAMPLE_ABSENCE_RATE: Record<SubjectCode, number> = {
  CS3001: 0.07,
  CS3003: 0.17,
  CS3005: 0.23,
  MA3001: 0.29,
  CS3007: 0.35,
}

export interface Cancellation {
  day: number
  slot: number
  reason: string
}

function firstSlot(day: number) {
  return TIMETABLE[day].findIndex(Boolean)
}
function lastSlot(day: number) {
  const row = TIMETABLE[day]
  for (let i = row.length - 1; i >= 0; i--) if (row[i]) return i
  return -1
}

/** Cancellations for the current week (positioned relative to today so the sample stays relevant). */
const baseDay = dayIndex(TODAY) < 6 ? dayIndex(TODAY) : 0
export const CANCELLATIONS: Cancellation[] = [
  { day: baseDay, slot: lastSlot(baseDay), reason: 'Faculty on official duty' },
  { day: (baseDay + 2) % 6, slot: firstSlot((baseDay + 2) % 6), reason: 'Rescheduled to the extra slot on Saturday' },
]

export function isCancelled(day: number, slot: number) {
  return CANCELLATIONS.some((c) => c.day === day && c.slot === slot)
}

export function cancellationDate(c: Cancellation) {
  return addDays(WEEK_START, c.day)
}

export type NoticeKind = 'announcement' | 'cancellation' | 'deadline' | 'notice'

export interface Notice {
  id: string
  kind: NoticeKind
  title: string
  detail: string
  meta: string
  date: string
}

const iso = (offset: number) => toISO(addDays(TODAY, offset))

export const NOTICES: Notice[] = [
  {
    id: 'n1',
    kind: 'announcement',
    title: 'Mid-semester feedback is open',
    detail: 'Submit course feedback for all registered subjects through the academic portal.',
    meta: 'Academic Office',
    date: iso(0),
  },
  {
    id: 'n2',
    kind: 'announcement',
    title: 'Library hours extended',
    detail: 'The central library remains open until 23:00 during the evaluation weeks.',
    meta: 'Central Library',
    date: iso(-1),
  },
  ...CANCELLATIONS.map((c, i): Notice => {
    const s = TIMETABLE[c.day][c.slot]!
    const slot = SLOTS[c.slot]
    const subj = SUBJECT_BY_CODE[s.code]
    return {
      id: `c${i}`,
      kind: 'cancellation',
      title: `${subj.short} ${s.kind.toLowerCase()} cancelled`,
      detail: `${subj.name} · ${slot.start}–${slot.end} · ${s.room}. ${c.reason}.`,
      meta: subj.faculty,
      date: toISO(cancellationDate(c)),
    }
  }),
  {
    id: 'd1',
    kind: 'deadline',
    title: 'DBMS Assignment 3 — Normalisation',
    detail: 'Upload the PDF on the course page before 23:59.',
    meta: 'CS3003',
    date: iso(1),
  },
  {
    id: 'd2',
    kind: 'deadline',
    title: 'DAA Problem Set 4',
    detail: 'Dynamic programming problems 1–8. Handwritten submissions accepted in class.',
    meta: 'CS3001',
    date: iso(3),
  },
  {
    id: 'd3',
    kind: 'deadline',
    title: 'Computer Networks Lab Report 5',
    detail: 'Socket programming experiment report with packet captures.',
    meta: 'CS3005',
    date: iso(6),
  },
  {
    id: 'a1',
    kind: 'notice',
    title: 'Attendance shortfall review',
    detail: 'Students below 75% in any subject will be reviewed by the DUGC after the mid-semester exams.',
    meta: 'DUGC',
    date: iso(0),
  },
  {
    id: 'a2',
    kind: 'notice',
    title: 'Mid-semester exam schedule released',
    detail: 'Exams begin in two weeks. Seating plans will be shared on the notice board.',
    meta: 'Examination Cell',
    date: iso(-2),
  },
]
