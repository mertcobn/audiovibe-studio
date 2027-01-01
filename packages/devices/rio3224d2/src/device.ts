// The Rio3224-D2 as a device of audiovibe studio (spec §15, §17): its own front panel with a working
// display and menus (Owner's Manual), drawn at its natural size. The panel scales it into the tab and
// owns the cables: the Rio only draws them and reports clicks. Its settings (gain, +48V, HPF, GC,
// SETUP) are a plain JSON state the panel can save with the project.

import type { DeviceViewProps, DeviceViews, JackState } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import '@fontsource/bitcount-single/latin-500.css'
import '@fontsource/bitcount-single/latin-800.css'
import { CANVAS } from './layout'
import type { Rio3224D2State } from './model/state'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import './ui/rio.css'

export const RIO3224D2_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export type RioJack = JackState

export type Rio3224D2ViewProps = DeviceViewProps<Rio3224D2State> & {
  /** A supported mixer (CL5, DM7) controls the unit over Dante: HA READ ONLY, head amps only from the mixer. */
  synced?: boolean
  /** REMOTE ONLY on a mixer that has the button (PM7): false gives the head amps back to this panel. Undefined: on. */
  remoteOnly?: boolean
}

export function Rio3224D2View(props: Rio3224D2ViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function Rio3224D2RearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

/** The views for the panel's device registry. */
export const rio3224d2Views: DeviceViews<Rio3224D2State> = { View: Rio3224D2View, RearView: Rio3224D2RearView }

export { jackName } from './layout'
export { rio3224d2Model } from './model'
export { createRio3224D2State, parseRio3224D2State, type Rio3224D2State, type HaParams, type SetupParams } from './model/state'
