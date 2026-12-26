// Port names of the PATCH and the engine ports behind them (OM p.156-161, rear p.73). The Rios are on the
// HY144-D in HY slot 2 (Dante, 144 in and out); the RPio622 (TWINLANe) joins in its own stage.
//
// Inputs: 'OMNI 1'…'OMNI 8', 'AES 1'…'AES 8' (a cable carries one signal: AES 1 and 2 both play the 1/2 jack),
// 'DANTE 1'…'DANTE 144', '' none. The Rio with UNIT ID u fills DANTE (u-1)*32+1 … u*32.
// Outputs: 'mix n', 'mtx n', and with a side 'st a l', 'st b r', 'mon a l' (l, r, c), 'cue b r', 'tb' (TALKBACK), 'dout n' (DIRECT OUT of CH n), '' none.
// PORT-PORT (OM p.160): from an input port to 'OUT n' (place in the outputs, from 0) of its own slot; between slots over 'BI <slot> n'
// (SLOT BRIDGE input) and 'BO <slot> n' (its output), 36 for each slot.

import { CHANNELS, type Pm7State } from './state'

const DANTE_PER_UNIT = 32
const RIO_OUTS = 16
const RIO_OUT_UNITS = 4
/** Output jacks on the back, before the Dante ports (layout.ts OUTPUT_JACKS). */
export const LOCAL_OUTS = 12
const COUNT: Record<string, number> = { OMNI: 8, AES: 8, DANTE: 144 }

function channelPort(deviceId: string, units: readonly number[], src: string): string | null {
  const m = /^(OMNI|AES|DANTE) (\d+)$/.exec(src)
  const n = Number(m?.[2])
  if (!m || n < 1 || n > COUNT[m[1]]) return null
  if (m[1] === 'OMNI') return `${deviceId}:IN${n}`
  if (m[1] === 'AES') { const odd = n - 1 + (n % 2); return `${deviceId}:AESIN${odd}${odd + 1}` }
  const unit = Math.floor((n - 1) / DANTE_PER_UNIT) + 1
  return units.includes(unit) ? `Y${unit}.${((n - 1) % DANTE_PER_UNIT) + 1}` : null
}

/** What each channel plays: its INPUT A, or INPUT B when that is selected. */
export const activeInputs = (p: Pm7State['patch']): string[] => p.inputs.map((a, i) => (p.useB[i] ? p.inputsB[i] : a))

/** The engine's port of each channel ('pm7-1:IN3', 'Y1.5'), null for none. `units`: UNIT IDs on the network. */
export function channelPorts(deviceId: string, units: readonly number[], inputs: readonly string[]): (string | null)[] {
  return Array.from({ length: CHANNELS }, (_, i) => channelPort(deviceId, units, inputs[i] ?? ''))
}

/** SILK is in the head amps of OMNI IN (and of the RPio622's RY16-ML-SILK), OM p.25; a Rio has none. */
export const usesSilk = (src: string) => src.startsWith('OMNI ')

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
/** What each output plays: the jacks on the back, then the Dante ports. A port with a PORT-PORT patch plays only that (OM p.161 NOTE). */
export function outputSources(s: Pm7State): string[] {
  const all = [...s.patch.outputs, ...s.patch.dante]
  for (const to of Object.keys(s.portToPort)) if (to.startsWith('OUT ')) all[Number(to.slice(4))] = ''
  return all
}

/** The Rio OUTPUT jacks on the network and the place in outputSources they play. */
export function rioOutJacks(units: readonly number[]): { jack: string; port: number }[] {
  return units.filter((u) => u >= 1 && u <= RIO_OUT_UNITS).flatMap((u) => Array.from({ length: RIO_OUTS }, (_, k) => ({ jack: `Y${u}.OUT${k + 1}`, port: LOCAL_OUTS + (u - 1) * RIO_OUTS + k })))
}
