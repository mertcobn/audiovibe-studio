// The RPio622 as a device of audiovibe studio (spec 2026-12-25-pm7-rpio622-design.md).

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import { RPIO622_CANVAS, RPIO622_REAR_CANVAS } from './layout'
import type { Rpio622State } from './model/state'
import { Placeholder } from './ui/Placeholder'

export function Rpio622View(props: DeviceViewProps<Rpio622State>): JSX.Element {
  return createElement(Placeholder, { label: `${props.label} · RPio622`, ...RPIO622_CANVAS })
}

export function Rpio622RearView(props: DeviceViewProps<Rpio622State>): JSX.Element {
  return createElement(Placeholder, { label: `${props.label} · RPio622 rear`, ...RPIO622_REAR_CANVAS })
}

export const rpio622Views: DeviceViews<Rpio622State> = { View: Rpio622View, RearView: Rpio622RearView }

export { RPIO622_JACKS, rpio622Model } from './model'
export { createRpio622State, parseRpio622State, type Rpio622State } from './model/state'
