// ST IN LR-MONO SELECT (RM p42-43, V3): the signals sent to a stereo input channel can be
// temporarily set as mono. The setting belongs to the ST IN pair (both sides hold the same value).

import { omniColumnOf, sourceColumnOf, type Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { danteSourceOf } from './headamp'
import type { DanteSource } from './dante'
import { channelKind, stereoPartner } from './ids'
import { oscRow } from './oscillator'
import { zeroRow } from './consoleSources'

/**
 * LR: normal stereo. LL: only the L channel, sent to both sides (L-MONO). RR: only the R
 * channel (R-MONO). MONO: L and R mixed and sent to both sides (LR-MONO) (RM p42-43).
 */
export type LrMono = 'LR' | 'LL' | 'RR' | 'MONO'

/** Order of the OVERVIEW toggle button (RM p43). */
export const LR_MONO_CYCLE: LrMono[] = ['LR', 'LL', 'RR', 'MONO']

export function nextLrMono(m: LrMono): LrMono {
  return LR_MONO_CYCLE[(LR_MONO_CYCLE.indexOf(m) + 1) % LR_MONO_CYCLE.length]
}

/** Sets the mode on both sides of an ST IN channel. Other channels have no LR-MONO SELECT. */
export function setLrMono(c: ConsoleState, id: string, m: LrMono): void {
  if (channelKind(id) !== 'stin') return
  for (const side of [id, stereoPartner(id)!]) c.channels[side].lrMono = m
}

/**
 * Input channels whose patched signal reaches this channel: itself, or for an ST IN side the
 * L, the R or both inputs of the pair (RM p42-43 block diagrams).
 */
export function signalSides(c: ConsoleState, id: string): string[] {
  if (channelKind(id) !== 'stin') return [id]
  const isL = id.endsWith('L')
  const l = isL ? id : stereoPartner(id)!
  const r = isL ? stereoPartner(id)! : id
  switch (c.channels[id].lrMono) {
    case 'LL':
      return [l]
    case 'RR':
      return [r]
    case 'MONO':
      return [l, r]
    default:
      return [id]
  }
}

/** Dante sources feeding an input channel after LR-MONO SELECT (none when unpatched). */
export function channelSources(c: ConsoleState, id: string): DanteSource[] {
  return signalSides(c, id)
    .map((s) => danteSourceOf(c, s))
    .filter((s): s is DanteSource => s !== undefined)
}

/**
 * The signal patched to an input channel, after LR-MONO SELECT, as linear gains from each input of
 * an I/O device (index 0 = input 1; the oscillator columns follow, oscillator.ts): a DANTE port carries one device input, a rack output (FX1L,
 * GEQ3R, PR2L…) carries whatever `returns` says it returns (rackPath.ts). Null when nothing that
 * carries signal is patched.
 */
export function channelInputRow(c: ConsoleState, id: string, device: Source, inputs: number, returns: Record<string, number[]> = {}): number[] | null {
  // The oscillator switch at the start of the channel (oscillator.ts). TODO(verify): it comes after
  // LR-MONO SELECT (the V3 function is not in the OM p63 block diagram).
  const osc = oscRow(c, id, inputs)
  if (osc) return osc
  let row: number[] | null = null
  for (const side of signalSides(c, id)) {
    const dante = danteSourceOf(c, side)
    const ret = returns[c.patch.input[side] ?? '']
    const omni = /^OMNI(\d+)$/.exec(c.patch.input[side] ?? '')
    const col = dante ? sourceColumnOf(device, dante, inputs) : omni ? omniColumnOf(device, Number(omni[1])) : -1
    if (col >= 0) (row ??= zeroRow(inputs))[col] += 1
    else if (ret) {
      const r = (row ??= zeroRow(inputs))
      ret.forEach((g, i) => (r[i] += g))
    }
  }
  return row
}
