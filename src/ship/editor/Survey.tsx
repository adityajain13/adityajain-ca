import { useState } from 'react'
import type { ShipContent, Survey, SurveyOption, SurveyQuestion } from '../types'
import { SURVEY } from '../validate'
import { ConfirmDelete, Field } from '../ui'
import { btnDanger, btnSecondary, card, input, textarea } from '../styles'
import { newId, type Edit } from './shared'

// Survey results: totals only. No names are stored or shown. Shown to the team under the roster.
const num = (v: string): number => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n) : 0
}

const blankOption = (): SurveyOption => ({ id: newId(), label: 'New option', votes: 0 })
const blankQuestion = (): SurveyQuestion => ({ id: newId(), question: 'New question', options: [blankOption()] })

export function SurveyEditor({ draft, edit }: { draft: ShipContent; edit: Edit }) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const survey = draft.survey

  const patch = (fn: (s: Survey) => Survey) => edit((d) => ({ ...d, survey: fn(d.survey) }))

  const patchQuestion = (qid: string, fn: (q: SurveyQuestion) => SurveyQuestion) =>
    patch((s) => ({ ...s, questions: s.questions.map((q) => (q.id === qid ? fn(q) : q)) }))

  const patchOption = (qid: string, oid: string, change: Partial<SurveyOption>) =>
    patchQuestion(qid, (q) => ({
      ...q,
      options: q.options.map((o) => (o.id === oid ? { ...o, ...change } : o)),
    }))

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Survey</h2>
      <p className="text-[15px] text-muted">
        Totals only: how many people answered, and how many picked each option. Names are never stored. The team sees
        the results under the roster, and signed-out visitors never see them.
      </p>

      <section className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
        <Field label="Title">
          <input
            className={input}
            maxLength={SURVEY.title}
            value={survey.title}
            onChange={(e) => patch((s) => ({ ...s, title: e.target.value }))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr] sm:items-start">
          <Field label="Responses">
            <input
              className={input}
              type="number"
              inputMode="numeric"
              step={1}
              min={0}
              max={SURVEY.count}
              value={survey.responses}
              onChange={(e) => patch((s) => ({ ...s, responses: num(e.target.value) }))}
            />
          </Field>
          <Field label="Note" hint="Shown under the title. Line breaks are kept.">
            <textarea
              className={textarea}
              rows={3}
              maxLength={SURVEY.note}
              value={survey.note}
              onChange={(e) => patch((s) => ({ ...s, note: e.target.value }))}
            />
          </Field>
        </div>
      </section>

      {survey.questions.map((q, qi) => (
        <section key={q.id} className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-end gap-4">
            <Field label={`Question ${qi + 1}`} className="min-w-0 flex-1">
              <input
                className={input}
                maxLength={SURVEY.question}
                value={q.question}
                onChange={(e) => patchQuestion(q.id, (x) => ({ ...x, question: e.target.value }))}
              />
            </Field>
            {confirmingId === q.id ? (
              <ConfirmDelete
                onConfirm={() => {
                  patch((s) => ({ ...s, questions: s.questions.filter((x) => x.id !== q.id) }))
                  setConfirmingId(null)
                }}
                onCancel={() => setConfirmingId(null)}
              />
            ) : (
              <button type="button" className={btnDanger} onClick={() => setConfirmingId(q.id)}>
                Remove question
              </button>
            )}
          </div>

          <ul className="flex flex-col gap-4">
            {q.options.map((o) => (
              <li
                key={o.id}
                className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_9rem_auto] sm:items-end"
              >
                <Field label="Option">
                  <input
                    className={input}
                    maxLength={SURVEY.label}
                    value={o.label}
                    onChange={(e) => patchOption(q.id, o.id, { label: e.target.value })}
                  />
                </Field>
                <Field label="Votes">
                  <input
                    className={input}
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={0}
                    max={SURVEY.count}
                    value={o.votes}
                    onChange={(e) => patchOption(q.id, o.id, { votes: num(e.target.value) })}
                  />
                </Field>
                <div className="flex justify-end">
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={() => patchQuestion(q.id, (x) => ({ ...x, options: x.options.filter((i) => i.id !== o.id) }))}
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
              disabled={q.options.length >= SURVEY.options}
              onClick={() => patchQuestion(q.id, (x) => ({ ...x, options: [...x.options, blankOption()] }))}
            >
              Add option
            </button>
            <span className="text-[15px] text-muted">
              Up to {SURVEY.options} options.
            </span>
          </div>
        </section>
      ))}

      <div>
        <button
          type="button"
          className={btnSecondary}
          disabled={survey.questions.length >= SURVEY.questions}
          onClick={() => patch((s) => ({ ...s, questions: [...s.questions, blankQuestion()] }))}
        >
          Add question
        </button>
      </div>
    </div>
  )
}
