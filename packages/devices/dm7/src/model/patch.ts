// Where each DM7 channel takes its signal and where the Rio outputs get theirs (RM PATCH p.159-168,
// I/O DEVICE p.169-200). Mert, 19 Aralık 2026: on a console that works with a Rio the sources come
// from the Rio over Dante by default, like a real show; the rear INPUT jacks are plugged by hand.
//
// The factory input patch, like the real DM7 (training video #5, 10:47: "For the larger DM7, Dante inputs 1
// to 64 will appear on input channels 33 to 96"; Mert, 20 Dec 2026: "CH 33, gerçeği gibi"): CH 1-32 play the
// rear INPUT 1-32, CH 33-96 play DANTE 1-64, CH 97-120 the FX returns (state.ts). The Rio with UNIT ID u fills
// DANTE (u-1)*32+1 … u*32 (the Dante patch's Auto Setup, video #5 9:31), so Y1 is on CH 33-64, Y2 on CH 65-96.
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
/** With its AES/EBU OUT 17-24. */
const RIO_OUT_PORTS = 24
/** Rio units the Dante output patch reaches (UNIT ID 1-4), each with RIO_OUTS outputs. */
export const DANTE_OUT_UNITS = 4
/**
 * DANTE OUT ports on the Output Port patch (RM p.166 lists the Dante outputs with the OMNI and AES/EBU ports). The
 * DM7 has 144 Dante outputs (data sheet); here the ones the Rio OUTPUTs can play: DANTE OUT (u-1)*16+k goes to
 * Y(u) OUTPUT k (Dante Controller routes them like that in the training videos' Rio setups).
 */
export const DANTE_OUTS = DANTE_OUT_UNITS * RIO_OUTS
/** Physical output ports before the Dante ones: OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4. */
export const LOCAL_OUT_PORTS = 18

/** Dante inputs the factory patch puts on CH 33-96 (training video #5). */
export const FACTORY_DANTE_CHANNELS = 64

/** Dante inputs of the DM7 (data sheet: 144 in). */
export const DANTE_INPUTS = 144

/** AES/EBU IN 1-4 (DM7 only, RM p.187): two XLR on the rear, 1/2 and 3/4, two channels each. A cable here carries one
 * signal, so AES 1 and 2 both play the 1/2 jack's. */
export const AES_INPUTS = 4

/** Input port categories the patch selection window offers, with their port count (RM p.162). */
/** FX rack outputs a channel can take (RACK p.349 FOR SEND RETURN): FX n L = 'FX 2n-1', R = 'FX 2n'. */
export const FX_OUTS = 32

export const INPUT_CATEGORIES: readonly { name: Cat; count: number }[] = [
  { name: 'OMNI', count: LOCAL_INPUTS },
  { name: 'DANTE', count: DANTE_INPUTS },
  { name: 'AES', count: AES_INPUTS },
  { name: 'FX', count: FX_OUTS },
]
type Cat = 'OMNI' | 'DANTE' | 'AES' | 'FX'

/** A hand-set Input A as [category, port number], null for '' or a broken entry, 'NONE' for none. */
function parseSource(src: string): [Cat, number] | 'NONE' | null {
  if (src === 'NONE') return 'NONE'
  const m = /^(OMNI|DANTE|AES|FX) (\d+)$/.exec(src)
  if (!m) return null
  const cat = INPUT_CATEGORIES.find((c) => c.name === m[1])!
  const n = Number(m[2])
  return n >= 1 && n <= cat.count ? [cat.name, n] : null
}

/** The DANTE PATCH and the devices unmounted (model/danteNet.ts), as far as the routes need them. */
export interface DanteRoutes { ins: readonly string[]; outs: Readonly<Record<string, number>>; off: readonly number[] }
/** The Rio input DANTE n takes until another is picked: UNIT ID by UNIT ID. */
export const danteRule = (n: number): string => `Y${Math.floor((n - 1) / DANTE_PER_UNIT) + 1}.${((n - 1) % DANTE_PER_UNIT) + 1}`
/** The DANTE OUT (1-64) that OUTPUT `k` of UNIT ID `u` plays until another is picked, 0 none. */
export const outRule = (u: number, k: number): number => (u >= 1 && u <= DANTE_OUT_UNITS && k <= RIO_OUTS ? (u - 1) * RIO_OUTS + k : 0)

/** Port of DANTE n: the Rio input patched to it, when that Rio is mounted and on the network. */
function dantePort(n: number, units: readonly number[], net?: DanteRoutes): string | null {
  const key = net?.ins[n - 1] || danteRule(n)
  const unit = Number(/^Y(\d+)\./.exec(key)?.[1] ?? 0)
  return units.includes(unit) && !net?.off.includes(unit) ? key : null
}

/** The engine's port of CH `ch` (0-based): 'Y<unit>.<n>' for a Rio input, '<device>:IN<n>' for the rear, null for none. */
export function channelPort(deviceId: string, ch: number, units: readonly number[], src = '', net?: DanteRoutes): string | null {
  const set = parseSource(src)
  if (set === 'NONE' || set?.[0] === 'FX') return null
  if (set?.[0] === 'AES') return `${deviceId}:${set[1] <= 2 ? 'AESIN12' : 'AESIN34'}`
  if (set) return set[0] === 'OMNI' ? `${deviceId}:IN${set[1]}` : dantePort(set[1], units, net)
  if (ch < LOCAL_INPUTS) return `${deviceId}:IN${ch + 1}`
  const dante = ch - LOCAL_INPUTS + 1
  return dante <= FACTORY_DANTE_CHANNELS ? dantePort(dante, units, net) : null
}

