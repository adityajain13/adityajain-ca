// Checks and cleans the team's content before it is saved. Used by the Worker (which decides
// what gets stored) and by the editor (for imported files). Errors are short sentences a person can read.

import { EMPTY_SURVEY, EVENT_TYPES, sortEvents, type ShipContent, type Survey } from './types'

export const LIMITS = { events: 400, groups: 20, items: 40, payments: 40, members: 100, cards: 30 } as const
export const CHARS = { short: 160, name: 60, long: 2000, body: 4000, time: 5, day: 10, code: 60, email: 160 } as const
const MIN_CODE = 6
export const MAX_ITEM_TOTAL = 1_000_000
export const MAX_PEOPLE = 200
export const MAX_AMOUNT = 100_000
export const SURVEY = {
  questions: 20,
  options: 12,
  title: 120,
  note: 2000,
  question: 300,
  label: 200,
  count: 500,
} as const

const ID = /^[A-Za-z0-9_-]{1,64}$/
const RESERVED = new Set(['__proto__', 'constructor', 'prototype'])
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH = /^\d{4}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const PLAIN_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

class Problem extends Error {}

type Obj = Record<string, unknown>

const fail = (message: string): never => {
  throw new Problem(message)
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function objectOf(v: unknown, what: string): Obj {
  if (!isObj(v)) fail(`${what} must be an object.`)
  return v as Obj
}

function listOf(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v)) fail(`${what} must be a list.`)
  const arr = v as unknown[]
  if (arr.length > max) fail(`${what} can have at most ${max}.`)
  return arr
}

/** Trimmed text, checked against a length cap. */
function textOf(v: unknown, what: string, max: number, required = false): string {
  if (typeof v !== 'string') fail(`${what} must be text.`)
  const t = (v as string).trim()
  if (required && !t) fail(`${what} is required.`)
  if (t.length > max) fail(`${what} can be at most ${max} characters.`)
  return t
}

function boolOf(v: unknown, what: string): boolean {
  if (typeof v !== 'boolean') fail(`${what} must be on or off.`)
  return v as boolean
}

function numberOf(v: unknown, what: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    fail(`${what} must be a number from ${min} to ${max}.`)
  }
  return v as number
}

function idOf(v: unknown, what: string): string {
  if (typeof v !== 'string' || !ID.test(v) || RESERVED.has(v)) fail(`${what} has an invalid id.`)
  return v as string
}

function uniqueIds(ids: string[], what: string) {
  if (new Set(ids).size !== ids.length) fail(`${what} has a duplicate id.`)
}

