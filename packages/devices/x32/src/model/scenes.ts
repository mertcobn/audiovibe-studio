// SCENES and LIBRARY (UM p33-36): a scene keeps the whole mix (every setting but the display pages,
// the scene list and the library); GO recalls the picked scene, UNDO goes back to before the last
// recall. A library preset keeps one channel's processing (not its fader, mute, solo or input).

import type { Draft } from 'immer'
import { parseX32State, SCENE_SLOTS, stripIndex, type Preset, type Scene, type Strip, type X32State } from './state'

/** The mix part of a state, as a scene stores it. */
export function snapOf(s: X32State): unknown {
  const { ui: _ui, scenes: _scenes, library: _library, ...mix } = s
  void _ui
  void _scenes
  void _library
  return JSON.parse(JSON.stringify(mix))
}

/** A state with the mix of `snap` and everything else of `s` (a broken snap repairs like a save). */
export function withSnap(s: X32State, snap: unknown): X32State {
  const mix = parseX32State({ ...(snap && typeof snap === 'object' ? snap : {}), version: 1 })
  return { ...mix, ui: s.ui, scenes: s.scenes, library: s.library }
}

export function saveScene(s: X32State, slot: number, name: string): X32State {
  if (slot < 0 || slot >= SCENE_SLOTS) return s
  const scenes = s.scenes.slice()
  scenes[slot] = { name: name.slice(0, 32), snap: snapOf(s) } satisfies Scene
  return { ...s, scenes, ui: { ...s.ui, scene: slot, sceneLoaded: slot } }
}

let undo: unknown = null

/** Recalls a scene (GO). Keeps what UNDO brings back. */
export function recallScene(s: X32State, slot: number): X32State {
  const sc = s.scenes[slot]
  if (!sc) return s
  undo = snapOf(s)
  const next = withSnap(s, sc.snap)
  return { ...next, ui: { ...next.ui, scene: slot, sceneLoaded: slot } }
}

export const canUndo = (): boolean => undo !== null

/** UNDO: the mix from before the last GO. */
export function undoRecall(s: X32State): X32State {
  if (undo === null) return s
  const next = withSnap(s, undo)
  undo = null
  return next
}

export function deleteScene(s: X32State, slot: number): X32State {
  if (!s.scenes[slot]) return s
  const scenes = s.scenes.slice()
  scenes[slot] = null
  return { ...s, scenes, ui: { ...s.ui, sceneLoaded: s.ui.sceneLoaded === slot ? -1 : s.ui.sceneLoaded } }
}

/** "Scene 03", the name the X32 gives a new scene. */
export const sceneName = (slot: number): string => `Scene ${String(slot).padStart(2, '0')}`

// ---- library ----

type Processing = Omit<Strip, 'fader' | 'mute' | 'solo' | 'source' | 'gain' | 'phantom'>

function processingOf(c: Strip): Processing {
  const { fader: _f, mute: _m, solo: _s, source: _src, gain: _g, phantom: _p, ...rest } = c
  void _f
  void _m
  void _s
  void _src
  void _g
  void _p
  return JSON.parse(JSON.stringify(rest))
}

export function savePreset(d: Draft<X32State>, slot: number, stripId: string): void {
  const k = stripIndex(stripId)
  if (k < 0 || slot < 0 || slot >= d.library.length) return
  const c = d.strips[k] as Strip
  d.library[slot] = { name: (c.name || stripId).slice(0, 32), strip: processingOf(c) } satisfies Preset
}

/** Loads a preset into a strip: its processing, kept fader, mute, solo, input and preamp. */
export function loadPreset(s: X32State, slot: number, stripId: string): X32State {
  const k = stripIndex(stripId)
  const p = s.library[slot]
  if (k < 0 || !p) return s
  const c = s.strips[k]
  const raw = { ...s, strips: s.strips.map((x, i) => (i === k ? { ...(p.strip as object), fader: c.fader, mute: c.mute, solo: c.solo, source: c.source, gain: c.gain, phantom: c.phantom } : x)) }
  const parsed = parseX32State(raw)
  return { ...s, strips: s.strips.map((x, i) => (i === k ? parsed.strips[k] : x)) }
}
