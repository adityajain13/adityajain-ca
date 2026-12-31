// The team page at adityajain.ca/shiptalkers and its editor at /shiptalkers/edit.
//
// All team data is one document in a Durable Object (ShipStore), so saves and answers are
// strongly consistent. Each page request reads it and injects the page's data into the HTML as
// JSON, so the page renders with no loading state.
//
// Access:
//   Public      the bio and the regatta list. Anyone can see them.
//   Team        a team code (checked by the Worker, compared as a hash) gives a year-long
//               signed cookie. Changing the code invalidates every cookie made before.
//   Editors     sign in through Cloudflare Access on /shiptalkers/auth/login only. Emails must be on
//               the SHIP_EDITORS list, and that list is checked on every request.
//
// Configuration is set outside the repo. The worker reads it from its environment.

import { EMPTY_DOC, SEASON_LAND, sortEvents, type Survey } from '../src/ship/types'
import type {
  Answer,
  ConnectorInfo,
  CostGroup,
  EditData,
  HistoryEntry,
  PageData,
  PublicView,
  Rsvps,
  ShipContent,
  ShipDoc,
  ShipEvent,
  TeamView,
} from '../src/ship/types'
import { cleanContent, surveyOf, validateContent } from '../src/ship/validate'
import { verifyAccessJwt } from './dates'
import { CONNECTOR_LIMIT, cleanLabel, hashConnectorKey, newConnectorKey } from './shipKeys'
import { handleShipMcp } from './shipMcp'

export interface ShipNamespace {
  idFromName(name: string): unknown
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> }
}

export interface ShipEnv {
  SHIP_STORE: ShipNamespace
  ASSETS: { fetch(request: Request): Promise<Response> }
  SHIP_EDITORS?: string
  DATES_SESSION_SECRET?: string
  ACCESS_TEAM?: string
  ACCESS_AUD?: string
  DEV_AUTH_EMAIL?: string
}

// ---- Constants ----

const ORIGIN = 'https://adityajain.ca'
const MAX_BODY_BYTES = 256 * 1024
const DAY_MS = 24 * 60 * 60 * 1000
const YEAR = 365 * 24 * 60 * 60
const EDIT_TTL = 30 * 24 * 60 * 60
const HOUR_MS = 60 * 60 * 1000
const HISTORY_KEEP = 20
const SUMMARY_MAX = 200
const DEFAULT_SUMMARY = 'Edited on the page'
const WINDOW_MS = 15 * 60 * 1000
const MAX_TRIES = 10
const CREW_COOKIE = '__Host-shipcrew'
const EDIT_COOKIE = '__Host-shipedit'
const MARKER = /(<script type="application\/json" id="ship-data">)null(<\/script>)/

export const MSG = {
  wrong: "That code isn't right.",
  tooMany: 'Too many tries. Wait 15 minutes and try again.',
  notSet: "The team code hasn't been set up yet.",
}

const SECURE_HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
const enc = new TextEncoder()

const ROUTES = new Map<string, readonly string[]>([
  ['/shiptalkers', ['GET']],
  ['/shiptalkers/edit', ['GET']],
  ['/shiptalkers/auth/login', ['GET']],
  ['/shiptalkers/auth/logout', ['GET']],
  ['/shiptalkers/calendar.ics', ['GET']],
  ['/shiptalkers/api/unlock', ['POST']],
  ['/shiptalkers/api/lock', ['POST']],
  ['/shiptalkers/api/rsvp', ['POST']],
  ['/shiptalkers/api/rsvp-many', ['POST']],
  ['/shiptalkers/api/doc', ['PUT']],
  ['/shiptalkers/api/connectors', ['GET', 'POST']],
  ['/shiptalkers/api/connectors/revoke', ['POST']],
  ['/shiptalkers/api/restore', ['POST']],
])

/** The key segment of a connector address, or null for any other path. */
const mcpKeyOf = (pathname: string): string | null => {
  const m = /^\/shiptalkers\/mcp\/([^/]*)$/.exec(pathname)
  return m ? (m[1] ?? '') : null
}

// ---- Durable Object: the one strongly consistent store ----

interface ShipStorage {
  get<T>(key: string): Promise<T | undefined>
  put<T>(key: string, value: T): Promise<void>
  delete(key: string): Promise<boolean>
}

type Obj = Record<string, unknown>
type Snapshot = { doc: ShipDoc; rsvps: Rsvps; codeVersion: number }
type Fails = { n: number; until: number }
/** A connector address as stored. `hash` is the SHA-256 of its key; the key itself is never stored. */
type Connector = { id: string; hash: string; label: string; createdAt: string; lastUsedAt: string | null }
/** An earlier version, kept so the editor can go back to it. The passcode is never kept here. */
type HistoryRecord = { doc: ShipDoc; rsvps: Rsvps; at: string; by: string; summary: string }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

export class ShipStore {
  private readonly storage: ShipStorage

