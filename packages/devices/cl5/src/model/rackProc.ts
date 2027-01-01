// Rack units that process the sound (Mert, 10 Dec 2026: every processor processes): GEQ, PEQ, the
// Automixer and the PREMIUM RACK processors. A unit with nothing to do (GEQ flat, PEQ flat, OFF,
// BLANK, a bypassed premium processor) is not listed: the console passes its input as
// before (rackPath.ts rackThrough) and the mixer does no work for it. A unit that processes runs
// in the mixer (audio/rackDsp.ts): fed through its patch, its output is a source column of its own
// (consoleSources.ts RACK_OUT_SOURCES) that its output port carries; inserted on a channel, it
// processes inside that channel's node (PRE EQ: before the EQ; PRE FADER, POST ON: after the
// dynamics; TODO(verify) POST ON is after the fader on the real console).

import type { ConsoleState } from './console'
import { coveredBy, parseRackPort, rackModule, type RackKind, type RackSide } from './rack'
import { insertOutSource, insertPasses, insertWorks, portOfSource } from './insert'
import { omniColumnOf, sourceColumnOf, type Source } from './sourceBasis'
import { rackOutBase } from './consoleSources'
import type { RackSideProc } from '../audio/rackDsp'
import { AUTOMIX_GROUPS, automixCount, effectiveMode } from './automix'

/** Every rack, in the mixer's order. */
export const RACK_SLOTS: { kind: RackKind; n: number }[] = [
  ...Array.from({ length: 16 }, (_, i) => ({ kind: 'geq' as const, n: i + 1 })),
  ...Array.from({ length: 8 }, (_, i) => ({ kind: 'fx' as const, n: i + 1 })),
  ...Array.from({ length: 8 }, (_, i) => ({ kind: 'premium' as const, n: i + 1 })),
]

export const rackSlotIndex = (kind: RackKind, n: number): number => (kind === 'geq' ? n - 1 : kind === 'fx' ? 15 + n : 23 + n)

/** Column of a rack unit's processed output. */
export const rackOutColumn = (inputs: number, kind: RackKind, n: number, side: RackSide): number => rackOutBase(inputs) + 2 * rackSlotIndex(kind, n) + (side === 'R' ? 1 : 0)

/** What a rack unit does to the sound, or null when it passes its input (or makes none). */
export function rackSideProc(c: ConsoleState, kind: RackKind, n: number, side: RackSide): RackSideProc | null {
  if (kind === 'premium') return premiumProc(c, n, side)
  // the Automixer in GEQ racks 1-8 (16ch) or 1-4 (8ch): channels L, R of rack 1, then rack 2 … (automix.ts automixPort)
  const am = automixCount(c)
  if (kind === 'geq' && am > 0 && n <= am / 2) {
    const ch = (n - 1) * 2 + (side === 'R' ? 1 : 0)
    const s = c.racks.automix
    const group = AUTOMIX_GROUPS.indexOf(s.ch[ch].group)
    return { kind: 'automix', ch, group, mode: effectiveMode(s, ch), weight: s.ch[ch].weight, mute: s.mute[group] }
  }
  if (coveredBy(c, kind, n) !== null) return null
  const m = rackModule(c, kind, n)
  const rack = kind === 'geq' ? c.racks.geq[n - 1] : c.racks.fx[n - 1]
  const u = side === 'L' ? 0 : 1
  if (m === '31BandGEQ' || m === 'Flex15GEQ') {
    if ((m === '31BandGEQ' && side === 'R') || !rack.on[u] || rack.bands[u].every((g) => g === 0)) return null
    return { kind: 'geq', bands: rack.bands[u] }
  }
  if (m === '8BandPEQ') {
    const p = rack.peq[u]
    if (!rack.on[u]) return null
    const flat = p.bands.every((b) => b.bypass || b.gain === 0) && !p.hpf.on && !p.lpf.on && p.notch.every((x) => !x.on)
    return flat ? null : { kind: 'peq', unit: p }
  }
  return null
}

/**
 * A premium processor (RM p145): DUAL, unit A on L and B on R; STEREO, unit A on both sides. BYPASS
 * (the window's button) passes the sound; the lower space of a two-space U76 is not a unit of its own.
 */
function premiumProc(c: ConsoleState, n: number, side: RackSide): RackSideProc | null {
  if (coveredBy(c, 'premium', n) !== null) return null
  const r = c.racks.premium[n - 1]
  if (r.module === 'BLANK') return null
  const u = r.mount === 'STEREO' || side === 'L' ? 0 : 1
  if (r.bypass[u]) return null
  return { kind: 'premium', type: r.module, params: { ...r.units[u] }, ...(r.mount === 'STEREO' ? { stereo: true } : {}) }
}

/** A unit whose insert the mixer runs, doing something or not: also a flat GEQ delays the sound (OM p54). */
function rackUnitThere(c: ConsoleState, kind: RackKind, n: number): boolean {
  const m = rackModule(c, kind, n)
  return kind === 'premium' ? m !== 'BLANK' : m === '31BandGEQ' || m === 'Flex15GEQ' || m === '8BandPEQ'
}

/** Every slot's units, L and R. */
export function rackProcs(c: ConsoleState): [RackSideProc | null, RackSideProc | null][] {
  return RACK_SLOTS.map(({ kind, n }) => [rackSideProc(c, kind, n, 'L'), rackSideProc(c, kind, n, 'R')])
}

/**
 * An insert through a processing rack unit: which unit, and whether it sits before the EQ. `col`:
 * an insert returning from an OMNI IN jack or a DANTE port instead: the source column whose signal replaces the
 * channel's from there on (-1: the jack has no column, silence); `slot` is then -1.
 */
export interface ChannelInsert {
  slot: number
  side: 0 | 1
  pre: boolean
  col?: number
}

/** The processing rack units and OMNI IN or DANTE returns a channel's inserts go through, in order (INSERT 1, then 2; RM p21). */
export function channelInserts(c: ConsoleState, id: string, device: Source = 1): ChannelInsert[] {
  const ch = c.channels[id]
  if (!ch.insertOn || !insertPasses(c, id)) return []
  const out: ChannelInsert[] = []
  for (const k of [1, 2] as const) {
    if (!insertWorks(c, id, k)) continue
    const omni = /^OMNI(\d+)$/.exec(ch.insertIn[k - 1] ?? '')
    if (omni) {
      out.push({ slot: -1, side: 0, pre: ch.insertPoint === 'PRE EQ', col: omniColumnOf(device, Number(omni[1])) })
      continue
    }
    const dante = /^DANTE(\d+)$/.exec(ch.insertIn[k - 1] ?? '')
    if (dante) {
      // the I/O device input on that port (DANTE INPUT PATCH); an unpatched port returns silence
      const src = c.dante.inputPatch[Number(dante[1]) - 1]
      out.push({ slot: -1, side: 0, pre: ch.insertPoint === 'PRE EQ', col: src ? sourceColumnOf(device, src, Infinity) : -1 })
      continue
    }
    const port = portOfSource(c.patch, insertOutSource(id, k))
    const r = port ? parseRackPort(port) : null
    if (!r || !r.input) continue
    if (!rackUnitThere(c, r.kind, r.n) && !rackSideProc(c, r.kind, r.n, r.side)) continue
    out.push({ slot: rackSlotIndex(r.kind, r.n), side: r.side === 'L' ? 0 : 1, pre: ch.insertPoint === 'PRE EQ' })
  }
  return out
}
