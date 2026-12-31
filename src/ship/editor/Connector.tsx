import { useEffect, useState } from 'react'
import type { ConnectorInfo, HistoryEntry, Rsvps, ShipDoc } from '../types'
import { createConnector, loadConnectors, restoreVersion, revokeConnector, type ConnectorsData, type Result } from '../api'
import { ErrorLine, Field } from '../ui'
import { formatStamp } from '../lib'
import { btnDanger, btnPrimary, btnSecondary, btnText, card, h2, h3, hintText, input } from '../styles'

// The Claude tab: connector addresses for Claude, and the recent changes with a way back to each one.

const errorText = (body: Record<string, unknown> | null | undefined, fallback: string): string =>
  typeof body?.error === 'string' ? body.error : fallback

const EMPTY: ConnectorInfo[] = []

export function ConnectorEditor({
  dirty,
  version,
  onRestored,
}: {
  /** True when the draft has changes that are not saved. */
  dirty: boolean
  /** The version the editor loaded. Going back is checked against it. */
  version: number
  onRestored: (doc: ShipDoc, rsvps: Rsvps) => void
}) {
  const [data, setData] = useState<ConnectorsData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [label, setLabel] = useState('Claude')
  const [made, setMade] = useState<{ url: string; label: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')
  /** "revoke:<id>" or "restore:<version>" while an inline confirmation is open. */
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const res: Result<ConnectorsData> = await loadConnectors()
    if (res.ok) {
      setData(res.data)
      setLoadError('')
    } else {
      setLoadError('The Claude settings could not be loaded. Reload the page to try again.')
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const create = async () => {
    const name = label.trim()
    if (!name || busy) return
    setMessage('')
    setBusy(true)
    const res = await createConnector(name)
    setBusy(false)
    if (res.ok) {
      setMade({ url: res.data.url, label: name })
      setCopied(false)
      await refresh()
    } else {
      setMessage(errorText(res.body, 'The address could not be made. Try again.'))
    }
  }

  const copy = async () => {
    if (!made) return
    try {
      await navigator.clipboard.writeText(made.url)
      setCopied(true)
    } catch {
      setMessage('Copying did not work. Select the address and copy it by hand.')
    }
  }

  const revoke = async (id: string) => {
    setMessage('')
    setBusy(true)
    const res = await revokeConnector(id)
    setBusy(false)
    setConfirming(null)
    if (!res.ok) setMessage(errorText(res.body, 'That address could not be revoked. Try again.'))
    await refresh()
  }

  const restore = async (entry: HistoryEntry) => {
    setMessage('')
    setBusy(true)
    const res = await restoreVersion(entry.version, version)
    setBusy(false)
    setConfirming(null)
    if (res.ok) {
      onRestored(res.data.doc, res.data.rsvps)
      await refresh()
    } else if (res.status === 409) {
      setMessage('The page changed since you opened it. Reload the page to see the latest version.')
    } else {
      setMessage(errorText(res.body, 'That version could not be restored. Try again.'))
    }
  }

  const connectors = data?.connectors ?? EMPTY
  const history = data?.history ?? []

  return (
    <div className="flex flex-col gap-10">
      <h2 className={h2}>Claude</h2>

      <section className={`${card} flex flex-col gap-6 p-5 sm:p-6`}>
        <h3 className={h3}>Let Claude edit this page</h3>
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-[17px] leading-relaxed">
          <li>In Claude, open Settings, then Connectors, then Add custom connector.</li>
          <li>Name it Shiptalkers and paste the address.</li>
          <li>Turn it on in a chat and ask for a change.</li>
        </ol>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Field label="Label" hint="Shown in the list below, so you can tell addresses apart." className="sm:max-w-xs">
            <input
              className={input}
              value={label}
              maxLength={60}
              onChange={(e) => setLabel(e.target.value)}
              autoComplete="off"
            />
          </Field>
          <button
            type="button"
            className={btnPrimary}
            disabled={!label.trim() || busy}
            onClick={() => void create()}
          >
            Create address
          </button>
        </div>

        {made ? (
          <div className="flex flex-col gap-3 border-2 border-line-strong bg-surface p-4">
            <p className="text-[16px] font-semibold">Address for {made.label}</p>
            <p className="font-mono text-[15px] break-all">{made.url}</p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={btnSecondary} onClick={() => void copy()}>
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" className={btnText} onClick={() => setMade(null)}>
                Hide address
              </button>
            </div>
            <p className={hintText}>This is shown once. Anyone with it can edit this page, so keep it private.</p>
          </div>
        ) : null}

        <ErrorLine message={message} />
      </section>

      <section className="flex min-h-[120px] flex-col gap-4">
        <h3 className={h3}>Addresses</h3>
        {loadError ? <ErrorLine message={loadError} /> : null}
        {data && connectors.length === 0 ? <p className="text-[17px]">No addresses yet.</p> : null}
        <ul className="flex flex-col gap-3">
          {connectors.map((c) => (
            <li key={c.id} className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
              <div className="flex min-w-0 flex-col">
                <span className="text-[17px] font-semibold">{c.label}</span>
                <span className={hintText}>
                  {c.lastUsedAt ? `Last used ${formatStamp(c.lastUsedAt)}` : 'Not used yet'}
                </span>
              </div>
              {confirming === `revoke:${c.id}` ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[16px]">Revoke this address? Claude will stop using it.</span>
                  <button type="button" className={btnDanger} disabled={busy} onClick={() => void revoke(c.id)}>
                    Yes, revoke
                  </button>
                  <button type="button" className={btnText} onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" className={btnDanger} onClick={() => setConfirming(`revoke:${c.id}`)}>
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex min-h-[120px] flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className={h3}>Recent changes</h3>
          {dirty ? <p className="text-[16px] font-semibold">Save or discard your changes first.</p> : null}
        </div>
        {data && history.length === 0 ? <p className="text-[17px]">No earlier versions yet.</p> : null}
        <ol className="flex flex-col gap-3">
          {history.map((h) => (
            <li key={h.version} className={`${card} flex flex-col gap-3 p-4`}>
              <div className="flex min-w-0 flex-col">
                <span className="text-[17px] font-semibold">{h.summary}</span>
                <span className={hintText}>
                  {h.by}, {formatStamp(h.at)}
                </span>
              </div>
              {confirming === `restore:${h.version}` ? (
                <div className="flex flex-col gap-3">
                  <p className="text-[16px]">
                    The page goes back to how it was before this change. You can undo that from this list.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" className={btnPrimary} disabled={busy} onClick={() => void restore(h)}>
                      Yes, go back
                    </button>
                    <button type="button" className={btnText} onClick={() => setConfirming(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    className={btnText}
                    disabled={dirty || busy}
                    onClick={() => setConfirming(`restore:${h.version}`)}
                  >
                    Go back to before this
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
