// The DM7 on screen (one mixer plays at a time): its state, edited by the front panel, heard at once
// by the mixer (audio/engine.ts) and saved by the panel a moment later. The panel loads it with
// loadDm7 when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import type { Dm7State } from './model/state'
import { forgetUndo } from './model/scenes'

export interface Dm7Live {
  deviceId: string | null
  state: Dm7State | null
  /** UNIT IDs of the Rios on the DM7's Dante network (the panel's switched-on Rios). */
  units: number[]
}

export const dm7Live = createStore<Dm7Live>(() => ({ deviceId: null, state: null, units: [] }))

/** Puts a console on screen (or none, with null). */
export function loadDm7(deviceId: string | null, state: Dm7State | null): void {
  forgetUndo()
  dm7Live.setState({ deviceId, state: deviceId ? state : null })
}

/** The Rios on the network (UNIT IDs); the same list changes nothing. */
export function setDm7Network(units: number[]): void {
  const sorted = [...units].sort((a, b) => a - b)
  if (JSON.stringify(sorted) !== JSON.stringify(dm7Live.getState().units)) dm7Live.setState({ units: sorted })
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
  if (next !== s) dm7Live.setState({ state: next })
}

/** Called after every edit of the console on screen (not when one is loaded). */
export function onDm7Edit(cb: (deviceId: string, state: Dm7State) => void): () => void {
  return dm7Live.subscribe((s, old) => {
    if (s.deviceId && s.state && s.deviceId === old.deviceId && old.state && s.state !== old.state) cb(s.deviceId, s.state)
  })
}
