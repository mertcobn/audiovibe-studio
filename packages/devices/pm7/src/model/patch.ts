// Port names of the PATCH and the engine ports behind them (OM p.156-161, rear p.73). The Rios are on the
// HY144-D in HY slot 2 (Dante, 144 in and out), the RPio622s on the HY256-TL in HY slot 1 (TWINLANe) as I/O racks M1-M8.
//
// Inputs: 'OMNI 1'…'OMNI 8', 'AES 1'…'AES 8' (a cable carries one signal: AES 1 and 2 both play the 1/2 jack),
// 'DANTE 1'…'DANTE 144', 'RPIO 1'…'RPIO 640', '' none. The Rio with UNIT ID u fills DANTE (u-1)*32+1 … u*32, the rack Mu
// RPIO (u-1)*80+1 … u*80: its INPUTs 1-64 (RY 1-4), then its AES/EBU IN 1-16 (RY 6).
// Outputs: 'mix n', 'mtx n', and with a side 'st a l', 'st b r', 'mon a l' (l, r, c), 'cue b r', 'tb' (TALKBACK), 'dout n' (DIRECT OUT of CH n), '' none.
// PORT-PORT (OM p.160): from an input port to 'OUT n' (place in the outputs, from 0) of its own slot; between slots over 'BI <slot> n'
// (SLOT BRIDGE input) and 'BO <slot> n' (its output), 36 for each slot.

import { CHANNELS, type Pm7State } from './state'

const DANTE_PER_UNIT = 32
const RIO_OUTS = 16
const RIO_OUT_UNITS = 4
/** Output jacks on the back, before the Dante ports (layout.ts OUTPUT_JACKS). */
export const LOCAL_OUTS = 12
/** Dante outputs, before the ones of the racks (model/state.ts DANTE_OUTS). */
const DANTE_OUTS = 144
export const RACKS = 8
/** Input ports of an RPio622 as the photo has it: 64 mic/line, 16 AES/EBU. */
export const RACK_INS = 80
const RACK_HA = 64
/** Its outputs: OUTPUT 1-16 (RY 5), then the 8 AES/EBU OUT jacks (RY 6), one signal each as on the console. */
export const RACK_OUTS = 24
/** First output of the racks in outputSources. */
export const RACK_OUT0 = LOCAL_OUTS + DANTE_OUTS
const COUNT: Record<string, number> = { OMNI: 8, AES: 8, DANTE: DANTE_OUTS, RPIO: RACKS * RACK_INS }
/** An input port by name, not something of the racks inside the DSP. */
export const JACK_PORT = /^(OMNI|AES|DANTE|RPIO) \d+$/

/** Rack 1-8, slot and number of an RPio622 input port or output place: 'M1', 'RY2', '3'. */
export function rackIn(n: number): { unit: number; slot: string; no: number } {
  const k = (n - 1) % RACK_INS
  return { unit: Math.floor((n - 1) / RACK_INS) + 1, slot: k < RACK_HA ? `RY${Math.floor(k / 16) + 1}` : 'RY6', no: (k % 16) + 1 }
}
export function rackOut(i: number): { unit: number; slot: string; no: string } {
  const k = i % RACK_OUTS
  return { unit: Math.floor(i / RACK_OUTS) + 1, slot: k < 16 ? 'RY5' : 'RY6', no: k < 16 ? String(k + 1) : `${(k - 16) * 2 + 1}/${(k - 16) * 2 + 2}` }
}

/** The engine's port behind a port name, null for none. */
export function channelPort(deviceId: string, units: readonly number[], src: string, racks: readonly number[]): string | null {
  const m = /^(OMNI|AES|DANTE|RPIO) (\d+)$/.exec(src)
  const n = Number(m?.[2])
  if (!m || n < 1 || n > COUNT[m[1]]) return null
  if (m[1] === 'OMNI') return `${deviceId}:IN${n}`
  if (m[1] === 'AES') { const odd = n - 1 + (n % 2); return `${deviceId}:AESIN${odd}${odd + 1}` }
  if (m[1] === 'RPIO') {
    const k = ((n - 1) % RACK_INS) + 1
    const rack = rackIn(n).unit
    return racks.includes(rack) ? `M${rack}.${k > RACK_HA ? k - 1 + (k % 2) : k}` : null
  }
  if (danteIn) {
    const p = danteIn[n - 1]
    return p && units.includes(Number(p.slice(1, p.indexOf('.')))) ? p : null
  }
  const unit = Math.floor((n - 1) / DANTE_PER_UNIT) + 1
  return units.includes(unit) ? `Y${unit}.${((n - 1) % DANTE_PER_UNIT) + 1}` : null
}

