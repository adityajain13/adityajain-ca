import { useState } from 'react'
import type { Answer, Member, Rsvps, ShipEvent, Survey } from '../types'
import { SEASON_LAND } from '../types'
import { Expand, Segmented } from '../ui'
import { h3 } from '../styles'
import { ANSWER_OPTIONS, answerLabel, answerOf, dateText, nextRegattaOf, todayKey } from '../lib'
import { SurveyResults } from './SurveyResults'

type Props = {
  members: Member[]
  rsvps: Rsvps
  events: ShipEvent[]
  survey: Survey
  meId: string | null
  onAnswer: (key: string, memberId: string, answer: Answer | null) => Promise<void>
  onNeedName: () => void
}

/** Two letters from a name: "Alex Rivera" gives "AR". */
export const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : [parts[0] ?? '']
  return letters.map((p) => p.charAt(0).toUpperCase()).join('')
}

export function TeamTab({ members, rsvps, events, survey, meId, onAnswer, onNeedName }: Props) {
  const [pickedId, setPickedId] = useState<string | null>(null)
  const picked = members.find((m) => m.id === pickedId) ?? null
  const mine = meId ? answerOf(rsvps, SEASON_LAND, meId) : null
  const names = (a: Answer) => members.filter((m) => rsvps[SEASON_LAND]?.[m.id] === a)
  const regattas = events.filter((e) => e.type === 'regatta' && !e.cancelled)
  const next = nextRegattaOf(events, todayKey())
  const inNext = (id: string) => (next ? answerOf(rsvps, next.id, id) === 'in' : false)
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
        <div className="grid grid-cols-3 gap-3">
          {(['in', 'maybe', 'out'] as const).map((a) => (
            <div key={a} className="border-2 border-line px-4 py-3">
              <p className="display text-[64px] tabular-nums sm:text-[80px]">{names(a).length}</p>
              <p className="text-[16px] font-semibold">{answerLabel(a)}</p>
            </div>
          ))}
        </div>
        <ul className="flex flex-col gap-2 text-[17px]">
          {(['in', 'maybe', 'out'] as const).map((a) => {
            const list = names(a)
            return (
              <li key={a}>
                <span className="font-bold">{answerLabel(a)}:</span>{' '}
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
          <>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-muted" aria-label="Legend">
              <li className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block size-4 rounded-full bg-accent" />
                In for the next regatta
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block size-4 rounded-full border-2 border-line" />
                Not in yet
              </li>
            </ul>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {members.map((m) => {
                const selected = pickedId === m.id
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPickedId(selected ? null : m.id)}
                      className={`btn-line flex h-full w-full min-w-0 items-center gap-2 border-2 border-line px-2 sm:gap-3 sm:px-3 py-2.5 text-left text-[16px] sm:text-[17px] font-semibold text-fg transition-colors ${
                        selected ? 'bg-accent text-white' : ''
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`display flex size-9 shrink-0 items-center sm:size-11 justify-center rounded-full border-2 border-line text-[17px] sm:text-[20px] ${
                          inNext(m.id) ? 'bg-accent text-white' : 'text-fg'
                        }`}
                      >
                        {initialsOf(m.name)}
                      </span>
                      <span className="min-w-0 break-words leading-tight">{m.name}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        {picked ? (
          <Expand>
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
          </Expand>
        ) : null}
      </section>

      <SurveyResults survey={survey} />
    </div>
  )
}
