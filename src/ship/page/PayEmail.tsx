import { useEffect, useRef, useState } from 'react'
import { btnSecondary } from '../styles'

// The team's Interac e-Transfer address, selectable, with a Copy button. Used on the costs tab and in the Next up band.
// The button keeps one width so "Copied" doesn't move anything. When the clipboard is refused, the address is selected
// and a line says how to copy it by hand.

const COPY_BUTTON = 'w-[8.5rem] shrink-0'
const COPY_BUTTON_DARK =
  'inline-flex min-h-11 w-[8.5rem] shrink-0 items-center justify-center border-2 border-white px-4 text-[16px] font-semibold text-white transition hover:bg-white/10'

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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span
          ref={addressRef}
          className="min-w-0 max-w-full text-[19px] font-bold [overflow-wrap:anywhere]"
        >
          {email}
        </span>
        <button type="button" onClick={copy} className={dark ? COPY_BUTTON_DARK : `${btnSecondary} ${COPY_BUTTON}`}>
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p aria-live="polite" className="min-h-[1.5em] text-[16px]">
        {failed ? 'Press and hold the email to copy it.' : ''}
      </p>
    </div>
  )
}