/** A real calendar day, written YYYY-MM-DD. */
export function isRealDay(s: string): boolean {
  const m = DAY.exec(s)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(0)
  date.setUTCFullYear(y, mo - 1, d)
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

function dayOrMonthOf(v: unknown, what: string): string {
  const t = textOf(v, what, CHARS.day, true)
  if (MONTH.test(t)) {
    const mo = Number(t.slice(5))
    if (mo >= 1 && mo <= 12) return t
  } else if (isRealDay(t)) {
    return t
  }
  return fail(`${what} must be a real date, like 2027-07-17 or 2027-07.`)
}

/** A real day (YYYY-MM-DD) or a month (YYYY-MM) with a valid month number. */
export function isDateOrMonth(t: string): boolean {
  if (MONTH.test(t)) {
    const mo = Number(t.slice(5))
    return mo >= 1 && mo <= 12
  }
  return isRealDay(t)
}

export function isClockTime(t: string): boolean {
  return TIME.test(t)
}

/** "" (no e-Transfer email set yet) or one plain address: one @, a dot in the domain, no spaces. */
export function isPayEmail(t: string): boolean {
  return t === '' || (t.length <= CHARS.email && PLAIN_EMAIL.test(t))
}

function timeOf(v: unknown, what: string): string {
  const t = textOf(v, what, CHARS.time)
  if (t !== '' && !TIME.test(t)) fail(`${what} must look like 18:30.`)
  return t
}

function checkEvent(v: unknown, n: number) {
  const what = `Event ${n}`
  const e = objectOf(v, what)
  idOf(e.id, what)
  if (!EVENT_TYPES.some((t) => t.id === e.type)) fail(`${what} has an unknown type.`)
  textOf(e.title, `${what} title`, CHARS.short, true)
  dayOrMonthOf(e.date, `${what} date`)
  const start = timeOf(e.start, `${what} start time`)
  const end = timeOf(e.end, `${what} end time`)
  if (end !== '' && start === '') fail(`${what} needs a start time before it can have an end time.`)
  textOf(e.place, `${what} place`, CHARS.short)
  textOf(e.notes, `${what} notes`, CHARS.long)
  boolOf(e.confirmed, `${what} confirmed`)
  boolOf(e.cancelled, `${what} cancelled`)
}

function checkGroup(v: unknown, n: number) {
  const what = `Cost group ${n}`
  const g = objectOf(v, what)
  idOf(g.id, what)
  textOf(g.label, `${what} label`, CHARS.short, true)
  boolOf(g.optional, `${what} optional`)
  const items = listOf(g.items, `${what} items`, LIMITS.items)
  items.forEach((it, i) => {
    const item = `${what}, item ${i + 1}`
    const o = objectOf(it, item)
    idOf(o.id, item)
    textOf(o.label, `${item} label`, CHARS.short, true)
    numberOf(o.total, `${item} team total`, 0, MAX_ITEM_TOTAL)
    const people = numberOf(o.people, `${item} people`, 1, MAX_PEOPLE)
    if (!Number.isInteger(people)) fail(`${item} people must be a whole number.`)
  })
  uniqueIds(items.map((it) => String((it as Obj).id)), `${what} items`)
}

function checkPayment(v: unknown, n: number) {
  const what = `Payment ${n}`
  const p = objectOf(v, what)
  idOf(p.id, what)
  textOf(p.label, `${what} label`, CHARS.short, true)
  if (p.amount !== null) numberOf(p.amount, `${what} amount`, 0, MAX_AMOUNT)
  const due = textOf(p.due, `${what} due date`, CHARS.day)
  if (due !== '' && !isRealDay(due)) fail(`${what} due date must be a real date, like 2027-02-15.`)
  if (!Array.isArray(p.paid) || p.paid.some((id) => typeof id !== 'string')) fail(`${what} paid list must be a list of ids.`)
}

function checkMember(v: unknown, n: number) {
  const what = `Member ${n}`
  const m = objectOf(v, what)
  idOf(m.id, what)
  textOf(m.name, `${what} name`, CHARS.name, true)
}

function checkCard(v: unknown, n: number) {
  const what = `Race day card ${n}`
  const c = objectOf(v, what)
  idOf(c.id, what)
  textOf(c.title, `${what} title`, CHARS.short, true)
  textOf(c.body, `${what} body`, CHARS.body)
}

function checkSurvey(v: unknown) {
  const what = 'Survey'
  const sv = objectOf(v, what)
  textOf(sv.title, `${what} title`, SURVEY.title)
  const responses = numberOf(sv.responses, `${what} responses`, 0, SURVEY.count)
  if (!Number.isInteger(responses)) fail(`${what} responses must be a whole number.`)
  textOf(sv.note, `${what} note`, SURVEY.note)
  const questions = listOf(sv.questions, `${what} questions`, SURVEY.questions)
  questions.forEach((q, i) => {
    const qWhat = `${what} question ${i + 1}`
    const qo = objectOf(q, qWhat)
    idOf(qo.id, qWhat)
    textOf(qo.question, `${qWhat} text`, SURVEY.question, true)
    const options = listOf(qo.options, `${qWhat} options`, SURVEY.options)
    options.forEach((o, j) => {
      const oWhat = `${qWhat}, option ${j + 1}`
      const oo = objectOf(o, oWhat)
      idOf(oo.id, oWhat)
      textOf(oo.label, `${oWhat} label`, SURVEY.label, true)
      const votes = numberOf(oo.votes, `${oWhat} votes`, 0, SURVEY.count)
      if (!Number.isInteger(votes)) fail(`${oWhat} votes must be a whole number.`)
    })
    uniqueIds(options.map((o) => String((o as Obj).id)), `${qWhat} options`)
  })
  uniqueIds(questions.map((q) => String((q as Obj).id)), `${what} questions`)
}

/** The survey as the page keeps it: trimmed text, whole numbers. Call it on a survey that passed checkSurvey. */
function cleanSurvey(sv: Survey): Survey {
  return {
    title: sv.title.trim(),
    responses: sv.responses,
    note: sv.note.trim(),
    questions: sv.questions.map((q) => ({
      id: q.id,
      question: q.question.trim(),
      options: q.options.map((o) => ({ id: o.id, label: o.label.trim(), votes: o.votes })),
    })),
  }
}

/**
 * Older stored content has no survey. Missing or invalid survey data reads as an empty survey,
 * so old pages load fine. Used by the Worker when it reads content and by the editor when it loads.
 */
export function surveyOf(v: unknown): Survey {
  if (v === undefined || v === null) return { ...EMPTY_SURVEY, questions: [] }
  try {
    checkSurvey(v)
    return cleanSurvey(v as Survey)
  } catch {
    return { ...EMPTY_SURVEY, questions: [] }
  }
}

function checkContent(x: unknown) {
  const c = objectOf(x, 'The content')

  textOf(c.season, 'Season', CHARS.short)
  textOf(c.bio, 'Bio', CHARS.long)

  const code = textOf(c.passcode, 'Team code', CHARS.code)
  if (code !== '' && code.length < MIN_CODE) fail(`The team code must be at least ${MIN_CODE} characters.`)

  textOf(c.notice, 'Notice', CHARS.long)
  boolOf(c.estimates, 'Estimates')
  // Older pages have no payEmail, and an old editor tab may still send howToPay. Both are accepted; howToPay is ignored.
  if (c.payEmail !== undefined) {
    if (typeof c.payEmail !== 'string' || !isPayEmail(c.payEmail.trim())) fail("The e-Transfer email doesn't look right.")
  }

  const events = listOf(c.events, 'Events', LIMITS.events)
  events.forEach((e, i) => checkEvent(e, i + 1))
  uniqueIds(events.map((e) => String((e as Obj).id)), 'Events')

  const groups = listOf(c.costs, 'Cost groups', LIMITS.groups)
  groups.forEach((g, i) => checkGroup(g, i + 1))
  uniqueIds(groups.map((g) => String((g as Obj).id)), 'Cost groups')

  const payments = listOf(c.payments, 'Payments', LIMITS.payments)
  payments.forEach((p, i) => checkPayment(p, i + 1))
  uniqueIds(payments.map((p) => String((p as Obj).id)), 'Payments')

  const members = listOf(c.members, 'Roster', LIMITS.members)
  members.forEach((m, i) => checkMember(m, i + 1))
  uniqueIds(members.map((m) => String((m as Obj).id)), 'Roster')
  const names = members.map((m) => String((m as Obj).name).trim().toLowerCase())
  if (new Set(names).size !== names.length) fail('Two people on the roster have the same name.')

  const cards = listOf(c.raceDay, 'Race day cards', LIMITS.cards)
  cards.forEach((card, i) => checkCard(card, i + 1))
  uniqueIds(cards.map((card) => String((card as Obj).id)), 'Race day cards')

  // Older files and older editors may have no survey. A missing survey is accepted and keeps what is stored.
  if (c.survey !== undefined) checkSurvey(c.survey)
}

/** Null when the content can be saved, otherwise a sentence that says what to fix. */
export function validateContent(x: unknown): string | null {
  try {
    checkContent(x)
    return null
  } catch (err) {
    if (err instanceof Problem) return err.message
    return 'These details could not be read.'
  }
}

/**
 * Keeps only the known fields, trims text, drops payment ids that aren't on the roster
 * and sorts events. Call it on content that has passed validateContent.
 */
export function cleanContent(x: ShipContent): ShipContent {
  const memberIds = new Set(x.members.map((m) => m.id))
  return {
    season: x.season.trim(),
    bio: x.bio.trim(),
    passcode: x.passcode.trim(),
    notice: x.notice.trim(),
    estimates: x.estimates,
    payEmail: String(x.payEmail ?? '').trim(),
    events: sortEvents(
      x.events.map((e) => ({
        id: e.id,
        type: e.type,
        title: e.title.trim(),
        date: e.date.trim(),
        start: e.start.trim(),
        end: e.end.trim(),
        place: e.place.trim(),
        notes: e.notes.trim(),
        confirmed: e.confirmed,
        cancelled: e.cancelled,
      })),
    ),
    costs: x.costs.map((g) => ({
      id: g.id,
      label: g.label.trim(),
      optional: g.optional,
      items: g.items.map((i) => ({ id: i.id, label: i.label.trim(), total: i.total, people: i.people })),
    })),
    payments: x.payments.map((p) => ({
      id: p.id,
      label: p.label.trim(),
      amount: p.amount,
      due: p.due.trim(),
      paid: p.paid.filter((id) => memberIds.has(id)),
    })),
    members: x.members.map((m) => ({ id: m.id, name: m.name.trim() })),
    raceDay: x.raceDay.map((c) => ({ id: c.id, title: c.title.trim(), body: c.body.trim() })),
    survey: surveyOf(x.survey),
  }
}

/**
 * An import replaces the page with the file, except for what the file leaves out. A file with no team code or
 * no e-Transfer email keeps the page's current ones. A file with no survey key keeps the current survey.
 * Returns the content to show and a line for each thing that was kept, so the import summary can say so.
 */
export function mergeImport(incoming: ShipContent, current: ShipContent): { content: ShipContent; notes: string[] } {
  const notes: string[] = []
  const content: ShipContent = { ...incoming }
  if (typeof incoming.passcode !== 'string' || incoming.passcode.trim() === '') {
    content.passcode = current.passcode
    notes.push('The file has no team code, so the page keeps its current code.')
  }
  if (typeof incoming.payEmail !== 'string' || incoming.payEmail.trim() === '') {
    content.payEmail = current.payEmail
    notes.push('The file has no e-Transfer email, so the page keeps its current one.')
  }
  if (incoming.survey === undefined) {
    content.survey = current.survey
    notes.push('The file has no survey, so the page keeps its current survey.')
  }
  return { content, notes }
}
