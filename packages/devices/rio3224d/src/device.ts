// The Rio3224-D as a device of audiovibe studio (spec §15, §17): its own front panel, drawn at its
// natural size. The panel scales it into the tab and owns the cables: the Rio only draws them and
// reports clicks.

import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import './ui/rio.css'

export const RIO3224D_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export interface RioJack {
  plugged: boolean
  /** Name of the cable's other end, e.g. "Kick In". Not drawn: a real Rio carries no names (Mert, 8 Aralık 2026). */
  to?: string
}

export interface RioViewProps {
  /** The user's name for this unit, e.g. "Sahne Rio". */
  label: string
  /** Keys are the catalog jack ids (IN1…IN32, OUT1…OUT24). */
  jacks: Record<string, RioJack>
  selected?: string | null
  /** Called with the jack id on click. Never called for the AES/EBU outputs (no cables yet). */
  onJack?: (jackId: string) => void
  /** Signal level per jack in dBFS, for the SIG / PEAK LEDs. Missing: LED off. */
  levels?: Record<string, number>
  /** +48V per input jack. */
  phantom?: Record<string, boolean>
}

export function RioView(props: RioViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function RioRearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

export { jackName } from './layout'
