import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { btnConfirm, btnIcon, btnText, hintText, labelText, tag } from './styles'
import { MONTHS, SHORT_MONTHS, mapsLink, parseKey } from './lib'

// Shared controls for the Shiptalkers pages. Buttons and switches are custom: no native selects or checkboxes.

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  allowClear = false,
  disabled = false,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T | null
  onChange: (next: T | null) => void
  /** Tapping the chosen option again clears it. */
  allowClear?: boolean
  disabled?: boolean
}) {
  const index = options.findIndex((o) => o.value === value)
  return (
    <div role="group" aria-label={label} className="relative grid grid-cols-3 border-2 border-line bg-surface">
      {/* The chosen fill slides between options. It sits under the buttons. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-accent transition-transform duration-[240ms] ease-out"
        style={{ transform: `translateX(${Math.max(index, 0) * 100}%)`, opacity: index >= 0 ? 1 : 0 }}
      />
      {options.map((o, i) => {
        const pressed = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onChange(pressed && allowClear ? null : o.value)}
            className={`relative z-10 min-h-12 px-3 text-[18px] transition-colors duration-200 disabled:opacity-40 ${i > 0 ? 'border-l-2 border-line' : ''} ${
              pressed ? 'font-bold text-white' : 'font-semibold text-fg hover:bg-[#fdf1f1]'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Switch({
  label,
  ariaLabel,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  label: string
  ariaLabel?: string
  hint?: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col">
        <span className="text-[16px] text-fg">{label}</span>
        {hint ? <span className={hintText}>{hint}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel ?? label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex min-h-11 min-w-16 shrink-0 items-center justify-center disabled:opacity-40"
      >
        <span
          aria-hidden="true"
          className={`relative block h-7 w-14 border-2 border-line transition-colors ${checked ? 'bg-accent' : 'bg-surface'}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 block size-5 bg-line transition-transform ${checked ? 'translate-x-7' : ''}`}
          />
        </span>
      </button>
    </div>
  )
}

/** A text-like input with its label. The input goes inside the children. */
export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className={labelText}>{label}</span>
      {children}
      {hint ? <span className={hintText}>{hint}</span> : null}
    </label>
  )
}

/** A group of controls (segmented buttons, chips) with a visible label. */
export function GroupField({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={labelText}>{label}</span>
      {children}
      {hint ? <span className={hintText}>{hint}</span> : null}
    </div>
  )
}

/**
 * Always takes up its line, so showing a message never shifts the page. Errors are bold ink text with a small
 * "!" in a filled ink circle. On a dark panel, pass onDark: white text with a white circle.
 */
export function ErrorLine({
  message,
  className = '',
  onDark = false,
}: {
  message: string
  className?: string
  onDark?: boolean
}) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={`flex min-h-6 items-center gap-2 text-[16px] font-bold ${onDark ? 'text-white' : 'text-fg'} ${className}`}
    >
      {message ? (
        <span
          aria-hidden="true"
          className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[13px] leading-none font-black ${
            onDark ? 'bg-white text-fg' : 'bg-fg text-white'
          }`}
        >
          !
        </span>
      ) : null}
      <span>{message}</span>
    </p>
  )
}

/** Opens its children with a grid row that grows from nothing. Mount it only while open. */
export function Expand({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div id={id} className="expand">
      <div>{children}</div>
    </div>
  )
}

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g

/** A short name for a link, so a long address never runs out of its box. */
function linkLabel(url: string): string {
  let host = ''
  let path = ''
  try {
    const u = new URL(url)
    host = u.hostname.replace(/^www\./, '')
    path = u.pathname
  } catch {
    return url
  }
  if (/smartwaiver\.com$/.test(host)) return 'Open the waiver'
  if (host === 'forms.gle' || (host === 'docs.google.com' && path.startsWith('/forms'))) return 'Open the form'
  if (/\.pdf$/i.test(path)) return `Open the PDF (${host})`
  return host
}

function linkify(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0
    // Keep trailing punctuation out of the link.
    const url = match[0].replace(/[.,;:!?)\]]+$/, '')
    out.push(text.slice(last, start))
    out.push(
      <a
        key={start}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        className="break-words font-semibold text-fg underline underline-offset-4 hover:text-muted"
      >
        {linkLabel(url)}
      </a>,
    )
    last = start + url.length
  }
  out.push(text.slice(last))
  return out
}

/** Text with line breaks kept and web addresses turned into links. Built as React nodes, never as HTML. */
export function TextBody({ text, className = '' }: { text: string; className?: string }) {
  return <div className={`leading-relaxed whitespace-pre-line ${className}`}>{linkify(text)}</div>
}

export function TabBar<T extends string>({
  id,
  label,
  tabs,
  value,
  onChange,
  className = '',
}: {
  id: string
  label: string
  tabs: readonly { id: T; label: string }[]
  value: T
  onChange: (tab: T) => void
  className?: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const [mark, setMark] = useState({ x: 0, w: 0 })

  // One underline slides between tabs. It is measured from the selected tab, and again when the bar resizes.
  useLayoutEffect(() => {
    const measure = () => {
      const index = tabs.findIndex((t) => t.id === value)
      const el = refs.current[index]
      if (el) setMark({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    const bar = refs.current[0]?.parentElement
    if (!bar || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [tabs, value])

  const move = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1
    let next = -1
    if (e.key === 'ArrowRight') next = index === last ? 0 : index + 1
    else if (e.key === 'ArrowLeft') next = index === 0 ? last : index - 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = last
    const target = tabs[next]
    if (!target) return
    e.preventDefault()
    onChange(target.id)
    refs.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className={`tabbar ${className}`}>
      {tabs.map((t, i) => {
        const selected = t.id === value
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            id={`${id}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${id}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => move(e, i)}
            className={`relative min-h-14 min-w-0 flex-1 px-2 text-[18px] transition-colors ${
              selected ? 'font-bold text-fg' : 'font-semibold text-muted'
            }`}
          >
            {t.label}
          </button>
        )
      })}
      <span
        aria-hidden="true"
        className="tab-ind"
        style={{ transform: `translateX(${mark.x}px)`, width: mark.w, opacity: mark.w > 0 ? 1 : 0 }}
      />
    </div>
  )
}

