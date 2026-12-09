// The Rio3224-D3 as a device of audiovibe studio (spec §15, §17): its own front panel with a working
// LCD and menus (Reference Manual), drawn at its natural size. The panel scales it into the tab and
// owns the cables: the Rio only draws them and reports clicks. Its settings (HA, OUTPUT, PHONES,
// SETUP, CONTROL, FUNCTION LIST) are a plain JSON state the panel can save with the project.

import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import type { Rio3224D3State } from './model/state'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import './ui/rio.css'

export const RIO3224D3_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export interface RioJack {
  plugged: boolean
  /** Name of the cable's other end. Not drawn: a real Rio carries no names (Mert, 8 Aralık 2026). */
  to?: string
}

export interface Rio3224D3ViewProps {
  /** The user's name for this unit, e.g. "Sahne Rio". */
  label: string
  /** Keys are the catalog jack ids (IN1…IN32, OUT1…OUT24). */
  jacks: Record<string, RioJack>
  selected?: string | null
  /** Called with the jack id on click. Never called for the AES/EBU outputs (no cables yet). */
  onJack?: (jackId: string) => void
  /** Signal level per jack in dBFS: SIG / PEAK LEDs and the LCD's meters. Missing: no signal. */
  levels?: Record<string, number>
  /** The unit's settings. Leave out to let the view keep them itself (starting from factory values). */
  state?: Rio3224D3State
  /** Called with the new settings after every change made on the front panel. */
  onStateChange?: (state: Rio3224D3State) => void
  /**
   * A console has sent the HA settings. With START UP "REFRESH with MUTE" the unit stays muted after
   * switching on until then (RM p.29). Default true: the panel has no console link yet.
   */
  synced?: boolean
}

export function Rio3224D3View(props: Rio3224D3ViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function Rio3224D3RearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

export { jackName } from './layout'
export {
  createRio3224D3State, parseRio3224D3State, type Rio3224D3State, type HaParams, type OutParams, type SetupParams, type PortAddress,
} from './model/state'
