import { PublicPart } from './page/PublicPart'
import { TeamPart } from './page/TeamPart'
import { useCostCalc } from './page/costCalc'
import { TextBody } from './ui'
import { useShip } from './useShip'

// The team page. The Shiptalkers look is scoped under .ship (ship.css). The bio is for the public view only.
export default function ShipPage() {
  const ship = useShip()
  const calc = useCostCalc(ship.team?.costs ?? [], ship.team?.rsvps ?? {})

  return (
    <div className="ship">
      <header className="bg-accent text-[#04250f]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-[var(--g)] pt-5 text-[18px] font-medium sm:pt-7 sm:text-[20px]">
          <span>{ship.season}</span>
          <nav aria-label="Site links" className="flex gap-6">
            <a href="https://adityajain.ca" className="underline underline-offset-4">
              adityajain.ca
            </a>
            {ship.editor ? (
              <a href="/shiptalkers/edit" className="underline underline-offset-4">
                Edit
              </a>
            ) : null}
          </nav>
        </div>
        <div className="mx-auto max-w-[1440px] px-[var(--g)]">
          <h1 className="masthead display mt-4">Shiptalkers</h1>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-[var(--g)] pb-16">
        <div className={`split ${ship.team ? 'split-team' : 'split-public'}`}>
          {ship.team || !ship.bio ? null : (
            <TextBody
              text={ship.bio}
              className="a-bio max-w-[34ch] text-[19px] leading-[1.45] sm:max-w-[48ch] sm:text-[24px] sm:leading-[1.4]"
            />
          )}
          {ship.team ? (
            <TeamPart
              team={ship.team}
              calc={calc}
              editor={ship.editor}
              meId={ship.meId}
              tab={ship.tab}
              onTab={ship.setTab}
              onPickMe={ship.setMe}
              onAnswer={ship.answer}
              answerError={ship.answerError}
              onForget={ship.forget}
            />
          ) : (
            <PublicPart regattas={ship.regattas} codeError={ship.codeError} onUnlock={ship.unlock} />
          )}
        </div>
      </main>
    </div>
  )
}