/**
 * The panel for the open tab. Its content slides in 8px by tab order: from the right when moving to a later tab.
 * `order` lists the tab ids in the order they sit on the bar.
 */
export function TabPanel({
  id,
  tab,
  order = [],
  children,
}: {
  id: string
  tab: string
  order?: readonly string[]
  children: ReactNode
}) {
  const [seen, setSeen] = useState({ tab, dir: 1 })
  if (seen.tab !== tab) {
    const from = order.indexOf(seen.tab)
    const to = order.indexOf(tab)
    setSeen({ tab, dir: from === -1 || to === -1 || to >= from ? 1 : -1 })
  }
  // The inner box is keyed by tab, so each change of tab plays the slide again.
  return (
    <div role="tabpanel" id={`${id}-panel-${tab}`} aria-labelledby={`${id}-tab-${tab}`} tabIndex={0} className="tab-wrap outline-none">
      <div key={tab} className="tab-panel" style={{ '--dir': seen.dir } as CSSProperties}>
        {children}
      </div>
    </div>
  )
}

/**
 * The date as a big display block. A regatta gets the large day over the month.
 * Other events get a smaller day. A month-only date shows the month alone.
 */
export function DateBlock({ date, variant = 'event' }: { date: string; variant?: 'regatta' | 'event' }) {
  const { m, d } = parseKey(date)
  const month = SHORT_MONTHS[m - 1]
  if (d === null) {
    return (
      <div aria-hidden="true" className="display big-date text-[64px] sm:text-[92px]">
        {month}
      </div>
    )
  }
  if (variant === 'regatta') {
    return (
      <div aria-hidden="true" className="display big-date">
        <div className="text-[108px] sm:text-[150px]">{d}</div>
        <div className="mt-2 text-[34px] sm:text-[44px]">{(MONTHS[m - 1] ?? '').length <= 6 ? MONTHS[m - 1] : month}</div>
      </div>
    )
  }
  return (
    <div aria-hidden="true" className="display big-date">
      <div className="text-[56px] sm:text-[72px]">{d}</div>
      <div className="mt-1 text-[24px] sm:text-[30px]">{month}</div>
    </div>
  )
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className={tag}>{children}</span>
}

export function PlaceLink({ place, className = '' }: { place: string; className?: string }) {
  if (!place) return null
  return (
    <a
      href={mapsLink(place)}
      target="_blank"
      rel="noopener noreferrer"
      className={`place-link text-[17px] text-fg underline underline-offset-4 transition-colors hover:text-[#c70000] ${className}`}
    >
      {place}
    </a>
  )
}

export function ConfirmDelete({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <span className="flex flex-wrap items-center gap-1 text-[16px] text-fg">
      Delete?
      <button type="button" className={btnConfirm} onClick={onConfirm}>
        Yes
      </button>
      <button type="button" className={btnText} onClick={onCancel}>
        No
      </button>
    </span>
  )
}

export function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number
  min: number
  max: number
  onChange: (next: number) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Remove one person"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={btnIcon}
      >
        −
      </button>
      <span aria-live="polite" className="min-w-12 text-center text-[24px] font-bold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        aria-label="Add one person"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={btnIcon}
      >
        +
      </button>
    </div>
  )
}
