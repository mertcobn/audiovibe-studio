// The cue list of SCENES › home (UM 7.13.1): numbered cues (1.0.0, 1.1.0, 1.1.1…), each with a scene, a
// snippet, both or none, and a MIDI event sent when it is loaded (UM 7.13.6). SETUP › config › Show
// Control picks whether GO, PREV and NEXT walk the cues, the scenes or the snippets.

import { recallScene, recallSnippet, markUndo } from './scenes'
import { CONFIG_PREFS, CUE_SLOTS, SCENE_SLOTS, type Cue, type CueMidi, type X32State } from './state'

/** "103.2.7" of 10327. */
export const cueNumber = (num: number): string => `${Math.floor(num / 100)}.${Math.floor(num / 10) % 10}.${num % 10}`

/** The three ways the 3rd encoder adds a cue: a new entry, or under the picked one (a subset, two deep). */
export const CUE_LEVELS = ['New', 'Sub x.1', 'Sub x.x.1'] as const

/** Adds a cue at `level` (CUE_LEVELS) and picks it; the console then works in cues. */
export function addCue(s: X32State, level: number): X32State {
  if (s.cues.length >= CUE_SLOTS) return s
  const at = s.cues[s.ui.cue]?.num ?? 0
  const step = level === 0 || !s.cues.length ? 100 : level === 1 ? 10 : 1
  // the numbers of its parent's level: 1.x.0 for a cue under 1, 1.2.x for one under 1.2
  const parent = step === 100 ? 0 : Math.floor(at / (step * 10)) * step * 10
  const span = step === 100 ? 100000 : step * 10
  const used = s.cues.filter((c) => c.num >= parent && c.num < parent + span).map((c) => c.num)
  const num = (Math.floor(Math.max(parent, ...used) / step) + 1) * step
  if (num >= parent + span) return s
  const cue: Cue = { num, name: '', skip: false, scene: -1, bit: -1, midi: { type: 0, ch: 1, p1: 0, p2: 0 } }
  const cues = [...s.cues, cue].sort((a, b) => a.num - b.num)
  const place = cues.indexOf(cue)
  const loaded = s.ui.cueLoaded
  return { ...s, cues, setup: { ...s.setup, showControl: 'Cues' }, ui: { ...s.ui, cue: place, cueLoaded: loaded >= place ? loaded + 1 : loaded } }
}

export function deleteCue(s: X32State, k: number): X32State {
  if (!s.cues[k]) return s
  const cues = s.cues.filter((_, i) => i !== k)
  const l = s.ui.cueLoaded
  return { ...s, cues, ui: { ...s.ui, cue: Math.max(0, Math.min(cues.length - 1, s.ui.cue)), cueLoaded: l === k ? -1 : l > k ? l - 1 : l } }
}

const midiOut = new Set<(m: CueMidi) => void>()
/** Told the MIDI event of every cue as it is loaded. */
export function onCueMidi(cb: (m: CueMidi) => void): () => void {
  midiOut.add(cb)
  return () => void midiOut.delete(cb)
}

/** The next place PREV (-1) or NEXT (1) stops at: over the skipped ones, or where it is. */
function nextOf(count: number, from: number, dir: number, skipped: (k: number) => boolean): number {
  for (let k = from + dir; k >= 0 && k < count; k += dir) if (!skipped(k)) return k
  return from
}

const ADVANCE = CONFIG_PREFS.indexOf('Scene Advance')

/** GO on a cue: its scene, then its snippet, and its MIDI event. */
export function recallCue(s: X32State, k: number): X32State {
  const c = s.cues[k]
  if (!c) return s
  let next = s
  if (c.scene >= 0) next = recallScene(next, c.scene)
  if (c.bit >= 0) next = recallSnippet(next, c.bit)
  markUndo(s)
  if (c.midi.type) for (const cb of midiOut) cb({ ...c.midi })
  return { ...next, ui: { ...next.ui, cueLoaded: k, cue: s.setup.prefs[ADVANCE] ? nextOf(s.cues.length, k, 1, (i) => s.cues[i].skip) : k } }
}

/** PREV / NEXT in the list Show Control names. */
export function stepShow(s: X32State, dir: number): X32State {
  const ui = { ...s.ui }
  if (s.setup.showControl === 'Cues') ui.cue = nextOf(s.cues.length, ui.cue, dir, (k) => s.cues[k].skip)
  else if (s.setup.showControl === 'Snippets') ui.snip = nextOf(SCENE_SLOTS, ui.snip, dir, () => false)
  else ui.scene = nextOf(SCENE_SLOTS, ui.scene, dir, (k) => s.sceneSkip[k])
  return { ...s, ui }
}
