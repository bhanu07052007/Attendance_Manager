import { useMemo, useState, type FormEvent } from 'react'
import {
  BookOpen,
  CircleCheck,
  CircleX,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Target,
  TriangleAlert,
} from 'lucide-react'
import { fmtPct, type Tone } from '../lib/attendance'
import { fmtMedium } from '../lib/dates'
import { getApiErrorMessage } from '../services/api'
import { computeOverallSummary, getAttendanceSettings, saveAttendanceSettings } from '../services/attendanceService'
import type {
  AttendanceAnalyticsResponse,
  AttendanceSettings,
  AuthUser,
  OverallSummary,
  SubjectAttendanceAnalytics,
} from '../types/api'
import {
  Button,
  Card,
  CardHeader,
  IconButton,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  ProgressRing,
  Select,
  Stat,
  ToneBadge,
  cx,
} from '../components/ui'

function toneForPercentage(pct: number, required: number, safeTarget: number, hasRecords: boolean): Tone {
  if (!hasRecords) return 'near'
  if (pct >= safeTarget) return 'good'
  if (pct >= required) return 'near'
  return 'low'
}

function toneLabelFor(tone: Tone, required: number, safeTarget: number, hasRecords: boolean): string {
  if (!hasRecords) return 'No records yet'
  if (tone === 'good') return `Safe (≥ ${safeTarget}%)`
  if (tone === 'near') return `Between ${required}% & ${safeTarget}%`
  return `Below ${required}%`
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof BookOpen
  label: string
  value: number
  hint: string
}) {
  return (
    <Card className="flex flex-col justify-between p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-fg-2">{label}</span>
        <span className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-card-2">
          <Icon className="size-[18px] text-fg" />
        </span>
      </div>
      <div className="mt-6">
        <div className="text-4xl font-semibold tracking-tight text-fg-strong tabular">{value}</div>
        <div className="mt-1 text-xs text-fg-3">{hint}</div>
      </div>
    </Card>
  )
}

