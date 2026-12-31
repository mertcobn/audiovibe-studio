// Reverb in the EFFECT racks (Mert, 15th session: the reverbs are heard). The other effect types
// are made by audio/fxTypes.ts; rackEffect.ts picks between the two.
//
// An EFFECT rack with a reverb type makes a reverb sound from its input (audio/reverbDsp.ts, in
// the mixer). The rack's outputs carry the input × (100 − MIX BAL)% and the reverb × MIX BAL%
// (RM p141 9: "Adjusts the balance between the original sound and effect sound … If you are using
// the effect via send and return, set this to 100% (effect sound only)"). BYPASS on: the input
// passes unprocessed. The reverb sound is a source column of its own (consoleSources.ts
// fxWetColumn), so it reaches the buses, ports, jacks, stage and meters like any other signal.
//
// Every parameter of the reverb types reaches the reverb (audio/reverbDsp.ts says how each one
// acts); REV-X DECAY is the envelope: how slowly the late reverb swells in (0-53 → 0-0.15 s,
// TODO(verify) the curve against a real REV-X). The tone follows the type (HALL, ROOM,
// STAGE, PLATE).

import type { ConsoleState } from './console'
import { coveredBy, rackModule } from './rack'
import type { ReverbSettings, ReverbTone } from '../audio/reverbDsp'
import { createEffect, type ParamValue } from './effect'

/** Effect types that make a reverb, and their tone (RM Data List: Effect Type List). */
const REVERB_TYPES: Record<string, ReverbTone | 'st'> = {
  'REV-X HALL': 'hall',
  'REV-X ROOM': 'room',
  'REV-X PLATE': 'plate',
  'REVERB HALL': 'hall',
  'REVERB ROOM': 'room',
  'REVERB STAGE': 'stage',
  'REVERB PLATE': 'plate',
  // ST REVERB: REV TYPE Hall, Room, Stage or Plate
  'ST REVERB': 'st',
}

const ST_TYPES: Record<string, ReverbTone> = { Hall: 'hall', Room: 'room', Stage: 'stage', Plate: 'plate' }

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
  const p = startValues(r.effect, r.fx.params)
  const tone = t === 'st' ? (ST_TYPES[String(p['REV TYPE'])] ?? 'hall') : t
  // times are kept in ms, frequencies in Hz (effect.ts); a named value (THRU, OFF) or a missing knob is undefined
  const num = (k: string) => (typeof p[k] === 'number' && Number.isFinite(p[k]) ? p[k] : undefined)
  const sec = (k: string, d: number) => (num(k) ?? d) / 1000
  const pct = (k: string) => (num(k) === undefined ? undefined : num(k)! / 100)
  const gate = num('GATE LVL')
  return {
    tone,
    time: sec('REV TIME', 2000),
    preDelay: sec('INI. DLY', 0),
    hiRatio: num('HI. RATIO'),
    loRatio: num('LO. RATIO'),
    loFreq: num('LO.FREQ'),
    diffusion: num('DIFF.'),
    // ROOM SIZE 0-28 (REV-X): 20 is the tone's own size. TODO(verify) the scale
    size: num('ROOM SIZE') === undefined ? undefined : Math.min(1.4, Math.max(0.25, num('ROOM SIZE')! / 20)),
    density: pct('DENSITY'),
    erDelay: num('E/R DLY') === undefined ? undefined : num('E/R DLY')! / 1000,
    erBal: pct('E/R BAL.'),
    hpf: num('HPF') ?? 0,
    lpf: num('LPF') ?? 0,
    gate: gate === undefined ? null : { level: gate, attack: sec('ATTACK', 0), hold: sec('HOLD', 0), decay: sec('DECAY', 0) },
    // REV-X DECAY 0-53 (the REVERB types' DECAY is the gate's, above)
    ...(r.effect.startsWith('REV-X') ? { envelope: ((num('DECAY') ?? 32) / 53) * 0.15 } : {}),
  }
}

/**
 * Racks made before the reverb knobs worked hold the ends of the ranges as guessed starting values
 * (HI. RATIO and LO. RATIO 0.1, DIFF. 0, ...). Untouched, they play the starting values of today.
 */
function startValues(type: string, p: Record<string, ParamValue>): Record<string, ParamValue> {
  if (!(p['HI. RATIO'] === 0.1 && p['LO. RATIO'] === 0.1 && p['DIFF.'] === 0)) return p
  const fresh = createEffect(type).params
  const out = { ...p }
  for (const k of ['HI. RATIO', 'LO. RATIO', 'DIFF.', 'ROOM SIZE', 'DENSITY', 'DECAY']) if (k in fresh && (p[k] === 0 || p[k] === 0.1)) out[k] = fresh[k]
  return out
}

/** MIX BAL. of rack n as a 0-1 share of the effect sound. */
export function rackMixBal(c: ConsoleState, n: number): number {
  const v = c.racks.fx[n - 1].fx.mixBal
  return Math.min(1, Math.max(0, (Number.isFinite(v) ? v : 100) / 100))
}
