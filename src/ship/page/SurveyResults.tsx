import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Survey, SurveyOption } from '../types'
import { h3 } from '../styles'
import { prefersReducedMotion } from '../hooks'

// Survey results under the Team roster. Totals only, never names. Each bar grows once, the first time it is seen.
// With reduced motion the bars are drawn at full length straight away. The whole section is hidden with no questions.
export function SurveyResults({ survey }: { survey: Survey }) {
  if (survey.questions.length === 0) return null
  const count = survey.responses === 1 ? '1 response' : `${survey.responses} responses`
  return (
    <section aria-labelledby="survey-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h3 id="survey-heading" className={h3}>
          {survey.title || 'Survey results'}
        </h3>
        <p className="text-[18px] font-semibold tabular-nums">{count}</p>
        {survey.note ? <p className="text-[17px] whitespace-pre-line">{survey.note}</p> : null}
      </div>
      {survey.questions.map((q) => {
        // More votes than people means people could pick several. Those questions get a ranked list instead of bars.
        const multi = q.options.reduce((sum, o) => sum + o.votes, 0) > survey.responses
        const top = Math.max(0, ...q.options.map((o) => o.votes))
        return (
          <div key={q.id} className="flex flex-col gap-3">
            <div>
              <p className="text-[19px] font-bold">{q.question}</p>
              {multi ? <p className="text-[16px]">People could pick more than one.</p> : null}
            </div>
            {multi ? (
              <Ranked options={q.options} responses={survey.responses} />
            ) : (
              <ul className="flex flex-col gap-3">
                {q.options.map((o) => (
                  <Bar key={o.id} option={o} responses={survey.responses} top={top > 0 && o.votes === top} />
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}

// Most picked first. Ties keep the order of the survey.
function Ranked({ options, responses }: { options: SurveyOption[]; responses: number }) {
  const ranked = [...options].sort((a, b) => b.votes - a.votes)
  return (
    <ul className="border-y-2 border-line">
      {ranked.map((o) => (
        <li key={o.id} className="flex items-center gap-4 border-b-2 border-line py-2.5 last:border-b-0">
          <span className="min-w-[4.5rem] shrink-0 text-right leading-none font-bold whitespace-nowrap tabular-nums">
            <span className="text-[30px] text-accent">{o.votes}</span>
            <span aria-hidden="true" className="text-[18px]">
              /{responses}
            </span>
            <span className="sr-only"> of {responses}:</span>
          </span>
          <span className="min-w-0 text-[17px] font-semibold [overflow-wrap:anywhere]">{o.label}</span>
        </li>
      ))}
    </ul>
  )
}

function Bar({ option, responses, top }: { option: SurveyOption; responses: number; top: boolean }) {
  const reduce = prefersReducedMotion()
  const ref = useRef<HTMLLIElement>(null)
  const [shown, setShown] = useState(reduce)

  useEffect(() => {
    if (shown) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true)
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [shown])

  // A bar is votes over responses. A bar can't run past the track.
  const pct = responses > 0 ? Math.min(100, (option.votes / responses) * 100) : 0
  return (
    <li ref={ref} className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[17px]">
        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{option.label}</span>
        <span className="shrink-0 tabular-nums">
          {option.votes} of {responses}
        </span>
      </div>
      <div className="h-6 border-2 border-line bg-[#fdf1f1]" aria-hidden="true">
        <div
          className={`survey-fill h-full ${top ? 'bg-accent' : 'bg-[#ff9d9d]'}`}
          style={
            {
              '--pct': `${pct}%`,
              width: shown ? `${pct}%` : '0%',
              transition: reduce ? 'none' : 'width 700ms cubic-bezier(0.22, 1, 0.36, 1)',
            } as CSSProperties
          }
        />
      </div>
    </li>
  )
}
