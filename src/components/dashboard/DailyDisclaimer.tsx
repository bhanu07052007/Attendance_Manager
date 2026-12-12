import { Ban, BellRing, ClipboardList, Megaphone, type LucideIcon } from 'lucide-react'
import { NOTICES, TODAY, type Notice, type NoticeKind } from '../../data/academic'
import { DAY_NAMES, dayIndex, fmtShort, fromISO, startOfDay } from '../../lib/dates'
import { Pill } from '../ui'

const GROUPS: { kind: NoticeKind; title: string; icon: LucideIcon }[] = [
  { kind: 'announcement', title: 'Announcements', icon: Megaphone },
  { kind: 'cancellation', title: 'Class Cancellations', icon: Ban },
  { kind: 'deadline', title: 'Assignment Deadlines', icon: ClipboardList },
  { kind: 'notice', title: 'Academic Notifications', icon: BellRing },
]

function relative(iso: string) {
  const diff = Math.round((fromISO(iso).getTime() - startOfDay(TODAY).getTime()) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return diff > 0 ? `In ${diff} days` : `${-diff} days ago`
}

export function NotificationCard({ notice }: { notice: Notice }) {
  const d = fromISO(notice.date)
  const isDeadline = notice.kind === 'deadline'
  return (
    <article className="rounded-lg border border-line-2 bg-card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-[13px] leading-snug font-medium text-fg">{notice.title}</h4>
        <Pill variant={relative(notice.date) === 'Today' || relative(notice.date) === 'Tomorrow' ? 'strong' : 'outline'}>
          {isDeadline ? `Due ${relative(notice.date).toLowerCase()}` : relative(notice.date)}
        </Pill>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-fg-3">{notice.detail}</p>
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-fg-4">
        <span>{notice.meta}</span>
        <span className="tabular">
          {DAY_NAMES[dayIndex(d)].slice(0, 3)}, {fmtShort(d)}
        </span>
      </div>
    </article>
  )
}

export function DailyDisclaimer() {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-sunken">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-side px-5 py-4">
        <div className="flex items-center gap-4">
          <div className="flex size-14 flex-col items-center justify-center rounded-lg border border-fg bg-card leading-none">
            <span className="text-[10px] font-medium tracking-wider text-fg-3 uppercase">
              {TODAY.toLocaleDateString('en-IN', { month: 'short' })}
            </span>
            <span className="mt-1 text-xl font-semibold text-fg tabular">{TODAY.getDate()}</span>
          </div>
          <div>
            <div className="text-[11px] font-medium tracking-[0.18em] text-fg-3 uppercase">Daily Disclaimer</div>
            <h2 className="mt-0.5 text-lg font-semibold text-fg">
              {DAY_NAMES[dayIndex(TODAY)]},{' '}
              {TODAY.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </h2>
          </div>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-fg-3">
          Important updates from the Academic Office, faculty and the Examination Cell. Check this section every day.
        </p>
      </div>
      <div className="grid gap-px bg-line-2 md:grid-cols-2 2xl:grid-cols-4">
        {GROUPS.map(({ kind, title, icon: Icon }) => {
          const items = NOTICES.filter((n) => n.kind === kind)
          return (
            <div key={kind} className="bg-sunken p-4">
              <div className="mb-3 flex items-center gap-2">
                <Icon className="size-4 text-fg" />
                <h3 className="text-[13px] font-semibold text-fg">{title}</h3>
                <span className="ml-auto text-[11px] text-fg-4 tabular">{items.length}</span>
              </div>
              <div className="space-y-2.5">
                {items.length ? (
                  items.map((n) => <NotificationCard key={n.id} notice={n} />)
                ) : (
                  <p className="rounded-lg border border-dashed border-line-2 p-3 text-xs text-fg-4">Nothing new.</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
