import { useMemo, useState } from 'react'
import { lockTeam, readInitialData, sendRsvp, sendRsvpMany, unlockTeam } from './api'
import { answerOf, PAGE_TAB_IDS, withAnswer, type PageTab } from './lib'
import { useHashTab, useMe } from './hooks'
import type { Answer, PageData, Rsvps, TeamView } from './types'
import { surveyOf } from './validate'

// All state, data and handlers for the public Shiptalkers page. The components only render what this returns.

const EMPTY: PageData = { public: { season: '', bio: '', regattas: [] }, team: null, editor: false }

export const unlockMessage = (status: number): string => {
  if (status === 401) return "That code isn't right."
  if (status === 429) return 'Too many tries. Wait 15 minutes and try again.'
  if (status === 409) return "The team code hasn't been set up yet."
  return 'Something went wrong. Try again.'
}

export function useShip() {
  const [data, setData] = useState<PageData>(() => readInitialData<PageData>() ?? EMPTY)
  const [codeError, setCodeError] = useState('')
  const [answerError, setAnswerError] = useState('')
  const [tab, setTab] = useHashTab<PageTab>(PAGE_TAB_IDS, 'schedule')
  const [storedMe, setStoredMe] = useMe()

  // Older pages may have no survey. Reading gives every team view one.
  const team: TeamView | null = useMemo(
    () => (data.team ? { ...data.team, survey: surveyOf(data.team.survey) } : null),
    [data.team],
  )
  const meId =
    team !== null && storedMe !== null && team.members.some((m) => m.id === storedMe) ? storedMe : null

  const changeRsvps = (fn: (r: Rsvps) => Rsvps) =>
    setData((d) => (d.team ? { ...d, team: { ...d.team, rsvps: fn(d.team.rsvps) } } : d))

  const expireCode = (message: string) => {
    setData((d) => ({ ...d, team: null }))
    setCodeError(message)
  }

  const unlock = async (code: string): Promise<void> => {
    setCodeError('')
    const res = await unlockTeam(code.trim())
    if (res.ok) setData(res.data)
    else setCodeError(unlockMessage(res.status))
  }

  const answer = async (key: string, memberId: string, next: Answer | null): Promise<void> => {
    if (!team) return
    const previous = answerOf(team.rsvps, key, memberId)
    setAnswerError('')
    changeRsvps((r) => withAnswer(r, key, memberId, next))
    const res = await sendRsvp(memberId, key, next)
    if (res.ok) {
      changeRsvps(() => res.data)
      return
    }
    if (res.status === 401) {
      expireCode('The team code changed. Enter it again.')
      return
    }
    changeRsvps((r) => withAnswer(r, key, memberId, previous))
    setAnswerError(res.status === 404 ? 'That answer can no longer be changed.' : "Your answer wasn't saved. Try again.")
  }

  /** Sets one person's answers for many events. Resolves to true when they were saved. */
  const answerMany = async (memberId: string, next: Record<string, Answer | null>): Promise<boolean> => {
    if (!team) return false
    const apply = (answers: Record<string, Answer | null>) => (r: Rsvps) =>
      Object.entries(answers).reduce((acc, [key, a]) => withAnswer(acc, key, memberId, a), r)
    const previous = Object.fromEntries(Object.keys(next).map((key) => [key, answerOf(team.rsvps, key, memberId)]))
    setAnswerError('')
    changeRsvps(apply(next))
    const res = await sendRsvpMany(memberId, next)
    if (res.ok) {
      changeRsvps(() => res.data)
      return true
    }
    if (res.status === 401) {
      expireCode('The team code changed. Enter it again.')
      return false
    }
    changeRsvps(apply(previous))
    setAnswerError(
      res.status === 404 ? 'Those answers can no longer be changed.' : "Your answers weren't saved. Try again.",
    )
    return false
  }

  /** Clears the code on this device, then reloads so the public page comes back. */
  const forget = async (): Promise<string> => {
    const res = await lockTeam()
    if (res.ok) {
      window.location.reload()
      return ''
    }
    return "Couldn't forget the code. Try again."
  }

  return {
    season: data.public.season,
    bio: data.public.bio,
    regattas: data.public.regattas,
    editor: data.editor,
    team,
    meId,
    tab,
    setTab,
    setMe: setStoredMe,
    codeError,
    answerError,
    unlock,
    answer,
    answerMany,
    forget,
  }
}
