import { useState } from 'react'
import type { Answer, Rsvps, ShipEvent } from '../types'
import { ANSWER_OPTIONS, answerOf } from '../lib'
import { btnText } from '../styles'
import { Expand, Segmented } from '../ui'

type Answers = Record<string, Answer | null>
type Series = { id: string; label: string; ids: string[] }

const WORDS: Record<Answer, string> = { in: 'in', maybe: 'maybe', out: 'out' }

/** Upcoming events that repeat: each kind of session by its title, and all the regattas together. */
function seriesOf(events: ShipEvent[]): Series[] {
  const out = new Map<string, Series>()
  for (const e of events) {
    if (e.type === 'deadline' || e.cancelled) continue
    const label = e.type === 'regatta' ? 'Regattas' : e.title.trim()
    const id = e.type === 'regatta' ? 'regatta' : `${e.type}:${label.toLowerCase()}`
    const row = out.get(id)
    if (row) row.ids.push(e.id)
    else out.set(id, { id, label, ids: [e.id] })
  }
  return [...out.values()].filter((s) => s.ids.length > 1)
}

/** One tap answers every date of a session. Single dates can still be changed in the list below. */
export function AnswerAll({
  events,
  rsvps,
  meId,
  onAnswerMany,
  onNeedName,
}: {
  events: ShipEvent[]
  rsvps: Rsvps
  meId: string | null
  onAnswerMany: (memberId: string, answers: Answers) => Promise<boolean>
  onNeedName: () => void
}) {
  const series = seriesOf(events)
  // Starts open for someone who has not answered anything yet, and stays as they leave it.
  const [open, setOpen] = useState(() => !meId || !events.some((e) => answerOf(rsvps, e.id, meId)))
  const [undo, setUndo] = useState<{ memberId: string; text: string; answers: Answers } | null>(null)

  if (series.length === 0) return null

  const setAll = async (s: Series, next: Answer | null) => {
    if (!meId) {
      onNeedName()
      return
    }
    const before: Answers = Object.fromEntries(s.ids.map((id) => [id, answerOf(rsvps, id, meId)]))
    setUndo(null)
    const saved = await onAnswerMany(meId, Object.fromEntries(s.ids.map((id) => [id, next])))
    if (!saved) return
    const text = next ? `${s.label}: ${WORDS[next]} for all ${s.ids.length}.` : `${s.label}: answers cleared.`
    setUndo({ memberId: meId, text, answers: before })
  }

  const undoLast = async () => {
    if (!undo) return
    if (await onAnswerMany(undo.memberId, undo.answers)) setUndo(null)
  }

  return (
    <section aria-labelledby="answer-all" className="border-2 border-line">
      <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-5 sm:pl-6">
        <h2 id="answer-all" className="text-[20px] font-bold sm:text-[22px]">
          Answer all at once
        </h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="answer-all-list"
          onClick={() => setOpen((v) => !v)}
          className={btnText}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {open ? (
        <Expand id="answer-all-list">
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">
            <p className="text-[16px] text-muted">Then change any single date in the list below.</p>
            <ul className="mt-3 flex flex-col gap-4">
              {series.map((s) => {
                const mine = s.ids.map((id) => (meId ? answerOf(rsvps, id, meId) : null))
                const same = mine.every((a) => a === mine[0]) ? mine[0] : null
                const ins = mine.filter((a) => a === 'in').length
                const answered = mine.some((a) => a !== null)
                return (
                  <li key={s.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_240px] sm:gap-6">
                    <p className="text-[18px] font-semibold">
                      {s.label}
                      <span className="ml-2 text-[16px] font-normal text-muted">
                        {answered && !same ? `in for ${ins} of ${s.ids.length}` : `${s.ids.length} dates`}
                      </span>
                    </p>
                    <Segmented<Answer>
                      label={`Your answer for every date: ${s.label}`}
                      options={ANSWER_OPTIONS}
                      value={same}
                      allowClear
                      onChange={(v) => void setAll(s, v)}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        </Expand>
      ) : null}
      <div aria-live="polite">
        {undo ? (
          <div className="flex items-center justify-between gap-3 border-t-2 border-line py-1 pr-2 pl-5 sm:pl-6">
            <p className="text-[16px]">{undo.text}</p>
            <button type="button" onClick={() => void undoLast()} className={btnText}>
              Undo
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
