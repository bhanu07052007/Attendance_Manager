/** Editable sample absence applications, derived deterministically from absent records. */
import type { AttendanceRecord } from '../lib/attendance'

export type ApplicationStatus = 'Approved' | 'Pending' | 'Rejected' | 'Not submitted'

export interface AbsenceApplication {
  status: ApplicationStatus
  reason?: string
  category?: string
  submittedOn?: string
  reviewer?: string
  remarks?: string
  attachment?: string
}

const REASONS = [
  { category: 'Medical', reason: 'Viral fever — visited the institute health centre.', attachment: 'medical_certificate.pdf' },
  { category: 'Institute activity', reason: 'Represented the institute at the Inter-IIIT sports meet.', attachment: 'sports_council_letter.pdf' },
  { category: 'Personal', reason: 'Family function at home town; travel approved by warden.', attachment: 'leave_form.pdf' },
  { category: 'Medical', reason: 'Dental appointment at the district hospital.', attachment: 'appointment_slip.pdf' },
  { category: 'Institute activity', reason: 'Volunteer for the annual technical fest organising committee.', attachment: 'fest_coordinator_note.pdf' },
]

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function applicationFor(r: AttendanceRecord): AbsenceApplication {
  if (r.status !== 'absent') return { status: 'Not submitted' }
  const h = hash(r.id)
  const bucket = h % 10
  if (bucket < 4) return { status: 'Not submitted' }
  const reason = REASONS[h % REASONS.length]
  const submitted = new Date(r.date)
  submitted.setDate(submitted.getDate() + 1 + (h % 2))
  const status: ApplicationStatus = bucket < 8 ? 'Approved' : bucket < 9 ? 'Pending' : 'Rejected'
  return {
    status,
    ...reason,
    submittedOn: submitted.toISOString().slice(0, 10),
    reviewer: 'Dr. Meena Iyer (Faculty Advisor)',
    remarks:
      status === 'Approved'
        ? 'Approved. Absence will be considered during attendance review.'
        : status === 'Pending'
          ? 'Awaiting faculty advisor review.'
          : 'Supporting document not sufficient. Please resubmit with a signed certificate.',
  }
}
