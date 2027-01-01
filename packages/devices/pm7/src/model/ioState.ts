// What the ports of the I/O racks and of the back keep themselves (OM p.111-126): the parameter windows of their cards. Only the shape,
// the factory values and the repair of saved ones: model/io.ts reads and turns them. A port at its factory values has no entry.

import { RIO_HPF_HZ } from '@audiovibe/device-kit'

/** Of a head amp no channel takes; a patched one is its channel's. */
export interface PortHa { gain: number; phantom: boolean; gc: boolean; gcGain: number; silk: { on: boolean; color: string; texture: number } }
/** An input port, before the channel. `src`, `ms`, `sGain` belong to the pair and stand on its odd port. */
export interface PortIn { invert: boolean; hpf: { on: boolean; freq: number }; src: boolean; ms: boolean; sGain: number }
/** An output port, after the bus. `src`, `rate`: AES/EBU. */
export interface PortOut { invert: boolean; delay: { on: boolean; ms: number }; trim: number; src: boolean; rate: string }
/**
 * `in` by port name ('RPIO 3'), `out` by its place in the outputs; `recall`: WITH RECALL by card ('M1:RY1'), on where it has no entry; `twin`: false
 * where the card's channels are not on TWINLANe; `fs`: HIGH Fs FORMAT ('M1:MY1:in'); `mode`: ROUTING MODE 2 by rack.
 */
export interface PortRio { on: boolean; freq: number }
export interface IoState {
  in: Record<string, PortIn>; out: Record<string, PortOut>; ha: Record<string, PortHa>
  recall: Record<string, boolean>; twin: Record<string, boolean>; fs: Record<string, string>; mode2: Record<string, boolean>
  /** HPF and FREQUENCY of the Rios' inputs on HY SLOT2, by 'Y1.5' (input 5 of UNIT ID 1); none yet: the Rio's own. */
  rio: Record<string, PortRio>
}
export const RATES = ['SAME AS INPUT', '44.1 kHz', '48 kHz', '88.2 kHz', '96 kHz'] as const
export const FS_FORMATS = ['DOUBLE SPEED', 'DOUBLE CHANNEL', 'SINGLE'] as const
/** Read from where the knobs of the pictures stand (OM p.117-120). */
export const TRIM: [number, number] = [-96, 24]
/** S-GAIN: MONO, -90.0 to -0.1, STEREO (0), +0.1 to +9.9, EXP.ST (Data List p.66), dB. */
export const SIDE: [number, number] = [-90.1, 10]
export const PORT_HPF: [number, number] = [20, 2000]
const HA_GAIN: [number, number] = [-6, 66]
const LOCAL_OUTS = 12
const RACK_OUTS: [number, number] = [156, 348]

export const createIo = (): IoState => ({ in: {}, out: {}, ha: {}, recall: {}, twin: {}, fs: {}, mode2: {}, rio: {} })
export const portHa = (): PortHa => ({ gain: HA_GAIN[0], phantom: false, gc: false, gcGain: HA_GAIN[0], silk: { on: false, color: 'BLUE', texture: 0 } })
export const portIn = (): PortIn => ({ invert: false, hpf: { on: false, freq: 80 }, src: false, ms: false, sGain: 0 })
export const portOut = (): PortOut => ({ invert: false, delay: { on: false, ms: 0 }, trim: 0, src: false, rate: RATES[0] })

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const num = (v: unknown, [a, b]: [number, number], home: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : home)
const isPort = (k: string) => { const m = /^(OMNI|AES|RPIO) (\d+)$/.exec(k); return !!m && Number(m[2]) >= 1 && Number(m[2]) <= (m[1] === 'RPIO' ? 640 : 8) }
const isOut = (k: string) => { const n = Number(k); return /^\d+$/.test(k) && (n < LOCAL_OUTS || (n >= RACK_OUTS[0] && n < RACK_OUTS[1])) }
const each = <T,>(raw: unknown, ok: (k: string) => boolean, make: (r: Raw) => T): Record<string, T> => Object.fromEntries(Object.entries(obj(raw)).filter(([k]) => ok(k)).map(([k, v]) => [k, make(obj(v))]))
const pick = <T,>(raw: unknown, ok: (v: unknown) => boolean) => Object.fromEntries(Object.entries(obj(raw)).filter(([k, v]) => /^([MV][1-8]|CS1)(:[A-Z]+\d*(:(in|out))?)?$/.test(k) && ok(v))) as Record<string, T>
/** The nearest step of a Rio's FREQUENCY. */
export const rioStep = (hz: number) => RIO_HPF_HZ.reduce((best, f, i) => (Math.abs(f - hz) < Math.abs(RIO_HPF_HZ[best] - hz) ? i : best), 0)
const bool = (v: unknown) => typeof v === 'boolean'

export function repairIo(raw: unknown): IoState {
  const r = obj(raw)
  return {
    in: each(r.in, isPort, (p) => ({ invert: p.invert === true, hpf: { on: obj(p.hpf).on === true, freq: num(obj(p.hpf).freq, PORT_HPF, 80) }, src: p.src === true, ms: p.ms === true, sGain: num(p.sGain, SIDE, 0) })),
    out: each(r.out, isOut, (p) => ({ invert: p.invert === true, delay: { on: obj(p.delay).on === true, ms: num(obj(p.delay).ms, [0, 1000], 0) }, trim: num(p.trim, TRIM, 0), src: p.src === true, rate: (RATES as readonly unknown[]).includes(p.rate) ? (p.rate as string) : RATES[0] })),
    ha: each(r.ha, isPort, (p) => { const s = obj(p.silk); return { gain: num(p.gain, HA_GAIN, HA_GAIN[0]), phantom: p.phantom === true, gc: p.gc === true, gcGain: num(p.gcGain, HA_GAIN, HA_GAIN[0]), silk: { on: s.on === true, color: s.color === 'RED' ? 'RED' : 'BLUE', texture: num(s.texture, [0, 10], 0) } } }),
    rio: each(r.rio, (k) => /^Y\d{1,3}\.\d{1,2}$/.test(k), (p) => ({ on: p.on === true, freq: RIO_HPF_HZ[rioStep(num(p.freq, [20, 600], 80))] })),
    recall: pick(r.recall, bool), twin: pick(r.twin, bool), mode2: pick(r.mode2, bool), fs: pick(r.fs, (v) => (FS_FORMATS as readonly unknown[]).includes(v)),
  }
}
