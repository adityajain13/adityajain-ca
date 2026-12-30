import type { Answer, PageData, Rsvps, ShipContent, ShipDoc } from './types'

export type Ok<T> = { ok: true; data: T }
export type Failed = { ok: false; status: number; body: Record<string, unknown> | null }
export type Result<T> = Ok<T> | Failed

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

async function send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const parsed: unknown = await res.json().catch(() => null)
    if (res.ok) return { ok: true, data: parsed as T }
    return { ok: false, status: res.status, body: isRecord(parsed) ? parsed : null }
  } catch {
    return { ok: false, status: 0, body: null }
  }
}

export const unlockTeam = (code: string) => send<PageData>('POST', '/shiptalkers/api/unlock', { code })

export const lockTeam = () => send<unknown>('POST', '/shiptalkers/api/lock', {})

export const sendRsvp = (memberId: string, key: string, answer: Answer | null) =>
  send<Rsvps>('POST', '/shiptalkers/api/rsvp', { memberId, key, answer })

export const saveDoc = (baseVersion: number, content: ShipContent) =>
  send<{ doc: ShipDoc; rsvps: Rsvps }>('PUT', '/shiptalkers/api/doc', { baseVersion, content })

/** The data the Worker put into the page as JSON. Null when the page runs under plain Vite dev. */
export function readInitialData<T>(): T | null {
  const text = document.getElementById('ship-data')?.textContent ?? ''
  if (!text.trim()) return null
  try {
    return (JSON.parse(text) as T | null) ?? null
  } catch {
    return null
  }
}
