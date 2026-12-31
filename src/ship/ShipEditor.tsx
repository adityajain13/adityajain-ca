import { BADGE_SMALL } from './brand'
import { useState } from 'react'
import { readInitialData } from './api'
import { useHashTab } from './hooks'
import { btnPrimary } from './styles'
import type { EditData } from './types'
import { TabBar, TabPanel } from './ui'
import { GeneralEditor } from './editor/General'
import { ScheduleEditor } from './editor/Schedule'
import { CostsEditor } from './editor/Costs'
import { PaymentsEditor } from './editor/Payments'
import { RosterEditor } from './editor/Roster'
import { RaceDayEditor } from './editor/RaceDay'
import { SurveyEditor } from './editor/Survey'
import { ConnectorEditor } from './editor/Connector'
import { SaveBar } from './editor/SaveBar'
import { useDoc } from './editor/useDoc'
import { EDIT_TABS, EDIT_TAB_IDS, type EditTab } from './editor/shared'

// Shell for the team editor. Its look comes from the .ship scope (ship.css).
export default function ShipEditor() {
  const [initial] = useState<EditData>(() => readInitialData<EditData>() ?? { state: 'signedOut' })

  if (initial.state === 'ready') {
    return <Editing key={initial.email} email={initial.email} doc={initial.doc} rsvps={initial.rsvps} />
  }

  return (
    <div className="ship">
      <header className="bg-[#e60000] text-white">
        <div className="mx-auto max-w-[960px] px-[18px] pt-10 pb-10 sm:px-8 sm:pt-14 sm:pb-14">
          <div className="flex items-center gap-4"><img src={BADGE_SMALL} alt="" width={36} height={36} className="h-9 w-9 shrink-0" /><h1 className="display text-[64px] sm:text-[96px]">Edit Shiptalkers</h1></div>
        </div>
      </header>
      <main className="mx-auto max-w-[960px] px-[18px] py-12 sm:px-8">
        {initial.state === 'denied' ? (
          <>
            <p className="text-[22px] font-semibold">That email isn't approved to edit.</p>
            <a href="/cdn-cgi/access/logout" className={`${btnPrimary} mt-8`}>
              Try a different email
            </a>
          </>
        ) : (
          <>
            <p className="text-[22px] font-semibold">Sign in with an approved email. You'll get a one-time code.</p>
            <a href="/shiptalkers/auth/login" className={`${btnPrimary} mt-8`}>
              Sign in
            </a>
          </>
        )}
      </main>
    </div>
  )
}

function Editing({ email, doc, rsvps }: Pick<Extract<EditData, { state: 'ready' }>, 'email' | 'doc' | 'rsvps'>) {
  const ed = useDoc(doc, rsvps)
  const [tab, setTab] = useHashTab<EditTab>(EDIT_TAB_IDS, 'general')

  const status =
    ed.saveState === 'saving'
      ? 'Saving'
      : ed.conflict
        ? 'Someone else saved changes first.'
        : ed.dirty
          ? 'Unsaved changes'
          : ed.saveState === 'saved'
            ? 'Saved'
            : 'No changes'

  return (
    <div className="ship">
      <header className="bg-[#e60000] text-white">
        <div className="mx-auto max-w-[960px] px-[18px] pt-6 pb-8 sm:px-8 sm:pt-8 sm:pb-10">
          <div className="flex items-center gap-4"><img src={BADGE_SMALL} alt="" width={36} height={36} className="h-9 w-9 shrink-0" /><h1 className="display text-[64px] sm:text-[96px]">Edit Shiptalkers</h1></div>
          <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[18px] font-medium">
            <span>Signed in as {email}</span>
            <a href="/shiptalkers" className="underline underline-offset-4">
              View page
            </a>
            <a href="/shiptalkers/auth/logout" className="underline underline-offset-4">
              Sign out
            </a>
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-[18px] sm:px-8">
        <TabBar
          id="edit"
          label="Edit sections"
          tabs={EDIT_TABS}
          value={tab}
          onChange={setTab}
          className="grid grid-cols-4 border-b-[3px] border-line sm:flex sm:overflow-x-auto [&>button]:flex-none [&>button]:px-2 sm:[&>button]:px-4"
        />

        <div className="py-10">
          <TabPanel id="edit" tab={tab} order={EDIT_TAB_IDS}>
            {tab === 'general' ? <GeneralEditor draft={ed.draft} edit={ed.edit} /> : null}
            {tab === 'schedule' ? <ScheduleEditor events={ed.draft.events} edit={ed.edit} /> : null}
            {tab === 'costs' ? <CostsEditor draft={ed.draft} edit={ed.edit} /> : null}
            {tab === 'payments' ? <PaymentsEditor draft={ed.draft} edit={ed.edit} /> : null}
            {tab === 'roster' ? <RosterEditor draft={ed.draft} edit={ed.edit} rsvps={ed.rsvps} /> : null}
            {tab === 'race' ? <RaceDayEditor draft={ed.draft} edit={ed.edit} /> : null}
            {tab === 'survey' ? <SurveyEditor draft={ed.draft} edit={ed.edit} /> : null}
            {tab === 'claude' ? (
              <ConnectorEditor dirty={ed.dirty} version={ed.doc.version} onRestored={ed.adopt} />
            ) : null}
          </TabPanel>
        </div>
      </main>

      <SaveBar
        status={status}
        error={ed.error}
        conflict={ed.conflict !== null}
        canSave={ed.dirty && ed.saveState !== 'saving'}
        onSave={ed.save}
        onLoadTheirs={ed.loadTheirs}
        onKeepMine={ed.keepMine}
      />
    </div>
  )
}
