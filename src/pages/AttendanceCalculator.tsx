import { useMemo, useState } from 'react'
import { BookOpen, CircleCheck, CircleX, Minus, Plus, Sigma, Target, TriangleAlert, UserRound } from 'lucide-react'
import { STUDENT, SUBJECTS, type Subject } from '../data/academic'
import {
  TARGET,
  fmtPct,
  maxMissable,
  overallStats,
  percent,
  requiredToReach,
  subjectStats,
  toneOf,
  type AttendanceRecord,
  type Stats,
} from '../lib/attendance'
import { Card, CardHeader, IconButton, PageHeader, Pill, ProgressRing, Select, Stat, ToneBadge, cx } from '../components/ui'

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
        <div className="text-4xl font-semibold tracking-tight text-fg tabular">{value}</div>
        <div className="mt-1 text-xs text-fg-3">{hint}</div>
      </div>
    </Card>
  )
}

function SubjectCard({ subject, stats }: { subject: Subject; stats: Stats }) {
  return (
    <Card as="article" className={cx('flex flex-col p-5', stats.tone === 'low' && 'border-dashed border-fg-4')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-wider text-fg-3">{subject.code}</div>
          <h3 className="mt-0.5 text-[15px] leading-snug font-semibold text-fg">{subject.name}</h3>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-fg-3">
            <UserRound className="size-3.5" /> {subject.faculty}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-5">
        <ProgressRing value={stats.pct} tone={stats.tone} size={116} label="attendance" />
        <div className="min-w-0 space-y-2">
          <ToneBadge tone={stats.tone} />
          <p className="text-xs leading-relaxed text-fg-2">
            {stats.required > 0 ? (
              <>
                Attend the next <strong className="font-semibold text-fg">{stats.required}</strong> classes in a row to
                reach 75%.
              </>
            ) : stats.canMiss > 0 ? (
              <>
                You can miss <strong className="font-semibold text-fg">{stats.canMiss}</strong> more{' '}
                {stats.canMiss === 1 ? 'class' : 'classes'} and stay at 75% or above.
              </>
            ) : (
              <>Exactly at the limit. Missing the next class drops you below 75%.</>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Stat label="Conducted" value={stats.conducted} />
        <Stat label="Attended" value={stats.attended} />
        <Stat label="Absent" value={stats.missed} />
        <Stat label="Remaining" value={stats.remaining} hint={`of ${stats.planned} planned`} />
      </div>

      <div className="mt-4 divide-y divide-line-2 rounded-lg border border-line-2">
        <div className="flex items-center justify-between px-3 py-2.5 text-xs">
          <span className="text-fg-3">Consecutive classes needed for 75%</span>
          <span className="font-semibold text-fg tabular">{stats.required}</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5 text-xs">
          <span className="text-fg-3">Classes you can still miss</span>
          <span className="font-semibold text-fg tabular">{stats.canMiss}</span>
        </div>
      </div>
      {!stats.reachable && (
        <p className="mt-3 flex items-start gap-2 text-xs text-fg">
          <TriangleAlert className="mt-px size-3.5 shrink-0" />
          Only {stats.remaining} classes remain this semester, so 75% cannot be reached. Speak to your faculty advisor.
        </p>
      )}
    </Card>
  )
}

function LegendCard() {
  const rows = [
    { tone: 'good' as const, title: '80% and above', text: 'Comfortably above the requirement.' },
    { tone: 'near' as const, title: '75% – 79.9%', text: 'At or just above the limit. Few absences left.' },
    { tone: 'low' as const, title: 'Below 75%', text: 'Shortfall. Marked with a warning icon.' },
  ]
  return (
    <Card className="flex flex-col bg-card-2 p-5">
      <h3 className="text-[15px] font-semibold text-fg">Reading the indicators</h3>
      <p className="mt-1 text-xs text-fg-3">
        The ring fills with your attendance. The white tick on each ring marks the 75% requirement.
      </p>
      <ul className="mt-5 space-y-4">
        {rows.map((r) => (
          <li key={r.tone} className="flex items-center gap-4">
            <ProgressRing value={r.tone === 'good' ? 88 : r.tone === 'near' ? 77 : 64} tone={r.tone} size={56} stroke={5} />
            <div>
              <div className="flex items-center gap-2 text-[13px] font-medium text-fg">
                {r.title} <ToneBadge tone={r.tone} />
              </div>
              <div className="mt-0.5 text-xs text-fg-3">{r.text}</div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Stepper({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max: number }) {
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
        className="mt-3 w-full accent-white"
        aria-label={`${label} slider`}
      />
    </div>
  )
}

function FutureCalculator({ overall, subjects }: { overall: Stats; subjects: { subject: Subject; stats: Stats }[] }) {
  const [key, setKey] = useState<string>('overall')
  const [attend, setAttend] = useState(0)
  const [miss, setMiss] = useState(0)
  const sel = key === 'overall' ? { name: 'All subjects', stats: overall } : (() => {
    const s = subjects.find((x) => x.subject.code === key)!
    return { name: s.subject.name, stats: s.stats }
  })()
  const { attended: A, conducted: C, remaining } = sel.stats
  const max = Math.max(remaining, 1)
  const projA = A + attend
  const projC = C + attend + miss
  const projected = percent(projA, projC)
  const projRequired = requiredToReach(projA, projC)
  const projCanMiss = maxMissable(projA, projC)
  const required = requiredToReach(A, C)
  const canMiss = maxMissable(A, C)

  const choose = (k: string) => {
    setKey(k)
    setAttend(0)
    setMiss(0)
  }

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<Target className="size-[18px]" />}
        title="Future Attendance Calculator"
        subtitle="See how upcoming classes change your percentage. Choose a subject or view all subjects together."
        action={
          <Select value={key} onChange={(e) => choose(e.target.value)} className="w-56 shrink-0" aria-label="Subject">
            <option value="overall">All subjects (overall)</option>
            {SUBJECTS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.short} · {s.name}
              </option>
            ))}
          </Select>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Current attendance', value: fmtPct(sel.stats.pct), hint: `${A} of ${C} classes attended` },
          { label: 'Required attendance', value: '75%', hint: 'Institute minimum per subject' },
          {
            label: 'Can still miss',
            value: canMiss,
            hint: canMiss > 0 ? 'classes without dropping below 75%' : 'No absences left',
          },
          {
            label: 'Consecutive classes needed',
            value: required,
            hint: required > 0 ? 'to get back to 75%' : 'Already at or above 75%',
          },
        ].map((m, i) => (
          <div key={m.label} className={cx('rounded-xl border p-4', i === 0 ? 'border-fg bg-raised' : 'border-line bg-card-2')}>
            <div className="text-xs font-medium text-fg-2">{m.label}</div>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-fg tabular">{m.value}</div>
            <div className="mt-1 text-xs text-fg-3">{m.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <h3 className="text-sm font-semibold text-fg">What if…</h3>
          <p className="mt-0.5 text-xs text-fg-3">
            Plan the next classes for {sel.name.toLowerCase() === 'all subjects' ? 'all subjects' : sel.name}. Up to{' '}
            {remaining} classes remain this semester.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Stepper label="I attend the next" value={attend} onChange={setAttend} max={max} />
            <Stepper label="I miss the next" value={miss} onChange={setMiss} max={max} />
          </div>

          <div className="mt-4 rounded-xl border border-line bg-card-2 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Projected attendance</span>
              <span className="flex items-center gap-2">
                {toneOf(projected) === 'low' && <TriangleAlert className="size-4 text-fg" />}
                <span className="text-2xl font-semibold text-fg tabular">{fmtPct(projected)}</span>
              </span>
            </div>
            <div className="relative mt-4 h-2.5 rounded-full bg-track">
              <div
                className={cx(
                  'h-full rounded-full transition-all',
                  toneOf(projected) === 'good' ? 'bg-tone-good' : toneOf(projected) === 'near' ? 'bg-tone-near' : 'bg-tone-low',
                )}
                style={{ width: `${projected}%` }}
              />
              <span className="absolute -top-1.5 h-5.5 w-0.5 rounded bg-fg" style={{ left: '75%' }} />
              <span
                className="absolute -top-1 size-4.5 -translate-x-1/2 rounded-full border-2 border-fg bg-ink"
                style={{ left: `${sel.stats.pct}%` }}
                title="Current"
              />
            </div>
            <div className="relative mt-2 h-4 text-[11px] text-fg-3">
              <span className="absolute -translate-x-1/2" style={{ left: '75%' }}>
                75%
              </span>
              <span className="absolute left-0">0%</span>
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
                <div className="text-sm font-semibold text-fg tabular">{projCanMiss}</div>
                <div className="text-[11px] text-fg-3">can miss after</div>
              </div>
              <div className="rounded-lg border border-line-2 bg-card p-2">
                <div className="text-sm font-semibold text-fg tabular">{projRequired}</div>
                <div className="text-[11px] text-fg-3">needed after</div>
              </div>
            </div>
            {attend + miss > remaining && (
              <p className="mt-3 text-xs text-fg-2">
                Note: {attend + miss} classes is more than the {remaining} remaining this semester.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line-2 bg-sunken p-5">
          <div className="flex items-center gap-2">
            <Sigma className="size-4 text-fg" />
            <h3 className="text-sm font-semibold text-fg">How it is calculated</h3>
          </div>
          <p className="mt-1 text-xs text-fg-3">
            A = classes attended ({A}), C = classes conducted ({C}). Cancelled classes are not counted.
          </p>
          <dl className="mt-4 space-y-4 text-xs">
            <Formula
              title="Attendance percentage"
              formula="A ÷ C × 100"
              work={`${A} ÷ ${C} × 100 = ${fmtPct(sel.stats.pct, 2)}`}
            />
            <Formula
              title="Consecutive classes needed for 75%"
              formula="(A + x) ÷ (C + x) ≥ 0.75  →  x = 3C − 4A"
              work={
                required > 0
                  ? `3 × ${C} − 4 × ${A} = ${required}  →  ${A + required} ÷ ${C + required} = ${fmtPct(percent(A + required, C + required), 2)}`
                  : `3 × ${C} − 4 × ${A} = ${3 * C - 4 * A} ≤ 0, so no extra classes are needed`
              }
            />
            <Formula
              title="Classes you can miss"
              formula="A ÷ (C + y) ≥ 0.75  →  y = ⌊(4A − 3C) ÷ 3⌋"
              work={
                4 * A - 3 * C > 0
                  ? `⌊(4 × ${A} − 3 × ${C}) ÷ 3⌋ = ⌊${4 * A - 3 * C} ÷ 3⌋ = ${canMiss}  →  ${A} ÷ ${C + canMiss} = ${fmtPct(percent(A, C + canMiss), 2)}`
                  : `4 × ${A} − 3 × ${C} = ${4 * A - 3 * C} ≤ 0, so no classes can be missed`
              }
            />
          </dl>
          <p className="mt-5 border-t border-line-2 pt-3 text-[11px] leading-relaxed text-fg-4">
            Figures are based on attendance recorded in this app. The Academic Office record is final.
          </p>
        </div>
      </div>
    </Card>
  )
}

function Formula({ title, formula, work }: { title: string; formula: string; work: string }) {
  return (
    <div>
      <dt className="font-medium text-fg">{title}</dt>
      <dd className="mt-1.5 rounded-md border border-line-2 bg-card px-3 py-2 font-mono text-[11px] text-fg-2">{formula}</dd>
      <dd className="mt-1 px-1 font-mono text-[11px] text-fg-3">{work}</dd>
    </div>
  )
}

export function AttendanceCalculator({ records }: { records: AttendanceRecord[] }) {
  const overall = useMemo(() => overallStats(records), [records])
  const subjects = useMemo(() => subjectStats(records), [records])
  const below = subjects.filter((s) => s.stats.tone === 'low')

  return (
    <div className="mx-auto max-w-[1600px] space-y-8">
      <PageHeader
        title="Attendance Calculator"
        subtitle={`${STUDENT.programme} · ${STUDENT.semester} · includes classes marked today`}
        action={
          <Pill variant="strong" className="px-3 py-1 text-xs">
            <Target className="size-3.5" /> Minimum required: {TARGET * 100}%
          </Pill>
        }
      />

      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <Card className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center md:col-span-3 xl:col-span-1">
          <ProgressRing value={overall.pct} tone={overall.tone} size={168} stroke={12} label="overall" />
          <div className="space-y-3">
            <div className="text-[11px] font-medium tracking-[0.18em] text-fg-3 uppercase">Overall attendance</div>
            <div className="text-5xl font-semibold tracking-tight text-fg tabular">{fmtPct(overall.pct)}</div>
            <ToneBadge tone={overall.tone} />
            <p className="text-xs leading-relaxed text-fg-2">
              {below.length > 0 ? (
                <>
                  Below 75% in <strong className="font-semibold text-fg">{below.map((b) => b.subject.short).join(', ')}</strong>.
                  Attendance is checked per subject.
                </>
              ) : (
                <>All subjects are at or above 75%.</>
              )}
            </p>
          </div>
        </Card>
        <SummaryCard icon={BookOpen} label="Classes conducted" value={overall.conducted} hint={`${overall.cancelled} cancelled classes excluded`} />
        <SummaryCard icon={CircleCheck} label="Classes attended" value={overall.attended} hint={`${fmtPct(overall.pct)} of conducted classes`} />
        <SummaryCard icon={CircleX} label="Classes missed" value={overall.missed} hint={`${fmtPct(100 - overall.pct)} of conducted classes`} />
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-fg">Subject-wise Attendance</h2>
            <p className="text-[13px] text-fg-3">Each subject must individually meet the 75% requirement.</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {subjects.map(({ subject, stats }) => (
            <SubjectCard key={subject.code} subject={subject} stats={stats} />
          ))}
          <LegendCard />
        </div>
      </section>

      <FutureCalculator overall={overall} subjects={subjects} />
    </div>
  )
}
