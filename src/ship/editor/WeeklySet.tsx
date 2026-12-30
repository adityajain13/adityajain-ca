import { useState, type FormEvent } from 'react'
import { EMPTY_CONTENT, type EventType, type ShipEvent } from '../types'
import { validateContent } from '../validate'
import { ErrorLine, Field, GroupField, Segmented, Switch } from '../ui'
import { btnPrimary, btnSecondary, btnText, dateInput, input } from '../styles'
import { EVENT_TYPE_OPTIONS, monthDay, weeklyDates, WEEKDAY_SHORT } from '../lib'
import { MAX_SET, newId, NOUNS } from './shared'

// Monday first. Sunday is 0, as in getUTCDay().
const WEEK = [1, 2, 3, 4, 5, 6, 0]

export function WeeklySet({ onAdd, onCancel }: { onAdd: (events: ShipEvent[]) => void; onCancel: () => void }) {
  const [type, setType] = useState<EventType>('practice')
  const [title, setTitle] = useState('')
  const [days, setDays] = useState<number[]>([])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [place, setPlace] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [skips, setSkips] = useState<string[]>([])
  const [error, setError] = useState('')

  const dates = weeklyDates(from, to, days, skips)
  const [singular, plural] = NOUNS[type]
  let preview: string
  if (!from || !to) preview = 'Pick the first and last dates.'
  else if (days.length === 0) preview = 'Pick at least one day.'
  else if (dates.length === 0) preview = 'No dates match these settings.'
  else if (dates.length > MAX_SET) preview = `That makes ${dates.length} events. Narrow the dates to ${MAX_SET} or fewer.`
  else {
    const shown = dates.slice(0, 4).map(monthDay).join(', ')
    const more = dates.length > 4 ? ', …' : ''
    preview = `Adds ${dates.length} ${dates.length === 1 ? singular : plural}: ${shown}${more}`
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Add a title.')
      return
    }
    if (dates.length === 0 || dates.length > MAX_SET) {
      setError(preview)
      return
    }
    const events: ShipEvent[] = dates.map((date) => ({
      id: newId(),
      type,
      title: title.trim(),
      date,
      start,
      end,
      place: place.trim(),
      notes: '',
      confirmed,
      cancelled: false,
    }))
    const problem = validateContent({ ...EMPTY_CONTENT, events })
    if (problem) {
      setError(problem)
      return
    }
    onAdd(events)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <h3 className="text-[18px] font-semibold">Add a weekly set</h3>
      <GroupField label="Type">
        <Segmented
          label="Set type"
          options={EVENT_TYPE_OPTIONS}
          value={type}
          onChange={(v) => {
            if (v) setType(v)
          }}
        />
      </GroupField>
      <Field label="Title">
        <input className={input} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <GroupField label="Days">
        <div className="flex flex-wrap gap-2">
          {WEEK.map((n) => {
            const on = days.includes(n)
            return (
              <button
                key={n}
                type="button"
                aria-pressed={on}
                onClick={() => setDays((list) => (on ? list.filter((x) => x !== n) : [...list, n]))}
                className={`min-h-11 min-w-14 border-2 px-3 text-[15px] transition ${
                  on ? 'border-accent bg-accent font-semibold text-[#04250f]' : 'border-2 border-line text-muted hover:text-fg'
                }`}
              >
                {WEEKDAY_SHORT[n]}
              </button>
            )
          })}
        </div>
      </GroupField>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="From">
          <input type="date" className={dateInput} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <input type="date" className={dateInput} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label="Start">
          <input type="time" className={dateInput} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End">
          <input type="time" className={dateInput} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      <Field label="Place">
        <input className={input} maxLength={160} value={place} onChange={(e) => setPlace(e.target.value)} />
      </Field>
      <Switch label="Confirmed" checked={confirmed} onChange={setConfirmed} />

      <GroupField label="Skip these dates">
        <div className="flex flex-col gap-2">
          {skips.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="date"
                aria-label={`Skip date ${i + 1}`}
                className={`${dateInput} flex-1`}
                value={s}
                onChange={(e) => {
                  const value = e.target.value
                  setSkips((list) => list.map((x, j) => (j === i ? value : x)))
                }}
              />
              <button type="button" className={btnText} onClick={() => setSkips((list) => list.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <div>
            <button type="button" className={btnSecondary} onClick={() => setSkips((list) => [...list, ''])}>
              Add a skip date
            </button>
          </div>
        </div>
      </GroupField>

      <p className="min-h-6 text-[15px] text-fg-soft" aria-live="polite">
        {preview}
      </p>
      <ErrorLine message={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary} disabled={dates.length === 0 || dates.length > MAX_SET}>
          Add
        </button>
        <button type="button" className={btnText} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
