import { useState, type FormEvent } from 'react'
import type { PublicView } from '../types'
import { DateBlock, ErrorLine, PlaceLink, Tag } from '../ui'
import { btnPrimary, h2, input } from '../styles'
import { dayLine, isMonthOnly } from '../lib'
import type { RowFocus } from './ScheduleTab'
import { useFocusFlash } from './focusFlash'

type Regatta = PublicView['regattas'][number]

// The part anyone can see: the regattas, and the team code panel beside them (flush right on desktop, full-bleed on phone).
export function PublicPart({
  regattas,
  codeError,
  onUnlock,
  focus,
}: {
  regattas: Regatta[]
  codeError: string
  onUnlock: (code: string) => Promise<void>
  focus: RowFocus | null
}) {
  useFocusFlash(focus)
  return (
    <>
      <section aria-labelledby="regattas-heading" className="a-main">
        <h2 id="regattas-heading" className={h2}>
          Regattas
        </h2>
        {regattas.length === 0 ? (
          <p className="mt-6 text-[18px]">No regattas listed yet.</p>
        ) : (
          <ul className="mt-6 flex flex-col border-t-2 border-line">
            {regattas.map((r) => {
              // Only dated, not cancelled regattas ask for confirmation.
              const showUnconfirmed = !r.confirmed && !r.cancelled && !isMonthOnly(r.date)
              return (
                <li
                  key={r.id}
                  id={`row-${r.id}`}
                  className="row grid grid-cols-[104px_minmax(0,1fr)] items-center gap-x-3 border-b-2 border-line py-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-x-6 sm:py-5"
                >
                  <DateBlock date={r.date} variant="regatta" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`text-[24px] leading-tight font-bold sm:text-[26px] ${r.cancelled ? 'line-through' : ''}`}>
                        {r.title}
                      </h3>
                      {r.cancelled ? <Tag>Cancelled</Tag> : null}
                    </div>
                    <p className="text-[17px] text-muted sm:text-[18px]">{dayLine(r.date)}</p>
                    {r.place ? (
                      <p className="text-[17px] sm:text-[18px]">
                        <PlaceLink place={r.place} />
                      </p>
                    ) : null}
                    {showUnconfirmed ? <p className="text-[17px] text-muted sm:text-[18px]">Not confirmed yet</p> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <CodeCard codeError={codeError} onUnlock={onUnlock} />
    </>
  )
}

function CodeCard({ codeError, onUnlock }: { codeError: string; onUnlock: (code: string) => Promise<void> }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [emptyError, setEmptyError] = useState('')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    if (!code.trim()) {
      setEmptyError('Enter the team code.')
      return
    }
    setEmptyError('')
    setBusy(true)
    await onUnlock(code)
    setBusy(false)
  }

  return (
    <section
      aria-labelledby="team-details-heading"
      className="a-code on-dark px-[var(--g)] py-8 sm:py-10 lg:py-12"
    >
      <h2 id="team-details-heading" className="text-[28px] leading-tight font-bold">
        Team details
      </h2>
      <p className="mt-3 text-[17px] sm:text-[18px]">
        Team members can enter the team code to see the schedule, costs and team information.
      </p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-[17px] font-semibold">Team code</span>
          <input
            className={input}
            type="text"
            value={code}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {/* Always red and readable. The empty-field message appears on submit. */}
        <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} aria-disabled={busy}>
          Open
        </button>
      </form>
      <ErrorLine message={emptyError || codeError} onDark className="mt-4" />
    </section>
  )
}
