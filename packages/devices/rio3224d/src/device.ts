// The Rio3224-D as a device of audiovibe studio (spec §15, §17): its own front panel, drawn at its
// natural size. The panel scales it into the tab and owns the cables: the Rio only draws them and
// reports clicks. Its switches (POWER, +48V MASTER, UNIT ID, DIP) and the head amps the console sets
// are a plain JSON state the panel saves with the project.

import type { DeviceViewProps, DeviceViews, JackState } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import type { Rio3224DState } from './state'
import './ui/rio.css'

export const RIO3224D_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export type RioJack = JackState

export type RioViewProps = DeviceViewProps<Rio3224DState>

export function RioView(props: RioViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

/** The rear panel (only the demo page shows it). */
export function RioRearView(props: { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

/** The views for the panel's device registry. */
export const rio3224dViews: DeviceViews<Rio3224DState> = { View: RioView, RearView: RioRearView }

export { jackName } from './layout'
export { rio3224dModel } from './model'
export { createRio3224DState, parseRio3224DState, phantomOn, type Rio3224DState } from './state'
