import { useState } from 'react'
import { ChevronLeft, ChevronRight, Clock, CookingPot, EggFried, Info, Soup, type LucideIcon } from 'lucide-react'
import { MEALS, MESS_MENU, type MealInfo, type MealKey, type MenuItem } from '../data/mess'
import { STUDENT, TODAY } from '../data/academic'
import { DAY_NAMES, DAY_SHORT, addDays, dayIndex, fmtLong, isSameDay, minutesOf, startOfWeek, toMinutes } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { Button, Card, IconButton, PageHeader, Pill, cx } from '../components/ui'

const MEAL_ICON: Record<MealKey, LucideIcon> = {
  breakfast: EggFried,
  lunch: Soup,
  dinner: CookingPot,
}

type MealState = 'serving' | 'next' | 'served' | null

function mealStates(now: Date): Record<MealKey, MealState> {
  const m = minutesOf(now)
  const out = {} as Record<MealKey, MealState>
  let nextAssigned = false
  for (const meal of MEALS) {
    if (m >= toMinutes(meal.end)) out[meal.key] = 'served'
    else if (m >= toMinutes(meal.start)) out[meal.key] = 'serving'
    else if (!nextAssigned && !Object.values(out).includes('serving')) {
      out[meal.key] = 'next'
      nextAssigned = true
    } else out[meal.key] = null
  }
  return out
}

function MealCard({ meal, items, state }: { meal: MealInfo; items: MenuItem[]; state: MealState }) {
  const Icon = MEAL_ICON[meal.key]
  return (
    <Card
      as="article"
      className={cx('flex flex-col overflow-hidden', state === 'serving' && 'border-fg', state === 'served' && 'bg-card/70')}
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
      <ul className="flex-1 divide-y divide-line-2 px-5">
        {items.map((it, i) => (
          <li key={it.name} className="flex items-baseline gap-3 py-3">
            <span className="w-5 text-[11px] text-fg-4 tabular">{String(i + 1).padStart(2, '0')}</span>
            <span className="text-sm font-medium text-fg">{it.name}</span>
            {it.note && <span className="ml-auto text-right text-xs text-fg-3">{it.note}</span>}
          </li>
        ))}
      </ul>
      <div className="border-t border-line-2 bg-card-2 px-5 py-2.5 text-[11px] text-fg-3">
        {items.length} items
      </div>
    </Card>
  )
}

export function MessMenu() {
  const now = useNow()
  const [date, setDate] = useState(() => new Date(TODAY))
  const isToday = isSameDay(date, TODAY)
  const day = dayIndex(date)
  const menu = MESS_MENU[day]
  const week = startOfWeek(date)
  const states = isToday ? mealStates(now) : ({} as Record<MealKey, MealState>)

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Mess Menu"
        subtitle={`${STUDENT.hostel} · Hostel mess`}
        action={
          <div className="flex items-center gap-2">
            <IconButton label="Previous day" onClick={() => setDate((d) => addDays(d, -1))}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <Button onClick={() => setDate(new Date(TODAY))} disabled={isToday}>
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
              {isToday ? "Today's menu" : date < TODAY ? 'Previous day' : 'Upcoming day'}
            </div>
            <div className="mt-1 flex items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-fg">{DAY_NAMES[day]}</h2>
              {isToday && <Pill variant="strong">Today</Pill>}
            </div>
            <p className="mt-0.5 text-sm text-fg-3">{fmtLong(date)}</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {DAY_SHORT.map((d, i) => {
            const dt = addDays(week, i)
            const selected = i === day
            const today = isSameDay(dt, TODAY)
            return (
              <button
                key={d}
                onClick={() => setDate(dt)}
                aria-pressed={selected}
                className={cx(
                  'relative flex flex-col items-center rounded-lg border py-2.5 transition-colors',
                  selected ? 'border-fg bg-raised' : 'border-line-2 bg-card-2 hover:bg-raised',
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

      <div className="grid gap-6 lg:grid-cols-3">
        {MEALS.map((meal) => (
          <MealCard key={meal.key} meal={meal} items={menu[meal.key]} state={states[meal.key] ?? null} />
        ))}
      </div>

      <p className="mt-6 flex items-center gap-2 text-xs text-fg-4">
        <Info className="size-3.5" /> Sample menu shown for design purposes. The menu repeats weekly and may change at
        the mess committee's discretion.
      </p>
    </div>
  )
}
