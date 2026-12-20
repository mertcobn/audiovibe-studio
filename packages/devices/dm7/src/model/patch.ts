// Where each DM7 channel takes its signal and where the Rio outputs get theirs (RM PATCH p.159-168,
// I/O DEVICE p.169-200). Mert, 19 Aralık 2026: on a console that works with a Rio the sources come
// from the Rio over Dante by default, like a real show; the rear INPUT jacks are plugged by hand.
//
// TODO(verify) the DM7's factory input patch. Here, like a CL's DANTE INPUT PATCH by UNIT ID: the Rio
// with UNIT ID u fills DANTE (u-1)*32+1 … u*32 and DANTE n plays on CH n. A channel with no Rio input on
// the network plays INPUT n of the rear (CH 1-32), else nothing.
//
// The PATCH screen (ui/screen) sets a channel's Input A by hand: 'OMNI n' (rear INPUT n), 'DANTE n' (the
// Rio input behind DANTE n), 'NONE'; '' keeps the factory rule above.

import { N_STRIPS } from '../audio/protocol'

/** Inputs on the back (INPUT 1-32). */
export const LOCAL_INPUTS = 32
/** Dante inputs one Rio3224 fills. */
export const DANTE_PER_UNIT = 32
/** Analog OUTPUT jacks of a Rio3224. */
export const RIO_OUTS = 16

/** Dante inputs of the DM7 (data sheet: 144 in). */
export const DANTE_INPUTS = 144

/** Input port categories the patch selection window offers, with their port count (RM p.162). */
/** FX rack outputs a channel can take (RACK p.349 FOR SEND RETURN): FX n L = 'FX 2n-1', R = 'FX 2n'. */
export const FX_OUTS = 32

export const INPUT_CATEGORIES: readonly { name: 'OMNI' | 'DANTE' | 'FX'; count: number }[] = [
  { name: 'OMNI', count: LOCAL_INPUTS },
  { name: 'DANTE', count: DANTE_INPUTS },
  { name: 'FX', count: FX_OUTS },
]

/** A hand-set Input A as [category, port number], null for '' or a broken entry, 'NONE' for none. */
function parseSource(src: string): ['OMNI' | 'DANTE' | 'FX', number] | 'NONE' | null {
  if (src === 'NONE') return 'NONE'
  const m = /^(OMNI|DANTE|FX) (\d+)$/.exec(src)
  if (!m) return null
  const cat = INPUT_CATEGORIES.find((c) => c.name === m[1])!
  const n = Number(m[2])
  return n >= 1 && n <= cat.count ? [cat.name, n] : null
}

/** Port of DANTE n: the input of the Rio whose UNIT ID covers it, when that Rio is on the network. */
function dantePort(n: number, units: readonly number[]): string | null {
  const unit = Math.floor((n - 1) / DANTE_PER_UNIT) + 1
  return units.includes(unit) ? `Y${unit}.${((n - 1) % DANTE_PER_UNIT) + 1}` : null
}

/** The engine's port of CH `ch` (0-based): 'Y<unit>.<n>' for a Rio input, '<device>:IN<n>' for the rear, null for none. */
export function channelPort(deviceId: string, ch: number, units: readonly number[], src = ''): string | null {
  const set = parseSource(src)
  if (set === 'NONE' || set?.[0] === 'FX') return null
  if (set) return set[0] === 'OMNI' ? `${deviceId}:IN${set[1]}` : dantePort(set[1], units)
  const unit = Math.floor(ch / DANTE_PER_UNIT) + 1
  if (units.includes(unit)) return `Y${unit}.${(ch % DANTE_PER_UNIT) + 1}`
  return ch < LOCAL_INPUTS ? `${deviceId}:IN${ch + 1}` : null
}

/**
 * The patch each channel plays: its Input A, or its Input B when Input Select is on B (a blank Input B plays
 * nothing). Pass this, not `patch.inputs`, wherever the signal is taken.
 */
export function activeInputs(patch: { inputs: readonly string[]; inputsB?: readonly string[]; useB?: readonly boolean[] }): string[] {
  return patch.inputs.map((a, ch) => (patch.useB?.[ch] ? patch.inputsB?.[ch] || 'NONE' : a))
}

/** What Input B of a channel shows: its port, or '----' when blank. */
export function patchLabelB(src: string): string {
  const set = parseSource(src)
  if (!set || set === 'NONE') return '----'
  return set[0] === 'FX' ? fxOutLabel(set[1]) : `${set[0]} ${set[1]}`
}