  constructor(state: { storage: ShipStorage }) {
    this.storage = state.storage
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    try {
      if (request.method === 'GET') {
        if (url.pathname === '/state') return json(await this.snapshot())
        if (url.pathname === '/connectors') return json({ connectors: (await this.connectorList()).map(publicConnector) })
        if (url.pathname === '/history') return json({ history: await this.historyList() })
        return json({ error: 'Not found' }, 404)
      }
      if (request.method !== 'POST') return json({ error: 'Not found' }, 404)
      const body = await readStoreBody(request)
      switch (url.pathname) {
        case '/save':
          return await this.save(body)
        case '/restore':
          return await this.restore(body)
        case '/rsvp':
          return await this.rsvp(body)
        case '/rsvp-many':
          return await this.rsvpMany(body)
        case '/rsvp-bulk':
          return await this.rsvpBulk(body)
        case '/unlock':
          return await this.unlock(body)
        case '/connector-create':
          return await this.connectorCreate(body)
        case '/connector-revoke':
          return await this.connectorRevoke(body)
        case '/connector-check':
          return await this.connectorCheck(body)
        default:
          return json({ error: 'Not found' }, 404)
      }
    } catch {
      return json({ error: 'The team store could not be used.' }, 500)
    }
  }

  private async snapshot(): Promise<Snapshot> {
    const doc = withSurvey(withPayEmail((await this.storage.get<ShipDoc>('doc')) ?? EMPTY_DOC))
    const rsvps = (await this.storage.get<Rsvps>('rsvps')) ?? {}
    const codeVersion = (await this.storage.get<number>('codeVersion')) ?? 0
    return { doc, rsvps, codeVersion }
  }

