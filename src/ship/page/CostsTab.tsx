import { useState } from 'react'
import type { Payment } from '../types'
import { money, share } from '../types'
import { Expand, Stepper, Switch } from '../ui'
import { useCountTo } from '../hooks'
import { btnText, card, h3 } from '../styles'
import { lowerFirst, shortDate, ways } from '../lib'
import { STEP_MAX, STEP_MIN, type CostCalc, type CostRow } from './costCalc'
import { PayEmail } from './PayEmail'

type Props = {
  calc: CostCalc
  estimates: boolean
  payments: Omit<Payment, 'paid'>[]
  payEmail: string
}

export function CostsTab({ calc, estimates, payments, payEmail }: Props) {
  const total = useCountTo(calc.total)
  return (
    <div className="flex flex-col gap-12">
      {estimates ? (
        <div className="border-2 border-line bg-accent p-5 text-white">
          <p className="text-[18px] font-bold">These are estimates. Headcount, regattas and payment dates can still change.</p>
        </div>
      ) : null}

      <section aria-labelledby="total-heading" className="flex flex-col gap-6">
        <div>
          <h2 id="total-heading" className="text-[20px] font-semibold text-muted">
            Per person
          </h2>
          <p aria-live="polite" className="display mt-2 text-[84px] tabular-nums sm:text-[120px]">
            {money(total)}
          </p>
        </div>
        <StackedBar segments={calc.segments} />
      </section>

      <section aria-label="Cost groups" className="flex flex-col gap-5">
        {calc.rows.map((r) => (
          <GroupCard key={r.g.id} row={r} inCount={calc.inCount} calc={calc} />
        ))}
      </section>

      <section aria-labelledby="payments-heading" className="flex flex-col gap-4">
        <h3 id="payments-heading" className={h3}>
          Payments
        </h3>
        {payments.length === 0 ? (
          <p className="text-muted">No payments listed yet.</p>
        ) : (
          <ul className="flex flex-col border-t-2 border-line">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b-2 border-line py-4">
                <div className="flex flex-col">
                  <span className="text-[20px] font-bold">{p.label}</span>
                  <span className="text-[17px] text-muted">{p.due ? `Due ${shortDate(p.due)}` : 'No due date'}</span>
                </div>
                <span className="text-[20px] font-semibold tabular-nums">
                  {p.amount === null ? 'Amount to be decided' : money(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pay-heading" className="flex flex-col gap-4">
        <h3 id="pay-heading" className={h3}>
          How to pay
        </h3>
        {payEmail ? (
          <PayEmail email={payEmail} />
        ) : (
          <p className="text-[18px]">Send an Interac e-Transfer to the team email.</p>
        )}
      </section>
    </div>
  )
}

function StackedBar({ segments }: { segments: { id: string; label: string; amount: number; color: string }[] }) {
  const sum = segments.reduce((s, x) => s + x.amount, 0)
  return (
    <div className="flex flex-col gap-4">
      <div aria-hidden="true" className="flex h-7 w-full overflow-hidden border-2 border-line bg-surface">
        {sum > 0
          ? segments
              .filter((s) => s.amount > 0)
              .map((s) => (
                <div key={s.id} style={{ width: `${(s.amount / sum) * 100}%`, backgroundColor: s.color }} />
              ))
          : null}
      </div>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {segments.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 text-[17px]">
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="size-[18px] shrink-0 border-2 border-line" style={{ backgroundColor: s.color }} />
              <span className="min-w-0 break-words">{s.label}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{money(s.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function GroupCard({ row, inCount, calc }: { row: CostRow; inCount: number; calc: CostCalc }) {
  const [open, setOpen] = useState(false)
  const { g, on, forecast, people, amount } = row
  const count = people ?? forecast

  return (
    <section className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h4 className="text-[22px] font-bold">{g.label}</h4>
          {on ? (
            <p className="mt-1 flex items-baseline gap-2">
              <span className="display text-[56px] tabular-nums sm:text-[72px]">{money(amount)}</span>
              <span className="text-[17px] text-muted">per person</span>
            </p>
          ) : (
            <p className="mt-1 text-[17px] text-muted">Not included</p>
          )}
        </div>
        {g.optional ? (
          <div className="shrink-0">
            <Switch label="Included" ariaLabel={`Include ${g.label}`} checked={on} onChange={(v) => calc.setOn(g.id, v)} />
          </div>
        ) : null}
      </div>

      {g.optional && on ? (
        <div className="flex flex-col gap-3">
          <span className="text-[16px] font-medium">People doing {lowerFirst(g.label)}</span>
          <div className="flex flex-wrap items-center gap-3">
            <Stepper value={count} min={STEP_MIN} max={Math.max(STEP_MAX, forecast)} onChange={(n) => calc.setPeople(g.id, n)} />
            <button
              type="button"
              disabled={count === forecast}
              onClick={() => calc.setPeople(g.id, forecast)}
              className={btnText}
            >
              Reset
            </button>
          </div>
          {inCount > 0 ? <p className="text-[16px] text-muted">{inCount} said In to land training so far.</p> : null}
        </div>
      ) : null}

      <div>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={btnText}>
          {open ? 'Hide items' : `Show items (${g.items.length})`}
        </button>
      </div>
      {open ? (
        <Expand>
        <ul className="flex flex-col border-t-2 border-line">
          {g.items.map((it) => {
            const split = people ?? it.people
            return (
              <li key={it.id} className="flex flex-col gap-1 border-b-2 border-line py-3 text-[17px]">
                <span className="font-semibold">{it.label}</span>
                <span className="text-muted">
                  {money(it.total)} total, split {ways(split)}, {money(share(it, people))} each
                </span>
              </li>
            )
          })}
        </ul>
        </Expand>
      ) : null}
    </section>
  )
}
