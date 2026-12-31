import type { ShipContent } from '../types'
import { Field, Switch } from '../ui'
import { h2, input, textarea } from '../styles'
import { Transfer } from './Transfer'
import type { Edit } from './shared'

export function GeneralEditor({ draft, edit }: { draft: ShipContent; edit: Edit }) {
  // A brand-new page has nothing in it yet, so the import button comes first and is the obvious next step.
  const empty =
    draft.events.length === 0 &&
    draft.costs.length === 0 &&
    draft.payments.length === 0 &&
    draft.members.length === 0 &&
    draft.raceDay.length === 0
  const transfer = <Transfer draft={draft} onReplace={(next) => edit(() => next)} prominent={empty} />
  return (
    <div className="flex flex-col gap-10">
      <h2 className={h2}>General</h2>
      {empty ? transfer : null}
      <div className="flex flex-col gap-6">
        <Field label="Season" hint="Shown under the page title.">
          <input className={input} value={draft.season} onChange={(e) => edit((d) => ({ ...d, season: e.target.value }))} />
        </Field>
        <Field label="Bio" hint="Shown to everyone. Line breaks are kept.">
          <textarea
            className={textarea}
            rows={5}
            value={draft.bio}
            onChange={(e) => edit((d) => ({ ...d, bio: e.target.value }))}
          />
        </Field>
        <Field
          label="Team code"
          hint="At least 6 characters. Changing the code signs everyone out and changes the calendar link. Leave it empty to turn off team access."
        >
          <input
            className={input}
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            value={draft.passcode}
            onChange={(e) => edit((d) => ({ ...d, passcode: e.target.value }))}
          />
        </Field>
        <Field label="Notice" hint="Shown to the team in a box at the top of the page.">
          <textarea
            className={textarea}
            rows={3}
            value={draft.notice}
            onChange={(e) => edit((d) => ({ ...d, notice: e.target.value }))}
          />
        </Field>
        <Switch
          label="Costs are estimates"
          hint="Shows a banner on the costs tab."
          checked={draft.estimates}
          onChange={(v) => edit((d) => ({ ...d, estimates: v }))}
        />
        <Field label="e-Transfer email" hint="Shown on the costs tab with a Copy button.">
          <input
            className={input}
            type="text"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            value={draft.payEmail}
            onChange={(e) => edit((d) => ({ ...d, payEmail: e.target.value }))}
          />
        </Field>
      </div>
      {empty ? null : transfer}
    </div>
  )
}