  private async save(body: Obj): Promise<Response> {
    const baseVersion = body.baseVersion
    if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion)) {
      return json({ error: 'The version is missing.' }, 400)
    }
    const problem = validateContent(body.content)
    if (problem) return json({ error: problem }, 400)
    const summary = summaryOf(body.summary, DEFAULT_SUMMARY)
    if (summary === null) return json({ error: 'The summary is too long.' }, 400)

    const cur = await this.snapshot()
    if (baseVersion !== cur.doc.version) {
      return json({ error: 'Someone saved changes since you loaded the page.', current: cur.doc }, 409)
    }
    const content = cleanContent(keepSurvey(keepPayEmail(body.content as ShipContent, cur.doc.payEmail), cur.doc.survey))
    return this.commit(cur, content, cur.rsvps, actorOf(body.email), summary)
  }

  /** Goes back to an earlier version. The old content is saved as a new version, so this can be undone too. */
  private async restore(body: Obj): Promise<Response> {
    const version = body.version
    const baseVersion = body.baseVersion
    if (!isCount(version) || !isCount(baseVersion)) return json({ error: 'Pick a version to go back to.' }, 400)
    const summary = summaryOf(body.summary, `Went back to version ${version}`)
    if (summary === null) return json({ error: 'The summary is too long.' }, 400)

    const cur = await this.snapshot()
    if (baseVersion !== cur.doc.version) {
      return json({ error: 'Someone saved changes since you loaded the page.', current: cur.doc }, 409)
    }
    const old = await this.storage.get<HistoryRecord>(`history:${version}`)
    if (!old) return json({ error: 'That version is no longer kept.' }, 404)

    // The team code and the e-Transfer email stay as they are now. Changing them is never undone by going back.
    const content: ShipContent = {
      season: old.doc.season,
      bio: old.doc.bio,
      passcode: cur.doc.passcode,
      notice: old.doc.notice,
      estimates: old.doc.estimates,
      payEmail: cur.doc.payEmail,
      events: old.doc.events,
      costs: old.doc.costs,
      payments: old.doc.payments,
      members: old.doc.members,
      raceDay: old.doc.raceDay,
      // Older versions have no survey. Going back to one keeps the survey as it is now.
      survey: old.doc.survey === undefined ? cur.doc.survey : surveyOf(old.doc.survey),
    }
    const problem = validateContent(content)
    if (problem) return json({ error: problem }, 400)
    // Answers given since that version still count, for people and events that exist now.
    return this.commit(cur, cleanContent(content), overlayRsvps(old.rsvps, cur.rsvps, cur.doc), actorOf(body.email), summary)
  }

  /** Writes the new content as the next version and keeps the one it replaces in history. */
  private async commit(cur: Snapshot, content: ShipContent, rsvpsIn: Rsvps, by: string, summary: string): Promise<Response> {
    const at = new Date().toISOString()
    const doc: ShipDoc = { ...content, version: cur.doc.version + 1, updatedAt: at, updatedBy: by }
    const codeVersion = content.passcode !== cur.doc.passcode ? cur.codeVersion + 1 : cur.codeVersion
    const rsvps = pruneRsvps(rsvpsIn, doc)
    if (cur.doc.version > 0) {
      // The history entry holds the version being replaced; its summary is the change that replaces it.
      const record: HistoryRecord = { doc: withoutPasscode(cur.doc), rsvps: cur.rsvps, at, by, summary }
      await this.storage.put(`history:${cur.doc.version}`, record)
      await this.storage.delete(`history:${cur.doc.version - HISTORY_KEEP}`)
    }
    await this.storage.put('doc', doc)
    await this.storage.put('rsvps', rsvps)
    await this.storage.put('codeVersion', codeVersion)
    await this.storage.put('lastChange', { summary, by, at })
    return json({ doc, rsvps })
  }

  private async historyList(): Promise<HistoryEntry[]> {
    const current = (await this.storage.get<ShipDoc>('doc')) ?? EMPTY_DOC
    const out: HistoryEntry[] = []
    for (let v = current.version - 1; v >= 1 && out.length < HISTORY_KEEP; v--) {
      const rec = await this.storage.get<HistoryRecord>(`history:${v}`)
      if (rec) out.push({ version: v, at: rec.at, by: rec.by, summary: rec.summary })
    }
    return out
  }

  private async connectorList(): Promise<Connector[]> {
    return (await this.storage.get<Connector[]>('connectors')) ?? []
  }

  private async connectorCreate(body: Obj): Promise<Response> {
    const { id, hash, label, createdAt } = body
    if (typeof id !== 'string' || typeof hash !== 'string' || typeof label !== 'string' || typeof createdAt !== 'string') {
      return json({ error: 'The address could not be made.' }, 400)
    }
    const list = await this.connectorList()
    if (list.length >= CONNECTOR_LIMIT) {
      return json({ error: `${CONNECTOR_LIMIT} addresses already exist. Revoke one before making another.` }, 409)
    }
    await this.storage.put('connectors', [...list, { id, hash, label, createdAt, lastUsedAt: null }])
    return json({ id })
  }

  private async connectorRevoke(body: Obj): Promise<Response> {
    const id = body.id
    if (typeof id !== 'string') return json({ error: 'No such address.' }, 404)
    const list = await this.connectorList()
    const next = list.filter((c) => c.id !== id)
    if (next.length === list.length) return json({ error: 'No such address.' }, 404)
    await this.storage.put('connectors', next)
    return json({ ok: true })
  }

  /** Finds the address for a key hash. Compares every stored hash, so the time taken does not show which one matched. */
  private async connectorCheck(body: Obj): Promise<Response> {
    const hash = typeof body.hash === 'string' ? body.hash : ''
    const list = await this.connectorList()
    let found = -1
    list.forEach((c, i) => {
      if (sameText(c.hash, hash)) found = i
    })
    const match = found >= 0 ? list[found] : undefined
    if (!match) return json({ error: 'Unknown or revoked connector key' }, 401)

    const now = Date.now()
    const last = match.lastUsedAt ? Date.parse(match.lastUsedAt) : NaN
    if (!Number.isFinite(last) || now - last >= HOUR_MS) {
      const next = list.map((c, i) => (i === found ? { ...c, lastUsedAt: new Date(now).toISOString() } : c))
      await this.storage.put('connectors', next)
    }
    return json({ id: match.id, label: match.label })
  }

  /** Sets answers for several people on one event (or the land-training question) in one step. */
  private async rsvpBulk(body: Obj): Promise<Response> {
    const key = body.key
    const memberIds = body.memberIds
    const answer = body.answer
    if (typeof key !== 'string' || !Array.isArray(memberIds) || !memberIds.every((m) => typeof m === 'string')) {
      return json({ error: 'Pick people and an event.' }, 400)
    }
    if (answer !== null && answer !== 'in' && answer !== 'maybe' && answer !== 'out') {
      return json({ error: 'Pick in, maybe, out or clear.' }, 400)
    }
    const cur = await this.snapshot()
    const open =
      key === SEASON_LAND || cur.doc.events.some((e) => e.id === key && !e.cancelled && e.type !== 'deadline')
    if (!open) return json({ error: 'That event is not open for answers.' }, 404)
    const roster = new Set(cur.doc.members.map((m) => m.id))
    if (!(memberIds as string[]).every((id) => roster.has(id))) {
      return json({ error: 'Someone is no longer on the roster.' }, 409)
    }

    const rsvps: Rsvps = Object.fromEntries(Object.entries(cur.rsvps).map(([k, v]) => [k, { ...v }]))
    const bucket: Record<string, Answer> = { ...(rsvps[key] ?? {}) }
    for (const id of memberIds as string[]) {
      if (answer === null) delete bucket[id]
      else bucket[id] = answer as Answer
    }
    if (Object.keys(bucket).length) rsvps[key] = bucket
    else delete rsvps[key]
    await this.storage.put('rsvps', rsvps)
    return json(rsvps)
  }

  private async rsvp(body: Obj): Promise<Response> {
    const memberId = body.memberId
    const key = body.key
    const answer = body.answer
    if (typeof memberId !== 'string' || typeof key !== 'string') {
      return json({ error: 'Pick a name and an event.' }, 400)
    }
    if (answer !== null && answer !== 'in' && answer !== 'maybe' && answer !== 'out') {
      return json({ error: 'Pick in, maybe or out.' }, 400)
    }

    const cur = await this.snapshot()
    const isMember = cur.doc.members.some((m) => m.id === memberId)
    const open =
      key === SEASON_LAND || cur.doc.events.some((e) => e.id === key && !e.cancelled && e.type !== 'deadline')
    if (!isMember || !open) return json({ error: 'Not found' }, 404)

    const rsvps: Rsvps = Object.fromEntries(Object.entries(cur.rsvps).map(([k, v]) => [k, { ...v }]))
    const bucket: Record<string, Answer> = { ...(rsvps[key] ?? {}) }
    if (answer === null) delete bucket[memberId]
    else bucket[memberId] = answer as Answer
    if (Object.keys(bucket).length) rsvps[key] = bucket
    else delete rsvps[key]
    await this.storage.put('rsvps', rsvps)
    return json(rsvps)
  }

  /** Sets one person's answers for many events in one step. Events that have closed since are skipped. */
  private async rsvpMany(body: Obj): Promise<Response> {
    const memberId = body.memberId
    const answers = body.answers
    if (typeof memberId !== 'string' || typeof answers !== 'object' || answers === null || Array.isArray(answers)) {
      return json({ error: 'Pick a name and some events.' }, 400)
    }
    const list = Object.entries(answers as Obj)
    if (list.length === 0 || list.length > 300) return json({ error: 'Pick some events.' }, 400)
    if (!list.every(([, a]) => a === null || a === 'in' || a === 'maybe' || a === 'out')) {
      return json({ error: 'Pick in, maybe or out.' }, 400)
    }
    const cur = await this.snapshot()
    if (!cur.doc.members.some((m) => m.id === memberId)) return json({ error: 'Not found' }, 404)
    const open = new Set(cur.doc.events.filter((e) => !e.cancelled && e.type !== 'deadline').map((e) => e.id))
    const usable = list.filter(([key]) => open.has(key)) as [string, Answer | null][]
    if (usable.length === 0) return json({ error: 'Not found' }, 404)

    const rsvps: Rsvps = Object.fromEntries(Object.entries(cur.rsvps).map(([k, v]) => [k, { ...v }]))
    for (const [key, answer] of usable) {
      const bucket: Record<string, Answer> = { ...(rsvps[key] ?? {}) }
      if (answer === null) delete bucket[memberId]
      else bucket[memberId] = answer
      if (Object.keys(bucket).length) rsvps[key] = bucket
      else delete rsvps[key]
    }
    await this.storage.put('rsvps', rsvps)
    return json(rsvps)
  }

  private async unlock(body: Obj): Promise<Response> {
    const code = body.code
    const ip = body.ip
    if (typeof code !== 'string' || typeof ip !== 'string') return json({ error: 'Enter the team code.' }, 400)

    // Hash everything first, so the only awaits left between reading and writing the failure record are storage calls.
    const cur = await this.snapshot()
    const expected = cur.doc.passcode ? await digest(cur.doc.passcode) : null
    const given = await digest(code)

    const key = `fails:${ip}`
    const now = Date.now()
    const prior = await this.storage.get<Fails>(key)
    const windowOpen = prior !== undefined && prior.until > now
    const count = windowOpen && prior ? prior.n : 0
    const until = windowOpen && prior ? prior.until : now + WINDOW_MS

    if (count >= MAX_TRIES) return json({ error: MSG.tooMany }, 429)
    if (!expected) return json({ error: MSG.notSet }, 409)
    if (sameBytes(given, expected)) {
      await this.storage.delete(key)
      return json({ codeVersion: cur.codeVersion })
    }
    await this.storage.put<Fails>(key, { n: count + 1, until })
    return json({ error: MSG.wrong }, 401)
  }
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1

