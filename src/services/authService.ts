import api, {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  clearStoredAuth,
} from './api'
import type {
  AuthUser,
  SendOtpResponse,
  SessionInfoResponse,
  VerifyOtpResponse,
} from '../types/api'

export const IIITDM_EMAIL_REGEX = /^[^\s@]+@iiitdm\.ac\.in$/i

export function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return true
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded)) as { exp?: number; jti?: string }
    if (typeof payload.exp !== 'number' || !payload.jti) return true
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

function readSessionFromStorage(storage: Storage): { token: string; user: AuthUser } | null {
  const token = storage.getItem(TOKEN_STORAGE_KEY)
  const rawUser = storage.getItem(USER_STORAGE_KEY)
  if (!token || !rawUser) return null
  if (isTokenExpired(token)) {
    storage.removeItem(TOKEN_STORAGE_KEY)
    storage.removeItem(USER_STORAGE_KEY)
    return null
  }
  try {
    const user = JSON.parse(rawUser) as AuthUser
    if (!user?.id || !user?.email || !user?.name) {
      storage.removeItem(TOKEN_STORAGE_KEY)
      storage.removeItem(USER_STORAGE_KEY)
      return null
    }
    return { token, user }
  } catch {
    storage.removeItem(TOKEN_STORAGE_KEY)
    storage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export function getStoredSession(): { token: string; user: AuthUser } | null {
  // Never mix token from one storage with user from another
  const local = readSessionFromStorage(localStorage)
  if (local) return local
  const session = readSessionFromStorage(sessionStorage)
  if (session) return session
  clearStoredAuth()
  return null
}

export function clearSession() {
  clearStoredAuth()
}

export async function logoutSession(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } catch {
    // Always clear client session even if token was already expired/revoked or server is unreachable
  } finally {
    clearStoredAuth()
  }
}

export async function verifyActiveSession(): Promise<SessionInfoResponse> {
  const { data } = await api.get<SessionInfoResponse>('/auth/me')
  return data
}

export async function sendLoginOTP(email: string, name?: string): Promise<SendOtpResponse> {
  const payload: { email: string; name?: string } = {
    email: email.trim().toLowerCase(),
  }
  if (name && name.trim()) {
    payload.name = name.trim()
  }
  const { data } = await api.post<SendOtpResponse>('/auth/send-otp', payload)
  return data
}

export async function verifyStudentOTP(
  email: string,
  otp: string,
  rememberMe: boolean,
): Promise<VerifyOtpResponse> {
  const { data } = await api.post<VerifyOtpResponse>('/auth/verify-otp', {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
    rememberMe,
  })
  if (!data?.token || !data?.user) {
    throw new Error('Invalid OTP verification response from server.')
  }
  return data
}
