// The Rio3224-D3 as a device of audiovibe studio (spec §15, §17): its own front panel with a working
// LCD and menus (Reference Manual), drawn at its natural size. The panel scales it into the tab and
// owns the cables: the Rio only draws them and reports clicks. Its settings (HA, OUTPUT, PHONES,
// SETUP, CONTROL, FUNCTION LIST) are a plain JSON state the panel can save with the project.

import type { DeviceViewProps, DeviceViews, JackState } from '@audiovibe/device-kit'
import '@fontsource/vt323/latin-400.css'
import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import type { Rio3224D3State } from './model/state'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import './ui/rio.css'

export const RIO3224D3_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export type RioJack = JackState

export type Rio3224D3ViewProps = DeviceViewProps<Rio3224D3State> & {
  /**
   * A console has sent the HA settings. With START UP "REFRESH with MUTE" the unit stays muted after
   * switching on until then (RM p.29). Default true: the panel has no console link yet.
   */
  synced?: boolean
  /** REMOTE ONLY on the mixer (RM p.34); undefined: no mixer that sets it. */
  remoteOnly?: boolean
}

export function Rio3224D3View(props: Rio3224D3ViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function Rio3224D3RearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

/** The views for the panel's device registry. */
export const rio3224d3Views: DeviceViews<Rio3224D3State> = { View: Rio3224D3View, RearView: Rio3224D3RearView }

export { jackName } from './layout'
export { rio3224d3Model } from './model'
export {
  createRio3224D3State, parseRio3224D3State, type Rio3224D3State, type HaParams, type OutParams, type SetupParams, type PortAddress,
} from './model/state'