function SubjectCard({ subject }: { subject: SubjectAttendanceAnalytics }) {
  const hasRecords = subject.totalConducted > 0
  const tone = toneForPercentage(subject.currentPercentage, subject.requiredPercentage, subject.safeTarget, hasRecords)
  const badgeLabel = toneLabelFor(tone, subject.requiredPercentage, subject.safeTarget, hasRecords)
  const reqNeeded = subject.classesToAttendForRequired
  const safeNeeded = subject.classesToAttendForSafeTarget

  return (
    <Card as="article" className={cx('flex flex-col p-5', tone === 'low' && 'border-dashed border-absent/50')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-wider text-fg-3 uppercase">Subject</div>
          <h3 className="mt-0.5 text-[15px] leading-snug font-semibold text-fg">{subject.subjectName}</h3>
        </div>
        <Pill variant={subject.safeBunks > 0 ? 'outline' : 'dashed'}>
          {subject.safeBunks} safe {subject.safeBunks === 1 ? 'bunk' : 'bunks'}
        </Pill>
      </div>

      <div className="mt-5 flex items-center gap-5">
        <ProgressRing
          value={hasRecords ? subject.currentPercentage : 0}
          tone={tone}
          size={116}
          target={subject.requiredPercentage}
          label={hasRecords ? 'attendance' : 'no data'}
        />
        <div className="min-w-0 space-y-2">
          <ToneBadge tone={tone} label={badgeLabel} />
          <p className="text-xs leading-relaxed text-fg-2">
            {!hasRecords ? (
              <>No attendance records have been marked for this subject yet.</>
            ) : reqNeeded !== null && reqNeeded > 0 ? (
              <>
                Attend the next <strong className="font-semibold text-fg">{reqNeeded}</strong> consecutive{' '}
                {reqNeeded === 1 ? 'class' : 'classes'} to reach the required {subject.requiredPercentage}%.
              </>
            ) : subject.safeBunks > 0 ? (
              <>
                You can miss up to <strong className="font-semibold text-fg">{subject.safeBunks}</strong> future{' '}
                {subject.safeBunks === 1 ? 'class' : 'classes'} and still finish at or above your{' '}
                {subject.safeTarget}% safe target, assuming all other remaining classes are attended.
              </>
            ) : (
              <>No safe bunks left against the {subject.safeTarget}% safe target.</>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Stat label="Conducted" value={subject.totalConducted} />
        <Stat label="Attended" value={subject.attended} />
        <Stat label="Absent" value={subject.absent} />
        <Stat label="Cancelled" value={subject.cancelled ?? 0} hint="excluded" />
      </div>

      <div className="mt-4 divide-y divide-line-2 rounded-lg border border-line-2">
        <div className="flex items-center justify-between px-3 py-2.5 text-xs">
          <span className="text-fg-3">Needed for required ({subject.requiredPercentage}%)</span>
          <span className="font-semibold text-fg tabular">
            {reqNeeded === null ? 'Unreachable' : reqNeeded}
          </span>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5 text-xs">
          <span className="text-fg-3">Needed for safe target ({subject.safeTarget}%)</span>
          <span className="font-semibold text-fg tabular">
            {safeNeeded === null ? 'Unreachable' : safeNeeded}
          </span>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5 text-xs">
          <span className="text-fg-3">Max safe future absences</span>
          <span className="font-semibold text-fg tabular">{subject.safeBunks}</span>
        </div>
      </div>

      {hasRecords && !subject.canReachRequiredTarget && (
        <p className="mt-3 flex items-start gap-2 text-xs text-absent">
          <TriangleAlert className="mt-px size-3.5 shrink-0" />
          Only {subject.remainingClasses} classes remain this semester, so the required {subject.requiredPercentage}%
          cannot be reached. Speak to your faculty advisor.
        </p>
      )}
      {hasRecords && subject.canReachRequiredTarget && !subject.canReachSafeTarget && (
        <p className="mt-3 flex items-start gap-2 text-xs text-cancelled">
          <TriangleAlert className="mt-px size-3.5 shrink-0" />
          Required {subject.requiredPercentage}% is still reachable, but the {subject.safeTarget}% safe target is out
          of reach with {subject.remainingClasses} classes remaining.
        </p>
      )}
    </Card>
  )
}

function LegendCard({ settings }: { settings: AttendanceSettings }) {
  const rows = [
    {
      tone: 'good' as const,
      title: `${settings.safeTarget}% and above`,
      label: `Safe (≥ ${settings.safeTarget}%)`,
      text: `Comfortably above the ${settings.requiredPercentage}% requirement (+${settings.safetyMargin}% margin).`,
    },
    {
      tone: 'near' as const,
      title: `${settings.requiredPercentage}% – ${(settings.safeTarget - 0.1).toFixed(1)}%`,
      label: `Between ${settings.requiredPercentage}% & ${settings.safeTarget}%`,
      text: 'Meeting the minimum requirement, but below your safe target.',
    },
    {
      tone: 'low' as const,
      title: `Below ${settings.requiredPercentage}%`,
      label: `Below ${settings.requiredPercentage}%`,
      text: 'Shortfall against the required percentage. Marked with a warning icon.',
    },
  ]
  return (
    <Card className="flex flex-col bg-card-2 p-5">
      <h3 className="text-[15px] font-semibold text-fg">Reading the indicators</h3>
      <p className="mt-1 text-xs text-fg-3">
        The ring fills with your attendance. The white tick marks your required {settings.requiredPercentage}%
        threshold. Safe bunks are calculated by the backend against your {settings.safeTarget}% safe target and
        remaining scheduled classes.
      </p>
      <ul className="mt-5 space-y-4">
        {rows.map((r) => (
          <li key={r.tone} className="flex items-center gap-4">
            <ProgressRing
              value={r.tone === 'good' ? Math.min(100, settings.safeTarget + 5) : r.tone === 'near' ? settings.requiredPercentage + 1 : Math.max(0, settings.requiredPercentage - 10)}
              tone={r.tone}
              target={settings.requiredPercentage}
              size={56}
              stroke={5}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-fg">
                {r.title} <ToneBadge tone={r.tone} label={r.label} />
              </div>
              <div className="mt-0.5 text-xs text-fg-3">{r.text}</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-auto border-t border-line-2 pt-4 text-[11px] leading-relaxed text-fg-4">
        Safe bunk counts are not guaranteed if you miss additional classes beyond the calculated limit.
      </p>
    </Card>
  )
}

function Stepper({
  label,
  value,
  onChange,
  max,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  max: number
}) {
  const set = (v: number) => onChange(Math.max(0, Math.min(max, v)))
  return (
    <div className="rounded-lg border border-line-2 bg-card-2 p-3">
      <div className="text-xs font-medium text-fg-2">{label}</div>
      <div className="mt-2 flex items-center gap-2">
        <IconButton label={`Decrease ${label}`} className="size-9" onClick={() => set(value - 1)} disabled={value <= 0}>
          <Minus className="size-4" />
        </IconButton>
        <input
          type="number"
          min={0}
          max={max}
          value={value}
          onChange={(e) => set(Number(e.target.value) || 0)}
          className="h-9 w-full min-w-0 rounded-lg border border-line bg-field text-center text-base font-semibold text-fg outline-none tabular focus:border-fg"
          aria-label={label}
        />
        <IconButton label={`Increase ${label}`} className="size-9" onClick={() => set(value + 1)} disabled={value >= max}>
          <Plus className="size-4" />
        </IconButton>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-3 w-full accent-accent"
        aria-label={`${label} slider`}
      />
    </div>
  )
}

function SafeBunkPlanner({
  overall,
  subjects,
  settings,
}: {
  overall: OverallSummary
  subjects: SubjectAttendanceAnalytics[]
  settings: AttendanceSettings
}) {
  const [selectedId, setSelectedId] = useState<string>('overall')
  const [attend, setAttend] = useState(0)
  const [miss, setMiss] = useState(0)

  const selectedSubject = selectedId === 'overall' ? null : subjects.find((s) => s.subjectId === selectedId) ?? null
  const label = selectedSubject ? selectedSubject.subjectName : 'All subjects'
  const currentA = selectedSubject ? selectedSubject.attended : overall.attended
  const currentC = selectedSubject ? selectedSubject.totalConducted : overall.conducted
  const currentPct = selectedSubject ? selectedSubject.currentPercentage : overall.pct
  const remaining = selectedSubject ? selectedSubject.remainingClasses : overall.remaining
  const max = Math.max(remaining, 1)

  const projA = currentA + attend
  const projC = currentC + attend + miss
  const projected = projC > 0 ? (projA / projC) * 100 : 0
  const projectedTone = toneForPercentage(projected, settings.requiredPercentage, settings.safeTarget, projC > 0)

  const choose = (id: string) => {
    setSelectedId(id)
    setAttend(0)
    setMiss(0)
  }

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<ShieldCheck className="size-[18px]" />}
        title="Safe Bunk Planner & What-If Simulator"
        subtitle="Backend analytics are used for required classes and maximum safe future absences. Use the sliders to preview how attending or missing upcoming classes affects your percentage."
        action={
          <Select value={selectedId} onChange={(e) => choose(e.target.value)} className="w-60 shrink-0" aria-label="Subject">
            <option value="overall">All subjects (overall)</option>
            {subjects.map((s) => (
              <option key={s.subjectId} value={s.subjectId}>
                {s.subjectName}
              </option>
            ))}
          </Select>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-accent/60 bg-accent/10 p-4">
          <div className="text-xs font-medium text-fg-2">Current attendance</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-fg-strong tabular">
            {currentC > 0 ? fmtPct(currentPct) : '—'}
          </div>
          <div className="mt-1 text-xs text-fg-3">
            {currentA} of {currentC} classes attended
          </div>
        </div>
        <div className="rounded-xl border border-line bg-card-2 p-4">
          <div className="text-xs font-medium text-fg-2">Required attendance</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-fg tabular">{settings.requiredPercentage}%</div>
          <div className="mt-1 text-xs text-fg-3">Configured minimum threshold</div>
        </div>
        <div className="rounded-xl border border-line bg-card-2 p-4">
          <div className="text-xs font-medium text-fg-2">Safe target</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-fg tabular">{settings.safeTarget}%</div>
          <div className="mt-1 text-xs text-fg-3">
            {settings.requiredPercentage}% + {settings.safetyMargin}% safety margin
          </div>
        </div>
        <div className="rounded-xl border border-line bg-card-2 p-4">
          <div className="text-xs font-medium text-fg-2">Max safe future absences</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-fg tabular">
            {selectedSubject ? selectedSubject.safeBunks : 'Per subject'}
          </div>
          <div className="mt-1 text-xs text-fg-3">
            {selectedSubject
              ? `From backend analytics (${selectedSubject.remainingClasses} remaining)`
              : 'Select a subject to view backend safe bunks'}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          <h3 className="text-sm font-semibold text-fg">What if…</h3>
          <p className="mt-0.5 text-xs text-fg-3">
            Simulate upcoming classes for {label.toLowerCase() === 'all subjects' ? 'all subjects' : label}. Up to{' '}
            {remaining} scheduled classes remain before {fmtMedium(new Date(settings.semesterEndDate))}.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Stepper label="I attend the next" value={attend} onChange={setAttend} max={max} />
            <Stepper label="I miss the next" value={miss} onChange={setMiss} max={max} />
          </div>

          <div className="mt-4 rounded-xl border border-line bg-card-2 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Projected attendance</span>
              <span className="flex items-center gap-2">
                {projectedTone === 'low' && <TriangleAlert className="size-4 text-absent" />}
                <span className="text-2xl font-semibold text-fg-strong tabular">{projC > 0 ? fmtPct(projected) : '—'}</span>
              </span>
            </div>
            <div className="relative mt-4 h-2.5 rounded-full bg-track">
              <div
                className={cx(
                  'h-full rounded-full transition-all',
                  projectedTone === 'good' ? 'bg-tone-good' : projectedTone === 'near' ? 'bg-tone-near' : 'bg-tone-low',
                )}
                style={{ width: `${Math.min(100, Math.max(0, projected))}%` }}
              />
              <span
                className="absolute -top-1.5 h-5.5 w-0.5 rounded bg-fg"
                style={{ left: `${settings.requiredPercentage}%` }}
                title={`Required ${settings.requiredPercentage}%`}
              />
              <span
                className="absolute -top-1.5 h-5.5 w-0.5 rounded border border-dashed border-fg-3"
                style={{ left: `${settings.safeTarget}%` }}
                title={`Safe target ${settings.safeTarget}%`}
              />
              <span
                className="absolute -top-1 size-4.5 -translate-x-1/2 rounded-full border-2 border-fg bg-ink"
                style={{ left: `${Math.min(100, Math.max(0, currentPct))}%` }}
                title="Current"
              />
            </div>
            <div className="relative mt-2 h-4 text-[11px] text-fg-3">
              <span className="absolute left-0">0%</span>
              <span className="absolute -translate-x-1/2" style={{ left: `${settings.requiredPercentage}%` }}>
                {settings.requiredPercentage}%
              </span>
              <span className="absolute right-0">100%</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-line-2 bg-card p-2">
                <div className="text-sm font-semibold text-fg tabular">
                  {projA}/{projC}
                </div>
                <div className="text-[11px] text-fg-3">attended / total</div>
              </div>
              <div className="rounded-lg border border-line-2 bg-card p-2">
                <div className="text-sm font-semibold text-fg tabular">{settings.requiredPercentage}%</div>
                <div className="text-[11px] text-fg-3">required</div>
              </div>
              <div className="rounded-lg border border-line-2 bg-card p-2">
                <div className="text-sm font-semibold text-fg tabular">{settings.safeTarget}%</div>
                <div className="text-[11px] text-fg-3">safe target</div>
              </div>
            </div>
            {attend + miss > remaining && (
              <p className="mt-3 text-xs text-fg-2">
                Note: {attend + miss} classes exceeds the {remaining} remaining scheduled classes.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line-2 bg-sunken p-5">
          <div className="flex items-center gap-2">
            <Target className="size-4 text-fg" />
            <h3 className="text-sm font-semibold text-fg">Configured Targets & Notes</h3>
          </div>
          <dl className="mt-4 divide-y divide-line-2 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-fg-3">Required percentage</dt>
              <dd className="font-semibold text-fg tabular">{settings.requiredPercentage}%</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-fg-3">Safety margin</dt>
              <dd className="font-semibold text-fg tabular">+{settings.safetyMargin}%</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-fg-3">Safe target percentage</dt>
              <dd className="font-semibold text-fg tabular">{settings.safeTarget}%</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-fg-3">Semester end date</dt>
              <dd className="font-semibold text-fg tabular">{fmtMedium(new Date(settings.semesterEndDate))}</dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-line-2 pt-3 text-[11px] leading-relaxed text-fg-3">
            <strong className="text-fg">How overall attendance is computed:</strong> Total attended classes ÷ Total
            conducted classes × 100 across all subjects. It is not a simple average of subject percentages.
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-fg-4">
            Safe bunks assume you attend all remaining scheduled classes after the absences counted by the backend.
            Missing extra classes beyond the calculated limit will reduce your final percentage below your safe target.
          </p>
        </div>
      </div>
    </Card>
  )
}

function SettingsForm({
  initial,
  onSaved,
  onCancel,
  submitLabel,
}: {
  initial?: { requiredPercentage: number; safetyMargin: number; semesterEndDate: string } | null
  onSaved: () => void
  onCancel?: () => void
  submitLabel?: string
}) {
  const toDateInput = (value?: string) => {
    if (!value) return ''
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/)
    return match ? match[1] : ''
  }

  const [requiredPercentage, setRequiredPercentage] = useState(
    initial ? String(initial.requiredPercentage) : '75',
  )
  const [safetyMargin, setSafetyMargin] = useState(
    initial ? String(initial.safetyMargin) : '5',
  )
  const [semesterEndDate, setSemesterEndDate] = useState(toDateInput(initial?.semesterEndDate))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const required = Number(requiredPercentage)
    const margin = Number(safetyMargin)
    if (!Number.isFinite(required) || required < 1 || required > 100) {
      setError('Required percentage must be between 1 and 100.')
      return
    }
    if (!Number.isFinite(margin) || margin < 0 || required + margin > 100) {
      setError('Safety margin must be 0 or higher, and required + margin cannot exceed 100%.')
      return
    }
    if (!semesterEndDate) {
      setError('Please choose your semester end date.')
      return
    }
    setSaving(true)
    try {
      await saveAttendanceSettings({
        requiredPercentage: required,
        safetyMargin: margin,
        semesterEndDate,
      })
      onSaved()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save attendance settings.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-absent/50 bg-absent/10 p-3 text-xs text-absent">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="set-req">Required percentage (%)</Label>
          <Input
            id="set-req"
            type="number"
            min={1}
            max={100}
            value={requiredPercentage}
            onChange={(e) => setRequiredPercentage(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="set-margin">Safety margin (%)</Label>
          <Input
            id="set-margin"
            type="number"
            min={0}
            max={99}
            value={safetyMargin}
            onChange={(e) => setSafetyMargin(e.target.value)}
          />
        </div>
      </div>
      <div>
        <Label htmlFor="set-end">Semester end date</Label>
        <Input
          id="set-end"
          type="date"
          value={semesterEndDate}
          onChange={(e) => setSemesterEndDate(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? (
            <>
              <LoaderCircle className="size-4 animate-spin" /> Saving…
            </>
          ) : (
            submitLabel || 'Save Settings & Load Analytics'
          )}
        </Button>
      </div>
    </form>
  )
}

function MissingSettingsForm({ onSaved }: { onSaved: () => void }) {
  return (
    <Card className="mx-auto max-w-xl p-6">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-line bg-card-2">
          <Settings className="size-5 text-fg" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-fg">Configure Attendance Settings</h2>
          <p className="mt-1 text-xs leading-relaxed text-fg-3">
            Your backend analytics require your target attendance percentage, safety margin, and semester end date.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <SettingsForm onSaved={onSaved} />
      </div>
    </Card>
  )
}

export function AttendanceCalculator({
  user,
  analytics,
  loading,
  error,
  settingsMissing,
  onRetry,
  onManageSchedule,
}: {
  user: AuthUser
  analytics: AttendanceAnalyticsResponse | null
  loading: boolean
  error: string | null
  settingsMissing: boolean
  onRetry: () => void
  onManageSchedule: () => void
}) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsDoc, setSettingsDoc] = useState<{
    requiredPercentage: number
    safetyMargin: number
    semesterEndDate: string
  } | null>(null)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsError, setSettingsError] = useState<string | null>(null)

  const openSettingsEditor = async () => {
    setSettingsOpen(true)
    setSettingsError(null)
    setSettingsLoading(true)
    try {
      const res = await getAttendanceSettings()
      setSettingsDoc({
        requiredPercentage: res.data.requiredPercentage,
        safetyMargin: res.data.safetyMargin,
        semesterEndDate: res.data.semesterEndDate,
      })
    } catch (err) {
      if (analytics?.settings) {
        setSettingsDoc({
          requiredPercentage: analytics.settings.requiredPercentage,
          safetyMargin: analytics.settings.safetyMargin,
          semesterEndDate: analytics.settings.semesterEndDate,
        })
      } else {
        setSettingsError(getApiErrorMessage(err, 'Unable to load current settings.'))
      }
    } finally {
      setSettingsLoading(false)
    }
  }
  const subjects = analytics?.data ?? []
  const settings = analytics?.settings ?? null

  const overall = useMemo(
    () => (analytics ? computeOverallSummary(analytics.data, analytics.settings, analytics.overall) : null),
    [analytics],
  )

  const below = useMemo(
    () => subjects.filter((s) => s.totalConducted > 0 && s.currentPercentage < s.requiredPercentage),
    [subjects],
  )

  if (loading && !analytics) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-6">
        <PageHeader title="Attendance Calculator" subtitle={`${user.name} · loading analytics from server…`} />
        <Card className="flex items-center justify-center gap-3 p-16 text-sm text-fg-2">
          <LoaderCircle className="size-5 animate-spin text-fg" />
          Loading your attendance analytics…
        </Card>
      </div>
    )
  }

  if (settingsMissing) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-6">
        <PageHeader
          title="Attendance Calculator"
          subtitle="Set your attendance targets to enable backend analytics."
        />
        <MissingSettingsForm onSaved={onRetry} />
      </div>
    )
  }

  if (error || !analytics || !settings || !overall) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-6">
        <PageHeader title="Attendance Calculator" subtitle="Unable to load attendance analytics." />
        <Card className="flex flex-col items-center gap-4 p-12 text-center">
          <TriangleAlert className="size-8 text-fg" />
          <div>
            <h2 className="text-base font-semibold text-fg">Could not load attendance analytics</h2>
            <p className="mt-1 text-sm text-fg-3">{error || 'Please try again.'}</p>
          </div>
          <Button onClick={onRetry}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </Card>
      </div>
    )
  }

  const overallHasRecords = overall.conducted > 0
  const overallTone = toneForPercentage(
    overall.pct,
    settings.requiredPercentage,
    settings.safeTarget,
    overallHasRecords,
  )

  return (
    <div className="mx-auto max-w-[1600px] space-y-8">
      <PageHeader
        title="Attendance Calculator"
        subtitle={`${user.name} · ${user.email} · semester ends ${fmtMedium(new Date(settings.semesterEndDate))}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Pill variant="strong" className="px-3 py-1 text-xs">
              <Target className="size-3.5" /> Required: {settings.requiredPercentage}%
            </Pill>
            <Pill variant="outline" className="px-3 py-1 text-xs">
              <ShieldCheck className="size-3.5" /> Safe target: {settings.safeTarget}%
            </Pill>
            <Button size="sm" onClick={() => void openSettingsEditor()}>
              <Settings className="size-3.5" /> Settings
            </Button>
            <Button size="sm" onClick={onRetry} disabled={loading}>
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
          </div>
        }
      />

      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <Card className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center md:col-span-3 xl:col-span-1">
          <ProgressRing
            value={overallHasRecords ? overall.pct : 0}
            tone={overallTone}
            size={168}
            stroke={12}
            target={settings.requiredPercentage}
            label={overallHasRecords ? 'overall' : 'no data'}
          />
          <div className="space-y-3">
            <div className="text-[11px] font-medium tracking-[0.18em] text-fg-3 uppercase">Overall attendance</div>
            <div className="text-5xl font-semibold tracking-tight text-fg-strong tabular">
              {overallHasRecords ? fmtPct(overall.pct) : '—'}
            </div>
            <ToneBadge
              tone={overallTone}
              label={toneLabelFor(overallTone, settings.requiredPercentage, settings.safeTarget, overallHasRecords)}
            />
            <p className="text-xs leading-relaxed text-fg-2">
              {!overallHasRecords ? (
                <>No classes have been recorded yet. Mark attendance to see live analytics.</>
              ) : below.length > 0 ? (
                <>
                  Below {settings.requiredPercentage}% in{' '}
                  <strong className="font-semibold text-fg">{below.map((b) => b.subjectName).join(', ')}</strong>.
                  Attendance is checked per subject.
                </>
              ) : (
                <>All recorded subjects are at or above {settings.requiredPercentage}%.</>
              )}
            </p>
          </div>
        </Card>
        <SummaryCard
          icon={BookOpen}
          label="Classes conducted"
          value={overall.conducted}
          hint={`${overall.remaining} remaining · ${overall.cancelled ?? 0} cancelled (excluded)`}
        />
        <SummaryCard
          icon={CircleCheck}
          label="Classes attended"
          value={overall.attended}
          hint={overallHasRecords ? `${fmtPct(overall.pct)} of conducted classes` : 'No conducted classes yet'}
        />
        <SummaryCard
          icon={CircleX}
          label="Classes absent"
          value={overall.absent}
          hint={overallHasRecords ? `${fmtPct(100 - overall.pct)} of conducted classes` : 'No absences recorded'}
        />
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-fg-strong">Subject-wise Attendance</h2>
            <p className="text-[13px] text-fg-3">
              Required minimum: {settings.requiredPercentage}% · Safe target: {settings.safeTarget}% (+
              {settings.safetyMargin}% margin).
            </p>
          </div>
        </div>

        {subjects.length === 0 ? (
          <Card className="p-12 text-center">
            <h3 className="text-sm font-semibold text-fg">No subjects found</h3>
            <p className="mt-1 text-xs text-fg-3">
              Add subjects and timetable entries to track subject-wise attendance analytics.
            </p>
            <Button size="sm" variant="primary" className="mt-4" onClick={onManageSchedule}>
              Add Subjects & Timetable
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {subjects.map((subject) => (
              <SubjectCard key={subject.subjectId} subject={subject} />
            ))}
            <LegendCard settings={settings} />
          </div>
        )}
      </section>

      {subjects.length > 0 && <SafeBunkPlanner overall={overall} subjects={subjects} settings={settings} />}

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Attendance Settings">
        {settingsLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-fg-3">
            <LoaderCircle className="size-4 animate-spin text-fg" /> Loading current settings…
          </div>
        ) : settingsError ? (
          <div role="alert" className="flex gap-2 rounded-lg border border-fg-4 bg-card-2 p-3 text-xs text-fg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{settingsError}</span>
          </div>
        ) : (
          <SettingsForm
            key={settingsDoc ? `${settingsDoc.requiredPercentage}-${settingsDoc.safetyMargin}-${settingsDoc.semesterEndDate}` : 'default'}
            initial={settingsDoc}
            submitLabel="Update Settings"
            onCancel={() => setSettingsOpen(false)}
            onSaved={() => {
              setSettingsOpen(false)
              onRetry()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
