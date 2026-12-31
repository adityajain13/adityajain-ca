import type { CostGroup, CostItem, EventType, InfoCard, Payment, ShipContent, ShipEvent } from '../types'

export type Edit = (change: (draft: ShipContent) => ShipContent) => void

export const newId = (): string => crypto.randomUUID()

export const EDIT_TABS = [
  { id: 'general', label: 'General' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'costs', label: 'Costs' },
  { id: 'payments', label: 'Payments' },
  { id: 'roster', label: 'Roster' },
  { id: 'race', label: 'Race day' },
  { id: 'survey', label: 'Survey' },
  { id: 'claude', label: 'Claude' },
] as const

export type EditTab = (typeof EDIT_TABS)[number]['id']
export const EDIT_TAB_IDS: readonly EditTab[] = EDIT_TABS.map((t) => t.id)

/** The editable part of a document, with keys in a fixed order so two copies compare equal. */
export const contentOf = (x: ShipContent): ShipContent => ({
  season: x.season,
  bio: x.bio,
  passcode: x.passcode,
  notice: x.notice,
  estimates: x.estimates,
  payEmail: x.payEmail,
  events: x.events,
  costs: x.costs,
  payments: x.payments,
  members: x.members,
  raceDay: x.raceDay,
  survey: x.survey,
})

export const keyOf = (x: ShipContent): string => JSON.stringify(contentOf(x))

export const blankEvent = (date: string): ShipEvent => ({
  id: newId(),
  type: 'land',
  title: '',
  date,
  start: '',
  end: '',
  place: '',
  notes: '',
  confirmed: false,
  cancelled: false,
})

export const blankItem = (): CostItem => ({ id: newId(), label: 'New item', total: 0, people: 1 })

export const blankGroup = (): CostGroup => ({ id: newId(), label: 'New group', optional: false, items: [blankItem()] })

export const blankPayment = (): Payment => ({ id: newId(), label: 'Payment', amount: null, due: '', paid: [] })

export const blankCard = (): InfoCard => ({ id: newId(), title: '', body: '' })

/** Singular and plural nouns used in the weekly set preview. */
export const NOUNS: Record<EventType, [string, string]> = {
  land: ['land training session', 'land training sessions'],
  practice: ['practice', 'practices'],
  regatta: ['regatta', 'regattas'],
  social: ['social', 'socials'],
  deadline: ['deadline', 'deadlines'],
}

/** A weekly set can add at most this many events at once. */
export const MAX_SET = 200
