import {
  SAMPLE_ABSENCE_RATE,
  SEMESTER_START,
  SEMESTER_WEEKS,
  SLOTS,
  SUBJECTS,
  TIMETABLE,
  TODAY,
  WEEK_START,
  isCancelled,
  type SubjectCode,
} from '../data/academic'
import { addDays, dayIndex, startOfDay, toISO } from './dates'

export const TARGET = 0.75

export type Mark = 'present' | 'absent' | 'unmarked'
export type RecordStatus = 'present' | 'absent' | 'cancelled'

export interface AttendanceRecord {
  id: string
  date: string
  day: number
  slot: number
  code: SubjectCode
  status: RecordStatus
}

/** Deterministic sample history from semester start until yesterday. */
function generateHistory(): AttendanceRecord[] {
  const out: AttendanceRecord[] = []
  const counters: Record<string, number> = {}
  const end = startOfDay(TODAY)
  let n = 0
  for (let d = new Date(SEMESTER_START); d < end; d = addDays(d, 1)) {
    const day = dayIndex(d)
    if (day > 5) continue
    const inCurrentWeek = d >= WEEK_START
    TIMETABLE[day].forEach((s, slot) => {
      if (!s) return
      n++
      const date = toISO(d)
      const cancelled = (inCurrentWeek && isCancelled(day, slot)) || n % 41 === 0
      if (cancelled) {
        out.push({ id: `${date}-${slot}`, date, day, slot, code: s.code, status: 'cancelled' })
        return
      }
      // Spread absences evenly at the configured rate, with a per-subject phase offset.
      const i = (counters[s.code] = (counters[s.code] ?? 0) + 1)
      const rate = SAMPLE_ABSENCE_RATE[s.code]
      const phase = (s.code.charCodeAt(5) % 7) / 10
      const absent = Math.floor(i * rate + phase) > Math.floor((i - 1) * rate + phase)
      out.push({ id: `${date}-${slot}`, date, day, slot, code: s.code, status: absent ? 'absent' : 'present' })
    })
  }
  return out
}

export const HISTORY = generateHistory()

/** Combine stored history with today's marks from the dashboard. */
export function withTodayMarks(marks: Record<number, Mark>): AttendanceRecord[] {
  const day = dayIndex(TODAY)
  if (day > 5) return HISTORY
  const date = toISO(TODAY)
  const today: AttendanceRecord[] = []
  TIMETABLE[day].forEach((s, slot) => {
    const m = marks[slot]
    if (!s || !m || m === 'unmarked' || isCancelled(day, slot)) return
    today.push({ id: `${date}-${slot}`, date, day, slot, code: s.code, status: m })
  })
  return [...HISTORY, ...today]
}

export type Tone = 'good' | 'near' | 'low'

export interface Stats {
  conducted: number
  attended: number
  missed: number
  cancelled: number
  planned: number
  remaining: number
  pct: number
  /** Consecutive classes to attend to reach 75%: smallest x with (A + x) / (C + x) ≥ 0.75 → x = 3C − 4A */
  required: number
  /** Classes that can be missed: largest y with A / (C + y) ≥ 0.75 → y = ⌊(4A − 3C) / 3⌋ */
  canMiss: number
  tone: Tone
  reachable: boolean
}

export function toneOf(pct: number): Tone {
  if (pct >= 80) return 'good'
  if (pct >= 75) return 'near'
  return 'low'
}

export function requiredToReach(attended: number, conducted: number) {
  return Math.max(0, 3 * conducted - 4 * attended)
}

export function maxMissable(attended: number, conducted: number) {
  return Math.max(0, Math.floor((4 * attended - 3 * conducted) / 3))
}

export function percent(attended: number, conducted: number) {
  return conducted === 0 ? 100 : (attended / conducted) * 100
}

export function buildStats(records: AttendanceRecord[], planned: number): Stats {
  let attended = 0
  let missed = 0
  let cancelled = 0
  for (const r of records) {
    if (r.status === 'present') attended++
    else if (r.status === 'absent') missed++
    else cancelled++
  }
  const conducted = attended + missed
  const pct = percent(attended, conducted)
  const remaining = Math.max(0, planned - conducted - cancelled)
  const required = requiredToReach(attended, conducted)
  return {
    conducted,
    attended,
    missed,
    cancelled,
    planned,
    remaining,
    pct,
    required,
    canMiss: maxMissable(attended, conducted),
    tone: toneOf(pct),
    reachable: required <= remaining,
  }
}

export function weeklyCount(code: SubjectCode) {
  return TIMETABLE.flat().filter((s) => s?.code === code).length
}

export function subjectStats(records: AttendanceRecord[]) {
  return SUBJECTS.map((s) => ({
    subject: s,
    stats: buildStats(
      records.filter((r) => r.code === s.code),
      weeklyCount(s.code) * SEMESTER_WEEKS,
    ),
  }))
}

export function overallStats(records: AttendanceRecord[]) {
  return buildStats(records, TIMETABLE.flat().filter(Boolean).length * SEMESTER_WEEKS)
}

export function fmtPct(p: number, digits = 1) {
  return `${p.toFixed(digits).replace(/\.0$/, '')}%`
}

export function slotTime(slot: number) {
  return `${SLOTS[slot].start}–${SLOTS[slot].end}`
}
