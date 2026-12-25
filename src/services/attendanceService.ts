import api from './api'
import type {
  AttendanceAnalyticsResponse,
  AttendanceListResponse,
  AttendanceMutationResponse,
  AttendanceSettings,
  AttendanceSettingsResponse,
  BackendAttendanceStatus,
  OverallSummary,
  SubjectAttendanceAnalytics,
} from '../types/api'

export async function getAttendanceAnalytics(): Promise<AttendanceAnalyticsResponse> {
  const { data } = await api.get<AttendanceAnalyticsResponse>('/attendance/analytics')
  if (!data || !data.success || !Array.isArray(data.data) || !data.settings) {
    throw new Error('Invalid attendance analytics response from server.')
  }
  return data
}

export async function getAttendanceHistory(params?: {
  subjectId?: string
  timetableId?: string
  date?: string
}): Promise<AttendanceListResponse> {
  const { data } = await api.get<AttendanceListResponse>('/attendance/', { params })
  if (!data || !Array.isArray(data.attendance)) {
    throw new Error('Invalid attendance history response from server.')
  }
  return data
}

export async function getAttendanceSettings(): Promise<AttendanceSettingsResponse> {
  const { data } = await api.get<AttendanceSettingsResponse>('/attendance/settings')
  return data
}

export async function saveAttendanceSettings(payload: {
  requiredPercentage: number
  safetyMargin: number
  semesterEndDate: string
}): Promise<AttendanceSettingsResponse> {
  const { data } = await api.post<AttendanceSettingsResponse>('/attendance/settings', payload)
  return data
}

export async function markAttendance(payload: {
  subjectId: string
  timetableId: string
  date: string
  status: BackendAttendanceStatus
}): Promise<AttendanceMutationResponse> {
  const { data } = await api.post<AttendanceMutationResponse>('/attendance/', payload)
  return data
}

export async function updateAttendance(
  id: string,
  status: BackendAttendanceStatus,
): Promise<AttendanceMutationResponse> {
  const { data } = await api.put<AttendanceMutationResponse>(`/attendance/${id}`, { status })
  return data
}

export async function deleteAttendance(id: string): Promise<AttendanceMutationResponse> {
  const { data } = await api.delete<AttendanceMutationResponse>(`/attendance/${id}`)
  return data
}

/**
 * Computes overall attendance strictly as:
 * (Total attended classes / Total conducted classes) * 100
 * Never takes a simple average of subject percentages.
 */
export function computeOverallSummary(
  subjects: SubjectAttendanceAnalytics[],
  settings: AttendanceSettings | null,
): OverallSummary {
  let conducted = 0
  let attended = 0
  let absent = 0
  let remaining = 0

  for (const s of subjects) {
    conducted += s.totalConducted
    attended += s.attended
    absent += s.absent
    remaining += s.remainingClasses
  }

  const pct = conducted > 0 ? Number(((attended / conducted) * 100).toFixed(2)) : 0
  const requiredPercentage = settings?.requiredPercentage ?? 0
  const safeTarget = settings?.safeTarget ?? requiredPercentage

  return {
    conducted,
    attended,
    absent,
    remaining,
    pct,
    requiredPercentage,
    safeTarget,
  }
}
