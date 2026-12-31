import { useEffect } from 'react'
import type { RowFocus } from './ScheduleTab'

/**
 * Scrolls to a row picked from the timeline and flashes it. Used on the public page, where the rows are the
 * regatta list. The flash is a class that comes off after its animation.
 */
export function useFocusFlash(focus: RowFocus | null) {
  useEffect(() => {
    if (!focus) return
    const el = document.getElementById(`row-${focus.id}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.remove('row-flash')
    void el.offsetWidth
    el.classList.add('row-flash')
    const timer = window.setTimeout(() => el.classList.remove('row-flash'), 1600)
    return () => {
      window.clearTimeout(timer)
      el.classList.remove('row-flash')
    }
  }, [focus])
}
