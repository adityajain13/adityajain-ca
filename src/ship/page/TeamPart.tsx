import { useState } from 'react'
import type { Answer, TeamView } from '../types'
import { sortEvents } from '../types'
import { ErrorLine, TabBar, TabPanel } from '../ui'
import { btnText } from '../styles'
import { isPast, nextDated, PAGE_TABS, formatStamp, todayKey, type PageTab } from '../lib'
import { WhoAreYou, WHO_ID } from './WhoAreYou'
import { ScheduleTab } from './ScheduleTab'
import { CostsTab } from './CostsTab'
import { TeamTab } from './TeamTab'
import { RaceDayTab } from './RaceDayTab'
import { NextUp } from './NextUp'
import { CostPanel } from './CostPanel'
import type { CostCalc } from './costCalc'

type Props = {
  team: TeamView
  calc: CostCalc
  editor: boolean
  meId: string | null
  tab: PageTab
  onTab: (tab: PageTab) => void
  onPickMe: (id: string | null) => void
  onAnswer: (key: string, memberId: string, answer: Answer | null) => Promise<void>
  answerError: string
  onForget: () => Promise<string>
}

// The team view. Its direct children sit in the page's .split container, which places them per breakpoint.
export function TeamPart({ team, calc, editor, meId, tab, onTab, onPickMe, onAnswer, answerError, onForget }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [forgetError, setForgetError] = useState('')
  const today = todayKey()
  const events = sortEvents(team.events)
  const next = nextDated(events, today)
  const regatta = events.find((e) => e.type === 'regatta' && !e.cancelled && !isPast(e, today))
  // The Next up band shows the e-Transfer address only when the next thing is a deadline with a payment due that day.
  const payNow =
    next?.type === 'deadline' && team.payEmail !== '' && team.payments.some((p) => p.due !== '' && p.due === next.date)
  const regattaIn = regatta ? Object.values(team.rsvps[regatta.id] ?? {}).filter((a) => a === 'in').length : 0
  const updated = formatStamp(team.updatedAt)

  // An answer tapped before a name is picked opens the picker, so nothing sits disabled.
  const needName = () => {
    setPickerOpen(true)
    document.getElementById(WHO_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const forget = async () => setForgetError(await onForget())

  // Phone shows the cost band at the end of Schedule. Desktop shows it in the side column, except on Costs.
  const costClass = tab === 'costs' ? 'hidden' : tab === 'schedule' ? '' : 'hidden lg:block'

  return (
    <>
      <div className="a-aside">
        <NextUp
          next={next}
          today={today}
          regatta={regatta}
          regattaIn={regattaIn}
          payEmail={payNow ? team.payEmail : ''}
          className={tab === 'costs' ? 'flex-1' : ''}
        />
        <CostPanel calc={calc} estimates={team.estimates} onOpenCosts={() => onTab('costs')} className={costClass} />
      </div>

      <div className="a-tabs">
        <TabBar
          id="team"
          label="Team sections"
          tabs={PAGE_TABS}
          value={tab}
          onChange={onTab}
          className="flex lg:gap-10 [&>button]:flex-1 lg:[&>button]:flex-none lg:[&>button]:px-0"
        />
      </div>

      <div className="a-main min-w-0">
        <WhoAreYou
          members={team.members}
          meId={meId}
          onPick={onPickMe}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
        />
        <div className="mt-6">
          {answerError ? <ErrorLine message={answerError} /> : null}
          <TabPanel id="team" tab={tab}>
            {tab === 'schedule' ? (
              <ScheduleTab
                events={events}
                rsvps={team.rsvps}
                members={team.members}
                meId={meId}
                calendar={team.calendar}
                today={today}
                notice={team.notice}
                onAnswer={onAnswer}
                onNeedName={needName}
              />
            ) : null}
            {tab === 'costs' ? (
              <CostsTab calc={calc} estimates={team.estimates} payments={team.payments} payEmail={team.payEmail} />
            ) : null}
            {tab === 'team' ? (
              <TeamTab
                members={team.members}
                rsvps={team.rsvps}
                events={events}
                meId={meId}
                onAnswer={onAnswer}
                onNeedName={needName}
              />
            ) : null}
            {tab === 'race' ? <RaceDayTab cards={team.raceDay} /> : null}
          </TabPanel>
        </div>
      </div>

      <footer className="a-foot flex flex-col gap-4 border-t-2 border-line py-6 text-[17px] sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          {updated ? <p>Updated {updated}</p> : null}
          <ErrorLine message={forgetError} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {editor ? (
            <a href="/shiptalkers/edit" className={btnText}>
              Edit
            </a>
          ) : null}
          <button type="button" onClick={forget} className={btnText}>
            Forget the code on this device
          </button>
        </div>
      </footer>
    </>
  )
}
