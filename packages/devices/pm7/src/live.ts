// The PM7 on screen (one mixer plays at a time): its state, edited by the front panel, heard at once by the mixer
// (audio/engine.ts) and saved by the panel a moment later. The panel loads it when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import type { Pm7State } from './model/state'

export interface Pm7Live {
  deviceId: string | null
  state: Pm7State | null
  /** UNIT IDs of the Rios on the PM7's Dante network (the panel's switched-on Rios). */
  units: number[]
}

export const pm7Live = createStore<Pm7Live>(() => ({ deviceId: null, state: null, units: [] }))

/** Puts a console on screen (or none, with null). */
export function loadPm7(deviceId: string | null, state: Pm7State | null): void {
  pm7Live.setState({ deviceId, state: deviceId ? state : null })
}

/** The Rios on the network (UNIT IDs); the same list changes nothing. */
export function setPm7Network(units: number[]): void {
  const sorted = [...units].sort((a, b) => a - b)
  if (sorted.join() !== pm7Live.getState().units.join()) pm7Live.setState({ units: sorted })
}

/** A whole-state change of the console on screen (its front panel). */
export function replacePm7(next: Pm7State): void {
  const { state } = pm7Live.getState()
  if (state && next !== state) pm7Live.setState({ state: next })
}
/** One edit of the console on screen. */
export function editPm7(fn: (d: Draft<Pm7State>) => void): void {
  const { state } = pm7Live.getState()
  if (state) replacePm7(produce(state, fn))
}

/** Called after every edit of the console on screen (not when one is loaded). */
export function onPm7Edit(cb: () => void): () => void {
  return pm7Live.subscribe((s, old) => {
    if (s.deviceId && s.deviceId === old.deviceId && s.state && old.state && s.state !== old.state) cb()
  })
}
