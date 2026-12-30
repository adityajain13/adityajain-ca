import { useState } from 'react'
import type { CostGroup, Rsvps } from '../types'
import { groupShare, SEASON_LAND } from '../types'

// The live cost calculator. One copy of its state serves the Costs tab and the side panel.

/** Blue-green shades from the straight board. Segments use them in order. */
export const SEGMENT_COLORS = ['#04250f', '#0c7a41', '#1fc46a', '#a8ecc6'] as const
export const STEP_MIN = 1
export const STEP_MAX = 40

export type CostRow = {
  g: CostGroup
  on: boolean
  forecast: number
  /** The headcount the stepper shows. Undefined for groups that are always included. */
  people: number | undefined
  amount: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function useCostCalc(costs: CostGroup[], rsvps: Rsvps) {
  const [switchedOff, setSwitchedOff] = useState<Record<string, boolean>>({})
  const [counts, setCounts] = useState<Record<string, number>>({})
  const inCount = Object.values(rsvps[SEASON_LAND] ?? {}).filter((a) => a === 'in').length

  const rows: CostRow[] = costs.map((g) => {
    const on = !(g.optional && switchedOff[g.id])
    const forecast = g.items[0]?.people ?? STEP_MIN
    const people = g.optional ? (counts[g.id] ?? forecast) : undefined
    return { g, on, forecast, people, amount: groupShare(g, people) }
  })
  const included = rows.filter((r) => r.on)
  const total = round2(included.reduce((sum, r) => sum + r.amount, 0))
  const segments = included.map((r, i) => ({
    id: r.g.id,
    label: r.g.label,
    amount: r.amount,
    color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] ?? '#04250f',
  }))

  return {
    rows,
    total,
    segments,
    inCount,
    setOn: (id: string, on: boolean) => setSwitchedOff((s) => ({ ...s, [id]: !on })),
    setPeople: (id: string, n: number) => setCounts((c) => ({ ...c, [id]: n })),
  }
}

export type CostCalc = ReturnType<typeof useCostCalc>
