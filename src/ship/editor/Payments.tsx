import { useState } from 'react'
import type { Payment, ShipContent } from '../types'
import { money } from '../types'
import { ConfirmDelete, Field, GroupField, Switch } from '../ui'
import { btnDanger, btnSecondary, card, dateInput, input } from '../styles'
import { blankPayment, type Edit } from './shared'

export function PaymentsEditor({ draft, edit }: { draft: ShipContent; edit: Edit }) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const members = draft.members

  const patchPayment = (id: string, fn: (p: Payment) => Payment) =>
    edit((d) => ({ ...d, payments: d.payments.map((p) => (p.id === id ? fn(p) : p)) }))

  const togglePaid = (p: Payment, memberId: string) =>
    patchPayment(p.id, (x) => ({
      ...x,
      paid: x.paid.includes(memberId) ? x.paid.filter((i) => i !== memberId) : [...x.paid, memberId],
    }))

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Payments</h2>
      <p className="text-[15px] text-muted">Only editors can see who has paid.</p>

      {draft.payments.map((p) => {
        const paidCount = p.paid.filter((id) => members.some((m) => m.id === id)).length
        return (
          <section key={p.id} className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-end gap-4">
              <Field label="Payment" className="w-full min-w-0 sm:flex-1">
                <input
                  className={input}
                  maxLength={160}
                  value={p.label}
                  onChange={(e) => patchPayment(p.id, (x) => ({ ...x, label: e.target.value }))}
                />
              </Field>
              <Field label="Due" className="w-full sm:w-auto">
                <input
                  type="date"
                  className={dateInput}
                  value={p.due}
                  onChange={(e) => patchPayment(p.id, (x) => ({ ...x, due: e.target.value }))}
                />
              </Field>
              {confirmingId === p.id ? (
                <ConfirmDelete
                  onConfirm={() => edit((d) => ({ ...d, payments: d.payments.filter((x) => x.id !== p.id) }))}
                  onCancel={() => setConfirmingId(null)}
                />
              ) : (
                <button type="button" className={btnDanger} onClick={() => setConfirmingId(p.id)}>
                  Remove
                </button>
              )}
            </div>

            <Switch
              label="Amount still to be decided"
              checked={p.amount === null}
              onChange={(v) => patchPayment(p.id, (x) => ({ ...x, amount: v ? null : 0 }))}
            />
            {p.amount !== null ? (
              <Field label="Amount ($)" hint={money(p.amount)} className="max-w-xs">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  className={input}
                  value={p.amount}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    patchPayment(p.id, (x) => ({ ...x, amount: Number.isFinite(n) ? n : 0 }))
                  }}
                />
              </Field>
            ) : null}

            <GroupField label={`Paid (${paidCount} of ${members.length} paid)`}>
              {members.length === 0 ? (
                <p className="text-[15px] text-muted">Add people on the Roster tab first.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const on = p.paid.includes(m.id)
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => togglePaid(p, m.id)}
                        className={`min-h-11 border px-3 text-[15px] transition ${
                          on ? 'border-accent bg-accent font-semibold text-[#04250f]' : 'border-2 border-line text-muted hover:text-fg'
                        }`}
                      >
                        {m.name}
                      </button>
                    )
                  })}
                </div>
              )}
            </GroupField>
          </section>
        )
      })}

      <div>
        <button type="button" className={btnSecondary} onClick={() => edit((d) => ({ ...d, payments: [...d.payments, blankPayment()] }))}>
          Add payment
        </button>
      </div>
    </div>
  )
}
