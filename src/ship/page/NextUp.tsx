import { countdownWords, dayLineFull, shortRegattaTitle } from '../lib'
import type { ShipEvent } from '../types'
import { useNow } from '../hooks'
import { PayEmail } from './PayEmail'

// The dark band on the team page. Phone: one row, with the countdown vertically centred on the right.
// Desktop: stacked in the side column, with the countdown large under the date and a rule above the regatta count.

export function NextUp({
  next,
  today,
  regatta,
  regattaIn,
  rosterSize = 0,
  payEmail = '',
  className = '',
}: {
  next: ShipEvent | undefined
  today: string
  regatta: ShipEvent | undefined
  regattaIn: number
  /** The roster size. When there is one, the line reads "4 of 22 in". */
  rosterSize?: number
  /** Set only when the next event is a deadline with a payment due that day. "" hides the copy row. */
  payEmail?: string
  className?: string
}) {
  // Refreshed each minute, so the hours count down.
  const now = useNow(60_000)
  const inLine = !regatta
    ? ''
    : regattaIn === 0
      ? `No one is in yet for ${shortRegattaTitle(regatta.title)}`
      : rosterSize > 0
        ? `${regattaIn} of ${rosterSize} in for ${shortRegattaTitle(regatta.title)}`
        : `${regattaIn} in for ${shortRegattaTitle(regatta.title)}`

  return (
    <section aria-label="Next up" className={`a-next on-dark px-[var(--g)] py-4 sm:px-[30px] sm:py-[30px] ${className}`}>
      {next ? (
        <>
          <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-start sm:justify-start">
            <div className="min-w-0 flex-1 sm:w-full">
              <p className="text-[22px] leading-tight font-bold sm:text-[24px] sm:whitespace-nowrap">{next.title}</p>
              <p className="text-[16px] sm:text-[18px]">{dayLineFull(next.date, next.start, next.end)}</p>
              {regatta ? <p className="mt-1 text-[15px] sm:hidden">{inLine}</p> : null}
            </div>
            <p className="display shrink-0 overflow-hidden text-[46px] whitespace-nowrap text-white sm:mt-4 sm:text-[104px]">
              <span key={countdownWords(next, today, now)} className="roll">
                {countdownWords(next, today, now)}
              </span>
            </p>
            {regatta ? (
              <p className="hidden sm:mt-4 sm:block sm:w-full sm:border-t-2 sm:border-white sm:pt-3 sm:text-[18px]">{inLine}</p>
            ) : null}
          </div>
          {payEmail ? (
            <div className="mt-4 border-t-2 border-white pt-4 sm:w-full">
              <PayEmail email={payEmail} dark />
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-[20px] font-bold">No dated events yet.</p>
      )}
    </section>
  )
}
