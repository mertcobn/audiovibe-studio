// The Analog splitter 32 as a device of audiovibe studio (spec §15, §17): its own front and rear
// panels, drawn at their natural size. The panel scales them into the tab and owns the cables: the
// splitter only draws them and reports clicks. Its GND LIFT switches are a plain JSON state.

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import { CANVAS } from './layout'
import type { Splitter32State } from './state'
import { FrontPanel, RearPanel } from './ui/Panel'
import './ui/splitter.css'

export const SPLITTER32_CANVAS: { width: number; height: number } = { width: CANVAS.width, height: CANVAS.height }

export type Splitter32ViewProps = DeviceViewProps<Splitter32State>

export function Splitter32View(props: Splitter32ViewProps): JSX.Element {
  return createElement(FrontPanel, props)
}

export function Splitter32RearView(props: Partial<Splitter32ViewProps> & { label: string }): JSX.Element {
  return createElement(RearPanel, props)
}

export const splitter32Views: DeviceViews<Splitter32State> = { View: Splitter32View, RearView: Splitter32RearView }

export { jackName } from './layout'
export { splitter32Model } from './model'
export { createSplitter32State, parseSplitter32State, type Splitter32State } from './state'
