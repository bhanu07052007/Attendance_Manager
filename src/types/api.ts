export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
}

export interface LoginResponse {
  message: string
  token: string
  user: AuthUser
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
  subject: BackendSubjectRef | null
  timetable: BackendTimetableRef | null
  date: string
  status: BackendAttendanceStatus
  createdAt?: string
  updatedAt?: string
}

export interface AttendanceListResponse {
  count: number
  attendance: BackendAttendanceRecord[]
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
