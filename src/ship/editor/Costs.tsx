import { useState } from 'react'
import type { CostGroup, CostItem, ShipContent } from '../types'
import { groupShare, money, share } from '../types'
import { ConfirmDelete, Field, Switch } from '../ui'
import { btnDanger, btnSecondary, card, input } from '../styles'
import { blankGroup, blankItem, type Edit } from './shared'

const num = (v: string): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export function CostsEditor({ draft, edit }: { draft: ShipContent; edit: Edit }) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const patchGroup = (groupId: string, fn: (g: CostGroup) => CostGroup) =>
    edit((d) => ({ ...d, costs: d.costs.map((g) => (g.id === groupId ? fn(g) : g)) }))

  const patchItem = (groupId: string, itemId: string, patch: Partial<CostItem>) =>
    patchGroup(groupId, (g) => ({
      ...g,
      items: g.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    }))

  const total = draft.costs.reduce((sum, g) => sum + groupShare(g), 0)

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Costs</h2>
      <p className="text-[15px] text-muted">
        Per person, all groups: <span className="text-fg tabular-nums">{money(Math.round(total * 100) / 100)}</span>.
        Optional groups count in full here. Members can switch them off on the costs tab.
      </p>

      {draft.costs.map((g) => (
        <section key={g.id} className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Group name" className="min-w-0 flex-1">
              <input
                className={input}
                maxLength={160}
                value={g.label}
                onChange={(e) => patchGroup(g.id, (x) => ({ ...x, label: e.target.value }))}
              />
            </Field>
            {confirmingId === g.id ? (
              <ConfirmDelete
                onConfirm={() => edit((d) => ({ ...d, costs: d.costs.filter((x) => x.id !== g.id) }))}
                onCancel={() => setConfirmingId(null)}
              />
            ) : (
              <button type="button" className={btnDanger} onClick={() => setConfirmingId(g.id)}>
                Remove group
              </button>
            )}
          </div>
          <Switch
            label="Can be switched off"
            hint="Members can turn this group off on the costs tab."
            checked={g.optional}
            onChange={(v) => patchGroup(g.id, (x) => ({ ...x, optional: v }))}
          />

          <ul className="flex flex-col gap-4">
            {g.items.map((it) => (
              <li
                key={it.id}
                className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_9rem_7rem_auto] sm:items-end"
              >
                <Field label="Item">
                  <input
                    className={input}
                    maxLength={160}
                    value={it.label}
                    onChange={(e) => patchItem(g.id, it.id, { label: e.target.value })}
                  />
                </Field>
                <Field label="Team total ($)">
                  <input
                    className={input}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={0}
                    value={it.total}
                    onChange={(e) => patchItem(g.id, it.id, { total: num(e.target.value) })}
                  />
                </Field>
                <Field label="Split by">
                  <input
                    className={input}
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={1}
                    max={200}
                    value={it.people}
                    onChange={(e) => patchItem(g.id, it.id, { people: Math.round(num(e.target.value)) })}
                  />
                </Field>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-[15px] text-muted tabular-nums">{money(share(it))} each</span>
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={() => patchGroup(g.id, (x) => ({ ...x, items: x.items.filter((i) => i.id !== it.id) }))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button
              type="button"
              className={btnSecondary}
              onClick={() => patchGroup(g.id, (x) => ({ ...x, items: [...x.items, blankItem()] }))}
            >
              Add item
            </button>
            <span className="text-[15px] text-muted tabular-nums">Per person: {money(groupShare(g))}</span>
          </div>
        </section>
      ))}

      <div>
        <button type="button" className={btnSecondary} onClick={() => edit((d) => ({ ...d, costs: [...d.costs, blankGroup()] }))}>
          Add group
        </button>
      </div>
    </div>
  )
}