/** Every channel's port (N_STRIPS); `inputs`: what each channel plays (activeInputs). */
export function channelPorts(deviceId: string, units: readonly number[], inputs: readonly string[] = []): (string | null)[] {
  return Array.from({ length: N_STRIPS }, (_, ch) => channelPort(deviceId, ch, units, inputs[ch] ?? ''))
}

/** What the Input A button of CH `ch` shows: 'OMNI 5', 'DANTE 33' or '----'. */
export function patchLabel(ch: number, units: readonly number[], src: string): string {
  const set = parseSource(src)
  if (set === 'NONE') return '----'
  if (set?.[0] === 'FX') return fxOutLabel(set[1])
  if (set) return `${set[0]} ${set[1]}`
  const unit = Math.floor(ch / DANTE_PER_UNIT) + 1
  if (units.includes(unit)) return `DANTE ${ch + 1}`
  return ch < LOCAL_INPUTS ? `OMNI ${ch + 1}` : '----'
}

/** 'FX2 L' for FX output 3 (1-based). */
export const fxOutLabel = (n: number): string => `FX${Math.ceil(n / 2)} ${n % 2 ? 'L' : 'R'}`

/** Per channel, the FX rack output (0-based, L = even) it takes, -1 for none (the worklet's `rack.returns`). */
export function fxReturns(inputs: readonly string[]): number[] {
  return Array.from({ length: N_STRIPS }, (_, ch) => {
    const set = parseSource(inputs[ch] ?? '')
    return set !== 'NONE' && set?.[0] === 'FX' ? set[1] - 1 : -1
  })
}

/**
 * Patches `src` to CH `ch` and, with Sequential Patch `seq` > 1, the next port of the same category to
 * each next channel, stopping at the last port or channel (RM p.162).
 */
export function patchInputs(inputs: string[], ch: number, src: string, seq = 1): void {
  const set = parseSource(src)
  for (let k = 0; k < seq && ch + k < inputs.length; k++) {
    if (set === 'NONE' || !set) {
      inputs[ch + k] = set === 'NONE' ? 'NONE' : ''
      continue
    }
    const n = set[1] + k
    if (n > INPUT_CATEGORIES.find((c) => c.name === set[0])!.count) break
    inputs[ch + k] = `${set[0]} ${n}`
  }
}

/**
 * What an output port can play (RM p.166; training video #12, 7:02: after the Matrix channels "the Main Stereo outputs,
 * Monitor A and B, Cue A and B"): MIX 1-48, MATRIX 1-12, STEREO A/B L/R, MONITOR A/B L/R, CUE A L/R, or nothing. This
 * console has one cue bus (CUE A); CUE B and the talkback and MON METER outputs are not here.
 */
export const OUTPUT_SOURCES: readonly string[] = [
  ...Array.from({ length: 48 }, (_, k) => `mix${k + 1}`),
  ...Array.from({ length: 12 }, (_, k) => `mtx${k + 1}`),
  'stL',
  'stR',
  'stbL',
  'stbR',
  'monAL',
  'monAR',
  'monBL',
  'monBR',
  'cueL',
  'cueR',
  'off',
]

const OUT_NAMES: Record<string, string> = {
  stL: 'ST L', stR: 'ST R', stbL: 'ST B L', stbR: 'ST B R', monAL: 'MON A L', monAR: 'MON A R', monBL: 'MON B L', monBR: 'MON B R', cueL: 'CUE A L', cueR: 'CUE A R',
}

/** An output port's source as the console names it. */
export function outputLabel(src: string): string {
  if (!OUTPUT_SOURCES.includes(src) || src === 'off') return '----'
  if (OUT_NAMES[src]) return OUT_NAMES[src]
  const m = /^(mix|mtx)(\d+)$/.exec(src)!
  return `${m[1] === 'mix' ? 'MIX' : 'MATRIX'} ${m[2]}`
}

/**
 * The Rio outputs the DM7 drives over Dante, each with the OMNI OUT it plays like: OUTPUT k of every Rio
 * plays what OMNI OUT k plays (factory MIX k). TODO(verify) the DM7's factory Dante output patch.
 */
export function rioOutJacks(units: readonly number[]): { jack: string; omni: string }[] {
  return units.flatMap((u) => Array.from({ length: RIO_OUTS }, (_, k) => ({ jack: `Y${u}.OUT${k + 1}`, omni: `OUT${k + 1}` })))
}
