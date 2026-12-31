import { Fragment, useEffect, useRef, useState } from 'react'
import { btnSecondary } from '../styles'

// The team's Interac e-Transfer address, selectable, with a Copy button. Used on the costs tab and in the Next up band.
// The button keeps one width so "Copied" doesn't move anything. When the clipboard is refused, the address is selected
// and a line says how to copy it by hand.

const COPY_BUTTON = 'shrink-0 gap-2 px-4'
const COPY_BUTTON_DARK =
  'btn-line on-ink inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border-2 border-white px-4 text-[16px] font-semibold text-white'

// The address stays on one line when it fits. It may break only after "@" or "." when it can't fit at all.
const breakable = (address: string) => {
  const parts = address.split(/(?<=[@.])/)
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 ? <wbr /> : null}
    </Fragment>
  ))
}

// A flat tick that appears beside "Copied".
function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <path d="M3 9.5l4 4L15 4.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function PayEmail({ email, dark = false }: { email: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  const addressRef = useRef<HTMLSpanElement>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const selectAddress = () => {
    const node = addressRef.current
    const selection = window.getSelection()
    if (!node || !selection) return
    const range = document.createRange()
    range.selectNodeContents(node)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error('No clipboard here')
      await navigator.clipboard.writeText(email)
      setFailed(false)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
      setFailed(true)
      selectAddress()
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className={dark ? 'text-[17px]' : 'text-[18px]'}>Send an Interac e-Transfer to</p>
      <div className="flex items-center gap-3 sm:flex-wrap sm:gap-x-4 sm:gap-y-3">
        <span
          ref={addressRef}
          className="min-w-0 flex-1 text-[clamp(14px,4.3vw,19px)] font-bold sm:flex-none"
        >
          {breakable(email)}
        </span>
        <button type="button" onClick={copy} className={dark ? COPY_BUTTON_DARK : `${btnSecondary} ${COPY_BUTTON}`}>
          {copied ? <CheckIcon /> : null}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p aria-live="polite" className="min-h-[1.5em] text-[16px]">
        {failed ? 'Press and hold the email to copy it.' : ''}
      </p>
    </div>
  )
}
