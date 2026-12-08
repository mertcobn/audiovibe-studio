// The Rio3224-D2 as a device of audiovibe studio (spec §15, §17): its own front panel with a working
// display and menus (Owner's Manual), drawn at its natural size. The panel scales it into the tab and
// owns the cables: the Rio only draws them and reports clicks. Its settings (gain, +48V, HPF, GC,
// SETUP) are a plain JSON state the panel can save with the project.

import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import type { Rio3224D2State } from './model/state'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import './ui/rio.css'

export const RIO3224D2_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export interface RioJack {
  plugged: boolean
  /** Name of the cable's other end. Not drawn: a real Rio carries no names (Mert, 8 Aralık 2026). */
  to?: string
}

export interface Rio3224D2ViewProps {
  /** The user's name for this unit, e.g. "Sahne Rio". */
  label: string
  /** Keys are the catalog jack ids (IN1…IN32, OUT1…OUT24). */
  jacks: Record<string, RioJack>
  selected?: string | null
  /** Called with the jack id on click. Never called for the AES/EBU outputs (no cables yet). */
  onJack?: (jackId: string) => void
  /** Signal level per jack in dBFS: SIG / PEAK LEDs and the display's meters. Missing: no signal. */
  levels?: Record<string, number>
  /** The unit's settings. Leave out to let the view keep them itself (starting from factory values). */
  state?: Rio3224D2State
  /** Called with the new settings after every change made on the front panel. */
  onStateChange?: (state: Rio3224D2State) => void
}

export function Rio3224D2View(props: Rio3224D2ViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function Rio3224D2RearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

export { jackName } from './layout'
export { createRio3224D2State, parseRio3224D2State, type Rio3224D2State, type HaParams, type SetupParams } from './model/state'
