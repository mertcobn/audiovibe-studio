// Reverb in the EFFECT racks (Mert, 15th session: the reverbs are heard; the other effects, the
// EQ, dynamics, GEQ/PEQ and Premium Rack still pass their input unprocessed, CLAUDE.md rule 1).
//
// An EFFECT rack with a reverb type makes a reverb sound from its input (audio/reverbDsp.ts, in
// the mixer). The rack's outputs carry the input × (100 − MIX BAL)% and the reverb × MIX BAL%
// (RM p141 9: "Adjusts the balance between the original sound and effect sound … If you are using
// the effect via send and return, set this to 100% (effect sound only)"). BYPASS on: the input
// passes unprocessed. The reverb sound is a source column of its own (consoleSources.ts
// fxWetColumn), so it reaches the buses, ports, jacks, stage and meters like any other signal.
//
// Only REV TIME and INI. DLY are used; the tone follows the type (HALL, ROOM, PLATE). The real
// REV-X and REVERB algorithms and their other parameters are not modelled.

import type { ConsoleState } from './console'
import { coveredBy, rackModule } from './rack'
import type { ReverbSettings, ReverbTone } from '../audio/reverbDsp'

/** Effect types that make a reverb, and their tone (RM Data List: Effect Type List). */
const REVERB_TYPES: Record<string, ReverbTone | 'st'> = {
  'REV-X HALL': 'hall',
  'REV-X ROOM': 'room',
  'REV-X PLATE': 'plate',
  'REVERB HALL': 'hall',
  'REVERB ROOM': 'room',
  'REVERB STAGE': 'hall',
  'REVERB PLATE': 'plate',
  // ST REVERB: REV TYPE Hall, Room, Stage or Plate
  'ST REVERB': 'st',
}

const ST_TYPES: Record<string, ReverbTone> = { Hall: 'hall', Room: 'room', Stage: 'hall', Plate: 'plate' }

/** Is the effect type one that makes a reverb sound? */
export const isReverbType = (type: string): boolean => type in REVERB_TYPES

/**
 * The reverb of EFFECT rack n (1-8), or null when it makes none: no EFFECT mounted, not a reverb
 * type, or BYPASS on.
 */
export function rackReverb(c: ConsoleState, n: number): ReverbSettings | null {
  if (coveredBy(c, 'fx', n) !== null || rackModule(c, 'fx', n) !== 'EFFECT') return null
  const r = c.racks.fx[n - 1]
  const t = REVERB_TYPES[r.effect]
  if (!t || r.bypass) return null
  const p = r.fx.params
  const tone = t === 'st' ? (ST_TYPES[String(p['REV TYPE'])] ?? 'hall') : t
  // times are kept in ms (effect.ts)
  const ms = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d) / 1000
  return { tone, time: ms(p['REV TIME'], 2000), preDelay: ms(p['INI. DLY'], 0) }
}

/** MIX BAL. of rack n as a 0-1 share of the effect sound. */
export function rackMixBal(c: ConsoleState, n: number): number {
  const v = c.racks.fx[n - 1].fx.mixBal
  return Math.min(1, Math.max(0, (Number.isFinite(v) ? v : 100) / 100))
}
