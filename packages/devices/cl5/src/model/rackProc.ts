// Rack units that process the sound (Mert, 10 Dec 2026: every processor processes). A unit with
// nothing to do (GEQ flat, PEQ flat, OFF, BLANK) is not listed: the console passes its input as
// before (rackPath.ts rackThrough) and the mixer does no work for it. A unit that processes runs
// in the mixer (audio/rackDsp.ts): fed through its patch, its output is a source column of its own
// (consoleSources.ts RACK_OUT_SOURCES) that its output port carries; inserted on a channel, it
// processes inside that channel's node (PRE EQ: before the EQ; PRE FADER, POST ON: after the
// dynamics; TODO(verify) POST ON is after the fader on the real console).

import type { ConsoleState } from './console'
import { coveredBy, parseRackPort, rackModule, type RackKind, type RackSide } from './rack'
import { insertOutSource, insertPasses, portOfSource } from './insert'
import { rackOutBase } from './consoleSources'
import type { RackSideProc } from '../audio/rackDsp'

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
  if (kind === 'premium' || coveredBy(c, kind, n) !== null) return null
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

/** Every slot's units, L and R. */
export function rackProcs(c: ConsoleState): [RackSideProc | null, RackSideProc | null][] {
  return RACK_SLOTS.map(({ kind, n }) => [rackSideProc(c, kind, n, 'L'), rackSideProc(c, kind, n, 'R')])
}

/** An insert through a processing rack unit: which unit, and whether it sits before the EQ. */
export interface ChannelInsert {
  slot: number
  side: 0 | 1
  pre: boolean
}

/** The processing rack units a channel's inserts go through, in order (INSERT 1, then 2; RM p21). */
export function channelInserts(c: ConsoleState, id: string): ChannelInsert[] {
  const ch = c.channels[id]
  if (!ch.insertOn || !insertPasses(c, id)) return []
  const out: ChannelInsert[] = []
  for (const k of [1, 2] as const) {
    const port = portOfSource(c.patch, insertOutSource(id, k))
    const r = port ? parseRackPort(port) : null
    if (!r || !r.input) continue
    if (!rackSideProc(c, r.kind, r.n, r.side)) continue
    out.push({ slot: rackSlotIndex(r.kind, r.n), side: r.side === 'L' ? 0 : 1, pre: ch.insertPoint === 'PRE EQ' })
  }
  return out
}
