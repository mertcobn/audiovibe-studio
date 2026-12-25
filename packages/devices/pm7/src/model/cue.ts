// [CUE] keys (OM p.170-174). Three groups, output under DCA under input: a cue on a group silences those under
// it, whose keys come back when it is defeated; it clears those over it. LAST CUE keeps one key a group, MIX CUE all.

import type { Draft } from 'immer'
import { CHANNELS, CUES, DCAS, MATRICES, MIXES, type Pm7State } from './state'
import { kindOf, numOf, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
const DCA0 = CHANNELS + MIXES + MATRICES + 2
/** Place in `cue.on`; -1: a strip without cue (CUE and MONITOR faders). */
export function cueIndex(id: string): number {
  switch (kindOf(id)) {
    case 'ch': return numOf(id)
    case 'mix': return CHANNELS + numOf(id)
    case 'mtx': return CHANNELS + MIXES + numOf(id)
    case 'st': return CHANNELS + MIXES + MATRICES + (id === 'st b' ? 1 : 0)
    case 'dca': return DCA0 + numOf(id)
  }
  return -1
}
/** Groups from the top: input, DCA, output. */
const GROUPS: [number, number][] = [[0, CHANNELS], [DCA0, DCA0 + DCAS], [CHANNELS, DCA0]]
const groupOf = (i: number) => GROUPS.findIndex(([a, b]) => i >= a && i < b)
const active = (s: S) => GROUPS.findIndex(([a, b]) => s.cue.on.slice(a, b).some(Boolean))

/** 'on', 'flash' (a channel of a cued DCA, OM p.233) or ''. */
export function cueLamp(s: S, id: string): '' | 'on' | 'flash' {
  const i = cueIndex(id)
  const g = active(s)
  if (i < 0 || g < 0) return ''
  if (groupOf(i) === g && s.cue.on[i]) return 'on'
  return g === 1 && !!stripOf(s, id)?.dca.some((v, n) => v && s.cue.on[DCA0 + n]) ? 'flash' : ''
}

/** A [CUE] key; with [SHIFT] it steps where the channel is cued: A, B, A+B (OM p.171). `alt`: ALTERNATE CUE (OM p.355). */
export function pressCue(d: Draft<Pm7State>, id: string, shift = false, alt = false): void {
  const i = cueIndex(id)
  if (i < 0) return
  const c = d.cue
  const g = groupOf(i)
  const lit = active(d) === g && c.on[i]
  if (alt) {
    if (c.dest[i] === 3) return
    c.dest[i] = 3 - c.dest[i]
  }
  if (shift) c.dest[i] = (c.dest[i] % 3) + 1
  else if (lit && !alt) {
    c.on[i] = false
    return
  }
  // coming back to a group that was silenced starts it afresh
  const fresh = active(d) !== g
  const clear = ([a, b]: [number, number]) => c.on.fill(false, a, b)
  GROUPS.forEach((r, k) => { if (k < g || (k === g && fresh)) clear(r) })
  // LAST CUE: the key alone on each bus it goes to
  for (let k = GROUPS[g][0]; k < GROUPS[g][1]; k++) if (k !== i && [1, 2].some((b) => !c.mix[b - 1] && c.dest[i] & b && c.dest[k] & b)) c.on[k] = false
  c.on[i] = true
}
export function clearCue(d: Draft<Pm7State>, bus = 3): void {
  for (let i = 0; i < CUES; i++) if (d.cue.dest[i] & bus) d.cue.on[i] = false
}
/** Strips sounding on CUE A (1) or B (2). */
export function cued(s: S, bus: 1 | 2): number[] {
  const g = active(s)
  if (g < 0) return []
  const [a, b] = GROUPS[g]
  return Array.from({ length: b - a }, (_, k) => a + k).filter((i) => s.cue.on[i] && s.cue.dest[i] & bus)
}

let solos: { cue: unknown; cued: Set<number>; group: number } | undefined
/** SOLO (OM p.175-176): what is neither cued nor on SOLO SAFE is muted: other inputs under an INPUT or DCA cue, other buses under an OUTPUT cue. */
export function soloMuted(s: S, id: string): boolean {
  if (!s.cue.solo) return false
  if (solos?.cue !== s.cue) solos = { cue: s.cue, cued: new Set([...cued(s, 1), ...cued(s, 2)]), group: active(s) }
  const { cued: on, group } = solos
  const i = cueIndex(id)
  const x = stripOf(s, id)
  if (!on.size || !x || x.soloSafe || on.has(i)) return false
  if (group === 2) return kindOf(id) !== 'ch'
  if (group === 1 && x.dca.some((v, n) => v && on.has(DCA0 + n))) return false
  return kindOf(id) === 'ch'
}
