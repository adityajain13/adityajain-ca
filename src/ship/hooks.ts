import { useEffect, useRef, useState } from 'react'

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

/** True when the visitor asks for less motion. Read once per call, so a later change applies on the next render. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** The current time, refreshed every `ms` milliseconds. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

/**
 * A number that counts smoothly to `target` over `ms` milliseconds. Reduced motion jumps straight to it.
 * A new target part-way through a count starts from where the number is now.
 */
export function useCountTo(target: number, ms = 300): number {
  const [shown, setShown] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    if (prefersReducedMotion() || current.current === target) {
      current.current = target
      setShown(target)
      return
    }
    const from = current.current
    const start = performance.now()
    let frame = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      const eased = 1 - (1 - p) ** 3
      current.current = from + (target - from) * eased
      setShown(current.current)
      if (p < 1) frame = requestAnimationFrame(step)
      else current.current = target
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])

  return shown
}
