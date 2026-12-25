import api from './api'
import type { MessDayPayload, MessMenuResponse } from '../types/api'

export async function getMessMenu(): Promise<MessDayPayload[]> {
  const { data } = await api.get<MessMenuResponse>('/mess')
  if (!data || !data.data) {
    throw new Error('Invalid mess menu response from server.')
  }
  return Array.isArray(data.data.week) ? data.data.week : []
}

export async function updateMessMenu(week: MessDayPayload[]): Promise<MessDayPayload[]> {
  const { data } = await api.put<MessMenuResponse>('/mess', { week })
  return Array.isArray(data?.data?.week) ? data.data.week : week
}