const publicConnector = (c: Connector): ConnectorInfo => ({
  id: c.id,
  label: c.label,
  createdAt: c.createdAt,
  lastUsedAt: c.lastUsedAt,
})

/** Null when the summary is too long. Blank or missing gives the default. */
function summaryOf(v: unknown, fallback: string): string | null {
  if (typeof v !== 'string' || !v.trim()) return fallback
  const t = v.trim()
  return t.length <= SUMMARY_MAX ? t : null
}

const actorOf = (v: unknown): string => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 100) : 'unknown')

const sameText = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Answers from the version being restored, with every current answer for people and events that still exist now laid over them. */
function overlayRsvps(old: Rsvps, current: Rsvps, now: ShipDoc): Rsvps {
  const events = new Set(now.events.map((e) => e.id))
  const members = new Set(now.members.map((m) => m.id))
  const out: Rsvps = Object.fromEntries(Object.entries(old).map(([k, v]) => [k, { ...v }]))
  for (const key of Object.keys(current)) {
    if (key !== SEASON_LAND && !events.has(key)) continue
    for (const [memberId, answer] of Object.entries(current[key] ?? {})) {
      if (!members.has(memberId)) continue
      out[key] = { ...(out[key] ?? {}), [memberId]: answer }
    }
  }
  return out
}

const withoutPasscode = (doc: ShipDoc): ShipDoc => ({ ...doc, passcode: '' })

/**
 * Pages saved before payEmail existed have no such field, and some still carry the old free-text howToPay.
 * Reads give the current shape: payEmail is "" until someone sets it, and howToPay is dropped.
 */
function withPayEmail(doc: ShipDoc): ShipDoc {
  const out: ShipDoc = { ...doc, payEmail: typeof doc.payEmail === 'string' ? doc.payEmail : '' }
  delete (out as Obj).howToPay
  return out
}

/** A save with no payEmail comes from a tab that was open before the field existed. It keeps the stored address. */
const keepPayEmail = (content: ShipContent, current: string): ShipContent =>
  content.payEmail === undefined ? { ...content, payEmail: current } : content

/** Reads give every page a survey. Stored pages from before surveys existed read as an empty one. */
const withSurvey = (doc: ShipDoc): ShipDoc => ({ ...doc, survey: surveyOf(doc.survey) })

