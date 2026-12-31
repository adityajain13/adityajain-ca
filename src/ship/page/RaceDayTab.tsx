import type { InfoCard } from '../types'
import { TextBody } from '../ui'

// Race day cards: two to a row on desktop. Each gets a flat icon picked from words in its title.
type IconKind = 'bag' | 'clipboard' | 'clock' | 'parking' | 'people' | 'flag'

const ICON_RULES: { kind: IconKind; words: RegExp }[] = [
  { kind: 'parking', words: /park/i },
  { kind: 'bag', words: /bring|bag|pack|gear|kit/i },
  { kind: 'clipboard', words: /waiver|form|sign|regist|check|paper|wristband/i },
  { kind: 'clock', words: /arriv|time|when|early|start|warm|schedule/i },
  { kind: 'people', words: /friend|family|team|crew|people|volunteer|coach/i },
]

export const iconFor = (title: string): IconKind => ICON_RULES.find((r) => r.words.test(title))?.kind ?? 'flag'

// Flat marks on a 44px grid. Ink outlines, red fills, white for a single accent.
function Icon({ kind }: { kind: IconKind }) {
  const common = { className: 'icon', viewBox: '0 0 44 44', 'aria-hidden': true, focusable: false }
  switch (kind) {
    case 'bag':
      return (
        <svg {...common}>
          <path d="M14 15V12a8 8 0 0 1 16 0v3" fill="none" stroke="#140506" strokeWidth="3" />
          <rect x="7" y="15" width="30" height="24" fill="#d90000" stroke="#140506" strokeWidth="3" />
          <rect x="18" y="22" width="8" height="6" fill="#ffffff" />
        </svg>
      )
    case 'clipboard':
      return (
        <svg {...common}>
          <rect x="9" y="8" width="26" height="31" fill="#ffffff" stroke="#140506" strokeWidth="3" />
          <rect x="16" y="4" width="12" height="7" fill="#d90000" stroke="#140506" strokeWidth="3" />
          <path d="M15 22l4 4 8-9" fill="none" stroke="#d90000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 32h14" stroke="#140506" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="22" cy="22" r="16" fill="#ffffff" stroke="#140506" strokeWidth="3" />
          <path d="M22 12v11l7 5" fill="none" stroke="#d90000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'parking':
      return (
        <svg {...common}>
          <rect x="6" y="6" width="32" height="32" rx="4" fill="#d90000" stroke="#140506" strokeWidth="3" />
          <path d="M16 33V11h8.5a6.5 6.5 0 0 1 0 13H16" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
        </svg>
      )
    case 'people':
      return (
        <svg {...common}>
          <circle cx="15" cy="15" r="5" fill="#d90000" stroke="#140506" strokeWidth="2.5" />
          <circle cx="30" cy="15" r="5" fill="#ffffff" stroke="#140506" strokeWidth="2.5" />
          <path d="M6 37c0-7 4-11 9-11s9 4 9 11M21 37c0-7 4-11 9-11s9 4 9 11" fill="none" stroke="#140506" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )
    case 'flag':
      return (
        <svg {...common}>
          <path d="M10 6v32" stroke="#140506" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 8h22l-5 7 5 7H12Z" fill="#d90000" stroke="#140506" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      )
  }
}

export function RaceDayTab({ cards }: { cards: InfoCard[] }) {
  if (cards.length === 0) return <p className="text-[18px]">Nothing posted for race day yet.</p>
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {cards.map((c) => (
        <section key={c.id} aria-labelledby={`race-${c.id}`} className="flex gap-4 border-2 border-line p-5 sm:p-6">
          <Icon kind={iconFor(c.title)} />
          <div className="min-w-0">
            <h3 id={`race-${c.id}`} className="display text-[36px] sm:text-[40px]">
              {c.title}
            </h3>
            <TextBody text={c.body} className="mt-3 text-[18px]" />
          </div>
        </section>
      ))}
    </div>
  )
}
