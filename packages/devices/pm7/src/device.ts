// The PM7 (CSD-R7) as a device of audiovibe studio (spec 2026-12-25-pm7-rpio622-design.md).

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import type { Pm7State } from './model/state'
import { Front } from './ui/Front'
import { Rear } from './ui/Rear'
import '@fontsource/source-sans-3/latin-500.css'
import '@fontsource/source-sans-3/latin-700.css'
import './ui/pm7.css'

export function Pm7View(props: DeviceViewProps<Pm7State>): JSX.Element {
  return createElement(Front, { label: props.label, state: props.state, onStateChange: props.onStateChange })
}

export function Pm7RearView(props: DeviceViewProps<Pm7State>): JSX.Element {
  return createElement(Rear, { label: props.label, jacks: props.jacks, selected: props.selected, onJack: props.onJack })
}

export const pm7Views: DeviceViews<Pm7State> = { View: Pm7View, RearView: Pm7RearView }

export { PM7_JACKS, pm7Model } from './model'
export { createPm7State, parsePm7State, type Pm7State } from './model/state'
