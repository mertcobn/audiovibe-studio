// The DM7 as a device of audiovibe studio (spec 2026-12-19-dm7-design.md). Views drawn 1:1
// from the photos (ui/Front.tsx, ui/Rear.tsx).

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import type { Dm7State } from './model/state'
import { Dm7Front } from './ui/Front'
import { CtlFront } from './ui/ctl/Control'
import { CtlRear } from './ui/ctl/Rear'
import { useConsole } from './ui/useConsole'
import { Dm7Rear } from './ui/Rear'
// the touch screens' face: DM7 firmware uses a humanist sans like Source Sans (RM screenshots), bundled, no CDN
import '@fontsource/source-sans-3/latin-500.css'
import '@fontsource/source-sans-3/latin-700.css'
import './ui/dm7.css'
import './ui/ctl/ctl.css'

export function Dm7View(props: DeviceViewProps<Dm7State> & { sidecar?: boolean }): JSX.Element {
  return createElement(Dm7Front, { label: props.label, state: props.state, onStateChange: props.onStateChange, sidecar: props.sidecar })
}

export function Dm7RearView(props: DeviceViewProps<Dm7State>): JSX.Element {
  return createElement(Dm7Rear, { label: props.label, jacks: props.jacks, selected: props.selected, onJack: props.onJack })
}

/** The DM7 Control: a second set of hands on the DM7 `state`. `off`: it is switched off. */
export function Dm7CtlView({ off, ...props }: DeviceViewProps<Dm7State> & { off?: boolean }): JSX.Element {
  const { state, edit } = useConsole(props.state, props.onStateChange)
  return createElement(CtlFront, { label: props.label, state, edit, off })
}

export function Dm7CtlRearView({ label, on, onPower }: { label: string; on?: boolean; onPower?: (on: boolean) => void }): JSX.Element {
  return createElement(CtlRear, { label, on, onPower })
}

export const dm7Views: DeviceViews<Dm7State> = { View: Dm7View, RearView: Dm7RearView }

export { dm7Model, dm7ctlModel, DM7_JACKS, OUTPUT_JACKS, DM7_CANVAS, DM7_REAR_CANVAS } from './model'
export { createDm7State, parseDm7State, OFF_DB, GAIN_MIN, GAIN_MAX, type Dm7State } from './model/state'
