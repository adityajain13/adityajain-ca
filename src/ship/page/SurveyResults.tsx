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
        const top = Math.max(0, ...q.options.map((o) => o.votes))
        // More votes than people means people could pick several, so no option is singled out and every bar is solid.
        const multi = q.options.reduce((sum, o) => sum + o.votes, 0) > survey.responses
        return (
          <div key={q.id} className="flex flex-col gap-3">
            <p className="text-[19px] font-bold">{q.question}</p>
            <ul className="flex flex-col gap-3">
              {q.options.map((o) => (
                <Bar key={o.id} option={o} responses={survey.responses} solid={multi || (top > 0 && o.votes === top)} />
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function Bar({ option, responses, solid }: { option: SurveyOption; responses: number; solid: boolean }) {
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
          className={`survey-fill h-full ${solid ? 'bg-accent' : 'bg-[#ff9d9d]'}`}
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
