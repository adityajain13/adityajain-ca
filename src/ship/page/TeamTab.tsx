import { useState } from 'react'
import type { Answer, Member, Rsvps, ShipEvent } from '../types'
import { SEASON_LAND } from '../types'
import { Segmented } from '../ui'
import { btnSecondary, h3 } from '../styles'
import { ANSWER_OPTIONS, answerLabel, answerOf, dateText } from '../lib'

type Props = {
  members: Member[]
  rsvps: Rsvps
  events: ShipEvent[]
  meId: string | null
  onAnswer: (key: string, memberId: string, answer: Answer | null) => Promise<void>
  onNeedName: () => void
}

export function TeamTab({ members, rsvps, events, meId, onAnswer, onNeedName }: Props) {
  const [pickedId, setPickedId] = useState<string | null>(null)
  const picked = members.find((m) => m.id === pickedId) ?? null
  const mine = meId ? answerOf(rsvps, SEASON_LAND, meId) : null
  const names = (a: Answer) => members.filter((m) => rsvps[SEASON_LAND]?.[m.id] === a)
  const regattas = events.filter((e) => e.type === 'regatta' && !e.cancelled)

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="season-heading" className="flex flex-col gap-4">
        <h3 id="season-heading" className={h3}>
          Land training this season?
        </h3>
        <Segmented<Answer>
          label="Land training this season"
          options={ANSWER_OPTIONS}
          value={mine}
          allowClear
          onChange={(v) => {
            if (meId) void onAnswer(SEASON_LAND, meId, v)
            else onNeedName()
          }}
        />
        <ul className="flex flex-col gap-2 text-[18px]">
          {(['in', 'maybe', 'out'] as const).map((a) => {
            const list = names(a)
            return (
              <li key={a}>
                <span className="font-bold">
                  {answerLabel(a)} ({list.length}):
                </span>{' '}
                {list.length ? list.map((m) => m.name).join(', ') : 'No one yet'}
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="roster-heading" className="flex flex-col gap-4">
        <h3 id="roster-heading" className={h3}>
          Roster ({members.length})
        </h3>
        {members.length === 0 ? (
          <p className="text-[18px]">The roster hasn't been added yet.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-3">
            {members.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={pickedId === m.id}
                  onClick={() => setPickedId(pickedId === m.id ? null : m.id)}
                  className={`${btnSecondary} w-full justify-start ${pickedId === m.id ? 'bg-accent' : ''}`}
                >
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        {picked ? (
          <div className="border-2 border-line p-5">
            <h4 className="text-[22px] font-bold">Regattas for {picked.name}</h4>
            {regattas.length === 0 ? (
              <p className="mt-3 text-[18px]">No regattas listed yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {regattas.map((e) => (
                  <li key={e.id} className="flex flex-wrap justify-between gap-2 py-3 text-[18px]">
                    <span>
                      {e.title} <span className="text-muted">· {dateText(e.date)}</span>
                    </span>
                    <span className="font-semibold">{answerLabel(answerOf(rsvps, e.id, picked.id))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>
    </div>
  )
}
