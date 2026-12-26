// The RPio622 as a device of audiovibe studio (spec 2026-12-25-pm7-rpio622-design.md).

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import type { Rpio622State } from './model/state'
import { Front, type Rpio622Props } from './ui/Front'
import { Rear } from './ui/Rear'
import './ui/rpio622.css'

export function Rpio622View(props: Rpio622Props): JSX.Element {
  return createElement(Front, props)
}

export function Rpio622RearView(props: DeviceViewProps<Rpio622State>): JSX.Element {
  return createElement(Rear, { label: props.label, state: props.state })
}

export const rpio622Views: DeviceViews<Rpio622State> = { View: Rpio622View, RearView: Rpio622RearView }

export { RPIO622_JACKS, rpio622Model } from './model'
export { createRpio622State, parseRpio622State, type Rpio622State } from './model/state'
