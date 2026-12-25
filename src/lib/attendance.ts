export type Tone = 'good' | 'near' | 'low'

export type Mark = 'present' | 'absent' | 'unmarked'
export type RecordStatus = 'present' | 'absent' | 'cancelled'

export interface AttendanceRecord {
  id: string
  date: string
  day: number
  slot: number
  code: string
  status: RecordStatus
}

export function fmtPct(p: number, digits = 1): string {
  return `${p.toFixed(digits).replace(/\.0$/, '')}%`
}
