import { useEffect, useRef, useState } from 'react'
import type { Answer, Member, Rsvps, ShipEvent } from '../types'
import { DateBlock, Expand, PlaceLink, Segmented, Tag, TextBody } from '../ui'
import { btnSecondary, btnText } from '../styles'
import { AnswerAll } from './AnswerAll'
import { ANSWER_OPTIONS, dayLine, FILTERS, isPast, matchesFilter, type FilterId } from '../lib'

type Props = {
  events: ShipEvent[]
  rsvps: Rsvps
  members: Member[]
  meId: string | null
  calendar: string
  today: string
  notice: string
  onAnswer: (key: string, memberId: string, answer: Answer | null) => Promise<void>
  onAnswerMany: (memberId: string, answers: Record<string, Answer | null>) => Promise<boolean>
  onNeedName: () => void
  /** Set when a timeline flag is tapped: scroll to that row and flash it. */
  focus: RowFocus | null
}

export type RowFocus = { id: string; n: number }

export function ScheduleTab({
  events,
  rsvps,
  members,
  meId,
  calendar,
  today,
  notice,
  onAnswer,
  onAnswerMany,
  onNeedName,
  focus,
}: Props) {
  const [filter, setFilter] = useState<FilterId>('all')
  const [showPast, setShowPast] = useState(false)

  useFocusRow(focus, filter, setFilter)

  // Only the filters that match an event in this list. Hidden when fewer than two would be real choices.
  const chips = FILTERS.filter((f) => f.value === 'all' || events.some((e) => matchesFilter(e.type, f.value)))
  const visible = events.filter((e) => matchesFilter(e.type, filter))
  const upcoming = visible.filter((e) => !isPast(e, today))
  const past = visible.filter((e) => isPast(e, today)).reverse()

  const webcal = `webcal://${window.location.host}${calendar}`
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`

  return (
    <div className="flex flex-col gap-5 sm:gap-10">
      {notice ? (
        <section aria-label="Notice" className="border-2 border-line p-5 sm:p-6">
          <TextBody text={notice} className="text-[16px] leading-[1.4] sm:text-[18px]" />
        </section>
      ) : null}

      {chips.length >= 3 ? (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {chips.map((f) => {
            const on = filter === f.value
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f.value)}
                className={`min-h-11 border-2 border-line px-4 text-[17px] font-semibold transition-colors ${
                  on ? 'bg-accent text-white' : 'btn-line text-fg'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      ) : null}

      {members.length > 0 ? (
        <AnswerAll events={upcoming} rsvps={rsvps} meId={meId} onAnswerMany={onAnswerMany} onNeedName={onNeedName} />
      ) : null}

      {upcoming.length === 0 && past.length === 0 ? <p className="text-[18px]">Nothing here yet.</p> : null}

      {upcoming.length > 0 ? (
        <ul aria-label="Upcoming" className="flex flex-col border-t-2 border-line">
          {upcoming.map((e) => (
            <EventRow
              key={e.id}
              event={e}
              answers={rsvps[e.id] ?? {}}
              members={members}
              meId={meId}
              onAnswer={onAnswer}
              onNeedName={onNeedName}
            />
          ))}
        </ul>
      ) : null}

      {past.length > 0 ? (
        <div className="flex flex-col gap-6">
          <button
            type="button"
            aria-expanded={showPast}
            aria-controls="past-events"
            onClick={() => setShowPast((v) => !v)}
            className={`${btnText} self-start`}
          >
            {showPast ? 'Hide past events' : `Show past events (${past.length})`}
          </button>
          {showPast ? (
            <Expand id="past-events">
              <ul aria-label="Past events" className="flex flex-col border-t-2 border-line">
                {past.map((e) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    answers={rsvps[e.id] ?? {}}
                    members={members}
                    meId={meId}
                    onAnswer={onAnswer}
                    onNeedName={onNeedName}
                  />
                ))}
              </ul>
            </Expand>
          ) : null}
        </div>
      ) : null}

      <section aria-labelledby="calendar-heading" className="flex flex-col gap-4">
        <h2 id="calendar-heading" className="text-[24px] font-bold">
          Add to your calendar
        </h2>
        <div className="flex flex-wrap gap-3">
          <a href={google} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
            Add to Google Calendar
          </a>
          <a href={webcal} className={btnSecondary}>
            Apple or Outlook
          </a>
        </div>
      </section>
    </div>
  )
}

