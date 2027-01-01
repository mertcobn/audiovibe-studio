// The DM7 on screen (one mixer plays at a time): its state, edited by the front panel, heard at once
// by the mixer (audio/engine.ts) and saved by the panel a moment later. The panel loads it with
// loadDm7 when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import type { Dm7State } from './model/state'
import { mountOnline, type Online } from './model/danteNet'
import { forgetUndo } from './model/scenes'

export interface Dm7Live {
  deviceId: string | null
  state: Dm7State | null
  /** UNIT IDs of the Rios on the DM7's Dante network (the panel's switched-on Rios). */
  units: number[]
  /** The same Rios with their models (I/O DEVICE). */
  online: Online[]
  /** A DM7 Control is connected (switched on beside this DM7). */
  ctl: boolean
  /** A cable with a signal in AES/EBU IN 1/2, 3/4. */
  aes: boolean[]
}

export const dm7Live = createStore<Dm7Live>(() => ({ deviceId: null, state: null, units: [], online: [], ctl: false, aes: [false, false] }))

/** The Rios of the network that no place of Device Mount holds yet are mounted. */
const withOnline = (s: Dm7State, online: readonly Online[]) => produce(s, (d) => { mountOnline(d, online) })

/** Puts a console on screen (or none, with null). */
export function loadDm7(deviceId: string | null, state: Dm7State | null): void {
  forgetUndo()
  dm7Live.setState({ deviceId, state: deviceId && state ? withOnline(state, dm7Live.getState().online) : null })
}

/** The Rios on the network (UNIT IDs); the same list changes nothing. */
export function setDm7Network(units: number[]): void {
  const sorted = [...units].sort((a, b) => a - b)
  if (JSON.stringify(sorted) !== JSON.stringify(dm7Live.getState().units)) dm7Live.setState({ units: sorted })
}

/** A DM7 Control on or off the network. */
export function setDm7Control(on: boolean): void {
  if (on !== dm7Live.getState().ctl) dm7Live.setState({ ctl: on })
}

/** The Rios on the network with their models ('Rio3224-D3'); the same list changes nothing. */
export function setDm7Devices(list: readonly Online[]): void {
  const online = [...list].sort((a, b) => a.unit - b.unit)
  const { state, online: old } = dm7Live.getState()
  if (JSON.stringify(old) !== JSON.stringify(online)) dm7Live.setState({ online, state: state && withOnline(state, online) })
}

/** What a Rio already had set, learnt without it being an edit of the console. */
let learning = false
export function learnDm7(fn: (d: Draft<Dm7State>) => void): void {
  learning = true
  try { editDm7(fn) } finally { learning = false }
}

const finders = new Set<(unit: number) => void>()
/** DEVICE IDENTIFY: the UNIT ID of the Rio that has to show itself. */
export const identifyRio = (unit: number): void => finders.forEach((f) => f(unit))
export function onDm7Identify(cb: (unit: number) => void): () => void {
  finders.add(cb)
  return () => void finders.delete(cb)
}

/** One edit of the console on screen. */
export function editDm7(fn: (d: Draft<Dm7State>) => void): void {
  const s = dm7Live.getState().state
  if (!s) return
  dm7Live.setState({ state: produce(s, fn) })
}

/** A whole-state change of the console on screen (scenes, library). */
export function replaceDm7(fn: (s: Dm7State) => Dm7State): void {
  const s = dm7Live.getState().state
  if (!s) return
  const next = fn(s)
  // a settings file loaded brings its own Device Mount
  if (next !== s) dm7Live.setState({ state: next.dante === s.dante ? next : withOnline(next, dm7Live.getState().online) })
}

/** Called after every edit of the console on screen (not when one is loaded). */
export function onDm7Edit(cb: (deviceId: string, state: Dm7State) => void): () => void {
  return dm7Live.subscribe((s, old) => {
    // a scene preview is not the console's mix
    if (s.state?.ui.preview) return
    if (!learning && s.online === old.online && s.deviceId && s.state && s.deviceId === old.deviceId && old.state && s.state !== old.state) cb(s.deviceId, s.state)
  })
}
