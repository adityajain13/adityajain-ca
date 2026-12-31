// Class strings for the Shiptalkers pages. Each one is written out in full so Tailwind can find it.
// Colours come from the .ship scope in ship.css, so these classes read the red-and-ink tokens.

export const card = 'border-2 border-line bg-surface'

export const input =
  'min-h-11 w-full min-w-0 border-2 border-line-strong bg-surface px-3 text-[16px] text-fg placeholder:text-subtle focus:border-line focus:outline-none'

export const textarea = `${input} py-2.5 leading-relaxed`

export const dateInput = `${input} [color-scheme:light]`

export const labelText = 'text-[15px] font-medium text-fg-soft'

export const hintText = 'text-[14px] text-muted'

// Solid red. White text. Hover darkens to red-dark, and a press shrinks a little.
export const btnPrimary =
  'btn-solid inline-flex min-h-11 items-center justify-center border-2 border-line bg-accent px-5 text-[16px] font-bold text-white hover:bg-[#b80000] disabled:opacity-40'

// Outlined. On hover the ink fills from the left and the text turns white (ship.css: .btn-line).
export const btnSecondary =
  'btn-line inline-flex min-h-11 items-center justify-center border-2 border-line px-4 text-[16px] font-semibold text-fg disabled:opacity-40'

export const btnText =
  'inline-flex min-h-11 items-center justify-center px-3 text-[16px] font-semibold text-fg underline underline-offset-4 transition-colors hover:text-[#c70000] disabled:opacity-40'

// Destructive actions are ink underlined text. Only the inline confirm is solid.
export const btnDanger =
  'inline-flex min-h-11 items-center justify-center px-3 text-[16px] font-semibold text-fg underline underline-offset-4 transition-colors hover:text-[#c70000] disabled:opacity-40'

export const btnConfirm =
  'btn-solid inline-flex min-h-11 items-center justify-center border-2 border-line bg-[#b80000] px-3 text-[16px] font-bold text-white hover:bg-[#800000] disabled:opacity-40'

export const btnIcon =
  'btn-line inline-flex size-11 shrink-0 items-center justify-center border-2 border-line text-[20px] font-semibold text-fg disabled:opacity-40'

export const tag = 'inline-flex items-center border-2 border-line px-2 py-0.5 text-[14px] font-semibold text-fg'

export const linkText = 'text-[16px] text-fg underline underline-offset-4 transition-colors hover:text-[#c70000]'

export const h2 = 'text-[30px] font-bold leading-tight tracking-tight'

export const h3 = 'text-[20px] font-bold'
