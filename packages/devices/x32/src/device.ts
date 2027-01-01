// The X32 as a device of audiovibe studio (spec 2026-12-11-x32-design.md): its own top panel and rear
// panel at their natural size (the panel scales them), its mixer in the shared audio engine, its
// settings as plain JSON. The console on screen is the live one (live.ts): the panel loads it when the
// X32 becomes the playing mixer and saves it after every edit.

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import type { X32State } from './model/state'
import { Front } from './ui/Front'
import { X32Rear, type X32RearProps } from './ui/Rear'
import '@fontsource/source-sans-3/latin-600.css'
import '@fontsource/source-sans-3/latin-700.css'
import './ui/x32.css'

/** The top panel of the X32 on screen (the live console; nothing until one is loaded). */
export function X32View(props: DeviceViewProps<X32State>): JSX.Element {
  return createElement(Front, { label: props.label })
}

/** The rear panel: its audio jacks take cables. */
export function X32RearView(props: X32RearProps): JSX.Element {
  return createElement(X32Rear, props)
}

export const x32Views: DeviceViews<X32State> = { View: X32View, RearView: X32RearView }

export { x32Model, X32_JACKS, OUTPUT_JACKS, X32_CANVAS, X32_REAR_CANVAS } from './model'
export { createX32State, parseX32State, OFF_DB, GAIN_MIN, GAIN_MAX, type X32State } from './model/state'
export { convertStartup, startupState, type X32Startup } from './model/startup'
export { loadX32, editX32, onX32Edit, x32Live } from './live'
export { startX32Midi } from './audio/midi'
export { setStick } from './audio/usb'
export { startX32Audio, stopX32Audio, x32Meters } from './audio/engine'
export type { X32RearProps } from './ui/Rear'
export { X32_GAIN_OFFSET } from './audio/params'
export { writeScn, readScn } from './model/scn'
