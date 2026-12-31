import { EVENT_TYPES, type Answer, type EventType, type Rsvps, type ShipEvent } from './types'

// Pure helpers for the Shiptalkers pages. Dates are "YYYY-MM-DD" or "YYYY-MM" strings and are
// read as calendar days, so no timezone moves them. "Today" is always the Toronto date.

export const PAGE_TABS = [
  { id: 'schedule', label: 'Schedule' },
  { id: 'costs', label: 'Costs' },
  { id: 'team', label: 'Team' },
  { id: 'race', label: 'Race day' },
] as const

export type PageTab = (typeof PAGE_TABS)[number]['id']
export const PAGE_TAB_IDS: readonly PageTab[] = PAGE_TABS.map((t) => t.id)

export const ANSWER_OPTIONS: { value: Answer; label: string }[] = [
  { value: 'in', label: 'In' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'out', label: 'Out' },
]

export const answerLabel = (a: Answer | null | undefined): string => {
  if (a === 'in') return 'In'
  if (a === 'maybe') return 'Maybe'
  if (a === 'out') return 'Out'
  return 'No answer yet'
}

export const answerOf = (rsvps: Rsvps, key: string, memberId: string): Answer | null =>
  rsvps[key]?.[memberId] ?? null

/** Returns a new rsvps object with one answer set, or cleared when `answer` is null. */
export function withAnswer(rsvps: Rsvps, key: string, memberId: string, answer: Answer | null): Rsvps {
  const row: Record<string, Answer> = { ...rsvps[key] }
  if (answer) row[memberId] = answer
  else delete row[memberId]
  return { ...rsvps, [key]: row }
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3))
/** Indexed by getUTCDay(), so Sunday is 0. */
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const DAY_MS = 86_400_000
const MAX_SET_RANGE_DAYS = 3660

export const isDayKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)
export const isMonthOnly = (key: string) => key.length === 7

export function parseKey(key: string): { y: number; m: number; d: number | null } {
  const parts = key.split('-').map(Number)
  return { y: parts[0] ?? 0, m: parts[1] ?? 1, d: parts[2] ?? null }
}

/** Whole days since 1970-01-01 for a date key. A month key counts as its first day. */
export function dayNumber(key: string): number {
  const { y, m, d } = parseKey(key)
  return Math.round(Date.UTC(y, m - 1, d ?? 1) / DAY_MS)
}

const keyFromNumber = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10)

export const weekdayOf = (key: string): number => new Date(dayNumber(key) * DAY_MS).getUTCDay()

export function todayKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

export const daysUntil = (key: string, today: string): number => dayNumber(key) - dayNumber(today)

export function countdown(days: number): string {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `in ${days} days`
}

/** "Sat, Jul 17, 2027", or "July 2027" for a month only. */
export function dateLine(key: string): string {
  const { y, m, d } = parseKey(key)
  if (d === null) return `${MONTHS[m - 1] ?? ''} ${y}`
  return `${WEEKDAY_SHORT[weekdayOf(key)] ?? ''}, ${SHORT_MONTHS[m - 1] ?? ''} ${d}, ${y}`
}

export const monthTitle = (key: string): string => {
  const { y, m } = parseKey(key)
  return `${MONTHS[m - 1] ?? ''} ${y}`
}

/** "Jul 17", for short lists. */
export const monthDay = (key: string): string => {
  const { m, d } = parseKey(key)
  return `${SHORT_MONTHS[m - 1] ?? ''} ${d ?? ''}`
}

/** "Feb 15, 2027", or "Feb 2027" for a month only. */
export const shortDate = (key: string): string => {
  const { y, m, d } = parseKey(key)
  if (d === null) return `${SHORT_MONTHS[m - 1] ?? ''} ${y}`
  return `${SHORT_MONTHS[m - 1] ?? ''} ${d}, ${y}`
}

export const dateText = (key: string): string => (isMonthOnly(key) ? 'Date to be announced' : dateLine(key))

/** "18:30" becomes "6:30 pm". An empty string stays empty. */
export function time12(hhmm: string): string {
  if (!hhmm) return ''
  const [h = 0, min = 0] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return min === 0 ? `${hour} ${suffix}` : `${hour}:${String(min).padStart(2, '0')} ${suffix}`
}

export function timeRange(start: string, end: string): string {
  if (!start) return ''
  return end ? `${time12(start)} to ${time12(end)}` : time12(start)
}

export function eventWhen(e: Pick<ShipEvent, 'date' | 'start' | 'end'>): string {
  if (isMonthOnly(e.date)) return `${monthTitle(e.date)}, Date to be announced`
  const times = timeRange(e.start, e.end)
  return times ? `${dateLine(e.date)}, ${times}` : dateLine(e.date)
}

/** "Dec 30, 2026", shown in Toronto time. */
export function formatStamp(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: 'short', day: 'numeric' })
}

