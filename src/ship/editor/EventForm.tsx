import { useState, type FormEvent } from 'react'
import { EMPTY_CONTENT, type ShipEvent } from '../types'
import { validateContent } from '../validate'
import { ErrorLine, Field, GroupField, Segmented, Switch } from '../ui'
import { btnPrimary, btnText, dateInput, input, textarea } from '../styles'
import { EVENT_TYPE_OPTIONS, isMonthOnly } from '../lib'

// Form for one event. The date can be a full day or only a month.

export function EventForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ShipEvent
  submitLabel: string
  onSubmit: (event: ShipEvent) => void
  onCancel: () => void
}) {
  const [d, setD] = useState<ShipEvent>(initial)
  const [monthOnly, setMonthOnly] = useState(isMonthOnly(initial.date))
  const [error, setError] = useState('')

  const set = <K extends keyof ShipEvent>(key: K, value: ShipEvent[K]) =>
    setD((x) => ({ ...x, [key]: value }) as ShipEvent)

  const toggleMonthOnly = (v: boolean) => {
    setMonthOnly(v)
    setD((x) => ({
      ...x,
      date: v ? x.date.slice(0, 7) : x.date.length === 7 ? '' : x.date,
      start: v ? '' : x.start,
      end: v ? '' : x.end,
    }))
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const clean: ShipEvent = {
      ...d,
      title: d.title.trim(),
      place: d.place.trim(),
      notes: d.notes.trim(),
    }
    let problem: string | null
    if (!clean.title) problem = 'Add a title.'
    else if (!clean.date) problem = monthOnly ? 'Pick a month.' : 'Pick a date.'
    else problem = validateContent({ ...EMPTY_CONTENT, events: [clean] })
    if (problem) {
      setError(problem)
      return
    }
    onSubmit(clean)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <GroupField label="Type">
        <Segmented
          label="Event type"
          options={EVENT_TYPE_OPTIONS}
          value={d.type}
          onChange={(v) => {
            if (v) set('type', v)
          }}
        />
      </GroupField>
      <Field label="Title">
        <input className={input} maxLength={160} value={d.title} onChange={(e) => set('title', e.target.value)} />
      </Field>
      <Switch label="Only the month is known" checked={monthOnly} onChange={toggleMonthOnly} />
      {monthOnly ? (
        <Field label="Month">
          <input type="month" className={dateInput} value={d.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
      ) : (
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Date">
            <input type="date" className={dateInput} value={d.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label="Start">
            <input type="time" className={dateInput} value={d.start} onChange={(e) => set('start', e.target.value)} />
          </Field>
          <Field label="End">
            <input type="time" className={dateInput} value={d.end} onChange={(e) => set('end', e.target.value)} />
          </Field>
        </div>
      )}
      <Field label="Place">
        <input className={input} maxLength={160} value={d.place} onChange={(e) => set('place', e.target.value)} />
      </Field>
      <Field label="Notes">
        <textarea className={textarea} rows={3} value={d.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
      <Switch label="Confirmed" hint="Planned until confirmed." checked={d.confirmed} onChange={(v) => set('confirmed', v)} />
      <Switch label="Cancelled" checked={d.cancelled} onChange={(v) => set('cancelled', v)} />
      <ErrorLine message={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary}>
          {submitLabel}
        </button>
        <button type="button" className={btnText} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
