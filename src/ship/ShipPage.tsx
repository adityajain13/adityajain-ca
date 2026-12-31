import { useState } from 'react'
import { Course, type CourseRegatta } from './page/Course'
import { PublicPart } from './page/PublicPart'
import { TeamPart } from './page/TeamPart'
import { useCostCalc } from './page/costCalc'
import type { RowFocus } from './page/ScheduleTab'
import { todayKey } from './lib'
import { TextBody } from './ui'
import { useShip } from './useShip'
import { sortEvents } from './types'
import { BADGE_NAME, BADGE_SMALL, DRAGON } from './brand'

// The team page. The Shiptalkers look is scoped under .ship (ship.css). The bio is for the public view only.
export default function ShipPage() {
  const ship = useShip()
  const calc = useCostCalc(ship.team?.costs ?? [], ship.team?.rsvps ?? {})
  const [focus, setFocus] = useState<RowFocus | null>(null)
  const today = todayKey()

  // The course strip lists the upcoming regattas. The team view uses its own regatta list.
  const team = ship.team
  const courseRegattas: CourseRegatta[] = team
    ? sortEvents(team.events).filter((e) => e.type === 'regatta')
    : ship.regattas

  // A tap on a marker opens the schedule (team view) and points the row at it. The request clears after a moment.
  const jump = (id: string) => {
    if (team) ship.setTab('schedule')
    setFocus({ id, n: Date.now() })
    window.setTimeout(() => setFocus(null), 2000)
  }

  return (
    <div className="ship">
      <header className="bg-[#e60000] text-white">
        <div className="head-row mx-auto max-w-[1440px] px-[var(--g)]">
          <div className="head-main">
            <div className="head-top flex items-center justify-between gap-4 text-[18px] font-medium sm:text-[20px]">
              <span>{ship.season}</span>
              {ship.editor ? (
                <a href="/shiptalkers/edit" className="underline underline-offset-4">
                  Edit
                </a>
              ) : null}
            </div>
            {/* Desktop shows this name and dragon, signed in or out. Phones signed out show the big badge instead. */}
            <div className={`head-team${team ? '' : ' signed-out'}`}>
              <img src={BADGE_SMALL} alt="" width={64} height={64} className="head-badge" />
              <h1 className="display head-name">Shiptalkers</h1>
            </div>
            {team ? null : (
              <div className="head-hero-wrap">
                <img src={BADGE_NAME} alt="Shiptalkers" width={340} height={340} className="head-hero" />
              </div>
            )}
          </div>
          <img src={DRAGON} alt="" width={1400} height={868} loading="lazy" className="head-dragon" />
        </div>
      </header>

      <Course
        regattas={courseRegattas}
        season={ship.season}
        today={today}
        onMarker={jump}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-[var(--g)]">
        <div className={`split ${team ? 'split-team' : 'split-public'}`}>
          {team || !ship.bio ? null : (
            <TextBody
              text={ship.bio}
              className="a-bio max-w-[34ch] text-[19px] leading-[1.45] sm:max-w-[48ch] sm:text-[24px] sm:leading-[1.4]"
            />
          )}
          {team ? (
            <TeamPart
              team={team}
              calc={calc}
              editor={ship.editor}
              meId={ship.meId}
              tab={ship.tab}
              onTab={ship.setTab}
              onPickMe={ship.setMe}
              onAnswer={ship.answer}
              answerError={ship.answerError}
              onForget={ship.forget}
              focus={focus}
            />
          ) : (
            <PublicPart
              regattas={ship.regattas}
              codeError={ship.codeError}
              onUnlock={ship.unlock}
              focus={focus}
            />
          )}
        </div>
      </main>
    </div>
  )
}
