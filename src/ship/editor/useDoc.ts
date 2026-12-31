import { useCallback, useEffect, useRef, useState } from 'react'
import { saveDoc } from '../api'
import type { Rsvps, ShipContent, ShipDoc } from '../types'
import { cleanContent, surveyOf, validateContent } from '../validate'
import { contentOf, keyOf, type Edit } from './shared'

export type SaveState = 'idle' | 'saving' | 'saved'

/** Editor state: the draft, the last saved document, and saving with conflict handling. */
/** Pages saved before surveys existed have no survey. Every doc the editor holds has one. */
const withSurvey = (d: ShipDoc): ShipDoc => ({ ...d, survey: surveyOf(d.survey) })

export function useDoc(initialDoc: ShipDoc, initialRsvps: Rsvps) {
  const [doc, setDoc] = useState(() => withSurvey(initialDoc))
  const [rsvps, setRsvps] = useState(initialRsvps)
  const [draft, setDraft] = useState<ShipContent>(() => contentOf(initialDoc))
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<ShipDoc | null>(null)

  const draftRef = useRef(draft)
  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  const dirty = keyOf(draft) !== keyOf(doc)

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const edit: Edit = useCallback((change) => {
    setDraft((d) => change(d))
    setError('')
    setSaveState('idle')
  }, [])

  const persist = async (baseVersion: number) => {
    const content = draftRef.current
    const problem = validateContent(content)
    if (problem) {
      setError(problem)
      return
    }
    const sentKey = keyOf(content)
    setSaveState('saving')
    setError('')
    setConflict(null)
    const res = await saveDoc(baseVersion, cleanContent(content))
    if (res.ok) {
      setDoc(withSurvey(res.data.doc))
      setRsvps(res.data.rsvps)
      if (keyOf(draftRef.current) === sentKey) setDraft(contentOf(withSurvey(res.data.doc)))
      setSaveState('saved')
      return
    }
    setSaveState('idle')
    if (res.status === 409) {
      const current = res.body?.current
      if (typeof current === 'object' && current !== null && 'version' in current) setConflict(current as ShipDoc)
      else setError('Someone else saved changes. Reload the page to see them.')
      return
    }
    if (res.status === 401 || res.status === 403) {
      setError('You are signed out. Sign in again to save.')
      return
    }
    const message = res.body?.error
    setError(typeof message === 'string' ? message : "Couldn't save. Try again.")
  }

  const save = () => persist(doc.version)

  /** Shows a document that came from the server outside a save, such as a restored version. */
  const adopt = (next: ShipDoc, nextRsvps: Rsvps) => {
    setDoc(next)
    setRsvps(nextRsvps)
    setDraft(contentOf(next))
    setConflict(null)
    setError('')
    setSaveState('saved')
  }

  const loadTheirs = () => {
    if (!conflict) return
    setDoc(conflict)
    setDraft(contentOf(conflict))
    setConflict(null)
    setError('')
    setSaveState('idle')
  }

  const keepMine = () => {
    if (conflict) void persist(conflict.version)
  }

  return { doc, rsvps, draft, edit, dirty, saveState, error, conflict, save, adopt, loadTheirs, keepMine }
}
