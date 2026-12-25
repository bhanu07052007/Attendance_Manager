export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
  isEmailVerified?: boolean
}

export interface LoginResponse {
  message: string
  token: string
  user: AuthUser
}

export interface RegisterResponse {
  message: string
}

export interface VerifyOtpResponse {
  message: string
  user: AuthUser
}

export type Weekday =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday'

export interface SubjectDoc {
  _id: string
  name: string
  code: string
  student: string
  credits: number
  createdAt?: string
  updatedAt?: string
}

export interface SubjectListResponse {
  success: boolean
  count: number
  data: SubjectDoc[]
}

export interface SubjectResponse {
  success: boolean
  message: string
  data: SubjectDoc
}

export interface TimetableSubjectRef {
  _id: string
  name: string
  code: string
  credits?: number
}

export interface TimetableEntry {
  _id: string
  student: string
  subject: TimetableSubjectRef | string | null
  day: Weekday
  startTime: string
  endTime: string
  classroom?: string
  createdAt?: string
  updatedAt?: string
}

export interface TimetableListResponse {
  success: boolean
  count: number
  data: TimetableEntry[]
}

export interface TimetableResponse {
  success: boolean
  message: string
  data: TimetableEntry
}

export interface AttendanceSettings {
  requiredPercentage: number
  safetyMargin: number
  safeTarget: number
  semesterEndDate: string
}

export interface AttendanceSettingsDoc {
  _id?: string
  student?: string
  requiredPercentage: number
  safetyMargin: number
  semesterEndDate: string
  createdAt?: string
  updatedAt?: string
}

export interface AttendanceSettingsResponse {
  success: boolean
  message?: string
  data: AttendanceSettingsDoc
}

export interface SubjectAttendanceAnalytics {
  subjectId: string
  subjectName: string
  totalConducted: number
  attended: number
  absent: number
  currentPercentage: number
  requiredPercentage: number
  safeTarget: number
  remainingClasses: number
  safeBunks: number
  classesToAttendForRequired: number | null
  classesToAttendForSafeTarget: number | null
  canReachRequiredTarget: boolean
  canReachSafeTarget: boolean
}

export interface AttendanceAnalyticsResponse {
  success: boolean
  settings: AttendanceSettings
  data: SubjectAttendanceAnalytics[]
}

export interface BackendSubjectRef {
  _id: string
  name: string
  code: string
}

export interface BackendTimetableRef {
  _id: string
  day: string
  startTime: string
  endTime: string
  classroom?: string
}

export type BackendAttendanceStatus = 'Present' | 'Absent'

export interface BackendAttendanceRecord {
  _id: string
  student: string
  subject: BackendSubjectRef | string | null
  timetable: BackendTimetableRef | string | null
  date: string
  status: BackendAttendanceStatus
  createdAt?: string
  updatedAt?: string
}

export interface AttendanceListResponse {
  count: number
  attendance: BackendAttendanceRecord[]
}

export interface AttendanceMutationResponse {
  message: string
  attendance?: BackendAttendanceRecord
}

export interface OverallSummary {
  conducted: number
  attended: number
  absent: number
  remaining: number
  pct: number
  requiredPercentage: number
  safeTarget: number
}

export interface MessDayPayload {
  day: string
  breakfast?: string | string[]
  lunch?: string | string[]
  snacks?: string | string[]
  dinner?: string | string[]
}

export interface MessMenuResponse {
  success: boolean
  message?: string
  data: {
    week?: MessDayPayload[]
  }
}
