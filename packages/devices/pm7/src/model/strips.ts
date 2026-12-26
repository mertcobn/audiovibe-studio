// Strip names ('ch 1', 'mix 3', 'mtx 2', 'st a', 'dca 4', 'cue a', 'mon b'), what each fader of a bay holds
// (OM p.77-78: base layers, custom layers; p.234: DCA ROLL-OUT) and the few values every strip has.

import type { Draft } from 'immer'
import { BANKS, CHANNELS, DCAS, MATRICES, MIXES, MUTE_GROUPS, OFF_DB, type Bank, type Channel, type MixBus, type Pm7State, type Strip } from './state'

type S = Pm7State | Draft<Pm7State>
export type BayNo = 0 | 1 | 2
export const LAYERS = 6

export const numOf = (id: string) => Number(id.split(' ')[1]) - 1
export const kindOf = (id: string) => id.split(' ')[0]
const side = (id: string) => (id.endsWith('b') ? 1 : 0)

/** The channel or bus a name stands for; undefined for DCA, CUE, MONITOR and empty faders. */
export function stripOf(s: S, id: string): Strip | undefined {
  switch (kindOf(id)) {
    case 'ch': return s.channels[numOf(id)]
    case 'mix': return s.mixes[numOf(id)]
    case 'mtx': return s.matrices[numOf(id)]
    case 'st': return s.stereos[side(id)]
  }
}
export const isChannel = (x: unknown): x is Channel => !!x && typeof x === 'object' && 'phantom' in x
export const hasSends = (x: unknown): x is MixBus => !!x && typeof x === 'object' && 'sends' in x

/** Every strip that [SEL], [DEC] and [INC] can reach, in the console's order. */
export const SELECTABLE = [
  ...Array.from({ length: CHANNELS }, (_, i) => `ch ${i + 1}`), ...Array.from({ length: MIXES }, (_, i) => `mix ${i + 1}`),
  ...Array.from({ length: MATRICES }, (_, i) => `mtx ${i + 1}`), 'st a', 'st b',
]

/** The twelve strips of a layer, [] where the console has none (OM p.78, less the PM10's extra channels). */
export function layerIds(s: S, bay: number, bank: Bank, layer: number): string[] {
  const run = (kind: string, count: number, from: number) => Array.from({ length: Math.max(0, Math.min(12, count - from)) }, (_, i) => `${kind} ${from + i + 1}`)
  switch (bank) {
    case 'in1': return run('ch', 72, layer * 12)
    case 'in2': return run('ch', CHANNELS, 72 + layer * 12)
    case 'mix': return run('mix', MIXES, layer * 12)
    case 'mtx': return layer === 3 ? ['st a', 'st b'] : layer === 4 ? ['cue a', 'cue b', 'mon a', 'mon b'] : run('mtx', MATRICES, layer * 12)
    case 'dca': return run('dca', DCAS, layer * 12)
    default: return s.custom[bay][bank === 'c1' ? 0 : 1].slice(layer * 12, layer * 12 + 12) as string[]
  }
}
/** The layer's name on the display beside [A]-[F]. */
export function layerName(bank: Bank, layer: number, custom?: string[]): string {
  if (bank === 'c1' || bank === 'c2') return custom?.[(Number(bank[1]) - 1) * 6 + layer] ?? ''
  if (bank === 'mtx' && layer === 3) return 'ST A/B'
  if (bank === 'mtx' && layer === 4) return 'CUE/MON'
  const [tag, from, count] = { in1: ['IN ', 0, 72], in2: ['IN', 72, CHANNELS], mix: ['MX', 0, MIXES], mtx: ['MT', 0, MATRICES], dca: ['DCA', 0, DCAS] }[bank] as [string, number, number]
  const first = from + layer * 12
  return first < count ? `${tag}${String(first + 1).padStart(3)}-${String(first + 12).padStart(3)}` : ''
}

/** The bays a DCA of `bay` rolls out to: the other two (factory: every bay linked, NO. OF BAYS TO USE 2, OM p.355). */
export const rolloutBays = (bay: number) => [0, 1, 2].filter((b) => b !== bay)
export const dcaMembers = (s: S, dca: number) => SELECTABLE.filter((id) => stripOf(s, id)!.dca[dca])

/** The strip names on a bay's twelve faders ('' for an empty one). */
export function laneIds(s: S, bay: number): string[] {
  const { dca, bay: from, first } = s.ui.rollout
  const at = dca < 0 ? -1 : rolloutBays(from).slice(0, Number(s.prefs.rollBays)).indexOf(bay)
  const b = s.ui.bays[bay]
  const ids = at >= 0 ? dcaMembers(s, dca).slice(first + at * 12, first + at * 12 + 12) : layerIds(s, bay, b.bank as Bank, b.layer)
  return Array.from({ length: 12 }, (_, i) => ids[i] ?? '')
}
export const lastIndex = (bank: string, layer: number) => BANKS.indexOf(bank as Bank) * LAYERS + layer

/** Position in a strip's send columns of a bus named 'mix n' or 'mtx n'; -1 when that strip does not feed it. */
export function sendIndex(s: S, id: string, bus: string): number {
  const x = stripOf(s, id)
  if (!hasSends(x) || kindOf(id) === 'mtx') return -1
  if (kindOf(bus) === 'mix') return isChannel(x) ? numOf(bus) : -1
  return (isChannel(x) ? MIXES : 0) + numOf(bus)
}

/** Fader and [ON] of any strip. */
export function levelOf(s: S, id: string): { fader: number; on: boolean } {
  const k = kindOf(id)
  if (k === 'dca') return s.dcas[numOf(id)]
  if (k === 'cue') return { fader: s.cue.level[side(id)], on: s.cue.out[side(id)] }
  if (k === 'mon') return { fader: s.monitor.fader[side(id)], on: s.monitor.on[side(id)] }
  return stripOf(s, id) ?? { fader: OFF_DB, on: false }
}
export function setLevel(d: Draft<Pm7State>, id: string, db: number): void {
  const k = kindOf(id)
  if (k === 'cue') d.cue.level[side(id)] = db
  else if (k === 'mon') d.monitor.fader[side(id)] = db
  else {
    const x = k === 'dca' ? d.dcas[numOf(id)] : stripOf(d, id)
    if (x) x.fader = db
  }
}
export function toggleOn(d: Draft<Pm7State>, id: string): void {
  const k = kindOf(id)
  if (k === 'cue') d.cue.out[side(id)] = !d.cue.out[side(id)]
  else if (k === 'mon') d.monitor.on[side(id)] = !d.monitor.on[side(id)]
  else if (k === 'dca') d.dcas[numOf(id)].on = !d.dcas[numOf(id)].on
  else {
    const x = stripOf(d, id)
    if (!x) return
    // muted by a group: [ON] defeats the mute for this channel (OM p.237) and brings it back
    if (x.on && d.prefs.onMute === 'OVERRIDE' && groupMuted(d, x)) {
      if (d.override[id]) delete d.override[id]
      else d.override[id] = true
    } else x.on = !x.on
  }
}

export const groupMuted = (s: S, x: Strip) => !x.muteSafe && !x.isolate && Array.from({ length: MUTE_GROUPS }, (_, i) => s.muteGroups[i] && x.muteGroups[i]).some(Boolean)
/** Muted by a mute group or by a DCA that is off: its [ON] key flashes (OM p.233, p.235). */
export function isMuted(s: S, id: string): boolean {
  const x = stripOf(s, id)
  if (!x || x.isolate) return false
  return (groupMuted(s, x) && !s.override[id]) || x.dca.some((v, i) => v && !s.dcas[i].on)
}