/** A save with no survey keeps the stored survey, the same as payEmail. */
const keepSurvey = (content: ShipContent, current: Survey): ShipContent =>
  content.survey === undefined ? { ...content, survey: current } : content

async function readStoreBody(request: Request): Promise<Obj> {
  try {
    const v: unknown = await request.json()
    return isObj(v) ? v : {}
  } catch {
    return {}
  }
}

/** Keeps answers only for members and events that still exist. */
function pruneRsvps(rsvps: Rsvps, doc: ShipDoc): Rsvps {
  const events = new Set(doc.events.map((e) => e.id))
  const members = new Set(doc.members.map((m) => m.id))
  const out: Rsvps = {}
  for (const key of Object.keys(rsvps)) {
    if (key !== SEASON_LAND && !events.has(key)) continue
    const bucket: Record<string, Answer> = {}
    for (const [memberId, answer] of Object.entries(rsvps[key])) {
      if (members.has(memberId)) bucket[memberId] = answer
    }
    if (Object.keys(bucket).length) out[key] = bucket
  }
  return out
}

// ---- Crypto and cookies ----

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const b64urlToBytes = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const hmacKey = (secret: string) =>
  crypto.subtle.importKey('raw', enc.encode(`ship:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])

async function mac(secret: string, message: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(message)))
}

async function sealToken(secret: string, data: object): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify(data)))
  return `${payload}.${b64url(await mac(secret, payload))}`
}

async function openToken(token: string, secret: string): Promise<Obj | null> {
  try {
    const [payload, sig, extra] = token.split('.')
    if (!payload || !sig || extra !== undefined) return null
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), b64urlToBytes(sig), enc.encode(payload))
    if (!ok) return null
    const data: unknown = JSON.parse(new TextDecoder().decode(b64urlToBytes(payload)))
    if (!isObj(data) || typeof data.exp !== 'number' || data.exp < Math.floor(Date.now() / 1000)) return null
    return data
  } catch {
    return null
  }
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

/** Team codes are compared trimmed and lowercased. */
const digest = (code: string) => sha256(code.trim().toLowerCase())

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

/** The calendar feed's key: changes with the team code, so an old link stops working. */
async function calendarKey(secret: string, codeVersion: number): Promise<string> {
  return b64url(await mac(secret, `ics:${codeVersion}`)).slice(0, 32)
}

const shipSecret = (env: ShipEnv): string | null => {
  const s = env.DATES_SESSION_SECRET
  return s && s.length >= 32 ? s : null // fail closed if missing or too short
}

const editorSet = (env: ShipEnv) =>
  new Set(
    (env.SHIP_EDITORS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  )

const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1'

function readCookie(request: Request, name: string): string | undefined {
  return (request.headers.get('cookie') ?? '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

const setCookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`
const clearCookie = (name: string) => `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`

/** Returns the signed-in editor's email (lowercased), or null. */
async function editorEmail(request: Request, env: ShipEnv): Promise<string | null> {
  const secret = shipSecret(env)
  const raw = readCookie(request, EDIT_COOKIE)
  if (!secret || !raw) return null
  const session = await openToken(raw, secret)
  if (!session || session.k !== 'edit' || typeof session.email !== 'string') return null
  const email = session.email.toLowerCase()
  return editorSet(env).has(email) ? email : null
}

async function crewOk(request: Request, env: ShipEnv, codeVersion: number): Promise<boolean> {
  const secret = shipSecret(env)
  const raw = readCookie(request, CREW_COOKIE)
  if (!secret || !raw) return false
  const session = await openToken(raw, secret)
  return session !== null && session.k === 'crew' && session.v === codeVersion
}

// ---- Responses ----

function json(data: unknown, status = 200, cookies: string[] = []): Response {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', ...SECURE_HEADERS })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(JSON.stringify(data), { status, headers })
}

function redirect(location: string, cookies: string[] = [], status = 302): Response {
  const headers = new Headers({ location, ...SECURE_HEADERS })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(null, { status, headers })
}

const notFound = () => json({ error: 'Not found' }, 404)

/** Reads a POST or PUT body after the origin, content type and size checks. */
async function readWriteBody(request: Request, url: URL): Promise<{ body: Obj } | { res: Response }> {
  const origin = request.headers.get('origin')
  if (origin && origin !== ORIGIN && !isLocal(url)) return { res: json({ error: 'Bad origin' }, 403) }
  if (!(request.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
    return { res: json({ error: 'Expected JSON' }, 415) }
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return { res: json({ error: 'Too large' }, 413) }
  }
  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return { res: json({ error: 'Too large' }, 413) }
  try {
    const parsed: unknown = text ? JSON.parse(text) : {}
    return isObj(parsed) ? { body: parsed } : { res: json({ error: 'Expected an object' }, 400) }
  } catch {
    return { res: json({ error: 'Invalid JSON' }, 400) }
  }
}

// ---- Store access ----

async function callStore(env: ShipEnv, path: string, body?: unknown): Promise<{ status: number; data: unknown }> {
  const stub = env.SHIP_STORE.get(env.SHIP_STORE.idFromName('team'))
  const res = await stub.fetch(
    `https://store/${path}`,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
  )
  const data: unknown = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

/** The stored data, or null if the store can't be reached. */
async function snapshot(env: ShipEnv): Promise<Snapshot | null> {
  try {
    const r = await callStore(env, 'state')
    return r.status === 200 ? (r.data as Snapshot) : null
  } catch {
    return null
  }
}

const errorOf = (data: unknown) => (isObj(data) && typeof data.error === 'string' ? data.error : 'Something went wrong.')

// ---- What each person can see ----

const teamEvent = (e: ShipEvent): ShipEvent => ({
  id: e.id,
  type: e.type,
  title: e.title,
  date: e.date,
  start: e.start,
  end: e.end,
  place: e.place,
  notes: e.notes,
  confirmed: e.confirmed,
  cancelled: e.cancelled,
})

const teamGroup = (g: CostGroup): CostGroup => ({
  id: g.id,
  label: g.label,
  optional: g.optional,
  items: g.items.map((i) => ({ id: i.id, label: i.label, total: i.total, people: i.people })),
})

async function pageData(env: ShipEnv, snap: Snapshot | null, teamAccess: boolean, editor: boolean): Promise<PageData> {
  const doc = snap?.doc ?? EMPTY_DOC
  const publicView: PublicView = {
    season: doc.season,
    bio: doc.bio,
    regattas: sortEvents(doc.events.filter((e) => e.type === 'regatta')).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      place: e.place,
      confirmed: e.confirmed,
      cancelled: e.cancelled,
    })),
  }

  let team: TeamView | null = null
  const secret = shipSecret(env)
  if (snap && teamAccess && secret) {
    team = {
      updatedAt: doc.updatedAt,
      notice: doc.notice,
      estimates: doc.estimates,
      payEmail: doc.payEmail,
      events: doc.events.map(teamEvent),
      costs: doc.costs.map(teamGroup),
      members: doc.members.map((m) => ({ id: m.id, name: m.name })),
      raceDay: doc.raceDay.map((c) => ({ id: c.id, title: c.title, body: c.body })),
      survey: surveyOf(doc.survey),
      payments: doc.payments.map((p) => ({ id: p.id, label: p.label, amount: p.amount, due: p.due })),
      rsvps: snap.rsvps,
      calendar: `/shiptalkers/calendar.ics?key=${await calendarKey(secret, snap.codeVersion)}`,
    }
  }
  return { public: publicView, team, editor }
}

/** Puts the data into the built HTML where the empty data script is. */
async function withData(request: Request, env: ShipEnv, url: URL, asset: string, data: unknown): Promise<Response> {
  const res = await env.ASSETS.fetch(new Request(new URL(asset, url), request))
  if (!res.ok) return notFound()
  const page = await res.text()
  const payload = JSON.stringify(data).replace(/</g, '\\u003c')
  return new Response(
    page.replace(MARKER, (_match, open: string, close: string) => `${open}${payload}${close}`),
    { headers: { 'content-type': 'text/html; charset=utf-8', ...SECURE_HEADERS } },
  )
}

// ---- Routes ----

export async function handleShip(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  try {
    // A connector address. It is checked on its own, so the trailing-slash redirect below never touches it.
    const mcpKey = mcpKeyOf(url.pathname)
    if (mcpKey !== null) return handleShipMcp(request, (path, body) => callStore(env, path, body), mcpKey, url.origin)

    const path = url.pathname.replace(/\/+$/, '')
    const method = request.method

    if (method === 'GET' && path !== url.pathname) return redirect(path + url.search, [], 301)

    const want = ROUTES.get(path)
    if (!want) return notFound()
    if (!want.includes(method)) return json({ error: 'Method not allowed' }, 405, [])

    switch (path) {
      case '/shiptalkers':
        return await showPage(request, env, url)
      case '/shiptalkers/edit':
        return await showEditor(request, env, url)
      case '/shiptalkers/auth/login':
        return await login(request, env, url)
      case '/shiptalkers/auth/logout':
        return redirect(isLocal(url) ? '/shiptalkers' : '/cdn-cgi/access/logout', [clearCookie(EDIT_COOKIE)])
      case '/shiptalkers/calendar.ics':
        return await calendar(env, url)
      case '/shiptalkers/api/unlock':
        return await unlock(request, env, url)
      case '/shiptalkers/api/lock':
        return await lock(request, url)
      case '/shiptalkers/api/rsvp':
        return await rsvp(request, env, url)
      case '/shiptalkers/api/rsvp-many':
        return await rsvp(request, env, url, true)
      case '/shiptalkers/api/doc':
        return await saveDoc(request, env, url)
      case '/shiptalkers/api/connectors':
        return method === 'GET' ? await connectorList(request, env, url) : await connectorCreate(request, env, url)
      case '/shiptalkers/api/connectors/revoke':
        return await connectorRevoke(request, env, url)
      case '/shiptalkers/api/restore':
        return await restoreDoc(request, env, url)
      default:
        return notFound()
    }
  } catch {
    return json({ error: 'Something went wrong.' }, 500)
  }
}

async function showPage(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const snap = await snapshot(env)
  const email = await editorEmail(request, env)
  const teamAccess = snap !== null && (email !== null || (await crewOk(request, env, snap.codeVersion)))
  return withData(request, env, url, '/shiptalkers/', await pageData(env, snap, teamAccess, email !== null))
}

async function showEditor(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const email = await editorEmail(request, env)
  let data: EditData
  if (email) {
    const snap = await snapshot(env)
    if (!snap) return json({ error: 'The team store could not be used.' }, 503)
    data = { state: 'ready', email, doc: snap.doc, rsvps: snap.rsvps }
  } else {
    data = { state: url.searchParams.get('denied') === '1' ? 'denied' : 'signedOut' }
  }
  return withData(request, env, url, '/shiptalkers-edit/', data)
}

async function login(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  let email: string | null = null
  if (env.DEV_AUTH_EMAIL && isLocal(url)) {
    email = env.DEV_AUTH_EMAIL
  } else if (env.ACCESS_TEAM && env.ACCESS_AUD) {
    const token = request.headers.get('cf-access-jwt-assertion')
    if (token) email = await verifyAccessJwt(token, env.ACCESS_TEAM, env.ACCESS_AUD)
  }
  if (!email) return json({ error: 'Sign-in is not set up correctly.' }, 403)

  const address = email.toLowerCase()
  if (!editorSet(env).has(address)) return redirect('/shiptalkers/edit?denied=1', [clearCookie(EDIT_COOKIE)])

  const secret = shipSecret(env)
  if (!secret) return json({ error: 'Sign-in is not set up correctly.' }, 503)
  const token = await sealToken(secret, { k: 'edit', email: address, exp: Math.floor(Date.now() / 1000) + EDIT_TTL })
  return redirect('/shiptalkers/edit', [setCookie(EDIT_COOKIE, token, EDIT_TTL)])
}

async function calendar(env: ShipEnv, url: URL): Promise<Response> {
  const snap = await snapshot(env)
  const secret = shipSecret(env)
  if (!snap || !secret) return notFound()
  const given = await sha256(url.searchParams.get('key') ?? '')
  const expected = await sha256(await calendarKey(secret, snap.codeVersion))
  if (!sameBytes(given, expected)) return notFound()
  return new Response(icsFor(snap.doc), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="shiptalkers.ics"',
      'cache-control': 'private, max-age=900',
      'x-content-type-options': 'nosniff',
    },
  })
}

