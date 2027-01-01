// The X32 on screen (one at a time, like the CL5): its state, edited by the front panel, heard at once
// by the mixer (audio/engine.ts) and saved by the panel a moment later. The panel loads it with
// loadX32 when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import { applyLinks } from './model/link'
import { forgetScenes } from './model/scenes'
import type { X32State } from './model/state'

export interface X32Live {
  deviceId: string | null
  state: X32State | null
}

export const x32Live = createStore<X32Live>(() => ({ deviceId: null, state: null }))

/** Puts a console on screen (or none, with null). */
export function loadX32(deviceId: string | null, state: X32State | null): void {
  forgetScenes()
  x32Live.setState({ deviceId, state: deviceId ? state : null })
}

/** One edit of the console on screen; a linked neighbour follows (model/link.ts). */
export function editX32(fn: (d: Draft<X32State>) => void): void {
  const s = x32Live.getState().state
  if (!s) return
  const next = produce(s, fn)
  x32Live.setState({ state: next === s ? s : produce(next, (d) => applyLinks(d, s, next)) })
}

/** A whole-state change of the console on screen (scenes, library). */
export function replaceX32(fn: (s: X32State) => X32State): void {
  const s = x32Live.getState().state
  if (!s) return
  const next = fn(s)
  if (next !== s) x32Live.setState({ state: next })
}

/** Called after every edit of the console on screen (not when one is loaded). */
export function onX32Edit(cb: (deviceId: string, state: X32State) => void): () => void {
  return x32Live.subscribe((s, old) => {
    if (s.deviceId && s.state && s.deviceId === old.deviceId && old.state && s.state !== old.state) cb(s.deviceId, s.state)
  })
}
