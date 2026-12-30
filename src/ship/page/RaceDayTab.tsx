import type { InfoCard } from '../types'
import { TextBody } from '../ui'
import { h3 } from '../styles'

export function RaceDayTab({ cards }: { cards: InfoCard[] }) {
  if (cards.length === 0) return <p className="text-[18px]">Nothing posted for race day yet.</p>
  return (
    <div className="flex flex-col gap-5">
      {cards.map((c) => (
        <section key={c.id} aria-labelledby={`race-${c.id}`} className="border-2 border-line p-5 sm:p-6">
          <h3 id={`race-${c.id}`} className={h3}>
            {c.title}
          </h3>
          <TextBody text={c.body} className="mt-3 text-[18px]" />
        </section>
      ))}
    </div>
  )
}
