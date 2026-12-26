// The PM7 on screen (one mixer plays at a time): its state, edited by the front panel, heard at once by the mixer
// (audio/engine.ts) and saved by the panel a moment later. The panel loads it when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import { endPulses, faderStarts } from './model/gpo'
import type { IoRack, Pm7State } from './model/state'

export interface Pm7Live {
  deviceId: string | null
  state: Pm7State | null
  /** UNIT IDs of the Rios on the PM7's Dante network (the panel's switched-on Rios). */
  units: number[]
  /** The RPio622s on its TWINLANe network. */
  racks: IoRack[]
}

export const pm7Live = createStore<Pm7Live>(() => ({ deviceId: null, state: null, units: [], racks: [] }))
const same = (a: IoRack[], b: IoRack[]) => JSON.stringify(a) === JSON.stringify(b)
const withRacks = (s: Pm7State, racks: IoRack[]): Pm7State => (same(s.racks, racks) ? s : { ...s, racks })

/** Puts a console on screen (or none, with null). */
export function loadPm7(deviceId: string | null, state: Pm7State | null): void {
  pm7Live.setState({ deviceId, state: deviceId && state ? withRacks(state, pm7Live.getState().racks) : null })
}

/** The Rios on the network (UNIT IDs); the same list changes nothing. */
export function setPm7Network(units: number[]): void {
  const sorted = [...units].sort((a, b) => a - b)
  if (sorted.join() !== pm7Live.getState().units.join()) pm7Live.setState({ units: sorted })
}

/** The RPio622s on TWINLANe; a CSD-R7 sees M1-M8 only (System Setup Guide p.36). */
export function setPm7Racks(list: IoRack[]): void {
  const racks = list.filter((r) => r.unit >= 1 && r.unit <= 8).sort((a, b) => a.unit - b.unit)
  const { state, racks: old } = pm7Live.getState()
  if (!same(old, racks)) pm7Live.setState({ racks, state: state && withRacks(state, racks) })
}

/** A whole-state change of the console on screen (its front panel). */
export function replacePm7(next: Pm7State): void {
  const { state } = pm7Live.getState()
  if (!state || next === state) return
  const done = faderStarts(state, next)
  pm7Live.setState({ state: done })
  // a pulse of a GPI OUT port ends by itself
  const until = Math.max(...done.ui.gpo)
  if (until > 0 && done.ui.gpo !== state.ui.gpo) setTimeout(() => editPm7((d) => endPulses(d, Date.now())), Math.max(1, until - Date.now()))
}
/** One edit of the console on screen. */
export function editPm7(fn: (d: Draft<Pm7State>) => void): void {
  const { state } = pm7Live.getState()
  if (state) replacePm7(produce(state, fn))
}

/** Called after every edit of the console on screen (not when one is loaded or a rack joins its network). */
export function onPm7Edit(cb: () => void): () => void {
  return pm7Live.subscribe((s, old) => {
    if (s.deviceId && s.deviceId === old.deviceId && s.state && old.state && s.state !== old.state && s.racks === old.racks) cb()
  })
}
