import { useState } from 'react'
import type { ShipContent } from '../types'
import { ConfirmDelete, Field } from '../ui'
import { btnDanger, btnSecondary, btnText, card, input, textarea } from '../styles'
import { blankCard, type Edit } from './shared'

export function RaceDayEditor({ draft, edit }: { draft: ShipContent; edit: Edit }) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const move = (index: number, dir: -1 | 1) =>
    edit((d) => {
      const next = [...d.raceDay]
      const j = index + dir
      const a = next[index]
      const b = next[j]
      if (!a || !b) return d
      next[index] = b
      next[j] = a
      return { ...d, raceDay: next }
    })

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Race day</h2>

      {draft.raceDay.map((c, i) => (
        <section key={c.id} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
          <Field label="Title" className="w-full">
            <input
              className={input}
              maxLength={160}
              value={c.title}
              onChange={(e) =>
                edit((d) => ({
                  ...d,
                  raceDay: d.raceDay.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)),
                }))
              }
            />
          </Field>
          <Field label="Text" hint="Line breaks are kept. Web addresses starting with https:// become links.">
            <textarea
              className={`${textarea} min-h-28`}
              rows={4}
              value={c.body}
              onChange={(e) =>
                edit((d) => ({
                  ...d,
                  raceDay: d.raceDay.map((x) => (x.id === c.id ? { ...x, body: e.target.value } : x)),
                }))
              }
            />
          </Field>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className={btnText} disabled={i === 0} onClick={() => move(i, -1)}>
              Move up
            </button>
            <button type="button" className={btnText} disabled={i === draft.raceDay.length - 1} onClick={() => move(i, 1)}>
              Move down
            </button>
            {confirmingId === c.id ? (
              <ConfirmDelete
                onConfirm={() => {
                  edit((d) => ({ ...d, raceDay: d.raceDay.filter((x) => x.id !== c.id) }))
                  setConfirmingId(null)
                }}
                onCancel={() => setConfirmingId(null)}
              />
            ) : (
              <button type="button" className={btnDanger} onClick={() => setConfirmingId(c.id)}>
                Remove
              </button>
            )}
          </div>
        </section>
      ))}

      <div>
        <button type="button" className={btnSecondary} onClick={() => edit((d) => ({ ...d, raceDay: [...d.raceDay, blankCard()] }))}>
          Add card
        </button>
      </div>
    </div>
  )
}