export const mapsLink = (place: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`

export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1)

export const ways = (n: number): string => `${n} ${n === 1 ? 'way' : 'ways'}`

export type FilterId = 'all' | 'land' | 'practice' | 'regatta' | 'other'
export const FILTERS: { value: FilterId; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'land', label: 'Land training' },
  { value: 'practice', label: 'Water practice' },
  { value: 'regatta', label: 'Regattas' },
  { value: 'other', label: 'Other' },
]

export function matchesFilter(type: EventType, filter: FilterId): boolean {
  if (filter === 'all') return true
  if (filter === 'other') return type === 'social' || type === 'deadline'
  return type === filter
}

export const eventTypeLabel = (type: EventType): string => EVENT_TYPES.find((t) => t.id === type)?.label ?? ''

export const EVENT_TYPE_OPTIONS: { value: EventType; label: string }[] = EVENT_TYPES.map((t) => ({
  value: t.id,
  label: t.label,
}))

/** A month-only event counts as past once its month has ended. */
export const isPast = (e: Pick<ShipEvent, 'date'>, today: string): boolean =>
  isMonthOnly(e.date) ? e.date < today.slice(0, 7) : e.date < today

/** The first dated, not cancelled event from today on. `sorted` must already be sorted. */
export function nextDated(sorted: ShipEvent[], today: string): ShipEvent | undefined {
  return sorted.find((e) => !e.cancelled && !isMonthOnly(e.date) && e.date >= today)
}

export function groupByMonth<T extends { date: string }>(items: T[]): { key: string; label: string; items: T[] }[] {
  const groups: { key: string; label: string; items: T[] }[] = []
  for (const item of items) {
    const key = item.date.slice(0, 7)
    const last = groups.at(-1)
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, label: monthTitle(key), items: [item] })
  }
  return groups
}

/** Every date from `from` to `to` (inclusive) that falls on one of `days` (0 = Sunday) and is not skipped. */
export function weeklyDates(from: string, to: string, days: number[], skips: string[]): string[] {
  if (!isDayKey(from) || !isDayKey(to) || days.length === 0) return []
  const first = dayNumber(from)
  const last = dayNumber(to)
  if (last < first || last - first > MAX_SET_RANGE_DAYS) return []
  const skipped = new Set(skips)
  const out: string[] = []
  for (let n = first; n <= last; n++) {
    const key = keyFromNumber(n)
    if (days.includes(weekdayOf(key)) && !skipped.has(key)) out.push(key)
  }
  return out
}

/** "Saturday, 6:30 PM to 8 PM", or just the weekday. A month-only date reads "Date to be announced". */
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** "Monday, February 15", with the time if set. No year. Used for the Next up band. */
export function dayLineFull(date: string, start = '', end = ''): string {
  if (isMonthOnly(date)) return 'Date to be announced'
  const { m, d } = parseKey(date)
  const day = `${WEEKDAY_LONG[weekdayOf(date)] ?? ''}, ${MONTHS[m - 1] ?? ''} ${d ?? ''}`
  const times = timeRange(start, end)
  return times ? `${day}, ${times}` : day
}

export function dayLine(date: string, start = '', end = ''): string {
  if (isMonthOnly(date)) return 'Date to be announced'
  const day = WEEKDAY_LONG[weekdayOf(date)] ?? ''
  const times = timeRange(start, end)
  return times ? `${day}, ${times}` : day
}

/**
 * The instant a Toronto wall-clock time falls on, as epoch milliseconds. "" for the time means midnight.
 * The offset is read from Intl at that moment, so no timezone library is needed.
 */
export function torontoInstant(date: string, time = ''): number {
  const { y, m, d } = parseKey(date)
  const [hh = 0, mm = 0] = (time || '00:00').split(':').map(Number)
  const wall = Date.UTC(y, m - 1, d ?? 1, hh, mm)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(wall))
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const shown = Date.UTC(pick('year'), pick('month') - 1, pick('day'), pick('hour'), pick('minute'))
  return wall - (shown - wall)
}

/** Hours from `now` until the event starts, for a dated event. */
export const hoursUntil = (e: Pick<ShipEvent, 'date' | 'start'>, now: number): number =>
  (torontoInstant(e.date, e.start) - now) / 3_600_000

/**
 * Words for the countdown. Within the last 48 hours it counts hours, otherwise days.
 * "Today" and "Tomorrow" stay for the days view.
 */
export function countdownWords(e: Pick<ShipEvent, 'date' | 'start'>, today: string, now: number): string {
  const hours = hoursUntil(e, now)
  if (hours > 0 && hours <= 48) {
    const whole = Math.floor(hours)
    return whole === 1 ? '1 hour' : `${whole} hours`
  }
  const days = daysUntil(e.date, today)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days} days`
}

/** A short regatta name for the timeline: "Port Credit regatta" becomes "Port Credit", and so does "Port Credit: Dragon Boat Festival". */
export const shortRegattaTitle = (title: string): string =>
  title
    .split(':')[0]
    .split(/\s+/)
    .filter((w) => !/^(regatta|sport)$/i.test(w))
    .join(' ')
    .trim() || title

/** The regatta the team is working towards: the first dated, not cancelled, not past one. `sorted` must be sorted. */
export function nextRegattaOf(sorted: ShipEvent[], today: string): ShipEvent | undefined {
  return sorted.find((e) => e.type === 'regatta' && !e.cancelled && !isPast(e, today))
}

