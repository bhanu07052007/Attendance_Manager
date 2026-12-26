export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
  isEmailVerified?: boolean
}

export interface SendOtpResponse {
  success: boolean
  isNewUser?: boolean
  requiresName?: boolean
  retryAfterSeconds?: number
  message: string
}

export interface VerifyOtpResponse {
  success: boolean
  message: string
  token: string
  expiresAt?: string
  rememberMe?: boolean
  user: AuthUser
}

export interface SessionInfoResponse {
  success: boolean
  rememberMe: boolean
  expiresAt: string | null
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

export type ClassType = 'REGULAR' | 'EXTRA'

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

export interface ExtraClassDoc {
  _id: string
  student: string
  subject: TimetableSubjectRef | string | null
  date: string
  startTime: string
  endTime: string
  classroom?: string
  classType: 'EXTRA'
  isCancelled: boolean
  createdAt?: string
  updatedAt?: string
}

export interface ExtraClassListResponse {
  success: boolean
  count: number
  data: ExtraClassDoc[]
}

export interface ExtraClassResponse {
  success: boolean
  message: string
  data: ExtraClassDoc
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
  subjectCode?: string
  totalConducted: number
  attended: number
  absent: number
  cancelled?: number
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

export interface OverallSummary {
  conducted: number
  attended: number
  absent: number
  cancelled?: number
  remaining: number
  pct: number
  requiredPercentage: number
  safeTarget: number
}

export interface AttendanceAnalyticsResponse {
  success: boolean
  settings: AttendanceSettings
  overall?: OverallSummary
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

export interface BackendExtraClassRef {
  _id: string
  date: string
  startTime: string
  endTime: string
  classroom?: string
  isCancelled?: boolean
  classType?: 'EXTRA'
}

export type BackendAttendanceStatus = 'Present' | 'Absent' | 'Cancelled'

export interface BackendAttendanceRecord {
  _id: string
  student: string
  subject: BackendSubjectRef | string | null
  classType?: ClassType
  timetable: BackendTimetableRef | string | null
  extraClass?: BackendExtraClassRef | string | null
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

export interface PendingAttendanceItem {
  occurrenceId: string
  classType: ClassType
  timetableId: string | null
  extraClassId: string | null
  subject: BackendSubjectRef
  date: string
  day: Weekday
  startTime: string
  endTime: string
  classroom?: string
}

export interface PendingAttendanceGroup {
  date: string
  day: Weekday
  classes: PendingAttendanceItem[]
}

export interface PendingAttendanceResponse {
  success: boolean
  today: string
  count: number
  pending: PendingAttendanceItem[]
  groupedByDate: PendingAttendanceGroup[]
}
