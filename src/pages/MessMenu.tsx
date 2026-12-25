import { useCallback, useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CookingPot,
  EggFried,
  Info,
  LoaderCircle,
  RefreshCw,
  Soup,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import {
  DAY_NAMES,
  DAY_SHORT,
  addDays,
  dayIndex,
  fmtLong,
  isSameDay,
  minutesOf,
  startOfWeek,
  toMinutes,
} from '../lib/dates'
import { useNow } from '../lib/useNow'
import { getApiErrorMessage } from '../services/api'
import { getMessMenu } from '../services/messService'
import type { MessDayPayload } from '../types/api'
import { Button, Card, IconButton, PageHeader, Pill, cx } from '../components/ui'

type MealKey = 'breakfast' | 'lunch' | 'snacks' | 'dinner'

interface MealMeta {
  key: MealKey
  label: string
  start: string
  end: string
  icon: LucideIcon
}

const MEALS: MealMeta[] = [
  { key: 'breakfast', label: 'Breakfast', start: '07:30', end: '09:30', icon: EggFried },
  { key: 'lunch', label: 'Lunch', start: '12:30', end: '14:30', icon: Soup },
  { key: 'snacks', label: 'Snacks', start: '16:30', end: '17:30', icon: Clock },
  { key: 'dinner', label: 'Dinner', start: '19:30', end: '21:30', icon: CookingPot },
]

type MealState = 'serving' | 'next' | 'served' | null

function mealStates(now: Date, activeKeys: MealKey[]): Record<MealKey, MealState> {
  const m = minutesOf(now)
  const out = {} as Record<MealKey, MealState>
  let nextAssigned = false
  for (const meal of MEALS) {
    if (!activeKeys.includes(meal.key)) {
      out[meal.key] = null
      continue
    }
    if (m >= toMinutes(meal.end)) out[meal.key] = 'served'
    else if (m >= toMinutes(meal.start)) out[meal.key] = 'serving'
    else if (!nextAssigned && !Object.values(out).includes('serving')) {
      out[meal.key] = 'next'
      nextAssigned = true
    } else out[meal.key] = null
  }
  return out
}

function normalizeItems(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value.map((s) => s.trim()).filter(Boolean)
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function MealCard({ meal, items, state }: { meal: MealMeta; items: string[]; state: MealState }) {
  const Icon = meal.icon
  return (
    <Card
      as="article"
      className={cx(
        'flex flex-col overflow-hidden',
        state === 'serving' && 'border-fg',
        state === 'served' && 'bg-card/70',
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line-2 p-5">
        <div className="flex items-center gap-3.5">
          <span
            className={cx(
              'inline-flex size-12 items-center justify-center rounded-xl border',
              state === 'serving' ? 'border-fg bg-raised' : 'border-line bg-card-2',
            )}
          >
            <Icon className="size-6 text-fg" strokeWidth={1.6} />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-fg">{meal.label}</h2>
            <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-fg-3 tabular">
              <Clock className="size-3.5" />
              {meal.start} – {meal.end}
            </div>
          </div>
        </div>
        {state === 'serving' && (
          <Pill variant="strong">
            <span className="size-1.5 animate-pulse rounded-full bg-fg" /> Serving now
          </Pill>
        )}
        {state === 'next' && <Pill variant="outline">Up next</Pill>}
        {state === 'served' && <Pill variant="muted">Served</Pill>}
      </div>
      {items.length === 0 ? (
        <div className="flex-1 px-5 py-8 text-center text-xs text-fg-4">No items listed</div>
      ) : (
        <ul className="flex-1 divide-y divide-line-2 px-5">
          {items.map((item, i) => (
            <li key={`${meal.key}-${i}`} className="flex items-baseline gap-3 py-3">
              <span className="w-5 text-[11px] text-fg-4 tabular">{String(i + 1).padStart(2, '0')}</span>
              <span className="text-sm font-medium text-fg">{item}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-line-2 bg-card-2 px-5 py-2.5 text-[11px] text-fg-3 tabular">
        {items.length} {items.length === 1 ? 'item' : 'items'}
      </div>
    </Card>
  )
}

export function MessMenu() {
  const now = useNow()
  const [date, setDate] = useState(() => new Date())
  const [weekMenu, setWeekMenu] = useState<MessDayPayload[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadMenu = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMessMenu()
      setWeekMenu(data)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load mess menu from server.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadMenu()
  }, [loadMenu])

  const isToday = isSameDay(date, now)
  const day = dayIndex(date)
  const dayName = DAY_NAMES[day]
  const week = startOfWeek(date)

  const dayRecord = weekMenu.find((entry) => entry.day.toLowerCase() === dayName.toLowerCase()) ?? null
  const visibleMeals = MEALS.filter(
    (m) => m.key !== 'snacks' || normalizeItems(dayRecord?.snacks).length > 0,
  )
  const states = isToday
    ? mealStates(
        now,
        visibleMeals.map((m) => m.key),
      )
    : ({} as Record<MealKey, MealState>)

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Mess Menu"
        subtitle="Loaded live from the backend mess API (/api/mess)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void loadMenu()} disabled={loading}>
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <IconButton label="Previous day" onClick={() => setDate((d) => addDays(d, -1))}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <Button onClick={() => setDate(new Date())} disabled={isToday}>
              Today
            </Button>
            <IconButton label="Next day" onClick={() => setDate((d) => addDays(d, 1))}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        }
      />

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium tracking-[0.18em] text-fg-3 uppercase">
              {isToday ? "Today's menu" : date < now ? 'Previous day' : 'Upcoming day'}
            </div>
            <div className="mt-1 flex items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-fg">{dayName}</h2>
              {isToday && <Pill variant="strong">Today</Pill>}
            </div>
            <p className="mt-0.5 text-sm text-fg-3">{fmtLong(date)}</p>
          </div>
          <div className="text-xs text-fg-3 tabular">
            {weekMenu.length} {weekMenu.length === 1 ? 'day' : 'days'} available from server
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {DAY_SHORT.map((d, i) => {
            const dt = addDays(week, i)
            const selected = i === day
            const today = isSameDay(dt, now)
            const hasData = weekMenu.some(
              (entry) => entry.day.toLowerCase() === DAY_NAMES[i].toLowerCase(),
            )
            return (
              <button
                key={d}
                onClick={() => setDate(dt)}
                aria-pressed={selected}
                className={cx(
                  'relative flex flex-col items-center rounded-lg border py-2.5 transition-colors',
                  selected ? 'border-fg bg-raised' : 'border-line-2 bg-card-2 hover:bg-raised',
                  !hasData && !selected && 'opacity-60',
                )}
              >
                <span className="text-[11px] font-medium text-fg-3 uppercase">{d}</span>
                <span className="mt-0.5 text-base font-semibold text-fg tabular">{dt.getDate()}</span>
                {today && <span className="absolute bottom-1.5 size-1 rounded-full bg-fg" aria-label="Today" />}
              </button>
            )
          })}
        </div>
      </Card>

      {loading && weekMenu.length === 0 ? (
        <Card className="flex items-center justify-center gap-3 p-16 text-sm text-fg-2">
          <LoaderCircle className="size-5 animate-spin text-fg" /> Loading mess menu…
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center gap-4 p-12 text-center">
          <TriangleAlert className="size-8 text-fg" />
          <div>
            <h2 className="text-base font-semibold text-fg">Could not load mess menu</h2>
            <p className="mt-1 text-sm text-fg-3">{error}</p>
          </div>
          <Button onClick={() => void loadMenu()}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </Card>
      ) : !dayRecord ? (
        <Card className="p-12 text-center">
          <h3 className="text-base font-semibold text-fg">No mess menu available for {dayName}</h3>
          <p className="mt-1 text-sm text-fg-3">
            The backend currently provides menu entries for:{' '}
            {weekMenu.length > 0 ? weekMenu.map((d) => d.day).join(', ') : 'no days yet'}.
          </p>
        </Card>
      ) : (
        <div className={cx('grid gap-6', visibleMeals.length === 4 ? 'lg:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-3')}>
          {visibleMeals.map((meal) => (
            <MealCard
              key={meal.key}
              meal={meal}
              items={normalizeItems(dayRecord[meal.key])}
              state={states[meal.key] ?? null}
            />
          ))}
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-fg-4">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Mess menu data is fetched directly from the backend&apos;s current in-memory mess endpoint. Student-specific
        preferred mess selection and MongoDB-backed mess storage are not yet implemented in the backend.
      </p>
    </div>
  )
}
