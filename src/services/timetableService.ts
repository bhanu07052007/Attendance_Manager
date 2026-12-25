import api from './api'
import type {
  TimetableEntry,
  TimetableListResponse,
  TimetableResponse,
  Weekday,
} from '../types/api'

export async function getTimetable(): Promise<TimetableEntry[]> {
  const { data } = await api.get<TimetableListResponse>('/timetable')
  if (!data || !Array.isArray(data.data)) {
    throw new Error('Invalid timetable response from server.')
  }
  return data.data
}

export async function createTimetableEntry(payload: {
  subjectId: string
  day: Weekday
  startTime: string
  endTime: string
  classroom?: string
}): Promise<TimetableEntry> {
  const { data } = await api.post<TimetableResponse>('/timetable', payload)
  if (!data?.data) {
    throw new Error('Invalid timetable creation response from server.')
  }
  return data.data
}

export async function updateTimetableEntry(
  id: string,
  payload: {
    subjectId?: string
    day?: Weekday
    startTime?: string
    endTime?: string
    classroom?: string
  },
): Promise<TimetableEntry> {
  const { data } = await api.put<TimetableResponse>(`/timetable/${id}`, payload)
  if (!data?.data) {
    throw new Error('Invalid timetable update response from server.')
  }
  return data.data
}

export async function deleteTimetableEntry(id: string): Promise<void> {
  await api.delete(`/timetable/${id}`)
}
