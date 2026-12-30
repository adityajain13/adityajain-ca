import { useEffect, useState } from 'react'

function readHash<T extends string>(ids: readonly T[], fallback: T): T {
  const hash = window.location.hash.slice(1)
  return ids.find((id) => id === hash) ?? fallback
}

// The tab choice lives in the URL hash, so a tab survives a reload and can be linked to.
export function useHashTab<T extends string>(ids: readonly T[], fallback: T): [T, (tab: T) => void] {
  const [tab, setTab] = useState<T>(() => readHash(ids, fallback))

  useEffect(() => {
    const onHash = () => setTab(readHash(ids, fallback))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [ids, fallback])

  const choose = (next: T) => {
    setTab(next)
    window.history.replaceState(null, '', `#${next}`)
  }
  return [tab, choose]
}

const ME_KEY = 'ship-me'

function readMe(): string | null {
  try {
    return window.localStorage.getItem(ME_KEY)
  } catch {
    return null
  }
}

/** Which roster name is "me" on this device. Kept in local storage only. */
export function useMe(): [string | null, (id: string | null) => void] {
  const [me, setMe] = useState<string | null>(readMe)

  const choose = (id: string | null) => {
    setMe(id)
    try {
      if (id) window.localStorage.setItem(ME_KEY, id)
      else window.localStorage.removeItem(ME_KEY)
    } catch {
      // Storage can be blocked. The choice then lasts only for this visit.
    }
  }
  return [me, choose]
}
