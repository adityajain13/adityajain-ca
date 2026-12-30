import { useState } from 'react'
import type { ShipEvent } from '../types'
import { sortEvents } from '../types'
import { ConfirmDelete, DateBlock, Tag } from '../ui'
import { btnPrimary, btnSecondary, btnText, btnDanger, card } from '../styles'
import { eventTypeLabel, eventWhen, isMonthOnly, todayKey } from '../lib'
import { EventForm } from './EventForm'
import { WeeklySet } from './WeeklySet'
import { blankEvent, newId, type Edit } from './shared'

export function ScheduleEditor({ events, edit }: { events: ShipEvent[]; edit: Edit }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState<'event' | 'weekly' | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const sorted = sortEvents(events)

  const addEvents = (list: ShipEvent[]) => {
    edit((d) => ({ ...d, events: [...d.events, ...list] }))
    setAdding(null)
  }

  const replaceEvent = (next: ShipEvent) => {
    edit((d) => ({ ...d, events: d.events.map((e) => (e.id === next.id ? next : e)) }))
    setEditingId(null)
  }

  const remove = (id: string) => {
    edit((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) }))
    setConfirmingId(null)
  }

  const duplicate = (e: ShipEvent) => edit((d) => ({ ...d, events: [...d.events, { ...e, id: newId() }] }))

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-[24px] font-semibold tracking-tight">Schedule</h2>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={btnPrimary}
          onClick={() => {
            setAdding('event')
            setEditingId(null)
          }}
        >
          Add event
        </button>
        <button
          type="button"
          className={btnSecondary}
          onClick={() => {
            setAdding('weekly')
            setEditingId(null)
          }}
        >
          Add a weekly set
        </button>
      </div>

      {adding === 'event' ? (
        <section className={`${card} p-5 sm:p-6`} aria-label="New event">
          <EventForm
            initial={blankEvent(todayKey())}
            submitLabel="Add event"
            onSubmit={(e) => addEvents([e])}
            onCancel={() => setAdding(null)}
          />
        </section>
      ) : null}
      {adding === 'weekly' ? (
        <section className={`${card} p-5 sm:p-6`} aria-label="New weekly set">
          <WeeklySet onAdd={addEvents} onCancel={() => setAdding(null)} />
        </section>
      ) : null}

      {sorted.length === 0 ? <p className="text-muted">No events yet.</p> : null}
      <ul className="flex flex-col divide-y divide-line">
        {sorted.map((e) => (
          <li key={e.id} className="py-5">
            {editingId === e.id ? (
              <EventForm
                key={e.id}
                initial={e}
                submitLabel="Save event"
                onSubmit={replaceEvent}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <div className="flex gap-4">
                <DateBlock date={e.date} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`text-[17px] font-semibold ${e.cancelled ? 'text-muted line-through' : ''}`}>
                      {e.title || 'Untitled'}
                    </h3>
                    <Tag>{eventTypeLabel(e.type)}</Tag>
                    {e.cancelled ? <Tag>Cancelled</Tag> : e.confirmed ? <Tag>Confirmed</Tag> : e.type !== 'deadline' && !isMonthOnly(e.date) ? <Tag>Planned</Tag> : null}
                  </div>
                  <p className="text-[15px] text-muted">{eventWhen(e)}</p>
                  {e.place ? <p className="text-[15px] text-muted">{e.place}</p> : null}
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      className={btnText}
                      onClick={() => {
                        setEditingId(e.id)
                        setAdding(null)
                        setConfirmingId(null)
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" className={btnText} onClick={() => duplicate(e)}>
                      Duplicate
                    </button>
                    {confirmingId === e.id ? (
                      <ConfirmDelete onConfirm={() => remove(e.id)} onCancel={() => setConfirmingId(null)} />
                    ) : (
                      <button type="button" className={btnDanger} onClick={() => setConfirmingId(e.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