async function unlock(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const secret = shipSecret(env)
  if (!secret) return json({ error: 'Team sign-in is not set up correctly.' }, 503)
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const r = await callStore(env, 'unlock', { code: parsed.body.code, ip })
  if (r.status !== 200) {
    const res = json({ error: errorOf(r.data) }, r.status)
    if (r.status === 429) res.headers.set('retry-after', String(WINDOW_MS / 1000))
    return res
  }

  const snap = await snapshot(env)
  if (!snap) return json({ error: 'The team store could not be used.' }, 503)
  const cookie = await sealToken(secret, { k: 'crew', v: snap.codeVersion, exp: Math.floor(Date.now() / 1000) + YEAR })
  const email = await editorEmail(request, env)
  return json(await pageData(env, snap, true, email !== null), 200, [setCookie(CREW_COOKIE, cookie, YEAR)])
}

async function lock(request: Request, url: URL): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res
  return json({ ok: true }, 200, [clearCookie(CREW_COOKIE)])
}

async function rsvp(request: Request, env: ShipEnv, url: URL, many = false): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res

  const snap = await snapshot(env)
  if (!snap) return json({ error: 'The team store could not be used.' }, 503)
  const allowed = (await editorEmail(request, env)) !== null || (await crewOk(request, env, snap.codeVersion))
  if (!allowed) return json({ error: 'Enter the team code first.' }, 401)

  const { memberId, key, answer, answers } = parsed.body
  const r = many
    ? await callStore(env, 'rsvp-many', { memberId, answers })
    : await callStore(env, 'rsvp', { memberId, key, answer })
  if (r.status !== 200) return json({ error: errorOf(r.data) }, r.status)
  return json(r.data)
}