function EventRow({
  event,
  answers,
  members,
  meId,
  onAnswer,
  onNeedName,
}: {
  event: ShipEvent
  answers: Record<string, Answer>
  members: Member[]
  meId: string | null
  onAnswer: (key: string, memberId: string, answer: Answer | null) => Promise<void>
  onNeedName: () => void
}) {
  const [showNames, setShowNames] = useState(false)
  const isRegatta = event.type === 'regatta'
  const canAnswer = event.type !== 'deadline' && !event.cancelled && members.length > 0
  const ins = members.filter((m) => answers[m.id] === 'in')
  const maybes = members.filter((m) => answers[m.id] === 'maybe')
  const mine = meId ? (answers[meId] ?? null) : null
  const count = ins.length + maybes.length
  // Only dated events that are not deadlines and not cancelled ask for confirmation.
  const showUnconfirmed = !event.confirmed && !event.cancelled && event.type !== 'deadline' && event.date.length === 10

  return (
    <li
      id={`row-${event.id}`}
      className={`row grid grid-cols-[104px_minmax(0,1fr)] items-start gap-x-3 gap-y-3 border-b-2 border-line py-4 sm:items-center sm:gap-x-6 sm:py-5 ${
        canAnswer ? 'sm:grid-cols-[150px_minmax(0,1fr)_240px]' : 'sm:grid-cols-[150px_minmax(0,1fr)]'
      }`}
    >
      <DateBlock date={event.date} variant={isRegatta ? 'regatta' : 'event'} />
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={`text-[24px] leading-tight font-bold sm:text-[26px] ${event.cancelled ? 'line-through' : ''}`}>
            {event.title}
          </h3>
          {event.cancelled ? <Tag>Cancelled</Tag> : null}
        </div>
        <p className="text-[17px] text-muted sm:text-[18px]">{dayLine(event.date, event.start, event.end)}</p>
        {event.place ? (
          <p className="text-[17px] sm:text-[18px]">
            <PlaceLink place={event.place} />
          </p>
        ) : null}
        {showUnconfirmed ? <p className="text-[17px] text-muted sm:text-[18px]">Not confirmed yet</p> : null}
        {event.notes ? <TextBody text={event.notes} className="max-w-[60ch] text-[15px] text-muted" /> : null}
      </div>

      {canAnswer ? (
        <div className="col-span-2 flex flex-col gap-2 sm:col-span-1">
          <Segmented<Answer>
            label={`Your answer for ${event.title}`}
            options={ANSWER_OPTIONS}
            value={mine}
            allowClear
            onChange={(v) => {
              if (meId) void onAnswer(event.id, meId, v)
              else onNeedName()
            }}
          />
          {count > 0 ? (
            <button type="button" aria-expanded={showNames} onClick={() => setShowNames((v) => !v)} className={`${btnText} self-start`}>
              {ins.length} in, {maybes.length} maybe
            </button>
          ) : null}
          {showNames ? (
            <Expand>
              <div className="flex flex-col gap-1 text-[17px]">
                <p>In: {ins.length ? ins.map((m) => m.name).join(', ') : 'No one yet'}</p>
                <p>Maybe: {maybes.length ? maybes.map((m) => m.name).join(', ') : 'No one yet'}</p>
              </div>
            </Expand>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

/**
 * Scrolls to the row a marker points at and flashes it. A filter that hides the row is reset first.
 * The flash is a class that comes off after its animation, so it never sticks.
 */
export function useFocusRow(focus: RowFocus | null, filter: FilterId, setFilter: (f: FilterId) => void) {
  const handled = useRef<RowFocus | null>(null)

  useEffect(() => {
    if (!focus || handled.current === focus) return
    if (filter !== 'all') {
      setFilter('all')
      return
    }
    handled.current = focus
    const el = document.getElementById(`row-${focus.id}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.remove('row-flash')
    void el.offsetWidth
    el.classList.add('row-flash')
    const timer = window.setTimeout(() => el.classList.remove('row-flash'), 1600)
    return () => {
      window.clearTimeout(timer)
      el.classList.remove('row-flash')
    }
  }, [focus, filter, setFilter])
}
