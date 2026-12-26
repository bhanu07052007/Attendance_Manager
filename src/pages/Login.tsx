import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Mail,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { Button, Input, Label, Logo, cx } from '../components/ui'
import { getApiErrorMessage } from '../services/api'
import {
  IIITDM_EMAIL_REGEX,
  saveSession,
  sendLoginOTP,
  verifyStudentOTP,
} from '../services/authService'
import type { AuthUser } from '../types/api'

type AuthStep = 'email' | 'otp'

export function Login({
  onSignIn,
  sessionMessage,
}: {
  onSignIn: (user: AuthUser) => void
  sessionMessage?: string | null
}) {
  const [step, setStep] = useState<AuthStep>('email')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [requiresName, setRequiresName] = useState(false)
  const [otp, setOtp] = useState('')
  const [remember, setRemember] = useState(true)
  const [cooldown, setCooldown] = useState(0)

  const [loading, setLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setSuccessMsg(null)
    const next: Record<string, string> = {}
    const trimmedEmail = email.trim().toLowerCase()

    if (!trimmedEmail) next.email = 'Enter your college email'
    else if (!IIITDM_EMAIL_REGEX.test(trimmedEmail))
      next.email = 'Only official @iiitdm.ac.in email addresses are accepted'

    if (requiresName && !name.trim()) {
      next.name = 'Enter your full name to create your account'
    }

    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      const response = await sendLoginOTP(trimmedEmail, name.trim() || undefined)
      setEmail(trimmedEmail)
      setOtp('')
      setCooldown(60)
      setSuccessMsg(response.message || 'OTP sent to your college email.')
      setStep('otp')
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.requiresName) {
        setRequiresName(true)
        setErrors({ name: 'Enter your full name to continue' })
        setAuthError(error.response.data.message || 'New account detected. Please enter your full name.')
      } else if (axios.isAxiosError(error) && typeof error.response?.data?.retryAfterSeconds === 'number') {
        setCooldown(error.response.data.retryAfterSeconds)
        setAuthError(getApiErrorMessage(error, 'Please wait before requesting a new OTP.'))
      } else {
        setAuthError(getApiErrorMessage(error, 'Unable to send OTP. Please try again.'))
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setSuccessMsg(null)
    const trimmedOtp = otp.trim()
    const next: Record<string, string> = {}

    if (!trimmedOtp) next.otp = 'Enter the 6-digit OTP sent to your email'
    else if (!/^\d{6}$/.test(trimmedOtp)) next.otp = 'OTP must be a 6-digit number'

    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      const response = await verifyStudentOTP(email, trimmedOtp, remember)
      saveSession(response.token, response.user, remember)
      onSignIn(response.user)
    } catch (error) {
      setAuthError(getApiErrorMessage(error, 'OTP verification failed. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading) return
    setAuthError(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      const response = await sendLoginOTP(email, name.trim() || undefined)
      setCooldown(60)
      setOtp('')
      setSuccessMsg(response.message || 'A new OTP has been sent to your college email.')
    } catch (error) {
      if (axios.isAxiosError(error) && typeof error.response?.data?.retryAfterSeconds === 'number') {
        setCooldown(error.response.data.retryAfterSeconds)
      }
      setAuthError(getApiErrorMessage(error, 'Unable to resend OTP. Please wait and try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink">
      <header className="flex h-16 items-center justify-between border-b border-line bg-side px-5 sm:px-8">
        <Logo />
        <span className="text-xs tracking-wide text-fg-3">Attendance Portal · Secure Login</span>
      </header>

      <div className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Branding */}
        <section className="grid-lines relative hidden overflow-hidden border-r border-line bg-side lg:flex">
          <div className="pointer-events-none absolute -right-40 -bottom-40 size-[520px] rounded-full border border-line/70" />
          <div className="pointer-events-none absolute -right-20 -bottom-20 size-[360px] rounded-full border border-accent/20" />
          <div className="relative flex w-full flex-col justify-between p-12 xl:p-16">
            <div className="text-xs font-medium tracking-[0.2em] text-fg-3 uppercase">
              Smart Student Attendance Management
            </div>
            <div className="max-w-xl">
              <h1 className="text-5xl leading-[1.05] font-semibold tracking-tight text-fg-strong xl:text-6xl">
                Attendance
                <br />
                Portal
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-fg-2">
                Smart Attendance. Better Academic Planning.
              </p>
            </div>
            <div className="flex gap-10 text-sm text-fg-3">
              {[
                ['01', 'OTP-only sign in'],
                ['02', 'Pending reminders'],
                ['03', 'Safe bunk analytics'],
              ].map(([n, t]) => (
                <div key={n}>
                  <div className="text-xs text-fg-4 tabular">{n}</div>
                  <div className="mt-1 text-fg-2">{t}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Form */}
        <section className="flex items-center justify-center px-5 py-12 sm:px-8">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 lg:hidden">
              <h1 className="text-3xl font-semibold tracking-tight text-fg-strong">Attendance Portal</h1>
              <p className="mt-2 text-sm text-fg-3">
                Smart Attendance. Better Academic Planning.
              </p>
            </div>

            {step === 'email' ? (
              <>
                <h2 className="text-2xl font-semibold tracking-tight text-fg-strong">Sign In with OTP</h2>
                <p className="mt-1.5 text-sm text-fg-3">
                  Enter your official <span className="font-medium text-accent">@iiitdm.ac.in</span> email address. A fresh OTP is
                  required for every login.
                </p>

                <form onSubmit={handleSendOtp} className="mt-7 space-y-5" noValidate>
                  {(authError || sessionMessage) && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs leading-relaxed text-absent"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                      <span>{authError || sessionMessage}</span>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="email">Official College Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="name@iiitdm.ac.in"
                      autoComplete="email"
                      icon={<Mail className="size-4" />}
                      value={email}
                      invalid={!!errors.email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (requiresName) setRequiresName(false)
                      }}
                      disabled={loading}
                    />
                    {errors.email && <p className="mt-1.5 text-xs text-fg-2">{errors.email}</p>}
                  </div>

                  {requiresName && (
                    <div>
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Enter your full name"
                        autoComplete="name"
                        icon={<UserRound className="size-4" />}
                        value={name}
                        invalid={!!errors.name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={loading}
                      />
                      {errors.name && <p className="mt-1.5 text-xs text-fg-2">{errors.name}</p>}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-fg-2 select-none">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      className={cx(
                        'inline-flex size-[18px] items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60',
                        remember ? 'border-accent bg-accent' : 'border-line bg-field',
                      )}
                    >
                      {remember && (
                        <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
                          <path
                            d="M2.5 6.2 5 8.5l4.5-5"
                            fill="none"
                            stroke="#ffffff"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    Keep me signed in for 7 days
                  </label>

                  <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <LoaderCircle className="size-4 animate-spin" /> Sending OTP…
                      </>
                    ) : (
                      <>
                        Send OTP <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email')
                    setOtp('')
                    setAuthError(null)
                    setSuccessMsg(null)
                    setErrors({})
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs text-fg-3 hover:text-fg"
                >
                  <ArrowLeft className="size-3.5" /> Use a different email
                </button>
                <h2 className="text-2xl font-semibold tracking-tight text-fg-strong">Enter Verification OTP</h2>
                <p className="mt-1.5 text-sm text-fg-3">
                  We sent a 6-digit code to <span className="font-medium text-fg">{email}</span>. It expires in 5
                  minutes.
                </p>

                <form onSubmit={handleVerifyOtp} className="mt-7 space-y-5" noValidate>
                  {authError && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs leading-relaxed text-absent"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}
                  {successMsg && !authError && (
                    <div
                      role="status"
                      className="flex gap-2.5 rounded-lg border border-present/50 bg-present/10 p-3 text-xs leading-relaxed text-present"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="otp">6-Digit OTP</Label>
                    <Input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      icon={<KeyRound className="size-4" />}
                      value={otp}
                      invalid={!!errors.otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      disabled={loading}
                    />
                    {errors.otp && <p className="mt-1.5 text-xs text-fg-2">{errors.otp}</p>}
                  </div>

                  <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <LoaderCircle className="size-4 animate-spin" /> Verifying…
                      </>
                    ) : (
                      <>
                        Verify & Sign In <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-between text-xs text-fg-3">
                    <span>Didn&apos;t receive the code?</span>
                    <button
                      type="button"
                      onClick={() => void handleResendOtp()}
                      disabled={cooldown > 0 || loading}
                      className="font-medium text-accent underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-fg-4 disabled:no-underline"
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              </>
            )}

            <p className="mt-10 text-center text-xs text-fg-4">© Attendance Portal</p>
          </div>
        </section>
      </div>
    </div>
  )
}
