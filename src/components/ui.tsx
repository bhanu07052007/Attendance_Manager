import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown, TriangleAlert } from 'lucide-react'
import type { Tone } from '../lib/attendance'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost'
type ButtonSize = 'sm' | 'md' | 'lg'

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-fg/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' && 'h-8 px-3 text-[13px]',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-5 text-[15px]',
        variant === 'primary' && 'bg-fg text-ink hover:bg-fg-2 active:bg-fg-3',
        variant === 'secondary' && 'border border-line bg-card-2 text-fg hover:border-fg-4 hover:bg-raised',
        variant === 'ghost' && 'text-fg-2 hover:bg-card-2 hover:text-fg',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...props}
      className={cx(
        'relative inline-flex size-10 items-center justify-center rounded-lg border border-line bg-card text-fg transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-fg/70 outline-none disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Card({
  className,
  children,
  as: Tag = 'section',
}: {
  className?: string
  children: ReactNode
  as?: 'section' | 'div' | 'article'
}) {
  return <Tag className={cx('rounded-xl border border-line bg-card shadow-card', className)}>{children}</Tag>
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex items-start justify-between gap-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-card-2 text-fg">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] text-fg-3">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-fg-3">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Pill({
  children,
  variant = 'muted',
  className,
}: {
  children: ReactNode
  variant?: 'muted' | 'outline' | 'strong' | 'dashed'
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap',
        variant === 'muted' && 'bg-raised text-fg-2',
        variant === 'outline' && 'border border-line text-fg-2',
        variant === 'strong' && 'border border-fg bg-raised text-fg',
        variant === 'dashed' && 'border border-dashed border-fg-4 text-fg-3',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-fg-2">
      {children}
    </label>
  )
}

export function Input({
  icon,
  trailing,
  className,
  invalid,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode; trailing?: ReactNode; invalid?: boolean }) {
  return (
    <div
      className={cx(
        'flex h-11 items-center gap-2.5 rounded-lg border bg-field px-3 transition-colors focus-within:border-fg',
        invalid ? 'border-fg-3' : 'border-line hover:border-fg-4',
        className,
      )}
    >
      {icon && <span className="text-fg-3">{icon}</span>}
      <input
        {...props}
        className="h-full w-full min-w-0 bg-transparent text-sm text-fg outline-none placeholder:text-fg-4"
      />
      {trailing}
    </div>
  )
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cx('relative', className)}>
      <select
        {...props}
        className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-line bg-field pr-9 pl-3 text-sm text-fg outline-none transition-colors hover:border-fg-4 focus:border-fg"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-3" />
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="tablist" className={cx('inline-flex rounded-lg border border-line bg-field p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'inline-flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors',
            size === 'md' ? 'h-8 px-3 text-[13px]' : 'h-7 px-2.5 text-xs',
            value === o.value ? 'bg-raised text-fg shadow-[inset_0_0_0_1px_#5a5a5a]' : 'text-fg-3 hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const TONE_COLOR: Record<Tone, string> = {
  good: 'var(--color-tone-good)',
  near: 'var(--color-tone-near)',
  low: 'var(--color-tone-low)',
}

export const TONE_LABEL: Record<Tone, string> = {
  good: 'Safe',
  near: 'Close to 75%',
  low: 'Below 75%',
}

export function ProgressRing({
  value,
  tone,
  size = 112,
  stroke = 9,
  label,
  showTarget = true,
  target = 75,
}: {
  value: number
  tone: Tone
  size?: number
  stroke?: number
  label?: ReactNode
  showTarget?: boolean
  target?: number
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  const big = size >= 140
  const clampedTarget = Math.max(0, Math.min(100, target))
  // Target marker along the circle (starting from 12 o'clock).
  const a = (clampedTarget / 100) * 2 * Math.PI - Math.PI / 2
  const inner = r - stroke / 2 - 2
  const outer = r + stroke / 2 + 2
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE_COLOR[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 600ms cubic-bezier(.2,.8,.2,1)' }}
        />
        {showTarget && (
          <line
            x1={size / 2 + inner * Math.cos(a)}
            y1={size / 2 + inner * Math.sin(a)}
            x2={size / 2 + outer * Math.cos(a)}
            y2={size / 2 + outer * Math.sin(a)}
            stroke="#ffffff"
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {tone === 'low' && <TriangleAlert className={cx('mb-0.5 text-fg', big ? 'size-5' : 'size-3.5')} aria-label={`Below ${clampedTarget}%`} />}
        <span className={cx('font-semibold tracking-tight text-fg tabular', big ? 'text-4xl' : 'text-xl')}>
          {v.toFixed(1).replace(/\.0$/, '')}
          <span className={cx('font-medium text-fg-3', big ? 'text-xl' : 'text-sm')}>%</span>
        </span>
        {label && <span className={cx('text-fg-3', big ? 'mt-1 text-xs' : 'text-[10px]')}>{label}</span>}
      </div>
    </div>
  )
}

export function ToneBadge({ tone, label }: { tone: Tone; label?: string }) {
  return (
    <Pill variant={tone === 'good' ? 'strong' : tone === 'near' ? 'outline' : 'dashed'}>
      {tone === 'low' ? (
        <TriangleAlert className="size-3 text-fg" />
      ) : (
        <span className={cx('size-1.5 rounded-full', tone === 'good' ? 'bg-tone-good' : 'bg-tone-near')} />
      )}
      <span className={tone === 'low' ? 'text-fg' : undefined}>{label ?? TONE_LABEL[tone]}</span>
    </Pill>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative inline-flex size-9 items-center justify-center rounded-lg border border-line bg-card-2">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <rect x="4" y="9" width="2.6" height="11" rx="1" fill="#fff" />
          <rect x="10.7" y="6" width="2.6" height="14" rx="1" fill="#fff" />
          <rect x="17.4" y="3" width="2.6" height="17" rx="1" fill="#fff" />
          <circle cx="5.3" cy="5" r="1.4" fill="#bdbdbd" />
        </svg>
      </span>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-[0.08em] text-fg">IIITDM</div>
          <div className="text-[11px] text-fg-3">Attendance System</div>
        </div>
      )}
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-lg border border-line-2 bg-card-2 px-3 py-2.5">
      <div className="text-[11px] font-medium tracking-wide text-fg-3 uppercase">{label}</div>
      <div className="mt-0.5 text-lg font-semibold text-fg tabular">{value}</div>
      {hint && <div className="text-[11px] text-fg-4">{hint}</div>}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal
    >
      <div
        className={cx(
          'max-h-[90vh] w-full overflow-auto rounded-2xl border border-line bg-card shadow-card',
          wide ? 'max-w-4xl' : 'max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-line-2 px-5 py-4">
          <h3 className="text-base font-semibold text-fg">{title}</h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
