import { money } from '../types'
import { useCountTo } from '../hooks'
import { type CostCalc } from './costCalc'

// The red cost band. Phone shows it at the end of the Schedule tab and tapping it opens Costs.
// Desktop keeps it in the side column with the per-group rows.
export function CostPanel({
  calc,
  estimates,
  onOpenCosts,
  className = '',
}: {
  calc: CostCalc
  estimates: boolean
  onOpenCosts: () => void
  className?: string
}) {
  const total = useCountTo(calc.total)
  return (
    <section aria-label="Season cost" className={`a-cost bg-accent text-white ${className}`}>
      <button type="button" onClick={onOpenCosts} className="block w-full p-6 text-left sm:p-[30px] lg:cursor-default">
        <span className="block text-[18px] font-semibold">
          {estimates ? 'Season estimate per person' : 'Season cost per person'}
        </span>
        <span className="display mt-2 block text-[80px] tabular-nums sm:text-[104px]" aria-live="polite">
          {money(total)}
        </span>
      </button>
      <ul className="hidden px-6 pb-6 lg:block">
        {calc.rows
          .filter((r) => r.on)
          .map((r) => (
            <li key={r.g.id} className="flex items-center justify-between gap-4 border-t-2 border-white/40 py-3 text-[18px]">
              <span>{r.g.label}</span>
              <span className="font-bold tabular-nums">{money(r.amount)}</span>
            </li>
          ))}
      </ul>
    </section>
  )
}
