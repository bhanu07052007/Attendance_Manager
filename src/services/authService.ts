import api, {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  clearStoredAuth,
  getStoredToken,
} from './api'
import type { AuthUser, LoginResponse, RegisterResponse, VerifyOtpResponse } from '../types/api'

export const IIITDM_EMAIL_REGEX = /^[^\s@]+@iiitdm\.ac\.in$/i

export function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return true
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded)) as { exp?: number }
    if (typeof payload.exp !== 'number') return false
    return Date.now() >= payload.exp * 1000
  } catch {
    return true
  }
}

export function saveSession(token: string, user: AuthUser, remember: boolean) {
  clearStoredAuth()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(TOKEN_STORAGE_KEY, token)
  storage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
}

export function getStoredSession(): { token: string; user: AuthUser } | null {
  const token = getStoredToken()
  if (!token || isTokenExpired(token)) {
    clearStoredAuth()
    return null
  }

  const rawUser = localStorage.getItem(USER_STORAGE_KEY) ?? sessionStorage.getItem(USER_STORAGE_KEY)
  if (!rawUser) {
    clearStoredAuth()
    return null
  }

  try {
    const user = JSON.parse(rawUser) as AuthUser
    if (!user?.id || !user?.email || !user?.name) {
      clearStoredAuth()
      return null
    }
    return { token, user }
  } catch {
    clearStoredAuth()
    return null
  }
}

export function clearSession() {
  clearStoredAuth()
}

export async function loginStudent(email: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/login', {
    email: email.trim().toLowerCase(),
    password,
  })
  if (!data?.token || !data?.user) {
    throw new Error('Invalid login response from server.')
  }
  return data
}

export async function registerStudent(
  name: string,
  email: string,
  password: string,
): Promise<RegisterResponse> {
  const { data } = await api.post<RegisterResponse>('/auth/register', {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  })
  return data
}

export async function verifyStudentOTP(email: string, otp: string): Promise<VerifyOtpResponse> {
  const { data } = await api.post<VerifyOtpResponse>('/auth/verify-otp', {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
  })
  if (!data?.user) {
    throw new Error('Invalid OTP verification response from server.')
  }
  return data
}