async function saveDoc(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res

  const email = await editorEmail(request, env)
  if (!email) return json({ error: 'Sign in as an editor first.' }, 401)

  const { baseVersion, content } = parsed.body
  if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0) {
    return json({ error: 'The version is missing.' }, 400)
  }
  const problem = validateContent(content)
  if (problem) return json({ error: problem }, 400)

  const r = await callStore(env, 'save', { baseVersion, content, email })
  if (r.status === 409) return json({ error: errorOf(r.data), current: isObj(r.data) ? r.data.current : null }, 409)
  if (r.status !== 200) return json({ error: errorOf(r.data) }, r.status)
  return json(r.data)
}

// ---- Claude connector addresses and history (editors only) ----

/** Origin check for requests with no body. Writes get the same check inside readWriteBody. */
function originOk(request: Request, url: URL): boolean {
  const origin = request.headers.get('origin')
  return !origin || origin === ORIGIN || isLocal(url)
}

async function connectorList(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  if (!originOk(request, url)) return json({ error: 'Bad origin' }, 403)
  if (!(await editorEmail(request, env))) return json({ error: 'Sign in as an editor first.' }, 401)
  const [list, hist] = await Promise.all([callStore(env, 'connectors'), callStore(env, 'history')])
  if (list.status !== 200 || hist.status !== 200) return json({ error: 'The team store could not be used.' }, 503)
  const connectors = isObj(list.data) && Array.isArray(list.data.connectors) ? list.data.connectors : []
  const history = isObj(hist.data) && Array.isArray(hist.data.history) ? (hist.data.history as HistoryEntry[]) : []
  return json({ connectors, history })
}