/** The DANTE PATCH of the console on screen (model/dante.ts): each card input's engine port, and the Rio jacks its outputs drive. Null: the
 * fixed blocks of the UNIT IDs (a console without a DEVICE RACK, the tests). Set by live.ts whenever the console changes. */
let danteIn: readonly string[] | null = null
let danteOut: readonly { unit: number; jack: number; out: number }[] | null = null
export function setDanteRoutes(ins: readonly string[] | null, outs: readonly { unit: number; jack: number; out: number }[] | null): void {
  danteIn = ins
  danteOut = outs
}

/** What each channel plays: its INPUT A, or INPUT B when that is selected. */
export const activeInputs = (p: Pm7State['patch']): string[] => p.inputs.map((a, i) => (p.useB[i] ? p.inputsB[i] : a))

/** The engine's port of each channel ('pm7-1:IN3', 'Y1.5'), null for none. `units`: UNIT IDs on the Dante network, `racks`: RPio622s on
 * TWINLANe. An AES/EBU pair plays its odd port ('M1.65'). */
export function channelPorts(deviceId: string, units: readonly number[], inputs: readonly string[], racks: readonly number[] = []): (string | null)[] {
  return Array.from({ length: CHANNELS }, (_, i) => channelPort(deviceId, units, inputs[i] ?? '', racks))
}

/** SILK is in the head amps of OMNI IN (and of the RPio622's RY16-ML-SILK), OM p.25; a Rio has none. */
export const usesSilk = (src: string) => src.startsWith('OMNI ') || (src.startsWith('RPIO ') && (Number(src.slice(5)) - 1) % RACK_INS < RACK_HA)

/** The input port each output plays over PORT-PORT, by its place in outputSources. */
export function portSources(s: Pick<Pm7State, 'portToPort'>): Record<number, string> {
  const out: Record<number, string> = {}
  for (const to of Object.keys(s.portToPort)) {
    if (!to.startsWith('OUT ')) continue
    let src = s.portToPort[to]
    for (let hops = 0; src?.startsWith('B') && hops < 4; hops++) src = s.portToPort[src]
    if (src && !src.startsWith('B')) out[Number(to.slice(4))] = src
  }
  return out
}
/** The patched source of every output, by place. */
export const allOutputs = (s: Pick<Pm7State, 'patch'>): string[] => [...s.patch.outputs, ...s.patch.dante, ...s.patch.twin]
/** The list of `patch` that holds the output at a place, and where in it. */
export function outputCell(p: Pm7State['patch'], i: number): [string[], number] {
  return i < LOCAL_OUTS ? [p.outputs, i] : i < RACK_OUT0 ? [p.dante, i - LOCAL_OUTS] : [p.twin, i - RACK_OUT0]
}
/** What each output plays: the jacks on the back, the Dante ports, then the racks' outputs. A port with a PORT-PORT patch plays only that (OM p.161 NOTE). */
export function outputSources(s: Pm7State): string[] {
  const all = allOutputs(s)
  for (const to of Object.keys(s.portToPort)) if (to.startsWith('OUT ')) all[Number(to.slice(4))] = ''
  return all
}

/** The Rio OUTPUT jacks on the network and the place in outputSources they play. */
export function rioOutJacks(units: readonly number[]): { jack: string; port: number }[] {
  if (danteOut) return danteOut.filter((r) => units.includes(r.unit)).map((r) => ({ jack: `Y${r.unit}.OUT${r.jack}`, port: LOCAL_OUTS + r.out - 1 }))
  return units.filter((u) => u >= 1 && u <= RIO_OUT_UNITS).flatMap((u) => Array.from({ length: RIO_OUTS }, (_, k) => ({ jack: `Y${u}.OUT${k + 1}`, port: LOCAL_OUTS + (u - 1) * RIO_OUTS + k })))
}
/** The same of the RPio622s: OUTPUT 1-16 and the AES/EBU OUT jacks. */
export function rackOutJacks(racks: readonly number[]): { jack: string; port: number }[] {
  return racks.filter((u) => u >= 1 && u <= RACKS).flatMap((u) => Array.from({ length: RACK_OUTS }, (_, k) => ({ jack: `M${u}.${k < 16 ? `OUT${k + 1}` : `AESOUT${rackOut(k).no.replace('/', '')}`}`, port: RACK_OUT0 + (u - 1) * RACK_OUTS + k })))
}
