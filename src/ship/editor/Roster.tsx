import { useState } from 'react'
import type { Member, Rsvps, ShipContent } from '../types'
import { SEASON_LAND } from '../types'
import { ConfirmDelete, ErrorLine, Field } from '../ui'
import { btnPrimary, btnDanger, input } from '../styles'
import { answerLabel, answerOf } from '../lib'
import { newId, type Edit } from './shared'

export function RosterEditor({ draft, edit, rsvps }: { draft: ShipContent; edit: Edit; rsvps: Rsvps }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const answered = draft.members.filter((m) => answerOf(rsvps, SEASON_LAND, m.id) !== null).length

  const add = () => {
    const known = new Set(draft.members.map((m) => m.name.trim().toLowerCase()))
    const fresh: Member[] = []
    for (const raw of text.split('\n')) {
      const name = raw.trim()
      const key = name.toLowerCase()
      if (!name || known.has(key)) continue
      known.add(key)
      fresh.push({ id: newId(), name })
    }
    if (fresh.length === 0) {
      setMessage(text.trim() ? 'Those names are already on the roster.' : 'Type at least one name.')
      return
    }
    edit((d) => ({ ...d, members: [...d.members, ...fresh] }))
    setText('')
    setMessage('')
  }

  const remove = (id: string) => {
    edit((d) => ({
      ...d,
      members: d.members.filter((m) => m.id !== id),
      payments: d.payments.map((p) => ({ ...p, paid: p.paid.filter((x) => x !== id) })),
    }))
    setConfirmingId(null)
  }

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Roster</h2>

      <div className="flex flex-col gap-3">
        <Field label="Add names, one per line">
          <textarea
            className={`${input} py-2.5 leading-relaxed`}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <div>
          <button type="button" className={btnPrimary} onClick={add}>
            Add
          </button>
        </div>
        <ErrorLine message={message} />
      </div>

      <p className="text-[15px] text-muted">
        {answered} of {draft.members.length} answered for land training this season.
      </p>

      <ul className="flex flex-col divide-y divide-line">
        {draft.members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-end gap-4 py-4">
            <Field label="Name" className="min-w-0 flex-1">
              <input
                className={input}
                maxLength={60}
                value={m.name}
                onChange={(e) =>
                  edit((d) => ({
                    ...d,
                    members: d.members.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)),
                  }))
                }
              />
            </Field>
            <span className="min-w-28 text-[15px] text-muted">
              {answerLabel(answerOf(rsvps, SEASON_LAND, m.id))}
            </span>
            {confirmingId === m.id ? (
              <ConfirmDelete onConfirm={() => remove(m.id)} onCancel={() => setConfirmingId(null)} />
            ) : (
              <button type="button" className={btnDanger} onClick={() => setConfirmingId(m.id)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
