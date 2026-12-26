// OVERLAY (OM p.340-343): offsets of −20…+10 dB on fader and MIX/MATRIX send levels. While it is on they are added
// to the levels themselves (clamped to −138…+10 dB, OM p.341 NOTE), and taken off again when it is turned off.

import type { Draft } from 'immer'
import { FADER_MAX, OFF_DB, type Pm7State } from './state'
import { hasSends, kindOf, levelOf, setLevel, stripOf } from './strips'
import { sendParam } from './params'

type S = Pm7State | Draft<Pm7State>
export const OFFSET_MIN = -20
export const OFFSET_MAX = 10

export const faderKey = (id: string) => `fader|${id}`
export const sendKey = (id: string, i: number) => `send|${id}|${i}`
export const offsetOf = (s: S, key: string) => s.overlay.offsets[key] ?? 0

/** Whether a fader or send can have an offset: not isolated, not a FIXED send, not at −∞ (OM p.341). */
export function editable(s: S, key: string): boolean {
  const [what, id, i] = key.split('|')
  if (s.overlay.exclude[id] || stripOf(s, id)?.isolate || !['ch', 'mix', 'mtx', 'st', 'dca'].includes(kindOf(id))) return false
  if (offsetOf(s, key)) return true
  return what === 'fader' ? levelOf(s, id).fader > OFF_DB : (sendParam(s, id, Number(i))?.value ?? OFF_DB) > OFF_DB
}

const round = (v: number) => Math.round(v * 100) / 100
function add(d: Draft<Pm7State>, key: string, db: number): void {
  const [what, id, i] = key.split('|')
  const to = (v: number) => (v <= OFF_DB ? v : round(Math.min(FADER_MAX, Math.max(OFF_DB, v + db))))
  if (what === 'fader') return setLevel(d, id, to(levelOf(d, id).fader))
  const x = stripOf(d, id)
  if (hasSends(x)) x.sends.level[Number(i)] = to(x.sends.level[Number(i)])
}

/** Adds (1) or takes off (−1) every offset. */
export function applyOffsets(d: Draft<Pm7State>, sign: 1 | -1): void {
  for (const [key, v] of Object.entries(d.overlay.offsets)) if (!d.overlay.exclude[key.split('|')[1]]) add(d, key, sign * v)
}
/** EXCLUDE of a strip (OM p.342): its offsets stay but do nothing. */
export function toggleExclude(d: Draft<Pm7State>, id: string): void {
  const mine = Object.entries(d.overlay.offsets).filter(([key]) => key.split('|')[1] === id)
  const out = !d.overlay.exclude[id]
  if (d.overlay.on) for (const [key, v] of mine) add(d, key, out ? -v : v)
  if (out) d.overlay.exclude[id] = true
  else delete d.overlay.exclude[id]
}
export function toggleOverlay(d: Draft<Pm7State>): void {
  d.overlay.on = !d.overlay.on
  if (!d.overlay.on) d.overlay.edit = false
  applyOffsets(d, d.overlay.on ? 1 : -1)
}
export function setOffset(d: Draft<Pm7State>, key: string, db: number): void {
  if (!editable(d, key)) return
  const next = round(Math.min(OFFSET_MAX, Math.max(OFFSET_MIN, db)))
  if (d.overlay.on) add(d, key, next - offsetOf(d, key))
  if (next) d.overlay.offsets[key] = next
  else delete d.overlay.offsets[key]
}
export function clearOffsets(d: Draft<Pm7State>): void {
  if (d.overlay.on) applyOffsets(d, -1)
  d.overlay.offsets = {}
}
