// Class strings for the Shiptalkers pages. Each one is written out in full so Tailwind can find it.
// Colours come from the .ship scope in ship.css, so these classes read the straight-board tokens.

export const card = 'border-2 border-line bg-surface'

export const input =
  'min-h-11 w-full min-w-0 border-2 border-line-strong bg-ink px-3 text-[16px] text-fg placeholder:text-subtle focus:border-line focus:outline-none'

export const textarea = `${input} py-2.5 leading-relaxed`

export const dateInput = `${input} [color-scheme:light]`

export const labelText = 'text-[15px] font-medium text-fg-soft'

export const hintText = 'text-[14px] text-muted'

export const btnPrimary =
  'inline-flex min-h-11 items-center justify-center border-2 border-line bg-accent px-5 text-[16px] font-bold text-[#04250f] transition hover:brightness-95 disabled:opacity-40'

export const btnSecondary =
  'inline-flex min-h-11 items-center justify-center border-2 border-line px-4 text-[16px] font-semibold text-fg transition hover:bg-surface disabled:opacity-40'

export const btnText =
  'inline-flex min-h-11 items-center justify-center px-3 text-[16px] font-semibold text-fg underline underline-offset-4 transition hover:text-muted disabled:opacity-40'

export const btnDanger =
  'inline-flex min-h-11 items-center justify-center px-3 text-[16px] font-semibold text-[#b42318] underline underline-offset-4 transition disabled:opacity-40'

export const btnIcon =
  'inline-flex size-11 shrink-0 items-center justify-center border-2 border-line text-[20px] font-semibold text-fg transition hover:bg-surface disabled:opacity-40'

export const tag = 'inline-flex items-center border-2 border-line px-2 py-0.5 text-[14px] font-semibold text-fg'

export const linkText = 'text-[16px] text-fg underline underline-offset-4 transition-colors hover:text-muted'

export const h2 = 'text-[30px] font-bold leading-tight tracking-tight'

export const h3 = 'text-[20px] font-bold'
