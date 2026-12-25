import api from './api'
import type { SubjectDoc, SubjectListResponse, SubjectResponse } from '../types/api'

export async function getSubjects(): Promise<SubjectDoc[]> {
  const { data } = await api.get<SubjectListResponse>('/subjects')
  if (!data || !Array.isArray(data.data)) {
    throw new Error('Invalid subjects response from server.')
  }
  return data.data
}

export async function createSubject(payload: {
  name: string
  code: string
  credits?: number
}): Promise<SubjectDoc> {
  const { data } = await api.post<SubjectResponse>('/subjects', payload)
  if (!data?.data) {
    throw new Error('Invalid subject creation response from server.')
  }
  return data.data
}

export async function updateSubject(
  id: string,
  payload: {
    name?: string
    code?: string
    credits?: number
  },
): Promise<SubjectDoc> {
  const { data } = await api.put<SubjectResponse>(`/subjects/${id}`, payload)
  if (!data?.data) {
    throw new Error('Invalid subject update response from server.')
  }
  return data.data
}

export async function deleteSubject(id: string): Promise<SubjectDoc> {
  const { data } = await api.delete<SubjectResponse>(`/subjects/${id}`)
  return data.data
}