/**
 * The patch each channel plays: its Playback In while Virtual Sound Check has it (RM p.167), else its Input A, or its Input B when Input Select is on B (a blank Input B plays
 * nothing). Pass this, not `patch.inputs`, wherever the signal is taken.
 */
export function activeInputs(patch: { inputs: readonly string[]; inputsB?: readonly string[]; useB?: readonly boolean[]; rec?: { check: readonly boolean[]; playIn: readonly string[]; vsc: boolean } }): string[] {
  return patch.inputs.map((a, ch) => (patch.rec?.vsc && patch.rec.check[ch] ? patch.rec.playIn[ch] || 'NONE' : patch.useB?.[ch] ? patch.inputsB?.[ch] || 'NONE' : a))
}

/** What Input B of a channel shows: its port, or '----' when blank. */
export function patchLabelB(src: string): string {
  const set = parseSource(src)
  if (!set || set === 'NONE') return '----'
  return set[0] === 'FX' ? fxOutLabel(set[1]) : `${set[0]} ${set[1]}`
}

/** Every channel's port (N_STRIPS); `inputs`: what each channel plays (activeInputs). */
export function channelPorts(deviceId: string, units: readonly number[], inputs: readonly string[] = [], net?: DanteRoutes): (string | null)[] {
  return Array.from({ length: N_STRIPS }, (_, ch) => channelPort(deviceId, ch, units, inputs[ch] ?? '', net))
}

/** What the Input A button of CH `ch` shows: 'OMNI 5', 'DANTE 33' or '----'. */
export function patchLabel(ch: number, _units: readonly number[], src: string): string {
  const set = parseSource(src)
  if (set === 'NONE') return '----'
  if (set?.[0] === 'FX') return fxOutLabel(set[1])
  if (set) return `${set[0]} ${set[1]}`
  if (ch < LOCAL_INPUTS) return `OMNI ${ch + 1}`
  // the factory patch is a patch: DANTE n shows whether or not a Rio is on the network
  return ch - LOCAL_INPUTS < FACTORY_DANTE_CHANNELS ? `DANTE ${ch - LOCAL_INPUTS + 1}` : '----'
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
 * Monitor A and B, Cue A and B"): MIX 1-48, MATRIX 1-12, STEREO A/B L/R, MONITOR A/B L/R/C, CUE A/B L/R, or nothing. Talkback
 * reaches output jacks through TALKBACK's Talkback Output field (state.ts), not the patch. MONITOR A/B METER OUT L/R/C
 * (DM7 block diagram dm7_bd_c0: "MONITOR A METER OUT L/R/C") carry the monitor before its level, for an external meter.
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
  'monAC',
  'monBL',
  'monBR',
  'monBC',
  'cueL',
  'cueR',
  'cueBL',
  'cueBR',
  'monAML',
  'monAMR',
  'monAMC',
  'monBML',
  'monBMR',
  'monBMC',
  ...Array.from({ length: N_STRIPS }, (_, k) => `ch${k + 1}`), // Direct Out (RM p.255)
  'off',
]

const OUT_NAMES: Record<string, string> = {
  stL: 'ST L', stR: 'ST R', stbL: 'ST B L', stbR: 'ST B R', monAL: 'MON A L', monAR: 'MON A R', monBL: 'MON B L', monBR: 'MON B R', cueL: 'CUE A L', cueR: 'CUE A R', cueBL: 'CUE B L', cueBR: 'CUE B R', monAML: 'MON A METER L', monAMR: 'MON A METER R', monBML: 'MON B METER L', monBMR: 'MON B METER R', monAC: 'MON A C', monBC: 'MON B C', monAMC: 'MON A METER C', monBMC: 'MON B METER C',
}

/** An output port's source as the console names it. */
export function outputLabel(src: string): string {
  if (!OUTPUT_SOURCES.includes(src) || src === 'off') return '----'
  if (OUT_NAMES[src]) return OUT_NAMES[src]
  const m = /^(mix|mtx|ch)(\d+)$/.exec(src)!
  return `${m[1] === 'mix' ? 'MIX' : m[1] === 'ch' ? 'CH' : 'MATRIX'} ${m[2]}`
}

/**
 * The Rio outputs the DM7 drives over Dante, each with its output port (index in patch.outputs): Y(u) OUTPUT k
 * plays DANTE OUT (u-1)*16+k, whatever the Output Port patch puts there, or the Dante output picked on DANTE PATCH (`net`).
 */
export function rioOutJacks(units: readonly number[], net?: DanteRoutes): { jack: string; port: number }[] {
  return units.filter((u) => !net?.off.includes(u)).flatMap((u) => Array.from({ length: RIO_OUT_PORTS }, (_, k) => ({ jack: `Y${u}.OUT${k + 1}`, port: LOCAL_OUT_PORTS - 1 + (net?.outs[`Y${u}.${k + 1}`] ?? outRule(u, k + 1)) })))
    .filter((r) => r.port >= LOCAL_OUT_PORTS)
}
