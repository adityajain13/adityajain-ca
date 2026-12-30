
// Always rendered at the bottom of the editor. The status line has its own height, so messages never shift the page.
// The bar is dark, so its text is white and its errors are a light red.

export function SaveBar({
  status,
  error,
  conflict,
  canSave,
  onSave,
  onLoadTheirs,
  onKeepMine,
}: {
  status: string
  error: string
  conflict: boolean
  canSave: boolean
  onSave: () => void
  onLoadTheirs: () => void
  onKeepMine: () => void
}) {
  return (
    <div className="on-dark sticky bottom-0 z-20 mt-12 px-[18px] py-4 sm:px-8">
      {conflict ? (
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center border-2 border-white px-4 text-[16px] font-semibold text-white"
            onClick={onLoadTheirs}
          >
            Load their version
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center border-2 border-white px-4 text-[16px] font-semibold text-white"
            onClick={onKeepMine}
          >
            Keep mine and save over it
          </button>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-[960px] items-center justify-between gap-4">
        <p
          role="status"
          aria-live="polite"
          className={`min-h-6 min-w-0 flex-1 text-[17px] ${error ? 'font-semibold text-[#ffb4ab]' : 'text-white'}`}
        >
          {error || status}
        </p>
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className={`inline-flex min-h-11 items-center justify-center border-2 px-6 text-[16px] font-bold transition disabled:cursor-default ${
            canSave ? 'border-line bg-accent text-[#04250f] hover:brightness-95' : 'border-white bg-transparent text-white'
          }`}
        >
          Save
        </button>
      </div>
    </div>
  )
}
