import { useRef, useState } from 'react'
import type { ShipContent } from '../types'
import { cleanContent, mergeImport, validateContent } from '../validate'
import { ErrorLine } from '../ui'
import { btnPrimary, btnSecondary, btnText, card } from '../styles'
import { contentOf } from './shared'

// Export and import a JSON copy of the editable content. Import only fills the page; Save still has to be pressed.

export function Transfer({
  draft,
  onReplace,
  prominent = false,
}: {
  draft: ShipContent
  onReplace: (next: ShipContent) => void
  prominent?: boolean
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ content: ShipContent; notes: string[] } | null>(null)
  const [message, setMessage] = useState('')

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(contentOf(draft), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'shiptalkers.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const readFile = async (file: File) => {
    setMessage('')
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      setPending(null)
      setMessage("That file isn't valid JSON.")
      return
    }
    // Fill in what the file leaves out before checking it, so a file without a team code or email still imports.
    const isObject = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    const merged = isObject ? mergeImport(parsed as ShipContent, draft) : { content: parsed as ShipContent, notes: [] }
    const problem = validateContent(merged.content)
    if (problem) {
      setPending(null)
      setMessage(problem)
      return
    }
    setPending({ content: cleanContent(merged.content), notes: merged.notes })
  }

  return (
    <section aria-labelledby="transfer-heading" className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <h3 id="transfer-heading" className="text-[22px] font-bold">
        Export and import
      </h3>
      <p className="text-[17px]">
        Export saves everything on this page as a file. Import replaces what is on this page with a file, and nothing
        is saved until you press Save.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={exportFile} className={btnSecondary}>
          Export file
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={prominent ? btnPrimary : btnSecondary}
        >
          Import file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Choose a file to import"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void readFile(file)
          }}
        />
      </div>
      <ErrorLine message={message} />
      {pending ? (
        <div className="flex flex-col gap-3 border-2 border-line p-4">
          <p className="text-[17px]">
            Importing replaces everything on this page with this file:{' '}
            {pending.content.events.length} events, {pending.content.costs.length} cost groups,{' '}
            {pending.content.payments.length} payments, {pending.content.members.length} people and{' '}
            {pending.content.raceDay.length} race day cards and {pending.content.survey.questions.length} survey questions.
          </p>
          {pending.notes.map((note) => (
            <p key={note} className="text-[17px]">
              {note}
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              onClick={() => {
                onReplace(pending.content)
                setPending(null)
              }}
            >
              Replace what's here
            </button>
            <button type="button" className={btnText} onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
