import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LoaderCircle,
  Lock,
  Mail,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { Button, Input, Label, Logo, Segmented, cx } from '../components/ui'
import { getApiErrorMessage } from '../services/api'
import {
  IIITDM_EMAIL_REGEX,
  loginStudent,
  registerStudent,
  saveSession,
  verifyStudentOTP,
} from '../services/authService'
import type { AuthUser } from '../types/api'

type AuthMode = 'login' | 'register' | 'verify'

export function Login({
  onSignIn,
  sessionMessage,
}: {
  onSignIn: (user: AuthUser) => void
  sessionMessage?: string | null
}) {
  const [mode, setMode] = useState<AuthMode>('login')

  // Login fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [forgot, setForgot] = useState(false)

  // Registration fields
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')
  const [regShow, setRegShow] = useState(false)

  // OTP fields
  const [otpEmail, setOtpEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)

  // Feedback
  const [loading, setLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setAuthError(null)
    setSuccessMsg(null)
    setErrors({})
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setSuccessMsg(null)
    const next: Record<string, string> = {}
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) next.email = 'Enter your college email'
    else if (!IIITDM_EMAIL_REGEX.test(trimmedEmail))
      next.email = 'Use your official @iiitdm.ac.in college email'
    if (!password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      const response = await loginStudent(trimmedEmail, password)
      saveSession(response.token, response.user, remember)
      onSignIn(response.user)
    } catch (error) {
      setAuthError(getApiErrorMessage(error, 'Unable to sign in. Please check your credentials.'))
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setSuccessMsg(null)
    const next: Record<string, string> = {}
    const trimmedName = regName.trim()
    const trimmedEmail = regEmail.trim().toLowerCase()

    if (!trimmedName) next.regName = 'Enter your full name'
    if (!trimmedEmail) next.regEmail = 'Enter your college email'
    else if (!IIITDM_EMAIL_REGEX.test(trimmedEmail))
      next.regEmail = 'Only official @iiitdm.ac.in email addresses are accepted'
    if (!regPassword) next.regPassword = 'Create a password'
    else if (regPassword.length < 8) next.regPassword = 'Password must be at least 8 characters'
    if (regConfirm !== regPassword) next.regConfirm = 'Passwords do not match'

    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      const response = await registerStudent(trimmedName, trimmedEmail, regPassword)
      setOtpEmail(trimmedEmail)
      setOtp('')
      setCooldown(60)
      setSuccessMsg(response.message || 'OTP sent successfully. Please check your college email.')
      setMode('verify')
    } catch (error) {
      setAuthError(getApiErrorMessage(error, 'Unable to register. Please try again.'))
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
    if (!otpEmail) next.otpEmail = 'Missing email address. Please register again.'
    if (!trimmedOtp) next.otp = 'Enter the verification OTP sent to your email'
    else if (!/^\d{4,8}$/.test(trimmedOtp)) next.otp = 'Enter a valid numeric OTP'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      const response = await verifyStudentOTP(otpEmail, trimmedOtp)
      setEmail(response.user.email)
      setPassword('')
      setMode('login')
      setSuccessMsg(response.message || 'Email verified successfully. You can now sign in.')
      setOtp('')
    } catch (error) {
      setAuthError(getApiErrorMessage(error, 'OTP verification failed. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (cooldown > 0 || !regName.trim() || !otpEmail || !regPassword) return
    setAuthError(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      const response = await registerStudent(regName.trim(), otpEmail, regPassword)
      setCooldown(60)
      setSuccessMsg(response.message || 'A new OTP has been sent to your college email.')
    } catch (error) {
      setAuthError(getApiErrorMessage(error, 'Unable to resend OTP. Please wait and try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink">
      <header className="flex h-16 items-center justify-between border-b border-line-2 px-5 sm:px-8">
        <Logo />
        <span className="text-xs tracking-wide text-fg-3">Student Portal</span>
      </header>

      <div className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Branding */}
        <section className="grid-lines relative hidden overflow-hidden border-r border-line-2 bg-sunken lg:flex">
          <div className="pointer-events-none absolute -right-40 -bottom-40 size-[520px] rounded-full border border-line-2" />
          <div className="pointer-events-none absolute -right-20 -bottom-20 size-[360px] rounded-full border border-line-2" />
          <div className="relative flex w-full flex-col justify-between p-12 xl:p-16">
            <div className="text-xs font-medium tracking-[0.2em] text-fg-3 uppercase">
              Indian Institute of Information Technology, Design and Manufacturing
            </div>
            <div className="max-w-xl">
              <h1 className="text-5xl leading-[1.05] font-semibold tracking-tight text-fg xl:text-6xl">
                IIITDM
                <br />
                Attendance System
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-fg-2">
                Manage your classes, track your attendance and stay updated with your academic schedule.
              </p>
            </div>
            <div className="flex gap-10 text-sm text-fg-3">
              {[
                ['01', "Today's classes"],
                ['02', 'Analytics & safe bunks'],
                ['03', 'Mess menu'],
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
              <h1 className="text-3xl font-semibold tracking-tight text-fg">IIITDM Attendance System</h1>
              <p className="mt-2 text-sm text-fg-3">
                Manage your classes, track your attendance and stay updated with your academic schedule.
              </p>
            </div>

            {mode !== 'verify' && (
              <Segmented<'login' | 'register'>
                value={mode}
                onChange={switchMode}
                className="mb-6 grid w-full grid-cols-2"
                options={[
                  { value: 'login', label: 'Sign In' },
                  { value: 'register', label: 'Register' },
                ]}
              />
            )}

            {mode === 'login' && (
              <>
                <h2 className="text-2xl font-semibold tracking-tight text-fg">Sign In</h2>
                <p className="mt-1.5 text-sm text-fg-3">Use your official @iiitdm.ac.in credentials to continue.</p>

                <form onSubmit={handleLogin} className="mt-7 space-y-5" noValidate>
                  {(authError || sessionMessage) && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs leading-relaxed text-fg"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-fg" />
                      <span>{authError || sessionMessage}</span>
                    </div>
                  )}
                  {successMsg && !authError && (
                    <div
                      role="status"
                      className="flex gap-2.5 rounded-lg border border-fg bg-card-2 p-3 text-xs leading-relaxed text-fg"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-fg" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="email">College Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="e.g. cs22b1045@iiitdm.ac.in"
                      autoComplete="email"
                      icon={<Mail className="size-4" />}
                      value={email}
                      invalid={!!errors.email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
                    />
                    {errors.email && <p className="mt-1.5 text-xs text-fg-2">{errors.email}</p>}
                  </div>
                  <div>
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type={show ? 'text' : 'password'}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      icon={<Lock className="size-4" />}
                      value={password}
                      invalid={!!errors.password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                      trailing={
                        <button
                          type="button"
                          onClick={() => setShow((s) => !s)}
                          className="text-fg-3 hover:text-fg"
                          aria-label={show ? 'Hide password' : 'Show password'}
                        >
                          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      }
                    />
                    {errors.password && <p className="mt-1.5 text-xs text-fg-2">{errors.password}</p>}
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-fg-2 select-none">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span
                        className={cx(
                          'inline-flex size-[18px] items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-fg/60',
                          remember ? 'border-fg bg-raised' : 'border-line bg-field',
                        )}
                      >
                        {remember && (
                          <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
                            <path
                              d="M2.5 6.2 5 8.5l4.5-5"
                              fill="none"
                              stroke="#fff"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </span>
                      Remember me
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgot((f) => !f)}
                      className="text-sm font-medium text-fg underline-offset-4 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {forgot && (
                    <div className="flex gap-2.5 rounded-lg border border-line bg-card-2 p-3 text-xs leading-relaxed text-fg-2">
                      <Info className="mt-0.5 size-4 shrink-0 text-fg" />
                      Password resets are not enabled in this backend. Contact the institute IT cell with your roll
                      number if you need assistance.
                    </div>
                  )}

                  <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <LoaderCircle className="size-4 animate-spin" /> Signing In…
                      </>
                    ) : (
                      <>
                        Sign In <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </form>
              </>
            )}

            {mode === 'register' && (
              <>
                <h2 className="text-2xl font-semibold tracking-tight text-fg">Create Account</h2>
                <p className="mt-1.5 text-sm text-fg-3">
                  Register with your official <span className="text-fg">@iiitdm.ac.in</span> college email. We will
                  send a one-time verification code.
                </p>

                <form onSubmit={handleRegister} className="mt-7 space-y-4" noValidate>
                  {authError && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs leading-relaxed text-fg"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-fg" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="reg-name">Full Name</Label>
                    <Input
                      id="reg-name"
                      type="text"
                      placeholder="Enter your full name"
                      autoComplete="name"
                      icon={<UserRound className="size-4" />}
                      value={regName}
                      invalid={!!errors.regName}
                      onChange={(e) => setRegName(e.target.value)}
                      disabled={loading}
                    />
                    {errors.regName && <p className="mt-1.5 text-xs text-fg-2">{errors.regName}</p>}
                  </div>

                  <div>
                    <Label htmlFor="reg-email">IIITDM College Email</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder="e.g. cs24b1032@iiitdm.ac.in"
                      autoComplete="email"
                      icon={<Mail className="size-4" />}
                      value={regEmail}
                      invalid={!!errors.regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      disabled={loading}
                    />
                    {errors.regEmail && <p className="mt-1.5 text-xs text-fg-2">{errors.regEmail}</p>}
                  </div>

                  <div>
                    <Label htmlFor="reg-password">Password</Label>
                    <Input
                      id="reg-password"
                      type={regShow ? 'text' : 'password'}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      icon={<Lock className="size-4" />}
                      value={regPassword}
                      invalid={!!errors.regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      disabled={loading}
                      trailing={
                        <button
                          type="button"
                          onClick={() => setRegShow((s) => !s)}
                          className="text-fg-3 hover:text-fg"
                          aria-label={regShow ? 'Hide password' : 'Show password'}
                        >
                          {regShow ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      }
                    />
                    {errors.regPassword && <p className="mt-1.5 text-xs text-fg-2">{errors.regPassword}</p>}
                  </div>

                  <div>
                    <Label htmlFor="reg-confirm">Confirm Password</Label>
                    <Input
                      id="reg-confirm"
                      type={regShow ? 'text' : 'password'}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      icon={<Lock className="size-4" />}
                      value={regConfirm}
                      invalid={!!errors.regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      disabled={loading}
                    />
                    {errors.regConfirm && <p className="mt-1.5 text-xs text-fg-2">{errors.regConfirm}</p>}
                  </div>

                  <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <LoaderCircle className="size-4 animate-spin" /> Sending OTP…
                      </>
                    ) : (
                      <>
                        Send Verification OTP <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </form>
              </>
            )}

            {mode === 'verify' && (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs text-fg-3 hover:text-fg"
                >
                  <ArrowLeft className="size-3.5" /> Back to registration
                </button>
                <h2 className="text-2xl font-semibold tracking-tight text-fg">Verify Email OTP</h2>
                <p className="mt-1.5 text-sm text-fg-3">
                  Enter the OTP sent to <span className="font-medium text-fg">{otpEmail}</span>. The code expires in 5
                  minutes.
                </p>

                <form onSubmit={handleVerifyOtp} className="mt-7 space-y-5" noValidate>
                  {authError && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs leading-relaxed text-fg"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-fg" />
                      <span>{authError}</span>
                    </div>
                  )}
                  {successMsg && !authError && (
                    <div
                      role="status"
                      className="flex gap-2.5 rounded-lg border border-fg bg-card-2 p-3 text-xs leading-relaxed text-fg"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-fg" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="otp">Verification OTP</Label>
                    <Input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter 6-digit OTP"
                      icon={<KeyRound className="size-4" />}
                      value={otp}
                      invalid={!!errors.otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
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
                        Verify & Complete Registration <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-between text-xs text-fg-3">
                    <span>Didn&apos;t receive the code?</span>
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={cooldown > 0 || loading || !regPassword}
                      className="font-medium text-fg underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-fg-4 disabled:no-underline"
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              </>
            )}

            <p className="mt-10 text-center text-xs text-fg-4">© IIITDM · Academic Section</p>
          </div>
        </section>
      </div>
    </div>
  )
}