async function connectorCreate(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res
  if (!(await editorEmail(request, env))) return json({ error: 'Sign in as an editor first.' }, 401)

  const label = cleanLabel(parsed.body.label)
  if (!label) return json({ error: 'Give the address a label of 1 to 60 characters.' }, 400)

  // The key goes into the response once. Only its hash is sent to the store.
  const key = newConnectorKey()
  const id = crypto.randomUUID()
  const r = await callStore(env, 'connector-create', {
    id,
    label,
    hash: await hashConnectorKey(key),
    createdAt: new Date().toISOString(),
  })
  if (r.status !== 200) return json({ error: errorOf(r.data) }, r.status)
  return json({ id, url: `${url.origin}/shiptalkers/mcp/${key}` })
}

async function connectorRevoke(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res
  if (!(await editorEmail(request, env))) return json({ error: 'Sign in as an editor first.' }, 401)

  const id = parsed.body.id
  if (typeof id !== 'string' || !id) return json({ error: 'No such address.' }, 404)
  const r = await callStore(env, 'connector-revoke', { id })
  if (r.status !== 200) return json({ error: errorOf(r.data) }, r.status)
  return json({ ok: true })
}

async function restoreDoc(request: Request, env: ShipEnv, url: URL): Promise<Response> {
  const parsed = await readWriteBody(request, url)
  if ('res' in parsed) return parsed.res
  const email = await editorEmail(request, env)
  if (!email) return json({ error: 'Sign in as an editor first.' }, 401)

  const { version, baseVersion } = parsed.body
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return json({ error: 'Pick a version to go back to.' }, 400)
  }
  if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0) {
    return json({ error: 'The version is missing.' }, 400)
  }
  const r = await callStore(env, 'restore', { version, baseVersion, email })
  if (r.status === 409) return json({ error: errorOf(r.data), current: isObj(r.data) ? r.data.current : null }, 409)
  if (r.status !== 200) return json({ error: errorOf(r.data) }, r.status)
  return json(r.data)
}

// ---- Calendar feed (RFC 5545) ----

const esc = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')

/** Folds a line so no physical line is longer than 75 octets. Splits only between characters. */
function fold(line: string): string {
  let out = ''
  let len = 0
  for (const ch of line) {
    const size = enc.encode(ch).length
    if (len + size > 75) {
      out += '\r\n '
      len = 1
    }
    out += ch
    len += size
  }
  return out
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** Milliseconds for a date and clock time, read as a floating local time. */
function at(date: string, time = '00:00', extraMinutes = 0): number {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const t = new Date(0)
  t.setUTCFullYear(y, mo - 1, d)
  t.setUTCHours(h, mi, 0, 0)
  return t.getTime() + extraMinutes * 60_000
}

const dayStamp = (ms: number) => {
  const t = new Date(ms)
  return `${pad(t.getUTCFullYear(), 4)}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`
}

const localStamp = (ms: number) => {
  const t = new Date(ms)
  return `${dayStamp(ms)}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}`
}

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Toronto',
  'X-LIC-LOCATION:America/Toronto',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

function eventLines(e: ShipEvent, dtstamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${e.id}@adityajain.ca`, `DTSTAMP:${dtstamp}`]
  if (!e.start) {
    lines.push(`DTSTART;VALUE=DATE:${dayStamp(at(e.date))}`)
    lines.push(`DTEND;VALUE=DATE:${dayStamp(at(e.date, '00:00', 1440))}`)
  } else {
    const start = at(e.date, e.start)
    let end = e.end ? at(e.date, e.end) : start + 90 * 60_000
    if (e.end && end < start) end += DAY_MS // ends after midnight
    lines.push(`DTSTART;TZID=America/Toronto:${localStamp(start)}`)
    lines.push(`DTEND;TZID=America/Toronto:${localStamp(end)}`)
  }
  lines.push(`SUMMARY:${esc(`Shiptalkers: ${e.title}${e.confirmed ? '' : ' (tentative)'}`)}`)
  if (e.place) lines.push(`LOCATION:${esc(e.place)}`)
  if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`)
  if (!e.confirmed) lines.push('STATUS:TENTATIVE')
  lines.push('END:VEVENT')
  return lines
}

/** Dated, non-cancelled events only. Month-only events have no day to put in a calendar. */
export function icsFor(doc: ShipDoc): string {
  const parsed = Date.parse(doc.updatedAt ?? '')
  const dtstamp = `${localStamp(Number.isNaN(parsed) ? 0 : parsed)}Z`
  const dated = sortEvents(doc.events).filter((e) => e.date.length === 10 && !e.cancelled)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//adityajain.ca//Shiptalkers//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Shiptalkers',
    'X-WR-TIMEZONE:America/Toronto',
    ...VTIMEZONE,
    ...dated.flatMap((e) => eventLines(e, dtstamp)),
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}
