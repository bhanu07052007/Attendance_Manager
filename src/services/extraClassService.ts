import api from './api'
import type { ExtraClassDoc, ExtraClassListResponse, ExtraClassResponse } from '../types/api'

export async function getExtraClasses(params?: {
  date?: string
  from?: string
  to?: string
}): Promise<ExtraClassDoc[]> {
  const { data } = await api.get<ExtraClassListResponse>('/extra-classes', { params })
  if (!data || !Array.isArray(data.data)) {
    throw new Error('Invalid extra classes response from server.')
  }
  return data.data
}

export async function createExtraClass(payload: {
  subjectId: string
  date: string
  startTime: string
  endTime: string
  classroom?: string
}): Promise<ExtraClassDoc> {
  const { data } = await api.post<ExtraClassResponse>('/extra-classes', payload)
  if (!data?.data) {
    throw new Error('Invalid extra class creation response from server.')
  }
  return data.data
}

export async function updateExtraClass(
  id: string,
  payload: {
    subjectId?: string
    date?: string
    startTime?: string
    endTime?: string
    classroom?: string
    isCancelled?: boolean
  },
): Promise<ExtraClassDoc> {
  const { data } = await api.put<ExtraClassResponse>(`/extra-classes/${id}`, payload)
  if (!data?.data) {
    throw new Error('Invalid extra class update response from server.')
  }
  return data.data
}

export async function cancelExtraClass(id: string): Promise<ExtraClassDoc> {
  const { data } = await api.patch<ExtraClassResponse>(`/extra-classes/${id}/cancel`)
  if (!data?.data) {
    throw new Error('Invalid extra class cancellation response from server.')
  }
  return data.data
}

export async function deleteExtraClass(id: string): Promise<void> {
  await api.delete(`/extra-classes/${id}`)
}
