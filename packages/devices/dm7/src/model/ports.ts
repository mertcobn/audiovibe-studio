// The console's own ports (RM p.181-190, CONSOLE I/O): OMNI IN, OMNI OUT, AES/EBU and DANTE OUT. An input's settings come before the
// channel, an output's after the bus. Output ports in Dm7State.patch.outputs order: OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4, DANTE OUT 1-64.

import type { Draft } from 'immer'
import { N_JACKS } from '../audio/protocol'
import { activeInputs, patchLabel } from './patch'
import type { Dm7State } from './state'
import { editRioPort, rioHa, rioPort, setRioHa, stepRioFreq } from './danteNet'

type S = Dm7State | Draft<Dm7State>
type D = Draft<Dm7State>

/** OMNI IN n. `gain` … `gcRef`: the head amp while no channel takes the port; `ms` and `sGain` belong to the pair and stand on its odd port. */
export interface InPort { gain: number; phantom: boolean; gc: boolean; gcRef: number; inv: boolean; hpf: boolean; freq: number; ms: boolean; sGain: number }
/** An output port: Delay Assign, Delay, phase, Gain. An AES/EBU jack carries one signal here, so its two channels share these. */
export interface OutPort { assign: boolean; on: boolean; ms: number; inv: boolean; gain: number }
export interface Io {
  in: InPort[]
  out: OutPort[]
  /** Output Load Impedance of the OMNI OUTs: 600 Ω instead of 10 kΩ. */
  load600: boolean
  /** AES/EBU INPUT: phase of 1-4, SRC of 1/2 and 3/4; OUTPUT: SRC and its sampling frequency. */
  aesInv: boolean[]
  aesSrc: boolean[]
  aesOutSrc: boolean[]
  aesFs: string[]
}
/** Sampling frequencies of AES/EBU OUT with SRC on (RM p.188). */
export const AES_FS = ['SAME AS INPUT', '44.1k', '48k', '88.2k', '96k']
/** Ports that can have a delay at once (RM p.185 "10 / 20", data sheet). */
export const ASSIGN_MAX = 20
/** S-Gain from MONO over STEREO (0 dB) to EXP.ST. The RM prints STEREO only; the range is the RIVAGE PM's (its Data List p.66). TODO(verify) */
export const SIDE: [number, number] = [-90.1, 10]
export const OUT_GAIN: [number, number] = [-96, 24]
export const DANTE_OUT0 = 18

const times = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i))
export const createIo = (): Io => ({
  in: times(32, () => ({ gain: -6, phantom: false, gc: false, gcRef: -6, inv: false, hpf: false, freq: 80, ms: false, sGain: 0 })),
  out: times(N_JACKS, () => ({ assign: false, on: false, ms: 0, inv: false, gain: 0 })),
  load600: false,
  aesInv: times(4, () => false), aesSrc: times(2, () => false), aesOutSrc: times(2, () => false), aesFs: times(2, () => AES_FS[0]),
})

/** The channels that play OMNI IN `n`. */
const takers = (s: S, n: number) => activeInputs(s.patch).flatMap((src, ch) => (patchLabel(ch, [], src) === `OMNI ${n}` ? [ch] : []))
/** The OMNI INs no channel takes, from 0. */
export function freeIns(s: S): number[] {
  const taken = new Set(activeInputs(s.patch).map((src, ch) => patchLabel(ch, [], src)))
  return s.io.in.flatMap((_, k) => (taken.has(`OMNI ${k + 1}`) ? [] : [k]))
}
export const haOf = (s: S, n: number): Pick<InPort, 'gain' | 'phantom' | 'gc' | 'gcRef'> => { const ch = takers(s, n)[0]; return ch === undefined ? s.io.in[n - 1] : s.channels[ch] }
/** Sets the head amp of OMNI IN `n`: of every channel on it, or the port's own. */
export function setHa(d: D, n: number, to: Partial<Pick<InPort, 'gain' | 'phantom' | 'gc' | 'gcRef'>>): void {
  const list = takers(d, n)
  for (const x of list.length ? list.map((ch) => d.channels[ch]) : [d.io.in[n - 1]]) Object.assign(x, to)
}

export const isAes = (port: number) => port === 16 || port === 17
export const assigned = (s: S) => s.io.out.reduce((n, x, k) => n + (x.assign ? (isAes(k) ? 2 : 1) : 0), 0)
/** Assign: on while there is a delay left for the port. */
export function toggleAssign(d: D, port: number): void {
  const x = d.io.out[port]
  if (x.assign) x.assign = false
  else if (assigned(d) + (isAes(port) ? 2 : 1) <= ASSIGN_MAX) x.assign = true
}
/** What an output port does to its signal: signed gain and delay. DANTE OUT has gain and phase only with its assign (RM p.190). */
export function outSettings(s: S, port: number): { gain: number; ms: number } {
  const x = s.io.out[port]
  const own = port < DANTE_OUT0 || x.assign
  const g = own ? (x.gain <= OUT_GAIN[0] ? 0 : 10 ** (x.gain / 20)) * (x.inv ? -1 : 1) : 1
  return { gain: g * (port < 16 && s.io.load600 ? LOAD_600 : 1), ms: x.assign && x.on ? x.ms : 0 }
}
/** As the Rio3224-D3's IMPEDANCE on the site (apps/web rioSync.ts): a 75 Ω output into 600 Ω loses 0.96 dB more than into 10 kΩ, and the
 * 600 Ω setting makes up for it. TODO(verify) the RM only says "selects the load resistance of the output port". */
const LOAD_600 = (1 + 75 / 600) / (1 + 75 / 10_000)

export const sideGain = (db: number) => (db <= SIDE[0] ? 0 : 10 ** (db / 20))
export const sideText = (db: number) => (db === 0 ? 'STEREO' : db <= SIDE[0] ? 'MONO' : db >= SIDE[1] ? 'EXP.ST' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`)
export const gainText = (db: number) => (db <= OUT_GAIN[0] ? '-∞' : db.toFixed(1))

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, Math.round(v * 10) / 10))
/** Turns a field under TOUCH AND TURN: 'io:<what>:<port>' (ports from 0; of a Rio 'Y1.5'); false when `id` is none of these. */
export function turnPort(d: D, id: string, n: number): boolean {
  const m = /^io:(\w+):(.+)$/.exec(id)
  if (!m) return false
  const [, what, at] = m
  const k = Number(at)
  const i = d.io.in[k]
  const o = d.io.out[k]
  if (what === 'rgain') setRioHa(d, at, { gain: clamp(rioHa(d, at).gain + n, [-6, 66]) })
  else if (what === 'rfreq') editRioPort(d, at, { freq: stepRioFreq(rioPort(d, at).freq, n) })
  else if (what === 'gain' && i) setHa(d, k + 1, { gain: clamp(haOf(d, k + 1).gain + n, [-6, 66]) })
  else if (what === 'freq' && i) i.freq = clamp(i.freq * 2 ** (n / 12), [20, 2000])
  else if (what === 'side' && i) i.sGain = clamp(i.sGain + n * 0.5, SIDE)
  else if (what === 'ms' && o) o.ms = clamp(o.ms + n * 0.1, [0, 1000])
  else if (what === 'ogain' && o) o.gain = clamp(o.gain + n * 0.5, OUT_GAIN)
  return true
}
