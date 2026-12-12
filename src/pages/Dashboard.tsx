import type { Mark } from '../lib/attendance'
import { useNow } from '../lib/useNow'
import { DailyDisclaimer } from '../components/dashboard/DailyDisclaimer'
import { TimetableUpload } from '../components/dashboard/TimetableUpload'
import { TodaysClasses } from '../components/dashboard/TodaysClasses'
import { WeeklyTimetable } from '../components/dashboard/WeeklyTimetable'

export function Dashboard({ marks, onMark }: { marks: Record<number, Mark>; onMark: (slot: number, m: Mark) => void }) {
  const now = useNow()
  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        <TodaysClasses now={now} marks={marks} onMark={onMark} />
        <div className="min-w-0 space-y-6">
          <TimetableUpload />
          <WeeklyTimetable now={now} />
        </div>
      </div>
      <DailyDisclaimer />
    </div>
  )
}
