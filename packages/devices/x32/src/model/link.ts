// Channel and bus links (UM 5.2, 7.2.1 "Link"; X32 /config/chlink, buslink and linkcfg): an odd strip and
// the next one work as a stereo pair. An edit of one is repeated on the other. SETUP › config › Link says
// which parts follow: Delay + HA, EQ, Dynamics, Mute/Fader; the sends always do. Name, colour, input,
// and pan stay each side's own.

import type { Draft } from 'immer'
import { LINK_PREFS, type Bus, type Strip, type X32State } from './state'

type Part = [(typeof LINK_PREFS)[number] | null, string[]]
const PARTS: Part[] = [
  ['Delay + HA', ['gain', 'delay']],
  ['EQ', ['eq', 'lowCut']],
  ['Dynamics', ['gate', 'dyn']],
  ['Mute/Fader', ['fader', 'mute', 'dca', 'muteGroups']],
  [null, ['sends', 'matrix', 'lr', 'mono', 'monoLevel', 'solo']],
]

/** Copies `from`'s linked fields that differ from `before` to `to` (every linked field without `before`). */
function follow(s: X32State, before: object | null, from: object, to: object): void {
  const a = before as Record<string, unknown> | null
  const b = from as Record<string, unknown>
  const c = to as Record<string, unknown>
  for (const [pref, fields] of PARTS) {
    if (pref && !s.setup.linkPrefs[LINK_PREFS.indexOf(pref)]) continue
    for (const f of fields) if (f in b && (!a || a[f] !== b[f])) c[f] = JSON.parse(JSON.stringify(b[f]))
  }
}

/** Every pair of `list` after an edit from `old` to `next` (immer: an untouched object is the same one). */
function pairs(s: X32State, old: readonly (Strip | Bus)[], next: readonly (Strip | Bus)[], draft: Draft<Strip | Bus>[]): void {
  for (let k = 0; k + 1 < next.length; k += 2) {
    const side = next[k] !== old[k] ? 0 : next[k + 1] !== old[k + 1] ? 1 : -1
    if (side < 0) continue
    const at = k + side
    const other = k + 1 - side
    if (next[at].link !== old[at].link) {
      draft[other].link = next[at].link
      if (!next[at].link) continue
      // a new pair: both sides alike, hard left and right
      follow(s, null, next[at], draft[other])
      draft[k].pan = -100
      draft[k + 1].pan = 100
    } else if (next[at].link && (next[k] === old[k] || next[k + 1] === old[k + 1])) follow(s, old[at], next[at], draft[other])
  }
}

/** Repeats the edit from `old` to `next` on linked neighbours (in the draft of `next`). */
export function applyLinks(d: Draft<X32State>, old: X32State, next: X32State): void {
  if (old.strips !== next.strips) pairs(next, old.strips, next.strips, d.strips)
  if (old.buses !== next.buses) pairs(next, old.buses, next.buses, d.buses)
}
