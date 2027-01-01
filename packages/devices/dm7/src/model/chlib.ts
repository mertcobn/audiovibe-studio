// CH LIBRARY (RM p.268-269): EQ (with its filters) and dynamics of a channel as presets; `focus` is what a recall brings back.

import type { Draft } from 'immer'
import { may } from './users'
import type { Channel, ChPreset, Dm7State } from './state'

/** Presets all the libraries hold together (RM p.269). */
export const LIB_MAX = 600
export const LIB_FOCUS = ['All', 'EQ', 'DYN1', 'DYN2']
type Part = 'eq' | 'hpf' | 'lpf' | 'dyn1' | 'dyn2'
const PARTS: Record<string, Part[]> = { All: ['eq', 'hpf', 'lpf', 'dyn1', 'dyn2'], EQ: ['eq', 'hpf', 'lpf'], DYN1: ['dyn1'], DYN2: ['dyn2'] }

export function storePreset(d: Draft<Dm7State>, ch: number, title: string): void {
  if (d.chLib.length >= LIB_MAX) return
  const c = d.channels[ch]
  d.chLib.push({ title: title || 'No Title', focus: 'All', data: JSON.stringify(Object.fromEntries(PARTS.All.map((k) => [k, c[k]]))) })
}
export function recallPreset(d: Draft<Dm7State>, at: number, ch: number): void {
  const p: ChPreset | undefined = d.chLib[at]
  if (!p) return
  if (!may(d, 'libRecall')) { d.ui.denied++; return }
  const data = JSON.parse(p.data) as Pick<Channel, Part>
  for (const k of PARTS[p.focus] ?? PARTS.All) if (data[k]) Object.assign(d.channels[ch][k], data[k])
}
