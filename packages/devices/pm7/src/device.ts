// The PM7 (CSD-R7) as a device of audiovibe studio (spec 2026-12-25-pm7-rpio622-design.md).

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import { PM7_CANVAS, PM7_REAR_CANVAS } from './layout'
import type { Pm7State } from './model/state'
import { Placeholder } from './ui/Placeholder'

export function Pm7View(props: DeviceViewProps<Pm7State>): JSX.Element {
  return createElement(Placeholder, { label: `${props.label} · RIVAGE PM7`, ...PM7_CANVAS })
}

export function Pm7RearView(props: DeviceViewProps<Pm7State>): JSX.Element {
  return createElement(Placeholder, { label: `${props.label} · RIVAGE PM7 rear`, ...PM7_REAR_CANVAS })
}

export const pm7Views: DeviceViews<Pm7State> = { View: Pm7View, RearView: Pm7RearView }

export { PM7_JACKS, pm7Model } from './model'
export { createPm7State, parsePm7State, type Pm7State } from './model/state'
