import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, Info, LoaderCircle, Lock, Mail, TriangleAlert } from 'lucide-react'
import { Button, Input, Label, Logo, cx } from '../components/ui'
import { getApiErrorMessage } from '../services/api'
import { loginStudent, saveSession } from '../services/authService'
import type { AuthUser } from '../types/api'

export function Login({
  onSignIn,
  sessionMessage,
}: {
  onSignIn: (user: AuthUser) => void
  sessionMessage?: string | null
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [forgot, setForgot] = useState(false)
  const [loading, setLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    const next: typeof errors = {}
    const trimmedEmail = email.trim()
    if (!trimmedEmail) next.email = 'Enter your college email'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) next.email = 'Enter a valid email address'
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
                ['02', 'Attendance at 75%'],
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
          <div className="w-full max-w-[400px]">
            <div className="mb-8 lg:hidden">
              <h1 className="text-3xl font-semibold tracking-tight text-fg">IIITDM Attendance System</h1>
              <p className="mt-2 text-sm text-fg-3">
                Manage your classes, track your attendance and stay updated with your academic schedule.
              </p>
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-fg">Sign In</h2>
            <p className="mt-1.5 text-sm text-fg-3">Use your institute credentials to continue.</p>

            <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
              {(authError || sessionMessage) && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs leading-relaxed text-fg"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-fg" />
                  <span>{authError || sessionMessage}</span>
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
                        <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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
                  Password resets are handled by the institute IT cell. Contact the helpdesk with your roll number to
                  reset your password.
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

            <p className="mt-10 text-center text-xs text-fg-4">© IIITDM · Academic Section</p>
          </div>
        </section>
      </div>
    </div>
  )
}
