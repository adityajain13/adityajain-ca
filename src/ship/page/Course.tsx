import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { dayNumber, isMonthOnly, isPast, monthDay, MONTHS, parseKey, shortRegattaTitle } from '../lib'
import { sortEvents } from '../types'

// The season course under the header: the boat in the water at left and the regatta flags at right, with two
// dark red wave layers. The boat is a picture (boat.webp) and moves right with the time to the next regatta.
// Motion is CSS only (transform). The strip pauses when it is off screen or the tab is hidden.

export type CourseRegatta = { id: string; title: string; date: string; cancelled: boolean }

const MAX_MARKERS = 4

// Two wave layers. Each path repeats an 80-unit pattern 32 times over 2560 units, so a shift of half the
// svg width (one frame's worth) loops with no seam.
const BACK_WAVE = `M0 22${'q20 -14 40 0t40 0'.repeat(32)}V90H0Z`
const FRONT_WAVE = `M0 18${'q20 -10 40 0t40 0'.repeat(32)}V60H0Z`

/**
 * A month-only date reads "June" or "Aug": the full name when it is short, else three letters. A dated one reads "Jul 17".
 */
const dateLabel = (date: string): string => {
  if (isMonthOnly(date)) {
    const name = MONTHS[parseKey(date).m - 1] ?? ''
    return name.length <= 5 ? name : name.slice(0, 3)
  }
  return monthDay(date)
}

/**
 * Where the boat is, from 0 (its start spot) to 1 (just short of the next regatta). Time is counted from the
 * last regatta, or from Jan 1 of the season year before the first one.
 */
function progress(regattas: CourseRegatta[], next: CourseRegatta | undefined, today: string, year: string): number {
  if (!next) return 0
  const past = regattas.filter((r) => !r.cancelled && r.date < next.date && isPast(r, today))
  const last = past.at(-1)
  const from = last ? dayNumber(last.date) : dayNumber(`${year}-01-01`)
  const to = dayNumber(next.date)
  const now = dayNumber(today)
  if (to <= from) return now >= to ? 1 : 0
  return Math.min(1, Math.max(0, (now - from) / (to - from)))
}

function FlagIcon() {
  return (
    <svg className="marker-flag" viewBox="0 0 26 40" aria-hidden="true" focusable="false">
      <path d="M13 40V8" stroke="#ffffff" strokeWidth="3" />
      <path className="marker-cloth" d="M13 4h13l-4 6 4 6H13Z" fill="#ffffff" />
    </svg>
  )
}

export function Course({
  regattas,
  season,
  today,
  onMarker,
}: {
  regattas: CourseRegatta[]
  season: string
  today: string
  onMarker: (id: string) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const [onScreen, setOnScreen] = useState(true)
  const [tabHidden, setTabHidden] = useState(() => typeof document !== 'undefined' && document.hidden)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const sorted = sortEvents(regattas)
  const upcoming = sorted.filter((r) => !r.cancelled && !isPast(r, today)).slice(0, MAX_MARKERS)
  const next = upcoming[0]
  const year = season.match(/\d{4}/)?.[0] ?? today.slice(0, 4)
  const t = progress(sorted, next, today, year)
  const n = upcoming.length
  const paused = !onScreen || tabHidden

  return (
    <section
      ref={ref}
      aria-label="Season course"
      className={`course${paused ? ' is-paused' : ''}`}
      style={{ '--n': Math.max(n, 1), '--t': t } as CSSProperties}
    >
      <p className="sr-only">
        {upcoming.length
          ? `Upcoming: ${upcoming.map((r) => `${shortRegattaTitle(r.title)}, ${dateLabel(r.date)}`).join('; ')}.`
          : 'No regattas listed yet.'}
      </p>

      <svg className="wave wave-back" viewBox="0 0 2560 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d={BACK_WAVE} fill="#5a0f18" />
      </svg>

      <div className="course-boat">
        <div className="course-bob">
          <img
            className="course-img"
            src="/projects/shiptalkers/boat.webp"
            width={1440}
            height={239}
            alt=""
          />
        </div>
      </div>

      <div className="course-markers">
        {upcoming.map((r, i) => {
          const isNext = i === 0
          const label = dateLabel(r.date)
          return (
            <button
              key={r.id}
              type="button"
              className={`marker${isNext ? ' is-next' : ''}`}
              aria-label={`${r.title}, ${label}. Show it in the schedule.`}
              onClick={() => onMarker(r.id)}
            >
              <span className="marker-label" aria-hidden="true">
                <span className="marker-title">{shortRegattaTitle(r.title)}</span>
                <span className="marker-date">{label}</span>
              </span>
              <FlagIcon />
            </button>
          )
        })}
      </div>

      <svg className="wave wave-front" viewBox="0 0 2560 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d={FRONT_WAVE} fill="#7d1420" />
      </svg>
    </section>
  )
}
