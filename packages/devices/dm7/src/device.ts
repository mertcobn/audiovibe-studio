// The DM7 as a device of audiovibe studio (spec 2026-12-19-dm7-design.md). Stage 1: placeholder views
// at the natural canvas size; stage 2 draws them 1:1 from the photos.

import type { DeviceViewProps, DeviceViews } from '@audiovibe/device-kit'
import { createElement, type JSX } from 'react'
import { DM7_CANVAS, DM7_REAR_CANVAS } from './layout'
import type { Dm7State } from './model/state'

const box = (w: number, h: number, label: string) =>
  createElement('div', { className: 'dm7-placeholder', style: { width: w, height: h } }, label)

export function Dm7View(props: DeviceViewProps<Dm7State>): JSX.Element {
  return box(DM7_CANVAS.width, DM7_CANVAS.height, props.label)
}

export function Dm7RearView(props: DeviceViewProps<Dm7State>): JSX.Element {
  return box(DM7_REAR_CANVAS.width, DM7_REAR_CANVAS.height, props.label)
}

export const dm7Views: DeviceViews<Dm7State> = { View: Dm7View, RearView: Dm7RearView }

export { dm7Model, DM7_JACKS, OUTPUT_JACKS, DM7_CANVAS, DM7_REAR_CANVAS } from './model'
export { createDm7State, parseDm7State, OFF_DB, GAIN_MIN, GAIN_MAX, type Dm7State } from './model/state'
