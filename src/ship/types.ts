// Shared between the Worker API and the Shiptalkers pages.
// Everything here is shape only. Team data lives in the Worker's storage, never in this repo.

export type EventType = 'land' | 'practice' | 'regatta' | 'social' | 'deadline'
export const EVENT_TYPES: { id: EventType; label: string }[] = [
  { id: 'land', label: 'Land training' },
  { id: 'practice', label: 'Water practice' },
  { id: 'regatta', label: 'Regatta' },
  { id: 'social', label: 'Social' },
  { id: 'deadline', label: 'Deadline' },
]

export type ShipEvent = {
  id: string
  type: EventType
  title: string
  /** "2027-07-17" when the day is known, "2027-07" when only the month is. */
  date: string
  /** "18:30" or "" */
  start: string
  end: string
  place: string
  notes: string
  confirmed: boolean
  cancelled: boolean
}

export type CostItem = {
  id: string
  label: string
  /** Total for the team, in dollars, tax included. */
  total: number
  /** How many people split it. */
  people: number
}

export type CostGroup = {
  id: string
  label: string
  /** Optional groups (land training) can be switched off in the page's calculator. */
  optional: boolean
  items: CostItem[]
}

export type Payment = {
  id: string
  label: string
  /** null while the amount is still to be decided. */
  amount: number | null
  /** "2027-02-15" or "" */
  due: string
  /** Member ids. Only editors ever receive this. */
  paid: string[]
}

export type Member = { id: string; name: string }

export type SurveyOption = { id: string; label: string; votes: number }
export type SurveyQuestion = { id: string; question: string; options: SurveyOption[] }
/** Totals only: how many people answered, and how often each option was picked. Never names. */
export type Survey = { title: string; responses: number; note: string; questions: SurveyQuestion[] }
export const EMPTY_SURVEY: Survey = { title: '', responses: 0, note: '', questions: [] }

export type InfoCard = { id: string; title: string; body: string }

export type ShipDoc = {
  version: number
  updatedAt: string | null
  updatedBy: string | null
  season: string
  bio: string
  passcode: string
  notice: string
  estimates: boolean
  /** The team's Interac e-Transfer email, or "". Shown on the costs tab with a Copy button. */
  payEmail: string
  events: ShipEvent[]
  costs: CostGroup[]
  payments: Payment[]
  members: Member[]
  raceDay: InfoCard[]
  survey: Survey
}

export type ShipContent = Omit<ShipDoc, 'version' | 'updatedAt' | 'updatedBy'>

export type Answer = 'in' | 'maybe' | 'out'
/** key (an event id, or SEASON_LAND) → member id → answer */
export type Rsvps = Record<string, Record<string, Answer>>
/** RSVP key for "are you doing land training this season?" */
export const SEASON_LAND = 'season-land'

/** What anyone can see: the bio and the regattas, without notes or times. */
export type PublicView = {
  season: string
  bio: string
  regattas: Pick<ShipEvent, 'id' | 'title' | 'date' | 'place' | 'confirmed' | 'cancelled'>[]
}

/** What someone with the team code sees. No passcode, no record of who has paid. */
export type TeamView = Pick<
  ShipDoc,
  'updatedAt' | 'notice' | 'estimates' | 'payEmail' | 'events' | 'costs' | 'members' | 'raceDay' | 'survey'
> & {
  payments: Omit<Payment, 'paid'>[]
  rsvps: Rsvps
  /** Path of the private calendar feed, e.g. "/shiptalkers/calendar.ics?key=…" */
  calendar: string
}

export type PageData = { public: PublicView; team: TeamView | null; editor: boolean }

export type EditData =
  | { state: 'signedOut' }
  | { state: 'denied' }
  | { state: 'ready'; email: string; doc: ShipDoc; rsvps: Rsvps }

export const EMPTY_CONTENT: ShipContent = {
  season: '',
  bio: '',
  passcode: '',
  notice: '',
  estimates: true,
  payEmail: '',
  events: [],
  costs: [],
  payments: [],
  members: [],
  raceDay: [],
  survey: { title: '', responses: 0, note: '', questions: [] },
}

export const EMPTY_DOC: ShipDoc = { version: 0, updatedAt: null, updatedBy: null, ...EMPTY_CONTENT }

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Each person's share of one item, rounded to the cent. */
export const share = (item: CostItem, people = item.people) => (people > 0 ? cents(item.total / people) : 0)
/** Rounded per item first and then added, the same way the team's forecast does it. */
export const groupShare = (g: CostGroup, people?: number) => cents(g.items.reduce((s, i) => s + share(i, people), 0))
export const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' })

/** Month-only events sort after the dated ones in that month. */
export const sortEvents = <T extends { date: string; start?: string }>(events: T[]): T[] => {
  const key = (e: T) => `${e.date.length === 7 ? `${e.date}-99` : e.date} ${e.start ?? ''}`
  return [...events].sort((a, b) => key(a).localeCompare(key(b)))
}

/** A Claude connector address as the editor lists it. The key itself is never stored or listed. */
export type ConnectorInfo = {
  id: string
  label: string
  createdAt: string
  lastUsedAt: string | null
}

/** One earlier version the editor can go back to. `version` is the version you return to. */
export type HistoryEntry = {
  version: number
  at: string
  by: string
  summary: string
}
