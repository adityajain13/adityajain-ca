// Connector addresses for the Shiptalkers page. An address carries a random key in its path. The
// key is shown once, when it is made. Only its SHA-256 (hex) is stored, so a stored record cannot
// be used to call the connector.

export const CONNECTOR_LIMIT = 10
export const LABEL_MAX = 60
const KEY_BYTES = 32

/** The shape of a key in a path: base64url text. Anything else is refused before any lookup. */
export const KEY_PATTERN = /^[A-Za-z0-9_-]{32,128}$/

const enc = new TextEncoder()

export function newConnectorKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function hashConnectorKey(key: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(key)))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** A trimmed label of 1 to 60 characters, or null. */
export function cleanLabel(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t.length >= 1 && t.length <= LABEL_MAX ? t : null
}
