import { useState } from 'react'
import type { Member } from '../types'
import { btnSecondary, btnText, input } from '../styles'
import { Expand } from '../ui'

export const WHO_ID = 'who-picker'

// One slim row above the tab content. Its open state is lifted, so an answer tapped before a name is picked can open it.
export function WhoAreYou({
  members,
  meId,
  onPick,
  open,
  onOpenChange,
}: {
  members: Member[]
  meId: string | null
  onPick: (id: string | null) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [query, setQuery] = useState('')

  if (members.length === 0) {
    return (
      <section id={WHO_ID} className="a-who flex h-[52px] items-center border-b-2 border-line">
        <p className="text-[18px]">The roster hasn't been added yet.</p>
      </section>
    )
  }

  const me = members.find((m) => m.id === meId)
  const q = query.trim().toLowerCase()
  const matches = members.filter((m) => m.name.toLowerCase().includes(q))

  return (
    <section id={WHO_ID} aria-label="Who are you" className="a-who flex flex-col">
      <div className="flex h-[52px] items-center justify-between gap-3 border-b-2 border-line">
        <p className="text-[18px]">
          {me ? (
            <>
              You are <span className="font-bold">{me.name}</span>
            </>
          ) : (
            <span className="font-semibold">Who are you?</span>
          )}
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${WHO_ID}-list`}
          onClick={() => {
            onOpenChange(!open)
            setQuery('')
          }}
          className={btnText}
        >
          {open ? 'Close' : me ? 'Change' : 'Pick your name'}
        </button>
      </div>
      {open ? (
        <Expand id={`${WHO_ID}-list`}>
        <div className="flex flex-col gap-3 pt-4">
          <input
            type="search"
            aria-label="Search names"
            placeholder="Search names"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={input}
          />
          <ul className="grid gap-2 sm:grid-cols-3">
            {matches.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={m.id === meId}
                  onClick={() => {
                    onPick(m.id)
                    onOpenChange(false)
                    setQuery('')
                  }}
                  className={`${btnSecondary} h-full w-full justify-start py-1.5 text-left leading-tight ${m.id === meId ? 'bg-accent text-white' : ''}`}
                >
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
          {matches.length === 0 ? <p className="text-[17px]">No names match.</p> : null}
        </div>
        </Expand>
      ) : null}
    </section>
  )
}
