import { dayLineFull, daysUntil } from '../lib'
import type { ShipEvent } from '../types'
import { PayEmail } from './PayEmail'

// The dark band on the team page. Phone: one row, with the countdown vertically centred on the right.
// Desktop: stacked in the side column, with the countdown large under the date and a rule above the regatta count.

const countdownBig = (days: number): string => {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days} days`
}

export function NextUp({
  next,
  today,
  regatta,
  regattaIn,
  payEmail = '',
  className = '',
}: {
  next: ShipEvent | undefined
  today: string
  regatta: ShipEvent | undefined
  regattaIn: number
  /** Set only when the next event is a deadline with a payment due that day. "" hides the copy row. */
  payEmail?: string
  className?: string
}) {
  return (
    <section aria-label="Next up" className={`a-next on-dark px-[var(--g)] py-4 sm:px-[30px] sm:py-[30px] ${className}`}>
      {next ? (
        <>
          <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-start sm:justify-start">
            <div className="min-w-0 flex-1 sm:w-full">
              <p className="text-[22px] leading-tight font-bold sm:text-[24px] sm:whitespace-nowrap">{next.title}</p>
              <p className="text-[16px] sm:text-[18px]">{dayLineFull(next.date, next.start, next.end)}</p>
              {regatta ? (
                <p className="mt-1 text-[15px] sm:hidden">
                  {regattaIn > 0 ? `${regattaIn} in for ${regatta.title}` : `No one is in yet for ${regatta.title}`}
                </p>
              ) : null}
            </div>
            <p className="display shrink-0 text-[46px] whitespace-nowrap text-accent sm:mt-4 sm:text-[104px]">
              {countdownBig(daysUntil(next.date, today))}
            </p>
            {regatta ? (
              <p className="hidden sm:mt-4 sm:block sm:w-full sm:border-t-2 sm:border-accent sm:pt-3 sm:text-[18px]">
                {regattaIn > 0 ? `${regattaIn} in for ${regatta.title}` : `No one is in yet for ${regatta.title}`}
              </p>
            ) : null}
          </div>
          {payEmail ? (
            <div className="mt-4 border-t-2 border-accent pt-4 sm:w-full">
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
